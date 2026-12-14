# Marg Drashti project index

Smart India Hackathon 2026, BEL problem statement 26127. Team Vyuh’s prototype combines an Ahmedabad traffic operations interface, a still-image ANPR scanner, and a Supabase persistence adapter. The submitted architecture describes the intended multi-camera system. This index records the checkout reviewed on 8 December 2026, based on commit `0d6de95` with local edits present.

## Runtime and entry points

| Path | Role |
| --- | --- |
| [AGENTS.md](AGENTS.md), [CLAUDE.md](CLAUDE.md) | Project instructions for Figma Make. `CLAUDE.md` delegates to `AGENTS.md`. |
| [package.json](package.json), [tsconfig.json](tsconfig.json), [.mise.toml](.mise.toml) | React 19, TypeScript, Vite 8, Tailwind CSS 4, Leaflet, Recharts, Lucide and Tesseract.js. Node 22 and pnpm 10 are prescribed for Make. Vite builds the app, and TypeScript checks it separately. Both pnpm and npm lockfiles are present. |
| [index.html](index.html), [src/main.tsx](src/main.tsx), [src/index.css](src/index.css) | HTML shell, React mount, global theme/fonts and Leaflet styles and assets. `src/vite-env.d.ts` loads Vite’s client types. |
| [vite.config.ts](vite.config.ts), [.figma/make/](.figma/make/) | Alias `@` to `src`, configure Vite/preview, apply Figma metadata and custom HTML slots, and support HMR and the design component kit. The Make folder contains install, dev, format, language server, route analysis and deployment hooks. Default port 8443. |
| [src/App.tsx](src/App.tsx), [Sidebar](src/components/Sidebar.tsx), [TopBar](src/components/TopBar.tsx) | In-memory screen navigation, shell, shared blacklist and alert state, and passing a plate into trajectory search. Initial blacklist and alerts may be seeded from fixtures. |
| [.env.example](.env.example), [utils/supabase/info.tsx](utils/supabase/info.tsx) | Example OCR provider configuration and generated public Supabase configuration. Active code has additional configuration such as the client publishable key override and the Edge Function’s server-side OCR token. |
| [.gitignore](.gitignore), [.gitattributes](.gitattributes), [public/favicon.svg](public/favicon.svg) | Generated/local state exclusions, Git LFS rules for assets and weights, and site icon. |

## Application screens

| Screen | Source and data |
| --- | --- |
| Landing | [Landing.tsx](src/views/Landing.tsx) presents feature, pipeline and demonstration copy. Several figures and stack descriptions are illustrative. |
| Live Map | [LiveMap.tsx](src/views/LiveMap.tsx) shows camera health, recent reads, alerts, corridors and heatmaps. A timer generates mock detections, alerts and count changes in its own React state. |
| Scanner | [Scanner.tsx](src/views/Scanner.tsx) accepts uploaded images, URLs and sample inputs. It polls localhost health, selects an OCR engine, previews crops and bounding boxes, supports manual correction and shows scan history and blacklist matches. |
| Trajectory Query | [TrajectoryQuery.tsx](src/views/TrajectoryQuery.tsx) searches fixed vehicle dossiers and renders a camera timeline, proof UI, co-sightings and anomalies. Proof thumbnails are stock images. Search accepts a plate passed by Scanner or Alerts, then queries the same fixture list. |
| Analytics | [Analytics.tsx](src/views/Analytics.tsx) renders hourly and weekly series, origin–destination flows and area drill-downs using fixture values. |
| Alerts | [Alerts.tsx](src/views/Alerts.tsx) filters, resolves and exports alerts and can open a plate in trajectory search. The next-camera hint ranks registered camera locations by distance. |
| Command & Control | [Control.tsx](src/views/Control.tsx) manages blacklist entries, browser-persisted zones and the camera registry presentation. Local zone configuration has no ingestion rules consumer. |
| Shared map | [LeafletMap.tsx](src/components/LeafletMap.tsx) draws OpenStreetMap tiles, geocoded markers, area polygons, canvas heatmaps and straight segments between camera coordinates. [CityMap.tsx](src/components/CityMap.tsx) is an unreferenced legacy SVG view with stale coordinate and road-edge types. |
| Shared fixtures | [mock.ts](src/data/mock.ts) defines the camera, vehicle, sighting-like hop, blacklist and alert types and supplies 24 geocoded camera nodes, vehicle dossiers, traffic series, density and areas. [useLocalStorage.ts](src/hooks/useLocalStorage.ts) is a standalone helper with no active importer found. |

## Service and event flow

1. **Still-image recognition.** `Scanner.runScan` calls [api.ts](src/services/api.ts). Its default path posts to FastAPI at `http://localhost:8000/ocr/scan`. The UI can explicitly select the [PlateRecognizer adapter](src/services/plateRecognizer.ts) with a token, or use [Tesseract.js](src/services/localAnpr.ts) in the browser. The browser OCR checks sample hints and filename/URL metadata before running OCR. The [Gemini adapter](src/services/geminiAnpr.ts) has no active importer, although Scanner contains unfinished settings references.
2. **Python inference.** [python/paddle_anpr_service.py](python/paddle_anpr_service.py) selects one highest-confidence COCO vehicle, estimates a plate crop with OpenCV heuristics and runs PaddleOCR when available. It validates standard and Bharat-series formats and includes a hardcoded watchlist. Failed reads substitute a preset or fixed plate with fabricated confidence. A URL from the client is passed as `image_base64`, which expects image bytes rather than a remote URL. The independent [anpr_pipeline.py](anpr_pipeline.py) CLI loops through YOLO detections, writes annotated images and crops and tries PaddleOCR or RapidOCR. It sends no events to the app. Its default checkpoint is the same generic `yolo11n.pt`, so a default detection box is not evidence that the object is a plate. `eng.traineddata` is a checked-in language asset. The browser worker initializes by language and has no explicit path to that file.
3. **Persistence.** The browser keeps recent scans in `localStorage` and attempts writes to the configured Edge Function. The [Hono server](supabase/functions/server/index.tsx) offers health, watchlist, alerts, scan history and a server-side PlateRecognizer proxy. [kv_store.tsx](supabase/functions/server/kv_store.tsx) wraps a Supabase table using the service role. The client base path and checked-in route prefix differ. Seed path and payload, alert mutations and telemetry also disagree. Client errors often fall back silently to local or fixture state. This audit did not verify which revision is deployed remotely.
4. **Downstream.** `ScanRecord` has a display-time string and filename but no camera identity, lane, direction or canonical event timestamp. No worker consumes those records for query, aggregation or rules. Scanner watchlist matches are result annotations. Live Map produces separate timer-generated alerts. The console consumes shared App state or its alert fixtures.

### API contract points

| Operation | Browser call | Checked-in Hono handler |
| --- | --- | --- |
| Root | `quick-worker/make-server-ec4e0eb8` under the Edge Functions URL | Handlers mounted at `/make-server-293b2723` |
| Seed watchlist | `POST /blacklist/seed` with `{ items }` | `POST /seed` with an array |
| Acknowledge or resolve | `POST /alerts/:id/ack` or `POST /alerts/:id/resolve` | `PATCH /alerts/:id` with a JSON patch |
| Telemetry | `GET /telemetry` | No telemetry handler |
| History | `GET`, `POST`, and `DELETE /scans` | Equivalent methods under the Hono prefix, with bounded KV history and no camera or capture-time query |

The browser supplies a public project credential. The checked-in Hono handlers contain no per-operator authorization for alert, watchlist or scan mutations. Hosting gateway and database policies require separate verification. `Documents/Project Info.txt` contains database credential material in tracked source. Treat it as exposed and rotate or revoke it through the owning account before sharing the repository or connecting real feeds.

## Offline video ANPR

[AI Model/](<AI Model/>) adds a separate Python pipeline. `process_video.py` runs a plate-specific YOLO detector, ByteTrack and the selected Awiros or PaddleOCR engine on local clips. It stores per-clip plate appearances and evidence in SQLite for `search_plates.py`. It has no caller in the React app or the existing FastAPI scanner. See [AI_MODEL_ANALYSIS.md](AI_MODEL_ANALYSIS.md) for the checkpoint inventory, runtime checks, data contracts and cross-camera integration gaps.

## Research, submission and assets

- [PS26127_Master_Documentation.md](PS26127_Master_Documentation.md) covers requirements, domain analysis, proposed architecture, data model, user roles and fact corrections. The copy in `src/imports` is byte-identical. `src/imports/pasted_text` contains an extended research brief and the four PNGs show historical design and scanner states.
- [README.md](README.md) describes a richer architecture, a 30-camera design and a Next.js tree from an earlier project direction. Cross-check those claims against the active entry points above. [guidelines/Guidelines.md](guidelines/Guidelines.md) mentions Astra UI packages absent from the current package manifest.
- [Documents](Documents/) contains the six-page submission deck, seven-page idea summary, portal submission screenshots, team logo, nomination and authorization records and project/team information. The deck outlines YOLO26, ByteTrack, Kafka, PostGIS, Redis, MinIO, FastAPI and WebSockets as part of the proposed system. The idea summary explicitly describes the prototype demonstration as using simulated multi-camera observations.

## Verification snapshot

- `npm run build` passed. Vite warned about future native config loader compatibility and a roughly 1.02 MB minified JavaScript chunk.
- `node node_modules/typescript/bin/tsc --noEmit` failed. `CityMap.tsx` references missing `ROAD_EDGES` and camera `x/y`. `localAnpr.ts` assumes a Tesseract `Page.words` shape absent from its types. Scanner has unresolved Gemini settings symbols and an out-of-contract engine label. Alerts has an invalid `truncate` style property.
- Both original Python entry points parsed successfully. The audit did not execute those two entry points with models. The later offline `AI Model/` pipeline has its own unit and smoke test results in [AI_MODEL_ANALYSIS.md](AI_MODEL_ANALYSIS.md). A labeled multi-camera benchmark remains unavailable in the reviewed files.
- Git was on `main` tracking `origin/main`. `package-lock.json` was already modified. Checking normal LFS status required writing to protected `.git/lfs`, so binary change status remains unverified.

See [SIH 26127 engineering analysis](SIH_26127_ANALYSIS.md) for requirement coverage and the proposed demonstration scope.
