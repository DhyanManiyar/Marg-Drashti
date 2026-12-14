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
