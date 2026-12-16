# Video Number-Plate Recognition + Searchable Timestamps

Give it a video. It finds every number plate, reads the text with OCR, and stores
each vehicle's plate with the time it appeared and left the video. Then you search
a plate and get back the timestamps.

```
video -> YOLO finds plates -> ByteTrack follows each plate -> OCR reads a few frames
      -> vote on the best text -> one record per vehicle (first/last seen) -> SQLite -> search
```

Two OCR engines are supported (`--ocr`):
- **`awiros` (default)** — [Awiros-ANPR-OCR](https://huggingface.co/Awiros/anpr-ocr), a 37M-param
  model fine-tuned on ~559k Indian plate crops (claims 98.4% vs ~58% for stock PP-OCRv5).
  Recognition-only: it reads an already-cropped plate directly. Best for Indian plates.
- **`paddle`** — general-purpose PaddleOCR (PP-OCRv6). Does its own text detection + recognition;
  better if you process non-Indian plates too.

## Frame-by-frame SAHI comparison

From this folder in the activated environment, run

```cmd
python -m pip install sahi==0.12.8
python compare_sahi.py traffic.mp4 --weights best.pt --conf 0.15 --imgsz 1280
```

This detection-only benchmark decodes every frame once. No tracking, OCR or
database writes occur. Normal inference runs on the full frame. SAHI reuses
that prediction and adds four overlapping tiles (20% overlap, rounded up).
The adapter shifts each tile's boxes to original pixels and applies single-class
NMS at 0.5 intersection over smaller area to suppress overlapping predictions.
A tile edge can cut off a plate, so inspect crops before changing OCR defaults.
SAHI timing includes the full-frame pass. Both timings exclude warm-up, video
decoding and reporting.

The timestamped folder in `output` (or a fresh `--out` directory) contains

- `frames.jsonl` with zero-based frame, video seconds, original pixel xyxy boxes,
  confidence and elapsed seconds for each method, including empty frames.
- `frames.csv` and `summary.json` with counts and timings. Higher thresholds
  filter saved predictions. A detection is a box on one frame, not a vehicle count.
- `comparison.mp4` with matched boxes in green (SAHI coordinates shown),
  SAHI-only in cyan and normal-only in orange. Matching is one-to-one at IoU
  of at least 0.5 on the same frame. An unmatched box may reflect a localization
  change or a false positive. `sahi_only.jpg` samples up to 24 extra boxes when present.

To run sliced detection with the existing enhanced-crop OCR and SQLite workflow
on every frame, use separate destinations for this experiment.

```cmd
python process_video.py traffic.mp4 --frame-by-frame --sahi --stride 1 --weights best.pt --conf 0.15 --imgsz 1280 --ocr awiros --db output/sahi.db --crops-dir output/sahi_crops
```

Create `output` first if running the OCR command before the benchmark.
Omit `--sahi` for full-frame inference. SAHI requires `--frame-by-frame`.

### Optional RT-DETRv2-S alongside YOLO26n

YOLO stays the default. Run commands from AI Model with the venv active.
The current data.yaml, images and labels are directly under ../Dataset.
Regenerate the COCO files after any label edits with `python convert_coco.py --zip`.
For a nested merge use `--root ../Dataset/combined`. The converter reads the
existing splits, keeps empty images and writes annotations/instances_{train,val,test}.json
and plates_coco.zip under the selected root. The ZIP includes images, COCO files
and SOURCES.txt. YOLO annotations and Dataset.zip stay unchanged.

For image dimensions W,H the normalized YOLO fields cx,cy,w,h become a COCO
pixel box `[(cx-w/2)*W, (cy-h/2)*H, w*W, h*H]`. Class 0 is license_plate.
Each file_name is relative to images/<split>. Expected counts are 3,567/446/446
images and 4,611/425/460 boxes.

1. Open train_rtdetrv2_s.ipynb in Colab with GPU enabled. Upload plates_coco.zip
   to /content, run the cells and download the best validation checkpoint.
   Five epochs are a starting experiment. The notebook fine-tunes
   [PekingU RT-DETRv2-S](https://huggingface.co/PekingU/rtdetr_v2_r18vd).
2. Extract the model files directly into output/rtdetrv2_s_plates. Install
   `python -m pip install transformers==4.57.3` in the local environment.
3. Run paired benchmarks using the same resolution, then OCR with a separate
   database and crop path. Add --sahi to the OCR command for sliced inference.

```cmd
python compare_sahi.py traffic.mp4 --weights best.pt --imgsz 640 --conf 0.25
python compare_sahi.py traffic.mp4 --detector rtdetrv2-s --weights output/rtdetrv2_s_plates --imgsz 640 --conf 0.25
python process_video.py traffic.mp4 --frame-by-frame --detector rtdetrv2-s --weights output/rtdetrv2_s_plates --imgsz 640 --conf 0.25 --db output/rtdetr.db --crops-dir output/rtdetr_crops
```

The video reports measure coverage and latency. For accuracy, tune thresholds
on validation data and compare recall at matched precision on unseen plates.
Check for overlap with the original YOLO training set before using the test split.

## Setup (Windows)

**You need Python 3.12 (or 3.13, 3.11, 3.10, 3.9).** PaddlePaddle, which PaddleOCR depends on, has no
installers for Python 3.14, and `pip install paddlepaddle` fails there with "No matching distribution found".
Check yours with `python --version`.

1. Install Python 3.12 from python.org (it installs next to your other Python, nothing is removed).
   Or in a terminal: `winget install Python.Python.3.12`
2. Open a terminal in this project folder and create an isolated environment with it:
   ```
   py -3.12 -m venv .venv
   .venv\Scripts\activate
   python --version
   ```
   `python --version` must now say 3.12.x. (If `activate` is blocked in PowerShell, use the normal Command Prompt.)
3. Install everything:
   ```
   python -m pip install --upgrade pip
   pip install -r requirements.txt
   ```
4. For the default AwirosOCR engine, get its model files (once):
   ```
   # the ppocr framework AwirosOCR is built on lives in the PaddleOCR GitHub repo:
   git clone --depth 1 --filter=blob:none --sparse https://github.com/PaddlePaddle/PaddleOCR.git PaddleOCR
   cd PaddleOCR && git sparse-checkout set ppocr && cd ..
   # and the model weights + character dict (~150 MB):
   pip install huggingface_hub
   python -c "from huggingface_hub import hf_hub_download; import shutil,os; os.makedirs('models',exist_ok=True); [shutil.copy(hf_hub_download('Awiros/anpr-ocr',f), os.path.join('models',f)) for f in ['model.safetensors','en_dict.txt']]"
   ```
   (Or download `model.safetensors` and `en_dict.txt` by hand from
   https://huggingface.co/Awiros/anpr-ocr into `models/`.)
5. Check it all works (also downloads the PaddleOCR models on first run with `--ocr paddle`,
   so you need internet once):
   ```
   python check_setup.py --weights best.pt
   ```
   Every line should say `[ OK ]`. Any `[FAIL]` line tells you what to fix.

Each time you open a new terminal, run `.venv\Scripts\activate` again before using the scripts.

Mac/Linux: `python3.12 -m venv .venv && source .venv/bin/activate`, then steps 3 and 4.

## Your detector weights

Use your own trained plate model: put `best.pt` in this folder (or pass its full path with `--weights`).
It is the default, so `python process_video.py traffic.mp4` uses it.
For Marg Drashti comparisons, use the included `best.pt` as the baseline. The four `traffic*.mp4` clips are independent test inputs.

The stock Ultralytics models (`yolo11n.pt`, `yolo26n.pt`) are trained on the COCO dataset: they find cars,
buses and people, **not plates**. The code refuses to run with them and also refuses to auto-download a
missing file (Ultralytics normally does that silently, which would quietly give you the wrong model).
If your model detects more than one class (for example `vehicle` and `license_plate`), add
`--plate-class license_plate`. The class names are printed when the weights load.

## Use

### Frame-by-frame detection and OCR

```cmd
python process_video.py traffic.mp4 --frame-by-frame --weights best.pt --conf 0.2 --imgsz 1280 --crops-dir output/frame_crops --annotated-dir output/frame_annotated
python search_plates.py --db frame_plates.db detections
python search_plates.py --db frame_plates.db detections --plate GJ01AB1234
```

This mode calls YOLO prediction on every decoded frame by default, enhances each
crop, and runs OCR. Each bounding box gets its own row in the SQLite
`frame_detections` table, including detections where OCR returns no text. The row
includes a zero-based frame index, video timestamp in seconds, bounding box,
detector score, raw and normalized OCR text, OCR score when available, and the
original crop path. Use `--start-time` with a timezone offset to also store an
absolute capture timestamp. Use `--no-crop-enhancement` for an original-only OCR
comparison and `detections --json` for machine-readable output.

A plate can appear on many consecutive rows. Use a separate database from
tracked results, as rerunning a video in a database replaces its previous rows.
Frame timestamps are calculated from frame index and reported FPS.

### Tracked video appearances

```bash
# 1. Process a video (results go into plates.db)
python process_video.py traffic.mp4 --weights best.pt

# 2. Ask: when did this vehicle appear?
python search_plates.py search GJ01AB1234
```
Example output:
```
Found 1 appearance(s) of GJ01AB1234

  GJ01AB1234  in traffic.mp4  [CAM01]
      appeared : 00:00:02.000   (2.00s)
      left view: 00:00:06.960   (6.96s)
      confidence 0.88 from 6 read(s)
      proof crop: output/crops/traffic__GJ01AB1234__00-00-02_000.jpg
```

More searches:
```bash
python search_plates.py search 1234 --partial        # every plate containing 1234
python search_plates.py search GJ01AB1284 --fuzzy 1  # tolerate 1 misread character
python search_plates.py search GJ01AB1234 --json     # for other programs
python search_plates.py plates                       # every plate found, with times
python search_plates.py videos                       # every processed video
```
You can also query the database directly: `sqlite3 plates.db "SELECT plate_text, first_seen_sec FROM plate_appearances"`.

Useful options for `process_video.py`:

| Option | What it does |
|---|---|
| `--camera-id CAM01` | label stored with the video (needed later for multi-camera tracking) |
| `--start-time 2026-09-03T09:00:00` | real-world time the video started; results then include wall-clock times |
| `--annotated-dir output/annotated` | also save a copy of the video with boxes and plate text drawn |
| `--device cpu` / `--device 0` | force CPU or first GPU (default: auto) |
| `--stride 2` | process every 2nd frame: about 2x faster, timestamps stay correct |
| `--ocr-every 3` | read a tracked plate every 3rd frame (lower = more reads, slower) |
| `--conf 0.35` | detector confidence threshold |
| `--ocr awiros` / `--ocr paddle` | choose the OCR engine (default: awiros) |
| `--no-crop-enhancement` | disable the enhanced-crop retry for an original-only comparison |
| `--show` | live preview window, press `q` to stop |

## How it works (and why)

- **Timestamp** = frame number / video FPS. Without `--start-time` it is time within the video; with it you also get real-world time.
- **One record per vehicle, not per frame.** A plate stays visible for dozens of frames. Reading all of them would flood the database with duplicates and misreads. Instead each tracked plate collects up to 20 reads, and the most-supported text wins.
- **Voting + error correction.** OCR confuses `O/0`, `I/1`, `S/5`, `B/8`, `G/6`, `Z/2`. Reads are corrected position by position against the two Indian formats (standard `GJ01AB1234` and BH-series `22BH1234AB`, checked by two separate patterns). A correction is only applied when it turns an invalid read into a valid plate.
- **Saves OCR time.** A plate is read every N frames and reading stops once the text is confidently settled.
- **Crop enhancement.** The selected OCR engine reads the original crop first. Uncertain reads and very low-contrast crops get one retry with stronger luminance contrast and mild sharpening. The retry must meet confidence and plate-format checks before it replaces the original read. Confident reads also limit how much the replacement text can differ. It still counts as one observation for voting, and the saved proof crop comes from the original frame. Use `--no-crop-enhancement` and a separate `--db` and `--crops-dir` to compare runs on the same clip and settings.
- **Tracker ID switches are handled.** If the tracker loses a vehicle behind another and gives it a new ID, appearances of the same plate less than 2 seconds apart are merged (`--merge-gap`).
- **Two-line plates** (two-wheelers) are read row by row, top to bottom.
- **Audit trail.** The individual reads behind every result are stored in `plate_reads`, and the best plate image is saved, so any answer can be checked by eye.
- **Re-running a video replaces its earlier results** instead of duplicating them.

## Files

| File | Role |
|---|---|
| `check_setup.py` | run this first: checks Python, libraries, your weights, and OCR |
| `process_video.py` | CLI: video(s) in, database out |
| `search_plates.py` | CLI: search by plate, list plates/videos |
| `pipeline.py` | frame loop: detect, track, OCR, vote, merge, save |
| `detector.py` | YOLO + ByteTrack wrapper |
| `ocr_engine.py` | PaddleOCR wrapper (2.x and 3.x), shared crop enhancement and retry |
| `awiros_ocr.py` | Awiros-ANPR-OCR wrapper (default engine; needs `PaddleOCR/` repo clone + `models/`) |
| `aggregator.py` | per-vehicle read collection, voting, merging |
| `plate_utils.py` | normalisation, format validation, correction, timestamps |
| `database.py` | SQLite schema, saving, search |
| `test_*.py` | Run with `python -m unittest discover -p "test_*.py"` |

## Troubleshooting

- **`NotImplementedError: ConvertPirAttribute2RuntimeAttribute not support ...` from PaddleOCR.** A known bug in
  PaddlePaddle 3.3.x's oneDNN CPU backend. This project already turns oneDNN off (`enable_mkldnn=False`) to avoid it.
  If you still see it, install the older version that does not have the bug: `pip install paddlepaddle==3.2.2`.
- **"WARNING: No ccache found" / "Logging before InitGoogleLogging"** during PaddleOCR start-up: harmless.
- **First OCR run is slow**: it downloads the OCR models once (about 140 MB). After that they are cached.

## Honest limitations

- **Tested vs. not tested.** Everything around the models (tracking logic, voting, correction, merging, timestamps, database, search, CLI) is tested, including an end-to-end run on a synthetic video with a tracker ID switch and deliberately wrong OCR reads. The YOLO and PaddleOCR wrappers were tested only against stubs of those libraries, **not against the real libraries or real plate footage**. Run it on one short real clip first and check the output before trusting it on long videos.
- **Accuracy depends on your detector and footage**, not on this code. Tiny, blurred, or very angled plates will be misread or skipped (plates under 28x10 pixels are skipped on purpose). The `unreadable_tracks` count printed at the end tells you how many were skipped. Do not quote an accuracy figure until you have measured one on labelled footage.
- **The same vehicle may be stored under slightly different text** if OCR consistently misreads one character. Use `--fuzzy 1` when searching.
- **If a run finds 0 plates**, the program prints a `[diagnosis]` saying where plates were lost: the detector
  saw nothing (lower `--conf`, check weights), plates were too small, or OCR crashed (the error is shown).
- Timestamps assume a constant frame rate, which holds for almost all CCTV and phone video.
- **AwirosOCR is recognition-only**: it reads whatever crop it is given and can hallucinate text
  on non-plate images (e.g. a blank crop may return a low-confidence guess). The 28x10 px minimum,
  `--conf` detector threshold, OCR confidence filter and format voting mitigate this, but always
  eyeball the `output/crops` proof images for anything that matters.
- For tuning the tracker (how long it remembers a lost plate), copy Ultralytics' `bytetrack.yaml`, edit `track_buffer`, and pass it as `tracker=` in `detector.py`.

## Connecting to Marg Drashti later

`--camera-id` and `--start-time` store exactly what multi-camera trajectory stitching needs:
which camera saw a plate and at what real-world time. Each camera's database rows can later be
joined on `plate_text` to rebuild a vehicle's route.
