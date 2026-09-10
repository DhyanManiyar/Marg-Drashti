# PS 26127 — Master Problem Documentation
## City-Wide AI Engine for Multi-Camera ANPR Trajectory Tracking and Urban Traffic Analytics

**Document type:** Research & Reference Documentation (not a build spec or prompt)
**Prepared as:** A complete, standalone record of the problem domain, technical challenges,
architecture decisions, and corrected facts established during project research.
**Frontend framework note:** All architecture references in this document use **React +
Next.js** (App Router) as the frontend framework, rather than a plain React + Vite SPA, per
the project's updated technology direction — rationale is documented in Section 7.

---

## 1. Document Purpose

This document exists to consolidate every piece of research, factual correction, technical
analysis, and design decision produced during the planning of PS 26127 into a single
reference. It is written as a research artifact — to be read, studied, and cited — not as
an instruction set for an AI coding agent. No build prompts, no "you must implement X" style
directives appear here; those live in separate build-instruction files if and when needed.

---

## 2. Official Problem Statement Record

| Field | Value |
|---|---|
| Problem Statement ID | 26127 |
| Title | City-Wide AI Engine for Multi-Camera ANPR Trajectory Tracking and Urban Traffic Analytics |
| Organization | Bharat Electronics Limited (BEL) |
| Department | Bharat Electronics Limited |
| Category | Software |
| Theme | Smart Automation |
| Sector | Defense Public Sector Undertaking (PSU) |

### 2.1 Background (as stated in the official problem statement)

Modern urban centers deploy vast networks of CCTV and Automatic Number Plate Recognition
(ANPR) cameras to manage traffic, enforce traffic laws, and maintain public security.
However, most existing systems process these feeds in isolated silos, performing basic
license plate detection without effectively linking data across space and time. This lack
of integration prevents city authorities from automatically tracking high-interest vehicles
across different sectors and limits their ability to extract macro-level traffic movement
trends from the existing camera infrastructure.

### 2.2 Description (as stated in the official problem statement)

The objective is to develop a robust, centralized AI software platform that processes
multi-camera feeds across a city-wide ANPR network to accomplish three core
functionalities:

1. **High-Accuracy ANPR and OCR Engine** — an advanced OCR model capable of achieving
   greater than 90% accuracy across diverse real-world conditions: varying lighting, poor
   weather, angled shots, motion blur, and dirty or damaged license plates.
2. **Single Plate Trajectory Tracking** — a spatial-temporal tracking system capable of
   reconstructing the complete travel trajectory of any specific vehicle plate across the
   entire city network, mapping movement history, timestamps, direction, and route on a
   GIS map using inputs from geographically distributed ANPR cameras.
3. **Macro Traffic Flow and Movement Analytics** — analysis of aggregated camera data to
   compute and visualize city-wide traffic dynamics: traffic density, origin-destination
   patterns, congestion bottlenecks, and real-time heatmaps of city traffic movement.

### 2.3 Expected Solution (as stated in the official problem statement)

A scalable, enterprise-grade software platform with four key components:

1. **High-Precision OCR Module** — deep-learning model exceeding 90% recognition accuracy
   for license plates in multi-lane traffic streams.
2. **Trajectory Reconstruction Engine** — query-based tracking interface plotting a
   vehicle's historical path chronologically across the city map with accurate timestamps
   and camera locations.
3. **City Traffic Analytics Dashboard** — centralized, GIS-integrated web platform
   displaying heatmaps, average vehicle speeds, route densities, and traffic flow trends
   across all camera nodes.
4. **Alert System** — flags blacklisted vehicles and suspicious route anomalies in real
   time.

---

## 3. Domain Research & Context

### 3.1 What ANPR Systems Actually Do

Automatic Number Plate Recognition (ANPR), also called Automatic License Plate Recognition
(ALPR) internationally, is a computer-vision pipeline with three conceptual stages: (1)
localizing a license plate region within a camera frame, (2) segmenting/reading the
alphanumeric characters via OCR, and (3) validating the read against known plate-format
rules. Commercially, ANPR is used for toll collection, parking access control, congestion
charging (e.g., London's ULEZ), stolen-vehicle recovery, and law enforcement (e.g., speed
and red-light enforcement cameras).

### 3.2 The Specific Gap This Problem Statement Targets

Most deployed ANPR installations — including many in Indian cities — operate as
**single-camera, single-purpose nodes**: a camera at a toll booth or checkpoint reads a
plate, checks it against a local list (e.g., toll-exempt or blacklist), and logs the event.
Each camera's data typically stays in that subsystem's own database. The problem statement
targets the next capability tier: **linking these otherwise-isolated reads into a single,
queryable, city-wide picture** — both for tracking a specific vehicle across space and time
(a "single plate" query) and for deriving system-wide traffic insight from the aggregate of
all reads (a "macro analytics" capability). This reframes the problem from computer vision
alone into a **distributed systems, data-fusion, and geospatial-analytics problem**, with
computer vision as one necessary but insufficient component.

### 3.3 Comparable Real-World Systems and Benchmarks

- **NVIDIA AI City Challenge** — an annual research benchmark specifically targeting
  multi-camera vehicle tracking and re-identification across city-scale synthetic and real
  camera networks; the closest academic analog to this problem statement's core technical
  challenge (cross-camera vehicle re-identification).
- **Commercial ANPR platforms** (e.g., Genetec AutoVu, Vaxtor, OpenALPR/Rekor) — provide
  single- or multi-camera plate reading with alerting, but generally do not natively expose
  a "reconstruct this vehicle's full city path" query as a first-class product feature; most
  treat each camera's feed as an independent event stream with basic list-matching.
- **India-specific context**: Indian traffic enforcement increasingly integrates ANPR with
  the e-Challan system for automated violation issuance (e.g., overspeeding, signal
  jumping), and several state police departments (Delhi, Telangana, Karnataka, among
  others) operate city-scale CCTV/ANPR command-and-control centers. Public information on
  the internal architecture of these systems is limited (as expected for a security-
  sensitive deployment), which is consistent with why BEL — a defense PSU — is sponsoring
  development of an equivalent capability rather than adopting an existing commercial
  platform wholesale.

### 3.4 Regulatory Context: Indian Vehicle Registration Plate Standards

This is a load-bearing fact for the OCR/validation design and is stated here as verified
domain knowledge (this corrects an earlier research error made during planning, documented
fully in Section 9):

- Under the **Central Motor Vehicle Rules**, standard Indian vehicle registration plates
  (High Security Registration Plates, HSRP) use **Latin letters (A–Z) and Arabic numerals
  only** in the registration string, for every state — there is no Devanagari (or any other
  Indic script) in the OCR-critical alphanumeric string, on any state's plate.
- **Standard format**: `[State Code: 2 letters][RTO Code: 1-2 digits][Series: 1-2 letters]
  [Number: 4 digits]` — e.g., `GJ01AB1234`, `MH12AB1234`.
- **BH-series format** (Bharat series, introduced 2021 to allow vehicle registration to
  remain valid across state transfers without re-registration): `[Year: 2 digits][Literal
  "BH"][Number: 4 digits][Series: 1-2 letters]` — e.g., `22BH1234AB`. This is structurally
  distinct from the standard format and requires separate parsing/validation logic — a
  single shared regex pattern cannot correctly validate both formats.
- Any decorative text in local scripts (e.g., a state name sticker) that may appear on some
  plates is **not part of the official registration string** and is not read by, nor
  relevant to, plate OCR.

---

## 4. Deep Technical Challenge Analysis

### 4.1 High-Accuracy OCR Under Real-World Degradation

The >90% accuracy requirement must hold under: variable/low lighting, rain/fog, oblique
viewing angles (cameras are rarely perpendicular to traffic flow), motion blur from
vehicle speed, and physically dirty, bent, or partially obscured plates. This is
fundamentally a **robustness problem**, not a raw-accuracy-on-clean-data problem — a model
that scores >95% on a curated, well-lit dataset can still fail badly on the specific failure
modes the problem statement names. A credible OCR design must therefore be evaluated
explicitly against each named degradation category, not just an aggregate accuracy figure.

### 4.2 Cross-Camera Vehicle Identity Resolution (the hardest sub-problem)

Reconstructing a "trajectory" requires answering: *given a plate read at Camera A and
another read at Camera C, are these the same physical vehicle?* This is harder than string
matching because:

- OCR errors mean the same vehicle may produce slightly different plate-text reads at
  different cameras (e.g., a misread digit).
- Two different vehicles can have similar plate strings (especially after OCR noise).
- The system must therefore combine **multiple weak signals** — plate-string similarity
  (edit distance), **time-feasibility** (could this vehicle physically travel between these
  two camera locations in the observed time window, given the road network and realistic
  speeds?), and optionally visual similarity (vehicle color/make/model) — into a single
  match decision, rather than relying on any one signal alone.
- This reframes cross-camera stitching as a **graph-matching / record-linkage problem**:
  camera detections are graph nodes, candidate same-vehicle links are edges weighted by
  combined match confidence.

### 4.3 Camera Clock Synchronization

A city-wide network of independently operated cameras will not have perfectly synchronized
internal clocks. Since trajectory reconstruction depends on *when* a plate was seen at each
location, clock drift directly threatens the accuracy of the time-feasibility check
described in 4.2. This is a data-quality problem that must be addressed architecturally
(e.g., by treating arrival time at a central ingestion point as the source of truth rather
than trusting each camera's embedded timestamp, and by allowing a tolerance window in
feasibility calculations) rather than assumed away.

### 4.4 GIS-Accurate Route Reconstruction

The problem statement explicitly requires plotting a vehicle's route "on a GIS map." A
naive implementation might draw a straight line between two camera GPS coordinates, but
this is geographically meaningless — vehicles travel along roads, not straight lines
through buildings and rivers. An accurate implementation requires **snapping detections to
an actual road network graph** and computing the plausible road-following path between
consecutive camera detections, which in turn requires real road-network data for the
deployment area and a shortest-path/routing computation over that graph.

### 4.5 Scale and Real-Time Constraints

"City-wide," "multi-camera," and "real-time alerts" together imply a **streaming data
architecture** — continuous ingestion, processing, and storage of a high-volume, ever-
growing multi-lane video/detection stream, with a requirement that blacklist/anomaly
detection surfaces alerts with low latency. This is a systems/infrastructure challenge
layered on top of the computer-vision challenge, and the two require different engineering
disciplines (ML/CV engineering vs. distributed-systems/data-engineering).

### 4.6 Macro Analytics Derivation

Beyond single-vehicle tracking, the platform must derive city-wide insight from the
*aggregate* of all detections: traffic density per area/time, origin-destination flow
patterns (which camera-to-camera routes are most traveled), and congestion bottleneck
detection (where and when transit times between points deviate from their historical
baseline). This is fundamentally a **time-series and spatial-aggregation analytics
problem**, distinct from the per-vehicle trajectory-reconstruction problem, even though
both draw on the same underlying detection data.

---

## 5. Complete Technical Architecture Documentation (Full System)

This section documents the complete system design established through project research —
covering ingestion, computer vision, data fusion, storage, backend, and frontend layers —
as a reference architecture, not a build instruction.

### 5.1 Architecture Overview

```
Camera Feeds (RTSP)
    → Ingestion (stream handling, frame sampling, buffering)
    → Detection (locate plate regions in frame)
    → Recognition (OCR the plate text, with confidence scoring)
    → Validation (regex + correction against known plate formats)
    → Single-Camera Tracking (associate detections into per-camera vehicle tracks)
    → Multi-Camera Stitching (link tracks across cameras into full trajectories,
      using time-feasibility + road-network-aware path reconstruction)
    → Storage (spatial + time-series database, object storage for images)
    → Backend API (serves trajectory queries, analytics aggregates, real-time alerts)
    → Frontend (GIS-integrated dashboard: live map, trajectory query/replay,
      analytics visualizations, alerting UI)
```

### 5.2 Layer-by-Layer Technology Reference

| Layer | Technology (as researched/finalized) | Rationale |
|---|---|---|
| Ingestion/Streaming | GStreamer (RTSP handling) + Apache Kafka (buffering, with a dead-letter queue for malformed frames) | Kafka retains messages under load and survives consumer slowdowns better than lighter alternatives (e.g., RabbitMQ) for this volume/durability profile |
| Frame Sampling | Reduced frame rate (e.g., 5fps from a 25fps source) before OCR | Bounds computational load on the recognition stage without materially harming plate-read coverage |
| Plate Detection | YOLO26 (Ultralytics), nano variant for edge/CPU deployment, ONNX-exported | A current (2026) Ultralytics release purpose-built for edge/CPU inference with NMS-free end-to-end inference and substantial CPU-inference speed improvements over prior YOLO generations — directly relevant to a system that must be edge-deployable on existing camera-adjacent hardware |
| OCR Recognition | PaddleOCR (PP-OCRv4) as primary, with a conditional secondary-engine fallback for mid-confidence reads | Chosen for detection-branch robustness to angled/rotated/curved text and recognition robustness to blur/low-resolution crops — **not** for script/language considerations, since Indian plates are Latin-script only (see Section 9) |
| Plate Validation | Dual regex validation (standard format + BH-series format) plus Levenshtein-distance correction against known state/RTO code dictionaries | Indian plate formats are not uniform; a single regex pattern cannot validate both standard and BH-series plates (see Section 3.4 and Section 9) |
| Single-Camera Tracking | ByteTrack, with the OCR-read plate string itself used to re-associate a track after temporary occlusion | Avoids the cost/complexity of a learned visual re-identification model for the single-camera case, since the plate string is already a strong identity signal once read confidently |
| Multi-Camera Stitching | Precomputed camera-pair travel-time adjacency (derived from road-network routing data) + shortest-path/beam-search matching over candidate detections | Reduces the identity-resolution problem (Section 4.2) to a fast, explainable, auditable computation rather than a black-box model, and produces a per-hop match-score breakdown that can be inspected |
| Road-Network Routing | Self-hosted routing engine (e.g., OSRM) over real road-network data (e.g., OpenStreetMap extracts) for the deployment area, with database-level road-snapping (e.g., pgRouting) | Required for GIS-accurate path plotting (Section 4.4) rather than straight-line approximations |
| Spatial/Time-Series Storage | PostgreSQL with PostGIS (spatial types/queries), pgRouting (road-network routing), and TimescaleDB (time-series optimization) | A single database engine can serve both the geospatial and time-series query patterns this system needs, with appropriate indexing (spatial GiST indexes, time-range BRIN indexes) |
| Caching/Real-Time Alerting | Redis — key-value lookups for blacklist matching, geospatial queries for camera-proximity computations (e.g., neighbor-camera lookup if a camera goes offline), and a sliding time window for behavioral-anomaly detection (impossible-speed, loitering patterns) | Provides the low-latency lookups a real-time alert path requires, which a general-purpose relational query would not reliably deliver at the same latency |
| Object Storage | S3-compatible object storage (e.g., MinIO) | Raw frames, plate crop images, and other binary artifacts are stored outside the relational database, referenced by object key, to avoid database bloat |
| Backend API | FastAPI (async Python web framework), with a background task/worker system for heavier trajectory computations and a WebSocket channel for pushing real-time alerts | Async I/O suits a system with many concurrent read-heavy queries and a live-push requirement |
| Anomaly Detection | Rule-based checks (impossible-speed thresholds, revisit/loitering pattern detection over the Redis sliding window) as the primary mechanism, with an optional statistical/ML risk-scoring layer (e.g., Isolation Forest over travel-time features) as a secondary, additive signal | Rule-based checks are explainable and defensible; a purely learned anomaly model risks being a harder-to-justify black box for a defense-sector audience |

### 5.3 Data Model Reference

The core entities that any implementation of this system needs to model, at minimum:

- **Camera** — identity, geolocation, associated road segment, operational status.
- **Detection** — a single plate read event: which camera, what plate text, confidence
  score, which OCR engine produced it, timestamp (server-assigned, see Section 4.3),
  reference to the stored plate-crop image.
- **Track** — a single camera's continuous observation of one vehicle over a short window
  (the output of single-camera tracking).
- **Camera Adjacency** — precomputed travel-time bounds (minimum/maximum plausible transit
  time) between every pair of cameras, derived from road-network routing data.
- **Trajectory** — a stitched, multi-camera sequence of tracks for one plate, with a
  per-hop match-score breakdown and a road-network-snapped path geometry.
- **Blacklist entry** — a flagged plate with a reason and provenance (who added it, when).
- **Alert** — a triggered event (blacklist match, anomaly, or zone intrusion) with type,
  associated plate/camera, and timestamp.
- **Zone** — an operator-defined geographic polygon used for intrusion-style alerting.
- **Traffic rollup** — time-bucketed aggregate statistics (vehicle counts, average speeds)
  per camera/road-segment, feeding the macro-analytics dashboard.

---

## 6. Product / UX Documentation

### 6.1 Functional Requirements, Mapped to the Official Problem Statement

| Official Requirement | Corresponding System Capability |
|---|---|
| High-Accuracy ANPR & OCR Engine | Detection + recognition + validation pipeline (Section 5.2), evaluated against the named real-world degradation conditions (Section 4.1) |
| Single Plate Trajectory Tracking | Query-driven trajectory reconstruction: search a plate, retrieve its full cross-camera detection history with timestamps, direction, and a GIS-plotted, road-network-accurate route |
| Macro Traffic Flow and Movement Analytics | Aggregate dashboard: density heatmaps, origin-destination flow analysis, congestion/bottleneck detection, derived from the same underlying detection data |
| Alert System | Real-time blacklist-match alerting and behavioral-anomaly detection (impossible speed, loitering, zone intrusion) |

### 6.2 User Personas

- **Command-center operator** — the primary operational user: monitors live alerts,
  investigates specific vehicles, defines geographic zones of interest.
- **Traffic analyst** — consumes the macro-analytics dashboard for city planning and
  congestion-management purposes, generally not concerned with individual-vehicle tracking.
- **Evaluator/auditor** (relevant given the defense-PSU sponsor and the surveillance nature
  of the system) — a role concerned with the explainability and auditability of any
  vehicle-tracking match the system makes; this motivates the emphasis (Section 5.2, multi-
  camera stitching) on producing an inspectable per-hop match-score breakdown rather than
  an opaque "same vehicle: yes/no" output.

### 6.3 Core User-Facing Views

1. **Live operational map** — real-time camera status, active alerts, live traffic
   overview.
2. **Trajectory query interface** — search by plate number, view the reconstructed
   historical path with timestamps and per-hop confidence, and inspect the underlying
   plate-crop images that produced each detection (an auditability/proof mechanism).
3. **Analytics dashboard** — city-wide heatmaps, origin-destination flow visualization,
   congestion trend analysis.
4. **Command/operator tools** — zone-of-interest definition, blacklist management,
   contingency planning (e.g., understanding likely vehicle paths if a given camera becomes
   unavailable).

---

## 7. Frontend Technology Direction: React + Next.js

### 7.1 Why Next.js Is Added on Top of React

React alone is a UI-rendering library; it does not prescribe routing, data-fetching
patterns, server-side rendering, or build tooling — these are typically assembled from
separate tools (e.g., React Router, Vite, a separate API server). **Next.js is a
full-stack React framework** that provides these capabilities natively. As of the current
release generation (Next.js 16.x, 2026), the **App Router** (stable since Next.js 14) is
the standard, recommended routing paradigm and brings the following capabilities relevant
to this project's documented requirements:

- **React Server Components** — components can fetch data and render on the server by
  default, sending substantially less JavaScript to the client than a pure client-rendered
  React SPA. This benefits data-heavy, less-interactive views in this system — notably the
  **Analytics Dashboard's** initial data load and the **About/system-information** page —
  where content can be server-rendered rather than fetched client-side after a blank
  initial paint.
- **Nested layouts** — shared UI (e.g., the persistent sidebar/top-bar shell described in
  Section 6.3) can be defined once per route segment and is not re-rendered on navigation
  between pages, which both simplifies the codebase and improves perceived navigation
  performance.
- **Route Handlers** (Next.js's API-route mechanism) — allow a thin backend-facing API
  layer to live inside the same codebase as the frontend, which is useful both for a
  mock-data phase (serving fixture data through a realistic API shape) and, later, as a
  proxy/aggregation layer in front of the real FastAPI backend described in Section 5.2.
- **Built-in image optimization** — directly relevant to the **Proof Gallery** concept
  (Section 6.3): the many plate-crop images shown per trajectory query benefit from
  automatic resizing/format optimization rather than being served as raw, unoptimized
  files.
- **Streaming and Suspense** — allows a data-heavy page (e.g., Analytics) to progressively
  reveal content as different data sources resolve, rather than blocking the entire page
  behind the slowest query.

### 7.2 An Important Architectural Nuance: Where Server Rendering Does and Doesn't Apply

Not every part of this system benefits equally from Next.js's server-rendering model. The
**map-based views** (Live/Surveillance map, Trajectory replay, Analytics heatmap, Command
Center) are built on MapLibre GL JS and deck.gl, both of which are inherently
**client-side, WebGL-driven libraries** — they require a browser environment and cannot be
server-rendered. In Next.js's App Router model, these components must be explicitly marked
as Client Components (the `'use client'` directive) and are hydrated/rendered in the
browser exactly as they would be in a plain React SPA. Next.js's server-rendering
advantages apply most directly to the **surrounding page shell, initial data fetches, the
Landing page, the About page, and static/semi-static analytics summaries** — not to the
interactive map canvas itself. This distinction is documented here because it is a common
point of confusion: adopting Next.js does not make map-heavy views "server-rendered" in any
meaningful sense; it improves everything *around* them.

### 7.3 Practical Framework Comparison (React+Vite SPA vs. React+Next.js)

| Consideration | React + Vite (SPA) | React + Next.js (App Router) |
|---|---|---|
| Routing | Requires a separate library (e.g., React Router) | Built-in, file-system-based |
| Initial load for data-heavy pages | Client fetches after blank/loading initial paint | Can server-render with data already included |
| API layer | Fully separate backend required from the start | Can co-locate a thin API layer (Route Handlers) alongside the frontend |
| Image handling | Manual optimization/lazy-loading | Built-in `next/image` optimization |
| SEO / shareable links | Not a strong suit for a pure SPA | Stronger, if any public-facing pages are needed |
| Map-heavy interactive views | Naturally client-rendered, no mismatch | Must be explicitly opted into client-rendering per component — an extra but well-documented step |
| Deployment simplicity | Simple static hosting | Slightly more infrastructure-aware (though platforms like Vercel are built specifically for it) |

---

## 8. Competitive Differentiation / Unique Value Points

Relative to a baseline implementation that only satisfies the problem statement's literal
wording, the following design choices (established through project research) represent
genuine differentiation:

- **Auditability by design** — every cross-camera match exposes its underlying score
  components (plate similarity, time feasibility, elapsed time vs. expected range) rather
  than a single opaque confidence number, directly addressing the surveillance-system
  trust/accountability concern relevant to a defense-sector evaluator.
- **Graceful degradation as an architectural property** — critical infrastructure
  components (message queue, background task processing, object storage) are designed with
  explicit fallback behavior rather than being single points of failure, which is a
  genuinely desirable property for operational/defense software, not merely a hackathon
  convenience.
- **Explainable, rule-based anomaly detection as the primary mechanism**, with any
  ML-based risk scoring treated as an additive, secondary signal — favoring defensibility
  over a purely model-driven approach that would be harder to justify to an evaluator.
- **Road-network-aware trajectory plotting**, rather than straight-line approximations
  between camera coordinates, addressing a specific accuracy gap common in less rigorous
  implementations of this problem class.

---

## 9. Corrections & Fact-Verification Log

This log exists because specific factual errors were identified and corrected during the
research process. They are recorded here for completeness and so they are not
inadvertently reintroduced in any later documentation or implementation work.

1. **Indian plates and script**: An earlier research pass incorrectly asserted that
   plates from certain states (e.g., MH, UP, AP) require Devanagari-script OCR support.
   This is factually incorrect — Indian HSRP plates use Latin letters and Arabic numerals
   exclusively in the registration string, for every state, per the Central Motor Vehicle
   Rules (see Section 3.4). Any OCR-engine justification referencing Devanagari support is
   invalid and has been corrected throughout this document to cite angle/blur/rotation
   robustness instead.
2. **BH-series plate format**: An initial proposed validation regex covered only the
   standard state-code plate format and did not correctly validate BH-series plates, which
   have a structurally different layout (`YYBHNNNNXX` vs. `SSRRXXNNNN`). Corrected to
   require two independent validation patterns (Section 3.4, Section 5.2).
3. **YOLO26 model status**: An earlier assessment incorrectly treated "YOLO26" as a
   non-existent/hallucinated model name. Verified via research: YOLO26 is a real,
   current (2026) Ultralytics release, purpose-built for edge/CPU-constrained inference
   with NMS-free end-to-end inference and substantial CPU-inference speed improvements over
   the prior generation (YOLO11) — corrected and adopted as the documented detection-model
   choice (Section 5.2).
4. **Camera clock synchronization**: Identified as a named challenge in early research but
   initially left without a documented resolution approach. Addressed by specifying
   server-side ingestion timestamping as the source of truth, with a tolerance window
   applied in trajectory time-feasibility calculations (Section 4.3).
5. **Redis feature usage**: An initial design conflated blacklist lookup (a simple
   key-value operation) with geospatial proximity search (relevant only to
   neighbor-camera/contingency-planning queries). Corrected to specify each Redis feature
   against its actual matching query pattern (Section 5.2).

---

## 10. Risks and Feasibility Notes (Documentation, Not Mitigation Planning)

- **OCR accuracy claims require a defined evaluation methodology.** A >90% accuracy figure
  is only meaningful relative to a specified test set and degradation-condition breakdown;
  an unqualified accuracy claim is not independently verifiable and should always be stated
  with its evaluation basis.
- **Cross-camera identity resolution has an inherent false-match risk** that scales with
  city size and camera density — more cameras and more vehicles increase the chance of two
  different vehicles producing similar plate-text reads within a feasible time window. This
  is a fundamental property of the problem, not an implementation defect, and any accuracy
  claims about trajectory reconstruction should be understood in that light.
- **Real deployment requires camera-network access and GIS data** that a research/
  prototype context typically cannot obtain (e.g., an actual municipal ANPR network, live
  RTSP feeds, or licensed high-resolution road-network data) — meaning any given
  implementation's demonstrated accuracy on illustrative/test data does not automatically
  generalize to a live deployment without further validation against real infrastructure.
- **Privacy and oversight considerations** are inherent to any city-wide vehicle-tracking
  system and are a legitimate part of the problem domain, independent of any specific
  implementation choice — a system capable of reconstructing any vehicle's movement history
  raises access-control and audit-logging considerations for who may query whose trajectory
  and why.

---

## 11. Glossary

| Term | Definition |
|---|---|
| ANPR / ALPR | Automatic Number Plate Recognition / Automatic License Plate Recognition — the general class of systems this problem statement concerns |
| OCR | Optical Character Recognition — the stage that converts an image of a plate into text |
| HSRP | High Security Registration Plate — the standardized, tamper-evident plate format mandated for Indian vehicles |
| BH-series | "Bharat series" vehicle registration — a 2021-introduced format allowing registration portability across Indian states |
| GIS | Geographic Information System — mapping/spatial-data systems used to plot and analyze location-based information |
| OD matrix / OD pattern | Origin-Destination matrix/pattern — an analytics representation of how traffic flows between pairs of locations |
| Re-identification (Re-ID) | The general computer-vision problem of recognizing that two observations (e.g., at different cameras) refer to the same entity |
| PostGIS | A spatial-data extension for PostgreSQL |
| pgRouting | A routing/network-analysis extension for PostgreSQL, used for road-network path computation |
| TimescaleDB | A time-series-optimized extension for PostgreSQL |
| SSR | Server-Side Rendering — rendering a page's content on the server before sending it to the browser, as opposed to rendering entirely in the client |
| React Server Components | A React feature (used by Next.js's App Router) allowing components to render on the server without shipping their code to the client |

---

## 12. Sources Consulted During Research

- Official SIH 2026 problem statement text for PS 26127 (Bharat Electronics Limited),
  as provided.
- Central Motor Vehicle Rules provisions governing Indian vehicle registration plate
  format and the BH-series registration scheme (general regulatory knowledge).
- Ultralytics YOLO26 release documentation/announcement (verified via web search,
  2026) — cited for the model's edge/CPU-inference performance characteristics.
- Next.js official documentation (App Router, Route Handlers, Server Components) and
  current release status (verified via web search, 2026) — cited for the App Router's
  stability status and feature set.
- General domain knowledge of ANPR system design, the NVIDIA AI City Challenge benchmark,
  and commercial ANPR platform capabilities, used for the comparative context in Section
  3.3.

*This document reflects the state of research as compiled; where any cited fact concerns a
fast-changing product or regulatory detail, it should be re-verified before being relied
upon in a formal submission.*
