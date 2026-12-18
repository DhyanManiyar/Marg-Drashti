# Marg-Drashti | ANPR performance handoff

**Next owner:** developer with the NVIDIA GTX 1650 laptop

**Integration baseline:** `85565e19b46d59fa0a607cf316686764541d0630` (17 December 2026, Pacific time)

**Goal:** shorten time to the first visible plate and time to finish a video while preserving evidence and recognition quality.

**Start with a short, repeatable benchmark on the GTX laptop.** Run both the UI and backend locally. Compare CPU and CUDA on identical frames before attempting a network deployment. The integrated CPU workflow exists. GPU acceleration, batch OCR, early publication and the other speed changes below are proposed work. No GTX measurements exist yet.

## 1. What you inherit

Read [project instructions](AGENTS.md), the latest [development log entries](DEVELOPMENT_LOG.md), the [original integration handoff](ANPR_INTEGRATION_HANDOFF.md) and [backend runbook](AI%20Model/backend/README.md). The earlier handoff describes four proposed milestones. All four landed in `85565e1`. Use the current code and tests as the implementation baseline. Before edits run `git status --short`, inspect overlapping changes and preserve local work. Record each change, checks and blockers in the shared log.

| Capability | Existing behavior to preserve |
|---|---|
| Saved scan | FastAPI reads video 2 in `AI Model/frame_plates.db` read-only, serves original 4K footage with range requests and 644 archived JPEGs. No verified camera or start time. Excluded from real journeys. |
| Demo and image scanner | Offline annotated replay uses `src/data/traffic.*`. Image service uses port 8000. Keep both separate from uploaded jobs and preserve source switching. |
| Upload | Preview stays local until Start analysis. H.264 MP4, up to 512 MiB and 4K. One background worker, one cached detector/OCR pair, all frames at stride 1, optional SAHI and enhancement. No tracking. Cancel, refresh and reopen through Analysis history. |
| Evidence | Per-job files and SQLite transactions include empty-frame progress, original crops, pixel boxes, detector score, raw OCR, corrected text, nullable OCR score and format flag. Preserve unreadable boxes and original timestamps. |
| Sightings | Exact format-valid strings within one job/camera, spatial checks and a default 0.5 s consecutive gap. Count distinct frames. Snapshot camera clock correction, store UTC, display IST. Human review is required. Only the active completed run per recording contributes approved sightings. |
| Trajectory | Separate Demo and Real modes, partial/exact/wildcard/similar search, date/time and camera filters, playback, return visits and source links. Never substitute sample data for an empty API. Similar strings remain separate. |

**Scope:** retain YOLO, RT640, RT960, Awiros, optional SAHI, original evidence and the CLI. Do not add tracking, silently skip frames, auto-approve readings, overwrite fixtures or retrain models during this optimization. The class named `YoloPlateTracker` exposes `detect()`. Continue using that method, never `track()`, for this workflow.

### Code map

| Files | Inspect here |
|---|---|
| [jobs.py](AI%20Model/backend/jobs.py) | Presets, CPU selection, model cache, worker, upload checks, SQLite, completion, cancellation and cursor pagination |
| [pipeline.py](AI%20Model/pipeline.py) and [process_video.py](AI%20Model/process_video.py) | Shared CLI/API inference loop, original-resolution padding, presentation times, frame callback |
| [detector.py](AI%20Model/detector.py), [rtdetr_detector.py](AI%20Model/rtdetr_detector.py), [sliced_detector.py](AI%20Model/sliced_detector.py) | Detector wrappers, resize, thresholds, tile mapping, merge |
| [awiros_ocr.py](AI%20Model/awiros_ocr.py), [ocr_engine.py](AI%20Model/ocr_engine.py), [plate_utils.py](AI%20Model/plate_utils.py) | Awiros tensor preparation, conditional retry helper, correction and format rules |
| [main.py](AI%20Model/backend/main.py), [sightings.py](AI%20Model/backend/sightings.py), [search.py](AI%20Model/backend/search.py) | Loopback access, saved scan, migrations, cameras, review and authorized search scope |
| [videoApi.ts](src/services/videoApi.ts), [videoAnalysis.ts](src/services/videoAnalysis.ts) | Cursor polling, abort/cleanup, detection type and stable-ID merging |
| [ScannerWorkspace.tsx](src/views/ScannerWorkspace.tsx), [VideoAnalysis.tsx](src/views/VideoAnalysis.tsx) | Upload controls, status, playback clock, overlays, inspector, sidebar, export |
| [ReviewVisits.tsx](src/views/ReviewVisits.tsx), [RealTrajectory.tsx](src/views/RealTrajectory.tsx), [App.tsx](src/App.tsx) | Approval and two-way navigation. Also check CameraSetup, TrajectoryFilters, LeafletMap and trajectoryApi. |

## 2. What was measured

Keep these datasets separate. The slow upload is different from the bundled replay.

### A. Slow user upload on the original laptop

The user saw about four processed frames after five minutes. The subsequent live audit sampled the first **seven committed frames** of a 1,765-frame, 30 FPS, 3840 × 2160 MP4 (58.83 s). RT640 ran at 0.105 with SAHI and enhancement enabled. CPU only, i7-6820HQ, four cores/eight logical processors, about 8 GB RAM with roughly 1 GB available, AMD R7 M370 and Intel HD 530. One worker thread accounted for nearly all CPU time. This launch used `OMP_NUM_THREADS=1`. PyTorch also caps its own threads in `engine()`.

- Candidates per frame were 12, 20, 18, 18, 14, 13 and 16. Total 111, median box 49 × 24 px. 28 were under 32 px wide or 16 px high. Maximum OCR confidence was 55.8%. Zero passed format validation.
- Median interval between JPEG writes within a frame was 6.01 s over 104 intervals. Mean completion interval after the first frame was 109.25 s, about 0.009 FPS. Extrapolation at unchanged density gives roughly 53 hours. This sample covers only 0.2 s of footage. It cannot predict the whole clip reliably.
- Per-crop work is the leading suspect. File intervals include enhancement, recognition, conversion and writing. The gap across frames also includes the first crop of the new frame. Do not cite these as direct model timings or a measured OCR percentage.
- API calls sampled through FastAPI and Vite took under 60 ms. Polling runs about every 1.2 s. SQLite had 111 rows but the API exposed 95. The last 16 were waiting on the next frame's timestamp. Fix the publication policy before considering WebSockets.
- At that time D had only about 77 MiB free. NTFS allocation at the sampled density projected about 111 MiB for crops alone. **Recheck free space.** At handoff D had about 8.2 GiB and C about 3.2 GiB free. Neither observation describes the GTX laptop.

| RT640 cutoff applied to the 111 saved scores | .105 | .12 | .13 | .14 | .15 | .175 | .18 |
|---|---:|---:|---:|---:|---:|---:|---:|
| Boxes retained | 111 | 58 | 38 | 24 | 16 | 1 | 0 |

These are post-hoc counts, not a detector rerun. Raising the threshold to .15 would remove 95 candidates from this sample. Their true labels are unknown. Test prioritization before exclusion.

### B. Saved fixture and research

- Original `traffic.mp4` has 606 frames, 30 FPS, 20.2 s. 443 frames have boxes. SQLite has 644 rows, 490 distinct strings, 217 raw format matches, 230 after correction, 414 remaining, 117 distinct valid strings. Historical model provenance is insufficient to attribute these to RT960.
- Exact valid text and time gaps alone yielded 119 groups, 23 with at least two distinct frames and 10 with at least three. Frame 553 contains overlapping same-text boxes. Grouped strings, sightings and vehicles are different counts.
- Prior validation on 425 annotated plates at IoU .50 reported YOLO 173 matches/32 false positives, RT640 167/10, RT960 176/27, RT960 + SAHI 174/122. The RT960 traffic experiment yielded 602 full-frame vs 1,379 sliced boxes. That clip was unlabeled. The RT960 results do not establish the RT640 trade-off.
- RT960 found only 6 of 190 plates under 5% image width. At frame 340, a rickshaw candidate rose from .077 to .113 with slicing. Keep targeted recovery available and measure small-plate recall.
- On 60 sampled crops, original, always-enhanced and conditional retry produced 24, 20 and 26 format matches. Retry requested 43 second reads. No verified transcripts were supplied. Compare true character accuracy, exact matches and latency before changing defaults.

### C. Integration checks already passed

75 Python tests, dependency check, production build and Git whitespace checks passed. The repository-wide type check still had 35 pre-existing errors in CityMap, localAnpr, Alerts and Scanner. Chrome checked saved overlays at frames 2, 340 and 605, upload cancellation, repeated filename, reopening after refresh and synthetic A → B → A navigation. External map tiles and genuine synchronized cross-camera footage were not validated.

The CPU smoke clip sampled original frames 102, 340 and 553. Both SAHI modes returned crops and text for every box. These are **box counts**, not FPS or accuracy.

| Preset | Model input | Threshold | SAHI off | SAHI on |
|---|---:|---:|---:|---:|
| YOLO | 1280 | .15 | 7 | 8 |
| RT640 | 640 | .105 | 14 | 17 |
| RT960 | 960 | .10 | 7 | 8 |

## 3. Reproduce the baseline before tuning

From a fresh Windows checkout with Git LFS, Python 3.12 and the repo Node toolchain, follow the original handoff's hash and extraction table. Use the newer backend dependency files for this revision. Do not overwrite existing environments, weights or job history.

```powershell
git status --short
git log -1 --oneline
git lfs pull
git submodule update --init -- "AI Model/PaddleOCR"
git submodule status
Get-PSDrive -PSProvider FileSystem
npm ci
Set-Location "AI Model"
py -3.12 -m venv .venv
$py = ".\.venv\Scripts\python.exe"
& $py -m pip install -r backend/inference.txt
& $py -m pip check
```

- Check the PaddleOCR gitlink at `dab3fe35379033fdcb2d0e9572fac0b36c9a9ebf`. The local ppocr source tree is needed even with the Python package installed.
- Verify `best.pt`, `models/model.safetensors`, `models/en_dict.txt` and original `traffic.mp4`. Extract `frame_plates_crops.zip` to `output/frame_crops`. Extract the two RT archives into `output/rtdetrv2_s_plates` and `output/rtdetrv2_s_960`. Each RT folder should contain both configuration files and the weights directly. Set `ANPR_MODELS` to their parent for a custom location.
- The first developer used Python 3.12.14 under `%LOCALAPPDATA%\MargDrashti\py312` and RT exports under `%LOCALAPPDATA%\MargDrashti\models`. These directories are local. The slow upload and its database are not part of a fresh checkout. Use an authorized representative clip if unavailable.
- `backend/requirements.txt` covers the saved viewer. [inference.txt](AI%20Model/backend/inference.txt) adds the tested CPU dependencies. Preserve that environment when testing CUDA.
- The original three-frame smoke file lives in ignored output. To reproduce it with FFmpeg on a fresh machine, run the following from `AI Model`. Use a fresh destination if the file exists.

```powershell
ffmpeg -n -i traffic.mp4 -vf "select=eq(n\,102)+eq(n\,340)+eq(n\,553),setpts=N/(30*TB)" -frames:v 3 -c:v libx264 -crf 15 -pix_fmt yuv420p -an output/check-3frames.mp4
& $py -B -m unittest discover -s . -p "test_*.py"
& $py -B -m backend.smoke output/check-3frames.mp4
& $py -B -m uvicorn backend.main:app --host 127.0.0.1 --port 8001
```

The smoke harness runs all six combinations in a disposable database and expects under 200 detections per run. For longer benchmarks use dedicated job storage. Start Vite from a separate root terminal with `npm run dev -- --host 127.0.0.1` if it is not already running. Open [the app](http://127.0.0.1:8443/) and check [model availability](http://127.0.0.1:8001/api/anpr/models). The current health response reports CPU and checks dependencies. It does not prove GPU execution.

## 4. Optimization plan in recommended order

P0 covers setup, measurement and the two largest latency problems. P1 covers work reduction and deployment. P2 is conditional on measured need. Work in small changes. Repeat the same test after each and record regressions as well as wins.

### 1. P0 | Secure storage headroom

Check the actual output volume, temporary upload directory, expected source size, projected crop allocation, SQLite/WAL growth and repeat runs. Reserve margin for failures. The current upload check only budgets the file plus 64 MiB. Warn or reject before running out of space. Choose a private directory outside the web root on a volume with room. Set `$env:ANPR_OUTPUT = "C:\MargDrashti\output"` only if that drive is appropriate, before launching the API. This switches history. To migrate, finish active jobs, stop the writer, back up the database consistently and copy its matching jobs tree. Verify history, videos and crops before retiring anything. Keep recordings, crops, databases and credentials out of Git.

### 2. P0 | Prepare the GTX 1650 laptop

- Start on AC power with both servers on this laptop. Check driver, VRAM, RAM, thermals and power profile. Do not assume 4 GB is available. Record `nvidia-smi` before and during tests.
- Create a separate GPU environment. Choose a [CUDA-enabled PyTorch and Torchvision pair](https://pytorch.org/get-started/locally/) supporting the installed driver and GTX 1650 architecture (SM 7.5). Adapt the CPU pins in a **separate** requirements file. Do not blindly reinstall the CPU file over GPU packages.
- In the GPU interpreter check `torch.cuda.is_available()`, `torch.cuda.get_device_name(0)`, `torch.cuda.get_device_capability(0)` and `torch.cuda.get_arch_list()`. Run a tensor operation and a real detector forward pass. Verify the model and input device, memory use and output. Package import alone is insufficient.
- Change explicit CPU choices in `jobs.engine` and health reporting. Provide independent detector and OCR device settings, explicit CPU fallback and a visible fallback reason. Include device and model version in cached engine identity and job metadata. Load one detector at a time. Preserve a CPU-only installation path.

### 3. P0 | Instrument before optimizing

Use monotonic clocks and synchronize CUDA around timed inference boundaries in profiling runs. Record cold model load separately from warmed-up runs. Measure decode, preprocessing, full detector, tile passes, merge, crop extraction, enhancement, OCR preprocessing/inference/decoding, JPEG writes, database commit, queue wait, API availability and browser render. Use job/frame/detection IDs for correlation. Do not subtract clocks from different machines without synchronization.

Collect first visible box, first recognized text, total wall time, frames/s, OCR crops/s, median and p95 stage latency, candidate counts, queue depth, peak RAM/VRAM, GPU utilization, disk growth and errors. Report FPS using processed frames and wall time. Show sampled coverage separately. Add a developer panel with actual devices, pending OCR, progress and ETA once stable. On CPU compare 1, 2 and 4 threads, respecting Torch, Paddle and OpenMP settings. Avoid multiplying thread pools.

### 4. P0 | Establish an unsliced detector baseline

Start with YOLO 1280/.15, SAHI off, enhancement off and stride 1. Compare RT640/.105 and RT960/.10 using their native preset sizes on the same frames. Repeat on CPU and CUDA. Time detection alone and end-to-end with OCR. Then vary one option at a time. Use sparse and crowded scenes, motorcycles, two-row plates, blur, low light and distant plates. The three-frame clip is a smoke test. Run representative longer clips with warm-up and repeat runs before selecting a winner.

### 5. P0 | Verify Awiros independently

Awiros uses PaddlePaddle, separate from the PyTorch detector. The GTX 1650 is at the compatibility boundary for current [Paddle Windows builds](https://www.paddlepaddle.org.cn/documentation/docs/en/install/pip/windows-pip_en.html). Verify the exact release, OS, CUDA, cuDNN and architecture support. Use a compatible GPU package in place of the CPU Paddle distribution. Check `paddle.is_compiled_with_cuda()`, `paddle.get_device()` and real crop predictions. The wrapper accepts `device="gpu"` and may fall back. Check actual placement and memory with both frameworks resident. If unsupported, keep GPU detection plus CPU OCR, measure that combination, then evaluate Awiros ONNX export with CUDA. Do not silently replace the recognizer.

### 6. P0 | Publish boxes before recognition completes

Two gates currently add delay. The frame callback follows all OCR work, and `jobs.detections` joins the next frame's time before returning a box.

1. Publish a stable job/frame/index ID and box as soon as committed. Attach the original crop when ready. Distinguish pending, recognized, unreadable, deferred and failed states.
2. Supply a provisional end time using one nominal frame interval. Replace it with the next decoded presentation timestamp. Preserve variable-frame-rate alignment, including the final frame.
3. **Do not update only an already-consumed row.** The existing cursor advances by observation sequence. Add a monotonic change sequence or append-only update feed for OCR and timing revisions. Commit events atomically. Upsert by stable ID in React, ignore stale revisions and abort old subscriptions.
4. Report decoded frames, detected frames, candidates, pending and completed OCR separately. Only finish after queues drain and writes commit. Keep provisional readings out of approvals. Retain 1.2 s polling initially. Revisit SSE or WebSockets only if measured transport latency warrants it.

Test by slowing OCR deliberately. The first box must appear before OCR and before the next frame completes. Later updates must change the same row without duplicating counts. Verify refresh, last-frame delivery, cancellation and source changes.

### 7. P0 | Batch Awiros OCR

Current `read()` creates a batch of one. Add an ordered batch interface using existing BGR preprocessing, 3 × 48 × 320 inputs and the same CTC decoder. Stack tensors, retain detection IDs and decode every item. Test 1, 2, 4 and 8 crops, then 16 only with headroom. Flush on size, a short measured latency deadline, end of clip or controlled cancellation. Handle malformed crops, empty text and partial batches. Fall back to smaller batches on OOM. Compare text and confidence to single-crop output and check the last crop is never stranded.

### 8. P1 | Prioritize crop quality and selective enhancement

Measure dimensions, blur, contrast, clipping, character visibility, aspect ratio and one/two-row layout. Route good crops immediately, uncertain ones through measured retries and poor crops to a lower-priority or manual review path. Preserve every original box and crop. Test original-only, always enhanced and original-first conditional retry. Frame mode currently enhances directly. The retry helper in `ocr_engine.py` can be evaluated independently without enabling the tracked branch. Preserve raw alternatives and review disagreements. Avoid hard size cutoffs without representative labels.

### 9. P1 | Decouple the stages

Use bounded queues from decode → detection → crop preparation → OCR → incremental persistence. Keep one GPU scheduler initially and overlap CPU tasks where measured. Avoid multiple model copies, unbounded 4K buffers or a second inference loop. Apply backpressure. Preserve ordering, errors, partial results, empty-frame progress and cooperative cancellation. Load-test a dense clip and verify peak memory levels off and a cancelled run cannot replace the last completed run.

### 10. P1 | Calibrate confidence by detector

Separate admission to detection from priority for OCR. For RT640 experiment with ≥.15 priority, .12–.15 quality review and .105–.12 lower priority. These bands are illustrative only. Evaluate per-detector precision, recall, tiny-plate recall, exact OCR matches, false reads on non-plates and latency. Check false negatives manually. Never infer correctness from confidence or format alone.

### 11. P1 | Introduce selective SAHI

Keep full slicing available for research. The current full pass plus four overlapping tiles means 8,825 detector passes for 1,765 frames versus 1,765 unsliced. Test camera-specific distant-road regions, uncertain candidates and manual selection. Include a rescue path for plates missed entirely by the full detector. Remap boxes to original pixels, merge duplicates, inspect tile edges and crop completeness. Measure unique correct recoveries, extra false positives, OCR calls and runtime.

### 12. P1 | Optimize decode and frame coverage

Keep native footage for evidence. Reduce redundant conversions, copies and resizes. Let the model preprocess once and map boxes back to source pixels. Test hardware decode only after measuring decode cost. Verify rotation, scaling, variable timestamps and overlays at the start, middle and end. Keep every frame by default. Only offer sampling as an explicit future choice with a coverage warning. At 30 FPS, strides 1/2/3/5/10 give 1,765/883/589/353/177 analysed frames for this upload. Test short appearances before accepting any trade-off.

### 13. P1 | Connect two laptops only after local acceptance

The GTX machine should own the worker, models, job database, uploads and evidence. The original laptop can serve React, filters and maps. Transfer a video once and fetch incremental events, crops and range requests. Current FastAPI and Vite deliberately restrict access to loopback. Prefer an authenticated encrypted tunnel with a local endpoint. For a shared deployment add authentication, per-job authorization, restricted origins, firewall controls, retention and encrypted transport. Do not simply expose port 8001 or disable the access checks. Verify unauthorized requests fail, reconnect resumes by cursor and network overhead is measured separately.

### 14. P2 | Evaluate optimized runtimes

Keep CUDA FP32 as the comparison baseline. Test ONNX Runtime CUDA or TensorRT only for supported exports and hardware. Compare FP16 with FP32 on this specific GTX laptop. Check provider placement, unsupported operators, dynamic batch shapes, preprocessing, confidence drift and output parity. Consider INT8 only with representative calibration data. Evaluate OpenVINO separately on the Intel fallback. Defer pruning, distillation and retraining until the measured remaining bottleneck justifies them.

### 15. P2 | Expose measured presets

| Preset | Starting experiment |
|---|---|
| Fast | YOLO, SAHI off, batch OCR, quality priority. Optional sampling only after explicit approval. |
| Balanced | Best validated detector, stride 1, selective recovery, conditional enhancement if beneficial. |
| Research | All models, adjustable score, SAHI off/selective/manual/full, detailed timings and preserved evidence. |

Display actual devices and effective job settings. Keep presets configurable and maintain the image scanner and replay. No automatic tracking in any mode.

## 5. Acceptance, team split and rollback

**GTX owner:** environment, hardware verification, profiling, model and batch experiments. **Frontend/backend owner:** cursor updates, UI states, bounded queues, storage, authentication and cross-device tests. **Together:** select representative clips, annotate verified plate text and locations, agree on quality limits, review regressions and choose defaults.

Record one row per run. Keep evidence private. Compare identical frames, use at least three warmed repeats when practical and report cold-start time separately.

```text
commit | clip hash | device/driver | packages | model/hash | input size | threshold
SAHI | enhancement | stride | threads | batch | frames | boxes | OCR attempts
first box ms | first text ms | total seconds | processed FPS | peak RAM/VRAM
detector p50/p95 | OCR p50/p95 | commit-to-display p95 | queue peak | disk growth
precision/recall at IoU .50 | small-plate recall | exact OCR / labeled plates
false reads | missed brief appearances | errors | decision | rollback settings
```

**Planning targets only.** For 1,765 frames, 1 FPS takes 29m 25s, 3 FPS 9m 48s, 5 FPS 5m 53s, 10 FPS 2m 57s, 15 FPS 1m 58s and 30 FPS about 59s. Investigate 1–3 FPS first, then 3–5 and 5–10. Treat 15+ and 30 FPS as stretch goals. No GTX throughput or accuracy is guaranteed.

For every milestone run the relevant Python tests, the smoke matrix where applicable, `npm run build`, `npx tsc --noEmit`, `git diff --check` and browser checks. Verify original crop alignment, search, CSV, Grouped/Review/Raw counts, saved/demo/upload isolation, refresh, repeated filenames, cancellation and two runs of one recording. Recheck A → B → A, IST midnight, missing metadata, same-event filters, single-frame review, exact vs similar and return to evidence. Validate genuine travel only with known, synchronized camera footage.

Keep changes reversible through configuration. Back up job data before schema changes, test migration on a copy and restore compatible code and data together if needed. Reject a speed win that loses evidence or exceeds the team's agreed quality limits. Log baselines, configuration, results, unresolved risks and the next decision in DEVELOPMENT_LOG.md. Never commit footage, transcripts, credentials, virtual environments or generated databases.

## 6. Copy-ready AI prompt for the next developer

Paste the following into the AI coding assistant with the repository open on the GTX laptop.

```text
I am taking over Marg-Drashti ANPR performance optimization. Start with an assessment only. Do not install packages, edit files, stop jobs, upload footage, change network settings or start heavy benchmarks in this first response.

Read AGENTS.md and the newest DEVELOPMENT_LOG.md entries first. Read ANPR_PERFORMANCE_HANDOFF.md completely, then ANPR_INTEGRATION_HANDOFF.md and AI Model/backend/README.md. Check git status --short and the current commit against integration baseline 85565e1. Inspect actual code and flag any drift. Preserve contributors' work.

Explain the existing scanner, job worker, three detector presets, optional SAHI, Awiros, sightings and Real trajectory flow. Separate measured facts, estimates and proposals. The slow RT640 + SAHI upload produced 111 candidates in seven frames. Six seconds was the median gap between crop writes, not a direct OCR benchmark. The API waited one additional frame. The archived 644-row scan and three-frame smoke test are different datasets.

Assess this laptop's GPU, driver, VRAM, RAM, storage, dependencies and model availability using read-only checks. Verify PyTorch and Paddle support separately for GTX 1650 SM 7.5. Never assume CUDA detection means CUDA OCR. If a check is unavailable, say what remains unknown.

Give me the prioritized first benchmark plan, exact commands suitable for this machine, expected outputs, risks, quality metrics and rollback strategy. Start with a reproducible CPU baseline and local GPU detection without SAHI, then evaluate Awiros, early result publication and OCR batching. Reference the files and functions to change. Wait for authorization before implementation.

When authorized, follow the numbered milestones in the performance handoff. Keep all three detectors, optional SAHI, Awiros, frame-by-frame default, original evidence, demo replay, image scanner, review and trajectory navigation. No object tracking. Keep local access restrictions intact. Validate each change, report actual timings and accuracy separately, and update DEVELOPMENT_LOG.md with results and blockers. Do not invent performance numbers or substitute mock results for real data.
```
