# SIH 26127 engineering analysis

**Marg Drashti · Team Vyuh · Bharat Electronics Limited**

The central requirement is to connect camera observations that were previously isolated. A single observation should be traceable to its source, link to other observations where the evidence supports it, and contribute to traffic metrics and alerts. The current checkout has UI surfaces for all of these tasks and several still-image OCR paths. The highest-value milestone is to connect them through a shared camera event pipeline.

The submission presents two input sources: ANPR devices that already emit plate observations and ordinary CCTV feeds that need local inference. Both should produce the same observation shape while retaining the source device, capture clock, raw text, evidence and provenance. The six-page deck presents the production architecture. The seven-page idea summary describes the demonstrated multi-camera observations as simulated. The checked-in application runs on React and Vite, and its camera registry contains 24 fixtures. Treat the landing page’s greater-than-90% result, the README’s per-condition accuracy and latency figures, and the documented 30-node scale as claims requiring measured evidence before presentation.

## Requirement coverage

| Requirement | Evidence in the checkout | What would demonstrate it to BEL |
| --- | --- | --- |
| Multi-camera ingestion | The scanner accepts still images. The map has a geocoded fixture registry and a timer-driven feed. | Three to five authorized, time-aligned camera clips replay through one ingestion path, with a distinct camera ID, feed health and repeatable playback. |
| Greater than 90% plate recognition | FastAPI uses a generic YOLO11n vehicle detector, estimates one bumper crop, and calls PaddleOCR if loaded. The browser has another OCR path. There is no measured accuracy result. | Exact full-plate recognition on a held-out set with a named denominator, condition-by-condition results, missed reads and false positives. Show genuine multi-vehicle frames. |
| Single-plate historical trajectories | The UI searches prewritten dossiers, renders camera-to-camera polylines and shows placeholder evidence. | Type a plate absent from fixture data and retrieve ordered sightings from the replay, including timestamps, directions where available and actual crops. Show how a missing camera changes what can be inferred. |
| Traffic analytics | Leaflet/Recharts render preset volumes, speeds, area polygons, heatmaps and OD flows. | On the same replay, reconcile counts and OD transitions with annotated ground truth, show speed trends for instrumented segments, and show camera coverage on the map. |
| Watchlist and route alerts | Watchlist CRUD intent, scanner result matching, seeded console alerts and separate map alert simulation. | Add a test watchlist entry, replay a qualifying event, see the same persistent incident in both views and acknowledge it. Include a reproducible anomaly case and measure event-to-alert latency. |

## What to fix first

1. **Preserve the origin of every result.** The Python service returns a preset or `GJ01MF4821` when OCR has no usable output, with fabricated high confidences. Browser code can extract plate text from a filename or sample hint before inference or generate a demo plate on error. Manual edits also assign numeric confidences. Use distinct states such as `recognized`, `unreadable`, `manual` and `simulated`, with actual model confidence only on model output. Preserve raw OCR and log manual corrections separately. If a plate is unreadable or invalid, retain the observation and use an explicit review state. Keep simulation visibly labeled and prevent it from entering benchmark or operational feeds. See [FastAPI fallback](python/paddle_anpr_service.py#L381), [browser metadata shortcut](src/services/localAnpr.ts#L343) and [client fallback](src/services/api.ts#L298).
2. **Make the scanner reproducible.** Use a configurable OCR endpoint. Align the client’s upload and URL behavior with the bytes the server expects. Include model readiness in health, pin Python dependencies and consolidate the independent CLI and HTTP code around a tested inference contract. Fix current TypeScript errors, especially the unresolved scanner settings references and Tesseract result-shape assumptions. Distinguish a provider error, a successful scan with zero reads and a low-confidence read.
3. **Reconcile persistence contracts.** Align the client and checked-in function base route, seed path and JSON shape, alert patch/acknowledgement and telemetry. Add contract checks. Use a stable unique ID for each observation, unique normalized watchlist entries and transactional persistence. The current shared KV arrays use read-modify-write updates, which can lose concurrent changes. Surface offline and pending writes in the UI. See [API client](src/services/api.ts) and [Edge Function](supabase/functions/server/index.tsx).
4. **Resolve deployment trust before real footage.** `Documents/Project Info.txt` is tracked and contains database credential material. Rotate or revoke it through the owner account, remove the value from the repository, and review any history or copies where it was shared. Enforce operator authorization on the server, scope who can view crops or query one plate, and log searches, watchlist edits and alert acknowledgements. Keep provider keys server-side and use synthetic or authorized footage for the judging run. The checked-in code review did not establish the deployed gateway or database policies.

## Smallest end-to-end implementation

Replay synchronized clips through FastAPI or a local worker. Sample frames at a rate justified by observed vehicle dwell time and measured inference capacity. Persist deduplicated events in a relational store. Use the existing React screens to query the same store and subscribe to updates. A single local Postgres instance and polling or server-sent events are enough to prove the workflow. Add distributed buffering, caches and separate analytics storage when measured throughput or availability demands them.

| Record | Minimum fields |
| --- | --- |
| Camera | ID, coordinates, road segment, travel direction, lane definitions, zone, clock offset estimate, last heartbeat |
| Observation | Stable event ID, camera ID, lane and direction where known, capture time in UTC, ingestion time in UTC, track ID, raw and normalized plate, candidate scores, engine version, provenance, crop reference |
| Trajectory | Accepted observation IDs, ordered camera visits, uncertainty and optional inferred road geometry |
| Alert | Stable incident ID, observation references, rule and version, severity, reviewer, status and audit trail |
| Traffic rollup | Window, camera/segment/zone, directional counts, speed statistics, effective coverage and sample size |

Use `(normalized_plate, captured_at)` and `(camera_id, captured_at)` indexes for the first version. Attach crops by reference with access and retention controls. Deduplicate frames into a per-camera vehicle passage before counting or alerting. Handle retries idempotently and order arrivals by capture time. Ingestion time helps diagnose transport delay and queue lag. It can distort travel-time calculations when each feed experiences a different delay.

Use separate ingestion adapters for pre-existing ANPR camera reads and decoded frames. Stamp each event with `captured_at`, `received_at` and any known clock quality. With pre-recorded files, anchor each clip’s presentation timestamps to a replay start and retain that mapping. For delayed arrivals, recompute affected windows and keep original observation IDs so that retries cannot inflate counts or duplicate incidents. A passage can contribute to volume even when the plate remains unreadable. Link it into a journey only when identity evidence is sufficient.

## OCR and validation

`yolo11n.pt` is a generic vehicle-capable checkpoint, and the service examines only its best vehicle. A plate-specific model or plate-localization stage must handle every relevant vehicle in the frame. Test a straightforward detector and recognizer first, then measure changes from rectification, multi-frame consensus and fallback recognition. Use format normalization to guide candidate ranking. A valid-looking registration string says little about which vehicle produced the crop. Evaluate standard and BH series explicitly and report other supported and unsupported formats. [Ultralytics YOLO11 reference](https://docs.ultralytics.com/models/yolo11), [COCO class list](https://docs.ultralytics.com/datasets/detect/coco).

Report two exact-match metrics. **Crop OCR accuracy** is correct full strings divided by labeled readable ground-truth crops. **End-to-end plate recall** is correctly detected and recognized vehicle passages divided by all labeled in-scope readable passages. Also report precision, unreads, false positives on empty or no-plate frames, and the fraction of passages deemed readable. Declare how unreadable plates are identified before evaluating. Split by vehicle, camera and recording session to avoid repeated-frame leakage. Include day/night, glare or rain, blur, angled views, dirt, plate layout, vehicle class and multiple lanes. Publish counts and confidence intervals. A 98% score attached to a single result supplies no evidence for meeting the greater-than-90% requirement. As an illustration, 93 correct reads from 100 trials gives a 95% Wilson interval of approximately 86% to 97%.

## Tracking and maps

Start with a normalized exact plate search over a bounded time window. Build camera visits from local tracks and test the chronology against directional road connectivity and plausible travel times. When OCR is ambiguous, use the candidate strings, camera geometry and timestamp uncertainty together. Preserve competing hypotheses when the evidence cannot resolve them. A fuzzy plate match alone can merge different vehicles. Unit cases worth exercising include duplicate frames, out-of-order events, a near-identical plate, a missed camera, two lanes and a loop that revisits the same camera.

The map should distinguish camera sightings from inferred links. A camera can establish time and place at the moment of observation. Between cameras, GPS-free reconstruction can yield multiple plausible paths, especially across long gaps or when nodes are offline. A road graph can supply directional routes and segment distances. An OSRM-style map matcher may split or omit outlier points, and sparse camera sightings need explicit uncertainty. Display both a timeline and its evidence. [OSRM match service](https://project-osrm.org/docs/v26.4.0/http#match-service).

## Traffic and alert semantics

- **Volume and density.** Report deduplicated vehicle passages per time window and lane/direction. True density requires occupancy, spatial sampling or a stated estimate with calibration. Counting readable plates alone undercounts vehicles when recognition degrades. Camera outages should lower coverage or hide the estimate.
- **Speed and congestion.** Estimate segment speed using road distance and capture-time difference for linkable vehicles. Report uncertainty or suppress the result when paths, timestamps or sample size are weak. Compare speed against a baseline for the same corridor and time of day, with a support threshold and persistence across windows for a bottleneck signal.
- **Origin–destination.** Begin with first/last observed zone or directed observed zone transitions within a time window. Label these as observed zone pairs and show the matchable share. The system cannot observe trip endpoints beyond camera coverage.
- **Alerts.** Match watchlist entries against trusted reads. Attach the supporting crop, event time, camera and rule to the alert. Group repeated detections into one incident and log acknowledgement. Rule-based route anomalies should remain reviewable indicators. Timing error, duplicate plates and OCR confusion can also produce improbable travel times. Use authorized or synthetic demo footage, restrict individual lookups by role, log queries and limit evidence retention.

## Acceptance checks

| Capability | Measurement | Failure case to demonstrate |
| --- | --- | --- |
| OCR | Full-string exact match, end-to-end passage recall and precision, with per-condition denominators and model version | Empty frame and obscured plate yield zero confirmed reads. A filename containing a plate does not alter the result. |
| Camera ingestion | Processed frames and passage events per camera, queue lag and late event rate | One stream stops and the UI reports stale coverage. Resending a passage leaves event totals unchanged. |
| Trajectory | Precision of accepted camera-to-camera links, link recall, and ordered sightings compared with known journeys | Similar plates diverge in time or direction. A missing camera leaves an ambiguous route interval. |
| Traffic | Per-window count error against annotations, OD pair count error, and median travel-time error on known corridors | A lane with unreadable plates still contributes volume where tracked vehicles cross the counting line. Missing cameras reduce coverage. |
| Alerts | Incident precision and recall on labeled cases, duplicate incident rate, and median/p95 latency from captured event to visible incident | Repeated reads produce one incident. A low-confidence near-match enters review. Acknowledgement survives refresh. |

Publish the feed count, sampled frame rate, resolution, hardware, model settings, test conditions and the numerator and denominator for each headline result. For corridor estimates, display the matched sample size and contributing cameras. Fixed-point detector volume, occupancy and travel times from matched vehicles measure different properties of traffic. [FHWA travel-time data source guidance](https://ops.fhwa.dot.gov/publications/fhwahop21058/chap2.htm).

## Implementation sequence

1. **Make scanner output trustworthy.** Return actual reads and explicit no-read, error, manual and demo states. Add model readiness and fix the TypeScript failures. Exit this milestone when a blank upload, a plate-bearing filename and a recognizable image produce the expected distinct outcomes.
2. **Connect one corridor.** Ingest synchronized clips from three to five cameras and write passage records to a shared store. Show a newly observed plate in trajectory search, update one traffic window and create one persistent watchlist alert from the same replay.
3. **Measure and harden.** Run held-out OCR and journey tests, duplicate and delayed event tests, and an instrumented multi-stream load test. Grow the pilot as measured limits justify queue partitioning, edge inference, spatial indexing and cached rollups.

## Judge demo and proof points

1. Open the live map with three or more geocoded replay feeds. State the data source and show the feed timestamps.
2. Replay a vehicle through three cameras. Search the resulting plate and inspect a real crop at each camera. Leave one route segment uncertain or simulate a dropped camera.
3. Replay a watchlisted test plate and a near-match. Show one persistent alert for the valid case, an explicit review case where appropriate, and the acknowledgement.
4. Show the same replay changing directional counts, an OD pair and the traffic heatmap. Reconcile a window against known fixture counts. Refresh the app to verify persistence.
5. Present held-out exact-match performance by condition, trajectory link precision/recall, volume error, duplicate rate and median/p95 processing and alert latency. Record the test hardware, number of feeds, resolution and sampled frame rate. The proposed 30 cameras at 5 sampled FPS would require processing 150 frames per second before retries or overhead. A pilot result supports a scale model once hardware and per-stage throughput are measured.

The submission deck’s YOLO26, ByteTrack, Kafka, PostGIS, Redis and WebSockets design belongs on the target architecture slide. For the implementation slide, show exactly which components run and how real outputs flow through them. Pitch the differentiator as a cross-camera timeline with image evidence that also produces auditable traffic aggregates from the same observations.
