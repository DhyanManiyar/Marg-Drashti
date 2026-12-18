# Marg Drashti development log

Read this log before working on the project. It records changes and findings that another contributor may need to build on. Entries are chronological, with the newest at the bottom. See [PROJECT_INDEX.md](PROJECT_INDEX.md) for the architecture and [SIH_26127_ANALYSIS.md](SIH_26127_ANALYSIS.md) for the hackathon requirements and engineering gaps.

## Contributor workflow

1. Before editing, read the latest entries here and run `git status --short`. Check relevant history and diffs for files you plan to touch. If log and code disagree, verify the current behavior in the source and record the discrepancy if it affects your work.
2. Preserve unrelated changes. If overlapping edits cannot be reconciled safely, flag the affected paths and continue with independent work where possible.
3. Before handoff, reread the log to pick up entries added during your work. Append your entry below the existing entries and include it with your change. If a merge produces a log conflict, keep both contributors’ entries.
4. Keep entries specific. Include command outcomes and unverified behavior. Call out API, schema, configuration, setup or migration changes when relevant. Include a PR, issue or commit reference if available. Keep credentials and sensitive records out of the log.

```markdown
### YYYY-MM-DD | Contributor | Task title

- **Purpose** — What the work was intended to accomplish.
- **Changes** — Repository-relative paths and what changed in each relevant area.
- **Verification** — Checks run, results, and anything you could not verify.
- **Handoff** — Remaining work, blockers, compatibility or setup notes, and links where available.
```

## Entries

### 2026-12-08 | Codex | Indexed the project and assessed SIH 26127 coverage

- **Purpose** — Give Team Vyuh a source-backed map of the checkout and assess implementation against the four BEL deliverables.
- **Changes** — Added [PROJECT_INDEX.md](PROJECT_INDEX.md) and [SIH_26127_ANALYSIS.md](SIH_26127_ANALYSIS.md). Mapped the React screens, OCR paths and Supabase contracts. Documented the simulated data paths and proposed a multi-camera replay for the demo.
- **Verification** — `npm run build` passed. `npm exec --offline -- tsc --noEmit` failed in the scanner, Tesseract adapter, legacy map and Alerts view. Both Python modules passed syntax checks. OCR inference and the deployed Supabase revision could not be verified during the audit.
- **Handoff** — Distinguish model output, manual corrections and simulated reads before using them as evidence. Connect camera observations to trajectory search, analytics and alerts through a shared record.

### 2026-12-08 | Codex | Set up the shared development log

- **Purpose** — Keep developers and coding agents informed across concurrent work and handoffs.
- **Changes** — Added [DEVELOPMENT_LOG.md](DEVELOPMENT_LOG.md) with a workflow, entry template and initial project audit entry. Added the read-before-work and update-before-handoff instructions to [AGENTS.md](AGENTS.md). `CLAUDE.md` already references `AGENTS.md`.
- **Verification** — Checked the Markdown links and reviewed the diff for whitespace errors. Application checks were unnecessary for these documentation edits.
- **Handoff** — Use this log for future changes and investigations with findings the team needs. If multiple branches add entries, preserve them during the merge.

### 2026-12-08 | Codex | Verified SIH audit findings and defined demo acceptance checks

- **Purpose** — Verify the initial project index against the current checkout and turn the gaps against BEL’s requirements into a testable demo plan.
- **Changes** — Updated [PROJECT_INDEX.md](PROJECT_INDEX.md) with exact browser and Edge Function contract differences, and [SIH_26127_ANALYSIS.md](SIH_26127_ANALYSIS.md) with replay event timing, acceptance checks, and the implementation sequence. The submission summary confirms that the demonstrated multi-camera observations are simulated. The checkout has 24 camera fixtures, and scanner results do not feed the fixture-backed trajectory, analytics or alert paths.
- **Verification** — `npm.cmd run build` passed. `node node_modules/typescript/bin/tsc --noEmit` reported existing errors in `CityMap.tsx`, `localAnpr.ts`, `Scanner.tsx` and `Alerts.tsx`. Both Python entry points passed syntax parsing. Live inference, measured OCR accuracy and the hosted Edge Function revision remain unverified.
- **Handoff** — Make scanner results distinguish genuine reads, manual edits and simulations, align the API routes, and connect three to five replay feeds to a shared passage store. The project owner should review the credential rotation finding in the index before using live feeds. This investigation was based on `0d6de95` and introduces no API, schema, dependency or setup changes.

### 2026-12-08 | Codex | Audited the offline video ANPR model folder

- **Purpose** — Understand the new model artifacts, video processing and search pipeline, and assess how they can support the SIH demo.
- **Changes** — Added [AI_MODEL_ANALYSIS.md](AI_MODEL_ANALYSIS.md) and updated [PROJECT_INDEX.md](PROJECT_INDEX.md). Recorded checkpoint roles and metadata, SQLite coverage, inference behavior, runtime setup and integration gaps. Model files, existing output and staged assets were left as provided.
- **Verification** — All 54 existing tests passed with bundled Python 3.12 and the copied site-packages. Real CPU smoke checks verified YOLO and Awiros. One replay slice stored two timestamped sightings, and a separate lower-resolution sample returned zero tracks. Both shipped SQLite databases passed read-only integrity checks. No labeled accuracy benchmark or synchronized multi-camera run was available.
- **Handoff** — Confirm the canonical checkpoint and its training/evaluation provenance. Confirm whether sample clips are time-aligned across cameras and whether labels exist. Before committing the import, review the staged environment, nested PaddleOCR Git link, and traffic evidence artifacts.

### 2026-12-08 | Codex | Improved low-contrast plate crops before OCR

- **Purpose** — Make weak plate strokes easier to read in the offline ANPR pipeline. The project owner confirmed `best.pt` as the baseline and that the four traffic clips are independent test inputs.
- **Changes** — `AI Model/ocr_engine.py` applies luminance-only adaptive contrast and mild sharpening on an OCR retry. The original crop is read first. Uncertain results and very low-contrast crops can retry, with confidence and plate-format checks before substitution. `AI Model/pipeline.py` keeps one vote per frame and stores the original proof crop. `AI Model/process_video.py` exposes `--no-crop-enhancement` for comparisons. Updated the model README and added focused regression tests.
- **Verification** — All 62 Python tests passed. The final Awiros path improved exact matches on 24 labeled synthetic stress crops from 22/24 to 24/24, recovering two low-light cases. A separate replay of recorded model outputs through the final selection logic found zero text changes across 21 unlabeled real crops. Two short `traffic.mp4` slices exercised real `best.pt` and Awiros during development. The results were unchanged, and one slice produced no detected tracks. CLI help lists the opt-out flag. No existing traffic database or crop output was overwritten.
- **Handoff** — Run the same labeled real clips with and without `--no-crop-enhancement`, with separate database and crop output paths. The synthetic results demonstrate low-light recovery. Real footage accuracy and the cost of retries at production volume remain unmeasured.

### 2026-12-12 | Codex | Added frame-by-frame plate detection and OCR

- **Purpose** — Support the current experiment with independent plate detections, crop enhancement, OCR and timestamped storage, without tracking.
- **Changes** — Added `--frame-by-frame` to `AI Model/process_video.py`. `detector.py` uses YOLO prediction directly in this mode. `pipeline.py` enhances each crop before OCR and retains every box even when OCR is empty. `database.py` adds the `frame_detections` table, and `search_plates.py detections` lists rows or filters by plate. The mode defaults to `frame_plates.db`. Updated the model README and added a pipeline regression test.
- **Verification** — All 63 tests passed, including a check that tracking is never called and unreadable boxes are retained. A real CLI smoke test on four frames from `traffic.mp4` saved seven detections and seven OCR outputs with proof crops in a temporary database. The OCR text was unlabelled.
- **Handoff** — Compare enhanced and original runs in separate databases. Reprocessing a video replaces its existing rows within the chosen database. A plate appearing in multiple frames produces multiple rows.

### 2026-12-14 | Codex | Ignored ANPR output and test footage

- **Purpose** — Keep generated ANPR output and local traffic test clips out of future additions to Git.
- **Changes** — Added path-specific rules for `AI Model/output/` and `AI Model/traffic*.mp4` to `.gitignore`.
- **Verification** — Checked the rules against all four test clips and an example output path. The media paths already appear in commits ahead of `origin/main`.
- **Handoff** — If the push rejection comes from those committed video objects, rebuild the two local commits without the media before pushing. Keep the local files for testing.

### 2026-12-14 | Codex | Ignored the local ANPR virtual environment

- **Purpose** — Address the GitHub push rejection caused by oversized Python binaries.
- **Changes** — Added `AI Model/.venv/` to `.gitignore`.
- **Verification** — Git listed 50,704 tracked paths under the virtual environment. GitHub named two of its binaries in the rejection.
- **Handoff** — Exclude the virtual environment, generated output and test clips from the commits being published. Keep the local environment for running the model.

### 2026-12-14 | Codex | Combined local YOLO plate datasets

- **Purpose** — Combine license-plate-dataset and Roboflow v2–v4 without counting the same frame repeatedly.
- **Changes** — Added `/Dataset/` to `.gitignore`. Run `AI Model/merge_datasets.py` with the model environment to rebuild from the four original folders after moving any existing `Dataset/combined` aside. It writes class 0 as license_plate, data.yaml, manifest.csv and SOURCES.txt. It groups recognizable video sequences before splitting 80/10/10 and keeps the last source in sorted traversal for overlapping single-box alternatives.
- **Verification** — Git ignores both inputs and outputs. All 8,647 pairs yielded 4,459 distinct decoded images and 5,496 boxes. All v2/v3 samples recur in v4. Ultralytics resolved the YAML and checks confirmed matching image and label stems, valid bounds and no shared pixel hashes or identified sequences across train (3,567), val (446) and test (446).
- **Handoff** — Review 339 empty labels and 45 conflicting pairs (IoU at least 0.5, flagged in the manifest). Three boxes were clipped for rounding. Unidentified near-duplicates may remain. Confirm the first dataset's license before redistribution. No training was run.

### 2026-12-14 | Codex | Compared frame-by-frame SAHI and normal plate detection

- **Purpose** — Measure how slicing affects detections and CPU time on traffic.mp4 without tracking.
- **Changes** — In `AI Model/`, added `sliced_detector.py`, `compare_sahi.py`, `sahi_report.py` and `test_sahi.py`. Installed and pinned SAHI 0.12.8 in the virtual environment and requirements.txt. The process_video.py flag `--sahi` requires `--frame-by-frame`. Four overlapping slices supplement full-frame prediction with IoS suppression at 0.5. README.md covers usage and a proposed RT-DETRv2 migration.
- **Verification** — 68 tests passed. All 606 frames of traffic.mp4 ran through best.pt at 1280 and 0.15. Normal yielded 1,005 boxes across 496 frames (92.49 s), SAHI 1,472 across 593 (444.70 s including the reused full pass). Timings exclude decoding, OCR and rendering and include some concurrent testing. Verified 606 frames and final frame playback in `output/sahi_comparison/comparison.mp4`. A separate three-frame Awiros smoke test stored six detections with text.
- **Handoff** — Review `output/sahi_comparison/sahi_only.jpg`, frames.csv, frames.jsonl and summary.json. Frames 158 and 438 show non-plate text. Label representative frames before claiming recall gains. RT-DETRv2 remains a proposal. The existing untracked root Dataset.zip is outside the Dataset/ ignore rule.

### 2026-12-14 | Codex | Added COCO export and optional RT-DETRv2-S

- **Purpose** — Keep YOLO26n as the default and prepare a separate small transformer model for comparison.
- **Changes** — Added /Dataset.zip to .gitignore. The merged data now lives directly in Dataset/. Under AI Model, convert_coco.py --zip generated three annotations/instances_*.json files and plates_coco.zip in Dataset/. Added test_convert_coco.py, train_rtdetrv2_s.ipynb and rtdetr_detector.py. Updated process_video.py, compare_sahi.py and README.md for optional frame-only inference with --detector rtdetrv2-s. Installed Transformers 4.57.3 in the venv. The original archive, labels and best.pt remain intact.
- **Verification** — All 70 tests passed. Checked ZIP CRCs and loaded all splits with pycocotools. Verified 4,459 image dimensions and round-tripped 5,496 boxes within 1e-8 normalized error, retaining 339 empty images. A small CPU test with random weights ran training, COCO evaluation, checkpoint save and adapter reload. Loaded best.pt and the Transformers detector class in the same environment.
- **Handoff** — Run the notebook with plates_coco.zip in a GPU runtime. Five epochs are an initial trial. Pretrained GPU training and comparative accuracy have not been tested. Use separate database and crop paths per model.

### 2026-12-15 | Codex | Verified the downloaded RT-DETRv2-S checkpoint

- **Purpose** — Test the Colab model alongside best.pt without tracking, OCR or slicing.
- **Changes** — Verified ZIP integrity and extracted AI Model/rtdetrv2_s_plates.zip to AI Model/output/rtdetrv2_s_plates/. Saved paired predictions, validation sweep and comparison.mp4 under AI Model/output/paired_640/. No checkpoint or detector code was replaced.
- **Verification** — At 640 on 446 validation images with 425 boxes, greedy one-to-one IoU >= 0.5 matching and the best F1 thresholds tried gave YOLO26n 170 TP and 4 FP at 0.25, RT-DETRv2-S 167 TP and 10 FP at 0.105. RT-DETRv2-S returned no boxes at 0.25. The 277-image video subset accounted for 256 labels, of which YOLO matched 2 and RT-DETR matched 5. Verified all 606 frames and last-frame decoding of the comparison. At the selected thresholds traffic.mp4 yielded 117 YOLO and 3,833 RT-DETR boxes. The overlapping CPU runs are unsuitable for timing comparisons.
- **Handoff** — These are validation-tuned thresholds. Review traffic false positives and small plates before choosing a model. Test split untouched. The original ZIP remains untracked outside output/.

### 2026-12-16 | Codex | Prepared 960-pixel RT-DETRv2-S training and checked YOLO settings

- **Purpose** — Improve small-plate experiments while preserving the five-epoch baseline and explain the standalone YOLO count.
- **Changes** — Added AI Model/train_rtdetrv2_s_960.ipynb. Read My Drive/MargDrashti/plates_coco.zip, start from PekingU weights and train up to 50 epochs with patience 10, differential learning rates, warm-up, cosine decay, AMP, accumulation, CCTV augmentation and optional crop training. Resume by run name. Save best ZIP, latest optimizer checkpoint, CSV and plots in Drive. Final test is opt-in.
- **Verification** — Reduced CPU test with random weights trained, resumed, saved and reloaded the best ZIP and evaluated a validation subset. Checked box bounds on 200 augmentation trials. Cached traffic.mp4 predictions gave 117/259 YOLO boxes at 640 and 571/1,005 at 1280 for thresholds 0.25/0.15 respectively. Verified 606 frames and last-frame decoding of output/paired_640/standalone_vs_rt.mp4 with YOLO 1280/0.15 and RT 640/0.105.
- **Handoff** — GPU training, AMP and Drive persistence require Colab verification. Use a new RUN for changed training settings. The new video compares operating settings, not matched-resolution accuracy.

### 2026-12-15 | Codex | Compared plate image enhancement methods for OCR

- **Purpose** — Help Team Vyuh choose an enhancement approach after the reported RT-DETRv2 detection improvement and isolate missed boxes from unreadable crops.
- **Changes** — Added a source-backed comparison and paired evaluation plan to [AI_MODEL_ANALYSIS.md](AI_MODEL_ANALYSIS.md). Prioritized native-resolution crops, best-frame selection, and the existing OpenCV baseline, with targeted specialist experiments for motion blur and tiny plates.
- **Verification** — Read `AI Model/detector.py`, `pipeline.py`, `ocr_engine.py`, and the CLI options. Confirmed the tracked and frame-by-frame enhancement paths differ. Checked published benchmark metric definitions and ran `git diff --check`. No new model, checkpoint or footage benchmark was executed.
- **Handoff** — Confirm the new checkpoint format and compare the same labeled native-resolution crops and passages across variants. Check exact OCR matches and latency with the OCR engine held constant. No API, schema, dependency or setup changes.

### 2026-12-15 | Codex | Reviewed three sample images for Awiros preprocessing

- **Purpose** — Choose an available enhancement method for soft, two-line and heavily pixelated crops.
- **Changes** — Reviewed `AI Model/awiros_ocr.py` and `AI Model/ocr_engine.py`. Recommend testing the existing luminance CLAHE and mild sharpening as a retry, with a separate two-row layout comparison and a better source frame for extreme pixelation. Investigation only.
- **Verification** — Confirmed the adapter resizes inputs to 48 pixels high and checked official NAFNet checkpoint listings and LPDGAN training instructions. Visual assessment only. No OCR accuracy test was run.
- **Handoff** — Compare original and enhanced exact reads with verified labels. No API, schema, dependency or setup changes.

### 2026-12-15 | Codex | Compared enhancement outputs on five plate crops

- **Purpose** — Assess pre-OCR legibility on three user-supplied images.
- **Changes** — Generated comparison sheets outside the repository. Only this log was edited in the project.
- **Verification** — Inspected all five crops at matched scale and after the Awiros 48-pixel resize. NAFNet followed by luminance CLAHE and mild sharpening looked clearest on the motorcycle samples. SwinIR real-SR 4x distorted some strokes. Neither severely pixelated crop was readable.
- **Handoff** — Visual assessment only. Validate whole-plate accuracy with verified transcripts before integration. No API, schema, dependency or setup changes to the project.

### 2026-12-15 | Codex | Compared Awiros OCR on original and enhanced crops

- **Purpose** — Check whether the earlier visual preference survives recognition.
- **Changes** — Ran the existing `AI Model/awiros_ocr.py` CPU adapter on five crops in five variants. Saved the report and raw results outside the repository. Only this log changed in the project.
- **Verification** — All 25 reads completed with zero adapter errors. The report contains 25 embedded crops. NAFNet plus CLAHE and sharpening had the highest mean confidence (61.22% versus 60.37% original). The two pixelated plates produced only fragments below 20%. All enhanced green-plate reads agreed, but the original produced a different string with higher confidence.
- **Handoff** — No verified transcripts for accuracy scoring. Test two-row handling and exact matches before choosing a default. Used an isolated PaddlePaddle 3.3.1 runtime and the referenced PaddleOCR revision dab3fe35. No project API, dependency, schema or setup changes.

### 2026-12-15 | Codex | Synced SAHI and RT-DETRv2-S while preserving local OCR research

- **Purpose** — Integrate the other developer’s changes and preserve both sets of handoff notes.
- **Changes** — Fast-forwarded main from bdab7a9 to a1fefc6. Retained the five incoming log entries and appended all four local OCR entries in their original order.
- **Verification** — Verified the merged log against the incoming text and local backup, checked the new model archive against its LFS SHA-256, and confirmed zero divergence from origin/main. Local analysis and untracked file hashes matched their backups.
- **Handoff** — The incoming requirements include sahi==0.12.8 for sliced detection. Dependency installation and model execution were outside this sync. Low space on D required a separate LFS cache and backup on C for this pull.

### 2026-12-15 | Codex | Reviewed SAHI and RT-DETRv2-S integration before Awiros

- **Purpose** — Identify the common enhancement step after a1fefc6 and check what the existing OCR selection rules would accept.
- **Changes** — Investigation only. Reviewed detector adapters, training notebooks, comparison scripts and the frame and tracked branches in `AI Model/pipeline.py`. Use native crops after box merging and before Awiros resizing. Frame mode already applies CLAHE and sharpening by default.
- **Verification** — Parsed ten Python modules, checked archive CRC and confirmed a 640-pixel single-class RT-DETRv2 checkpoint. Replayed 25 saved Awiros outputs through `plate_utils.py`. Zero raw strings passed the current formats and one passed after correction. Replaying `ocr_engine.read_plate_crop` with saved scores selected zero of five retries for each of CLAHE and NAFNet plus CLAHE. Original video and validation artifacts were unavailable for a fresh benchmark.
- **Handoff** — Check tile-edge crop completeness, tune thresholds by detector, and test row handling and selective enhancement against annotated transcripts. Keep separate experiment outputs. No runtime, schema or setup changes.

### 2026-12-16 | Codex | Assessed plate quality before OCR

- **Purpose** — Determine how to choose enhancement for the crop paths in `AI Model/pipeline.py` and `AI Model/ocr_engine.py` at a1fefc6. Investigation only, no runtime, API, schema or setup changes.
- **Checks** — Measured grayscale percentile spread, near-white and near-black fractions and Laplacian variance on five saved original crops. Compared with saved Awiros scores. All spreads exceeded 26, including two pixelated crops with confidence under 20%. Their Laplacian variances exceeded the blurred first crop's. The white motorcycle crop had 33.47% near-white pixels with visible strokes.
- **Handoff** — Check character detail and layout before selecting restoration. Calibrate per-row metrics and retry choices on verified transcripts from separate camera sequences. No fresh inference or threshold tuning.

### 2026-12-16 | Codex | Validated RT960 and compared three plate detectors

- **Purpose** — Investigate the 15-epoch run in AI Model/rt960_v1 and compare all three detectors without tracking, OCR or slicing.
- **Changes** — Verified and extracted the best ZIP into AI Model/output/rtdetrv2_s_960. Generated output/three_models/comparison.mp4, report.html, counts.csv, thresholds.csv, metrics.json, plate_matches.csv and raw predictions. No weights or code were replaced. Retained the independent test split.
- **Verification** — Local COCO mAP 0.382486 reproduces epoch 5. Epoch 15 came within 0.0029 percentage points. Small AP peaked at epoch 6 and small AR at 14. On 425 validation plates at IoU 0.5, YOLO 1280/0.15 matched 173 with 32 FP, RT640/0.105 matched 167 with 10 FP, RT960/0.100 matched 176 with 27 FP. RT960 found 6 of 190 plates below 5% image width. Reused frame-aligned earlier YOLO and RT640 video predictions, freshly evaluated RT960 and YOLO1280 on validation, and checked every decoded output frame (606 at 30 FPS).
- **Handoff** — Video counts are unlabeled. Try crop training and camera-diverse small plate examples. The untracked rt960_v1 folder includes a 241 MB latest.pt. Keep local artifacts out of commits.

### 2026-12-16 | Codex | Compared RT960 full frames and SAHI

- **Purpose** — Measure sliced inference and investigate missed auto-rickshaw plates. Verified the existing /AI Model/rt960_v1/ ignore rule covers latest.pt and the ZIP.
- **Changes** — Completed AI Model/output/rt960_sahi_eval/traffic.jsonl. Generated comparison.mp4, frames.csv, validation.csv, controlled.json and rickshaw340.jpg using frame-independent predictions. No tracking or OCR. Reused full-frame predictions, saved validation slices and the first 192 video frames of slices after checking five images and frame 100 against fresh predictions.
- **Verification** — At confidence 0.10 and IoU 0.50, validation matched 176/425 plates with 27 false positives on full images and 174 with 122 false positives using SAHI. Small matches rose from 26 to 27 of 252. On traffic.mp4, full and sliced predictions yielded 602 and 1,379 boxes. Decoded all 606 rendered frames at 30 FPS. At frame 340 the new checkpoint scored the rickshaw plate 0.077 full and 0.113 sliced.
- **Handoff** — Keep full-frame inference as baseline. Test targeted slicing and review edge detections before enabling SAHI by default. Traffic counts are unlabeled. The sample is insufficient to estimate rickshaw-wide recall.

### 2026-12-17 | Codex | Merged image enhancement research and RT960 results

- **Purpose** — Preserve both developers’ notes while synchronizing main.
- **Changes** — Integrated AI_MODEL_ANALYSIS.md and roboflow-class-1-image-ids.txt from a888a2a2. Retained the seven incoming log entries followed by the two local entries from 4ba7b4a9 and the local .gitignore rule for AI Model/rt960_v1/.
- **Verification** — Compared the combined log with the complete incoming text plus the local additions relative to a1fefc6b. Both research files match the incoming commit. Git ignores latest.pt.
- **Handoff** — This merge changes documentation, research data and ignore rules only. The OCR runtime is unchanged.

### 2026-12-16 | Codex | Planned video OCR in the scanner

- **Purpose** — Review the image scanner and video pipeline for incremental results. Investigation only, no runtime changes.
- **Findings** — Checked src/views/Scanner.tsx, src/services/api.ts, python/paddle_anpr_service.py and AI Model/{process_video,pipeline,database}.py. The image API has no video job stream. RT-DETRv2-S and SAHI require frame mode and the pipeline saves results at the end.
- **Verification** — Read-only query of local AI Model/frame_plates.db found 644 detections for one video, 230 format matches and 117 distinct matching strings. No inference or accuracy test.
- **Next** — Replay timestamped detections in a video tab, then connect a worker with incremental events and preserve uncertain reads for review.

### 2026-12-16 | Codex | Synced RT960 notes and preserved scanner planning

- Fast-forwarded main from a888a2a to e644b32 and restored the local scanner planning entry in DEVELOPMENT_LOG.md. Verified the complete upstream log plus the local addition against the backup and confirmed .gitignore matches origin/main.
- The new ignore rule covers AI Model/rt960_v1/. No runtime, API, schema or setup changes. Local notes remain uncommitted.

### 2026-12-16 | Codex | Shared scanner planning and sync notes

- Included the two previously uncommitted entries in DEVELOPMENT_LOG.md. Verified main matched origin/main at e644b32 and the diff only appended notes. Git whitespace checks passed. No setup or runtime changes.

### 2026-12-16 | Codex | Reviewed RT960 crop selection before Awiros

- **Purpose** — Assess the OCR implications of 4ba7b4a. Reviewed AI Model/{process_video,rtdetr_detector,sliced_detector,pipeline,awiros_ocr}.py at 142548c. Frame mode enhances and reads each nonempty box by default.
- **Checks** — Recomputed full vs sliced precision (86.70% vs 58.78%) and recall (41.41% vs 40.94%) from reported counts. Of 249 full-frame misses, 184 were below 5% image width. The local checkout lacks the RT960 weights and paired evaluation outputs. No new inference.
- **Handoff** — Compare full-frame crops with targeted slice rescues using verified transcripts. Measure false reads on non-plates and exact matches on fixed crops before selecting restoration. Analysis only, no code, API, schema or setup changes.

### 2026-12-17 | Codex | Assessed RT960 and SAHI impact on video scanner

- **Purpose** — Translate the detector-only results in 4ba7b4a into scanner requirements. Reviewed src/views/Scanner.tsx and AI Model/{process_video,sliced_detector,pipeline,database}.py. No runtime changes.
- **Verification** — GitHub main matched local 142548c. Recomputed 95 additional validation false positives and two fewer matches with SAHI. The unlabeled clip yielded 2.29 times as many boxes, potentially increasing frame-mode OCR calls. No paired artifacts or RT960 weights here to measure OCR quality or latency.
- **Handoff** — Prefer full frames for the first RT960 integration. Separate frame detections from grouped OCR strings and human decisions. Test targeted retries with timestamped crops and verified transcripts before enabling automatic alerts.
### 2026-12-17 | Codex | Added scanner video replay and upload preview

- **Purpose** — Add video analysis alongside image scanning in src/App.tsx and src/views/{ScannerWorkspace,VideoAnalysis}.tsx. src/services/videoAnalysis.ts accepts timestamped batches and updates by stable detection ID.
- **Data** — src/data/traffic.json contains 644 frame_plates.db observations. Used AI Model/runs/detect/predict-2/traffic.avi (606 frames at 30 fps, 3840x2160) for the 720p traffic.mp4 and traffic-crops.jpg atlas, 16 columns of 112x56 tiles in row order. Checked sampled frame and crop alignment. Original crop paths were absent. Blue labels are embedded. No fresh inference or RT960 attribution.
- **Checks** — Vite build passed. Headless Chrome checked playback, search, seek to frame 51, all 644 rows, 414 invalid-format CSV rows, upload isolation and switching to image scanning. TypeScript reports 35 existing errors across CityMap, localAnpr, Alerts and Scanner, none in changed files.
- **Handoff** — Uploads stay in browser preview. Connect a video worker to the source subscription for RT960 and Awiros. Grouping uses exact plate strings. Review is based on format only. Replay data is packaged with the client, review suitability before public deployment.

### 2026-12-17 | Codex | Planned trajectory search filters

- **Purpose** — Review candidate vehicle search and route filtering in src/views/TrajectoryQuery.tsx, src/data/mock.ts and src/components/LeafletMap.tsx. Investigation only.
- **Verification** — Inspected exact plate lookup, time-only sample sightings, camera locations, vehicle attributes and map paths. No runtime changes or tests.
- **Handoff** — Match all sighting criteria on the same event, then show the selected vehicle's surrounding route with matches highlighted. Multi-day queries require dated sightings and video replay needs a camera and recording start.
### 2026-12-17 | Codex | Implemented trajectory filters and camera timeline

- **Purpose** — Update src/App.tsx, src/views/TrajectoryQuery.tsx, src/views/TrajectoryFilters.tsx and src/components/LeafletMap.tsx with multi-vehicle search, date and daily time windows, areas, cameras, vehicle and sighting attributes, removable filters, full/matched routes and selectable playback.
- **Data** — src/services/trajectory.ts isolates synthetic IST dates across three days and matches criteria on individual sightings. Similar search allows one substitution. Playback uses equal steps and the map joins observed points. No Phase 3 integration.
- **Verification** — Chrome checked wildcard search, an exact second and area, single match, reset, next, playback, pause and yesterday at 1366x768 and 649x544. Disabled external resources in the test so map tiles were not verified. Fixed Leaflet transition error on rapid resets. Production build and diff check passed. TypeScript reports 35 pre-existing issues across CityMap, localAnpr, Alerts and Scanner only.

### 2026-12-17 | Codex | Evaluated OCR enhancement choices for frame mode

- **Purpose** — Compare the incoming image-enhancement research with the current Awiros pipeline before changing defaults.
- **Checks** — Reviewed AI_MODEL_ANALYSIS.md and AI Model/{pipeline,ocr_engine,awiros_ocr,plate_utils}.py. Sampled 60 evenly spaced indices from 644 sorted JPEG paths under AI Model/output/frame_crops. Ran original and CLAHE/sharpen through the local Awiros CPU model. Replayed both outputs through read_plate_crop. No runtime changes.
- **Results** — Original, enhanced and retry produced 24, 20 and 26 format matches after correction, with mean confidence 61.62%, 61.96% and 61.85%. Enhancement changed 43 strings, losing six format matches and gaining two. Retry requested 43 second reads and changed four strings. Two padded crops of the same rickshaw at frame 340 produced conflicting strings.
- **Handoff** — These are unlabeled, potentially repeated frames. Format matches and confidence cannot measure exact accuracy. Compare original-first retry, wider crops and two-row recognition on independently transcribed examples before enabling learned deblurring.

### 2026-12-17 | Codex | Pulled scanner updates and preserved local OCR findings

- **Purpose** — Integrate the scanner changes without losing either contributor’s notes.
- **Changes** — Fast-forwarded main from e644b328 to ba248b16, including src/App.tsx, scanner views, videoAnalysis.ts and replay assets under src/data. Restored the local OCR entry after the six incoming entries.
- **Verification** — Compared the merged text with the incoming log plus the local addition from the pre-pull backup. Verified both media files against their Git LFS SHA-256 values.
- **Handoff** — The local OCR entry and this sync note remain uncommitted. A backup stash is retained. No push was requested.

### 2026-12-17 | Codex | Audited video scanner integration

- **Purpose** — Trace uploaded video handling from ScannerWorkspace and VideoAnalysis to src/services/videoAnalysis.ts and compare with AI Model/pipeline.py and database.py.
- **Verification** — Read-only comparison matched all 644 replay observations to video 2 in AI Model/frame_plates.db by frame, detection index, time, coordinates, raw and corrected text, format flag and confidence within rounding. There are 230 format matches. Uploads have a blob URL but no subscription or source metadata. The existing python/paddle_anpr_service.py scan route accepts images.
- **Handoff** — Proposed a job-scoped video worker, incremental SQLite writes and cursor-based result batches with source dimensions and presentation timestamps. Keep replay isolated and use stable detection IDs and crop URLs. Analysis only. No API, runtime or schema changes.

### 2026-12-18 | Codex | Synced trajectory filters and preserved local notes

- **Purpose** — Pull the trajectory update without losing local development history.
- **Changes** — Fast-forwarded main from ba248b16 to 6ff7a6e9 across src/App.tsx, src/components/LeafletMap.tsx, src/services/trajectory.ts, src/views/TrajectoryFilters.tsx, src/views/TrajectoryQuery.tsx and DEVELOPMENT_LOG.md. Restored three local entries after both incoming entries.
- **Verification** — Matched the combined log to the complete incoming text plus the local additions after normalizing line endings. The backup file and Git stash agree.
- **Handoff** — Local notes remain uncommitted. No application tests run for this sync.

### 2026-12-18 | Codex | Audited real ANPR data for scanner and trajectory search

- **Purpose** — Review 6ff7a6e9 in src/views/TrajectoryQuery.tsx, TrajectoryFilters.tsx, src/services/trajectory.ts and src/components/LeafletMap.tsx against ScannerWorkspace, VideoAnalysis and AI Model/{pipeline,database}.py.
- **Verification** — Read-only queries of AI Model/frame_plates.db found 644 detections with 644 accessible crops, no camera ID or recording start and no absolute timestamps. Among 230 format-valid rows, 94 of 117 distinct strings occur in one frame only. Grouping identical valid strings with gaps up to 0.5 seconds yielded 119 groups, 23 with at least two distinct frames. This measures repetition, not accuracy.
- **Handoff** — Connect FastAPI and the scanner to saved detections first. Add upload jobs, camera metadata and derived sightings with stable IDs before enabling real map queries. Keep demo data separate. Current clips cannot establish cross-camera travel. Analysis only, no application or database changes.

### 2026-12-18 | Codex | Prepared scanner and trajectory developer handoff

- **Purpose** — Make the local ANPR integration reproducible for the next developer. See ANPR_INTEGRATION_HANDOFF.md for setup, proposed APIs, milestones and acceptance tests.
- **Changes** — Added .gitmodules for the existing PaddleOCR gitlink. Narrow .gitignore exceptions include AI Model/traffic.mp4 and AI Model/rt960_v1/rtdetrv2_s_960.zip. Packaged the saved scan crops as AI Model/frame_plates_crops.zip. Other footage, training state and output remain ignored.
- **Verification** — Both detector archives match extracted model files. All 644 archived JPEGs match the database paths and local bytes. Verified SHA-256 values against the three new staged Git LFS pointers and ran git diff --cached --check. No runtime changes or fresh-machine installation tests.
- **Handoff** — Six files staged locally. Development log edits remain unstaged. Commit and publish to the authorized project repository before expecting another checkout to receive these assets. No push performed.

### 2026-12-17 | Codex | Independently checked the ANPR integration handoff at bbd69d8

- **Purpose** — Assess ANPR_INTEGRATION_HANDOFF.md against AI Model assets, pipeline.py, database.py and scanner and trajectory consumers. GitHub main matched local HEAD. Investigation only.
- **Verification** — Six hashes and three ZIP CRC checks passed. All 644 replay entries matched SQLite within rounding. All archived JPEGs decoded with expected padded dimensions. Nine crops from frames 2, 102, 340, 553 and 605 matched the original video closely (mean absolute RGB differences 1.33–2.29 / 255). There are 443 frames with boxes, 217 raw format matches and 230 after correction. Exact valid text with 15-frame gaps gave 119 groups, 23 multi-frame, ten with 3+ frames. Frame 553 has two overlapping same-text boxes. No accuracy labels or new inference.
- **Handoff** — Verify read-only saved job first. Distinguish source modes, progress and committed detection cursors. Deduplicate by distinct frames and test spatial continuity before publishing sightings. Local PaddleOCR submodule uninitialized, inference packages absent from active Python, D drive about 498 MiB free. Keep real trajectories separate from mock data.

### 2026-12-17 | Codex | Milestone 1 — SQLite scanner

- Added AI Model/backend/main.py, test_video_api.py, Vite loopback proxy and src/services/videoApi.ts. Updated videoAnalysis.ts, ScannerWorkspace and VideoAnalysis to separate the FastAPI saved scan, annotated demo and local preview. Initialized pinned PaddleOCR, extracted original JPEGs and created Python 3.12 environment on C. Preserved the previous log entry.
- Verified read-only video 2 via TestClient including 606 frames, 644 unique detections, 230 format matches, 490 distinct raw strings, every crop, HTTP range and origin rejection. Chrome loaded 3840px original through Vite, sought to 1.703s and opened demo and image views. Initial browser check ran before metadata loaded, reran with metadata wait. Inference dependencies still installing.

### 2026-12-18 | Codex | Milestone 2 — Frame processing jobs

- Added backend/jobs.py and backend/requirements.txt, startup migration and local job storage. Extended pipeline.py with optional per-frame writer, cancellation and decoded presentation times. Added status, presets, history, upload, polling and overlay controls to ScannerWorkspace, VideoAnalysis, videoApi and videoAnalysis. Extracted both RT exports under LocalAppData on C due to limited D space. H.264 MP4 input only. CLI remains separate.
- test_video_api.UploadJobs passed with injected worker dependencies for six preset/slicing combinations, bad media, duplicate names and runs, cursors, cancellation, empty frames and nullable OCR. FrameStream ran the existing loop over injected variable-time frames with no tracking. Vite build passed. Chrome verified clearing saved observations on local preview and reopening demo. Trained inference and full Python suite pending dependency download.

### 2026-12-18 | Codex | Milestone 3 — Camera registration and visit evidence

- Added backend/sightings.py, schema v2 in jobs startup, camera APIs and CameraSetup.tsx in scanner uploads. Preserved original ISO start, operator source and clock correction snapshot. Grouped exact format-valid text per job using time gap and box continuity, storing first/last UTC, distinct frames, supporting detections, best crop and pending review. Only latest completed run is active.
- test_video_api.CameraTests passed against isolated synthetic jobs, checking registration and edits, UTC/IST midnight, review persistence, single-frame reads, time and distance splits, missing metadata and superseded recordings. No tracking or historical camera attribution.

### 2026-12-18 | Codex | Milestone 4 — Real trajectory search

- Added backend/search.py, trajectoryApi.ts, RealTrajectory and ReviewVisits. Wired App, ScannerWorkspace, VideoAnalysis, TrajectoryQuery, TrajectoryFilters and LeafletMap for approved active visits, registered locations, source links, disabled unavailable attributes, selectable repeated visits and dashed camera connections. Demo mode remains separate.
- Isolated SQLite/FastAPI tests passed for synthetic A–B–A, duplicate reprocessing, one-character candidates, wildcard, minimum, score, mismatched area/time events, missing camera and IST midnight. Vite build passed. Chrome showed empty Real mode on normal DB, then approved evidence on an isolated synthetic API, opened a three-visit journey and returned to the correct second A source at 1.7005s. External tiles excluded. No genuine cross-camera validation.

### 2026-12-18 | Codex | Final ANPR validation and local setup

- Pinned API and inference dependencies in AI Model/backend/{requirements,inference}.txt. Added README and backend.smoke, restricted Vite media access and API uploads, added retry and loading states, overlay controls and formatting. Configured Python 3.12.14 and both RT exports on C. Initialized pinned PaddleOCR. D has about 255 MiB free. Output defaults to AI Model/output. Use ANPR_OUTPUT for more space. No staged changes or commits.
- uv pip check and all 75 Python tests passed. Actual CPU smoke on an H.264 clip containing original frames 102, 340 and 553 exercised the same upload API and Awiros with no tracking. YOLO 7/8, RT640 14/17 and RT960 7/8 boxes with SAHI off/on. All produced text and accessible crop responses. Six jobs mapped to one recording. No full-clip inference benchmark or OCR accuracy measurement.
- Browser checked saved overlays at 2, 340 and 605. Playwright interception initially dropped the multipart file. A direct Vite upload to isolated FastAPI storage succeeded. Cancelled running YOLO job, uploaded same filename again, observed 3 processed frames and 7 readings, refreshed and reopened via history. Removed temporary browser databases and restored normal server. Vite denied direct SQLite access. Production build and Git whitespace checks passed. Corrected proxy response nullability. TypeScript still reports the same 35 existing errors in CityMap, localAnpr, Alerts and Scanner. No issues in changed files.

### 2026-12-17 | Codex | Diagnosed slow local RT640 and SAHI upload

- **Purpose** — Read-only investigation of the running worker, AI Model/{backend/jobs,pipeline,sliced_detector,awiros_ocr}.py and React polling. Preserved the running job and existing changes. No settings or runtime edits.
- **Checks** — First seven committed 4K frames at 30 fps produced 111 candidates, zero format matches, median box 49 by 24 px. Only 16 boxes scored at least 0.15. Median gap between JPEG writes within a frame was 6.01 s over 104 intervals. Mean completed-frame interval after frame zero was 109.25 s. These are file timing proxies, not isolated inference timings. One thread accounted for nearly all worker CPU. Sampled Vite/API calls returned within 60 ms. At seven committed frames only six were visible because the detection cursor waits for the next presentation timestamp.
- **Handoff** — D had about 77 MiB free. At initial density the full job could use about 111 MiB in crop allocation alone. Prefer ANPR_OUTPUT on C for future jobs. Benchmark full-frame first, conditional SAHI and batched OCR on labeled clips. Publish provisional results immediately and reconcile end timestamps without dropping boxes. No tracking or accuracy assumptions.

### 2026-12-17 | Codex | ANPR performance handoff for the GTX 1650 developer

- **Purpose** — Transfer the integrated CPU baseline, slowdown evidence and proposed optimization sequence to the next developer.
- **Changes** — Added ANPR_PERFORMANCE_HANDOFF.md with setup, 15 ordered steps, benchmark design, regression checks and rollback. Added ANPR_AI_PROMPT.md with the same read-only orientation prompt. No runtime or dependency changes.
- **Verification** — Checked all local Markdown targets, paired code fences, step numbering and prompt equality. No new inference tests. GTX 1650 compatibility, throughput and recognition quality still require measurement on the target laptop.
