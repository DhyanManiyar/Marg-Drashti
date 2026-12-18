# Marg Drashti | Video scanner and trajectory integration

SIH 26127 · Handoff for the implementing developer · 18 December 2026

**First deliverable:** Open a saved scan through FastAPI in the existing React scanner, display all 644 observations, and click a result to see its original crop and video frame. This tests the entire data path without waiting for inference. Next, process a new upload, then connect reviewed sightings to Trajectory Query.

The backend, endpoints and migrations below are proposed work. The CLI, model wrappers, SQLite fixture, demo replay and trajectory UI already exist. Read the latest entries in [DEVELOPMENT_LOG.md](DEVELOPMENT_LOG.md) and run `git status --short` before editing. Append one dated entry covering your changes, checks and remaining issues before handing off.

## 1. Prepare a fresh checkout

Use Git with Git LFS, Python 3.12 and the project's Node toolchain (see [.mise.toml](.mise.toml)). Run the following in PowerShell from the repository root after pulling this handoff. A GitHub source ZIP can omit submodules or contain LFS pointers.

```powershell
git lfs install --local
git lfs pull
git submodule update --init -- "AI Model/PaddleOCR"
git submodule status
npm ci
Set-Location "AI Model"
py -3.12 -m venv .venv
$py = ".\.venv\Scripts\python.exe"
& $py -m pip install --upgrade pip
& $py -m pip install -r requirements.txt "transformers==4.57.3" fastapi "uvicorn[standard]" python-multipart httpx
& $py -m pip check
```

Run the following **once in a fresh checkout** from `AI Model`. If a destination exists, inspect it first. Keep locally trained versions separate.

```powershell
Expand-Archive .\rtdetrv2_s_plates.zip -DestinationPath .\output\rtdetrv2_s_plates
Expand-Archive .\rt960_v1\rtdetrv2_s_960.zip -DestinationPath .\output\rtdetrv2_s_960
Expand-Archive .\frame_plates_crops.zip -DestinationPath .\output\frame_crops
& $py -B -m unittest discover -s . -p "test_*.py" -v
& $py -B -c "from awiros_ocr import AwirosOCR; AwirosOCR()"
```

Each extracted RT folder must directly contain `config.json`, `preprocessor_config.json` and `model.safetensors`. The two models have equally sized weight files. Verify archive hashes if in doubt. If a binary is a short text file starting with `version https://git-lfs`, resolve LFS access before debugging inference. The PaddleOCR submodule should be at `dab3fe35379033fdcb2d0e9572fac0b36c9a9ebf`. The Python package alone does not supply the expected local source tree.

| Resource under AI Model | Purpose | SHA-256 of distributed file |
|---|---|---|
| `best.pt` | YOLO26n baseline | `481c77849137f0b1d2f230cfca523b949f6a62caf342b6895bece1d38a0e5160` |
| `rtdetrv2_s_plates.zip` | RT640 | `d8fb5ff92c4e534c2803ab2500300233ce697a1760359e7e0a4ec95e51d870cb` |
| `rt960_v1/rtdetrv2_s_960.zip` | RT960 inference export | `4b62efd5f27348137396f71e23cf370a5e007db0889172bb021628d6c336c4bc` |
| `models/model.safetensors` | Awiros, paired with `models/en_dict.txt` | `f9f1264e0c115a239ca6d6700a74ceffab17168b75dafc6c169c232012c68e47` |
| `traffic.mp4` | Unannotated 4K input | `038ff2a1508dfcea5d5dc23c7a342207dbe6158a651d1dd4d9fcc59334d579d0` |
| `frame_plates_crops.zip` | 644 crops for `frame_plates.db` | `8fe36aa91d92497b65bc6b688b6bad346122cdd54c5b323b04ae3c1ea8b04dec` |

No training dataset, optimizer state, additional clips, cloud credentials or retraining are needed for local integration. Keep generated files in ignored `output/`. Do not replace the tracked SQLite fixtures. Treat recordings and plate crops as sensitive team data.

### Smoke test before writing the API

Run from `AI Model` in the same PowerShell session. Use a fresh output name on repeat runs. Full clips can be slow on CPU.

```powershell
& $py -B process_video.py traffic.mp4 --frame-by-frame --stride 1 --weights best.pt --imgsz 1280 --conf 0.15 --ocr awiros --db output/smoke_yolo.db --crops-dir output/smoke_yolo
& $py -B process_video.py traffic.mp4 --frame-by-frame --stride 1 --detector rtdetrv2-s --weights output/rtdetrv2_s_plates --imgsz 640 --conf 0.105 --ocr awiros --db output/smoke_640.db --crops-dir output/smoke_640
& $py -B process_video.py traffic.mp4 --frame-by-frame --stride 1 --detector rtdetrv2-s --weights output/rtdetrv2_s_960 --imgsz 960 --conf 0.10 --ocr awiros --db output/smoke_960.db --crops-dir output/smoke_960
```

Start with YOLO. Add `--sahi` to a separate run with a different output name to exercise slicing. The presets are starting points. Detection counts can differ from the historical fixture. Pin the dependency versions you validate in a backend requirements file.

## 2. First PR | Serve saved observations

1. Create `AI Model/backend/main.py` and a read-only fixture adapter. Launch from `AI Model` with `& $py -B -m uvicorn backend.main:app --host 127.0.0.1 --port 8001` once implemented. Add a same-origin `/api/anpr` proxy to that port in `vite.config.ts`. Run `npm run dev` from the root if Vite is not already running. Preserve the separate image service on port 8000.
2. Open `frame_plates.db` in SQLite read-only mode. Join `videos` and `frame_detections` for video ID 2. Map the recording to local `traffic.mp4` explicitly. A stored absolute path from another computer will not work. Normalize Windows separators in crop paths and resolve strictly within the extracted crop directory.
3. In `src/services/videoApi.ts`, implement the `VideoSource.subscribe(publish, fail)` interface from `src/services/videoAnalysis.ts`. Return a cleanup function that cancels pending requests. Use existing `mergeRows`, crop display, search and CSV export in `src/views/VideoAnalysis.tsx`. Keep `src/data/traffic.*` exclusively for the separate demo. Its video already has annotations.
4. Convert the database fields as follows. Never send filesystem paths to the browser.

| API field | SQLite source or calculation |
|---|---|
| id | Stable job ID + frame_idx + detection_idx |
| frame, time | frame_idx, time_sec in seconds |
| bbox | Parse bbox JSON into original-pixel [x1,y1,x2,y2] |
| detConf, ocrConf | det_conf and nullable ocr_conf, both on 0–1 scale |
| raw, plate, valid | raw_text, plate_text, Boolean(format_valid) |
| cropUrl | Access-controlled endpoint for this detection |

**Acceptance:** 606 frames at 30 fps, 3840×2160, 644 observations, 230 format matches, 414 other rows, 490 distinct OCR strings. Every crop opens. The historical recording has no camera or absolute timestamp. Keep it out of live city searches. Format validity does not establish recognition accuracy.

## 3. Second PR | Process uploads

Use the model construction in `AI Model/process_video.py` and the existing `pipeline.process_video` logic. Use `frame_by_frame=True`, stride 1, optional `SlicedDetector`, original-resolution crops, enhancement and Awiros. Keep tracking off. Preserve unreadable boxes, original crops and raw OCR. Keep the CLI working. Avoid parallel copies of the inference loop.

| Proposed route under /api/anpr | Contract |
|---|---|
| GET /health and /models | Report available models, device and actionable missing-file errors |
| POST /jobs | Multipart video, model preset, confidence, SAHI, enhancement, optional camera ID and ISO recording start with offset. Return 202 and job ID |
| GET /jobs and /jobs/{id} | History, status, source dimensions, timing, frames processed, total if known and error |
| GET /jobs/{id}/detections?after=0&limit=200 | Ordered items, next cursor and completion flag. Cursor advances only over committed rows |
| GET /jobs/{id}/video and /jobs/{id}/crops/{detectionId} | Seekable video with HTTP range support and original JPEG |
| POST /jobs/{id}/cancel | Cancel cooperatively and mark incomplete results |

- Begin with one background worker and cached model instances. Allow only known server-side model presets. Validate upload size, decoded video and supported codecs. Generate job IDs and storage paths server-side. Check access to jobs, video and crops before any shared deployment.
- Use `output/anpr.db` and `output/jobs/<uuid>/`. Add versioned migrations and isolated SQLite connections. The current CLI replaces results for a repeated file path and saves frame rows at completion. Add an optional batch writer/progress callback for the API. Commit incrementally, including progress for frames with zero boxes. Keep earlier runs intact.
- Separate recordings from analysis jobs. Persist model version, settings, status, timestamps and errors. Scope detection uniqueness to (job, frame, detection index). Pick one active completed run per recording for trajectories. Reprocessing must never multiply sightings.
- In `ScannerWorkspace.tsx`, submit only on explicit Start Analysis. Poll every 1–2 seconds. Stop subscriptions on source changes and ignore stale responses. Preserve image scanning and Open replay. Support reopening an existing job after refresh. Show processing progress separately from playback.
- Replace fixed replay limits with source metadata. Align overlays to the displayed video rectangle, including letterboxing. Seek by media time. Use presentation timestamps for variable-frame-rate footage and preserve time alignment if transcoding for browser playback. Report unsupported files clearly.

**Acceptance:** Test each model, SAHI on/off, failed upload, cancellation, repeated filenames, switching videos and two runs on one recording. Check frame alignment at the beginning, middle and end. No tracking IDs, stale boxes or duplicate jobs.

## 4. Third PR | Register cameras and build sightings

- Add GET/POST `/cameras` and PATCH `/cameras/{id}` under the same API prefix. Store stable ID, name, area, verified coordinates, timezone and clock correction. Preserve the original recording time and its source. Derive capture time from corrected recording start plus frame offset, store UTC and display IST. Never substitute upload time. Unknown metadata still permits scanner use.
- A detection is one box. A sighting groups consistent reads during one visit. A trajectory orders sightings across cameras. Keep these entities separate. Use sighting IDs, first/last observation, best detection, supporting detection links, distinct frame count and review status.
- Start by grouping identical normalized plates within the same job and camera with a configurable 0.5-second maximum consecutive gap. Check spatial consistency. Keep single-frame reads reviewable. Similar strings are search candidates only. Never auto-merge them or flag a vehicle solely on a fuzzy match.
- Reference experiment on the fixture using exact format-valid strings and time gaps alone gave 119 groups, 23 supported by at least two frames. This is a diagnostic baseline, not a target after spatial checks.

## 5. Fourth PR | Replace trajectory mocks in Real mode

1. Add `src/services/trajectoryApi.ts` with POST `/trajectories/search`, GET `/filters/options` and GET `/sightings/{id}`. Reuse the filter names in `src/services/trajectory.ts`. Validate inputs and use bound SQL parameters. Paginate results.
2. Keep Exact, Partial, anchored wildcards (? one character, * zero or more) and Similar (same length, at most one substitution). Apply date, daily time window, area, camera and OCR score to the **same sighting**. Convert score percent to 0–1. Count distinct matching sightings before applying minimum. Preserve full journey and matches-only views within the authorized time range.
3. In `TrajectoryQuery.tsx`, replace sampleJourneys, stock photos, simulated scores, co-sightings and anomalies in Real mode. Return ordered sightings and matched IDs. Use IDs instead of object identity or first camera match. In `TrajectoryFilters.tsx` and `LeafletMap.tsx`, inject registered cameras and real filter options. Preserve other map modes. Distinguish observed points from inferred routes.
4. Disable missing data such as vehicle make, type, colour, speed, direction and blacklist until backed by reliable sources. Never silently substitute demo results when the API is offline or empty.
5. Extend `src/App.tsx` navigation so View Trajectory opens an exact plate search and Play Source Video reopens the job at the selected evidence timestamp.

**Acceptance:** Test a return visit A → B → A, an IST midnight boundary, a camera and time that match different events, a one-character near match, a missing camera, and two runs on one video. Use clearly labeled synthetic fixtures for cross-camera tests. The available traffic clips are unsynchronized. Genuine journey validation needs footage with known locations and comparable clocks.

## 6. Before merging

Run the Python suite, add API/SQLite tests for the contracts above, run `npm run build` at the root, and test the scanner and trajectory workflows in a browser. Check `git diff --check` and staged paths. Keep generated evidence, databases, environments, credentials and training state out of commits. Record actual results and remaining limitations in the development log.
