# Local video analysis

Run commands from `AI Model` using Python 3.12. The Vite development server proxies local requests under `/api/anpr` to port 8001. Keep the video API on loopback with one worker. Port 8000 remains available to the image scanner.

1. Follow the checkout and extraction steps in [the handoff](../../ANPR_INTEGRATION_HANDOFF.md). Extract saved crops only once to `output/frame_crops`. Preserve the archived SQLite file.
2. Install `backend/requirements.txt` for the saved viewer. For uploads install `backend/inference.txt` instead and initialize the pinned PaddleOCR submodule. The RT folders belong in `output` or the directory selected by `ANPR_MODELS`. This Windows installation also checks `%LOCALAPPDATA%\MargDrashti\models`.
3. Run the API and keep the terminal open. Start Vite separately from the repository root with `npm run dev -- --host 127.0.0.1`.

```powershell
$py = "$env:LOCALAPPDATA\MargDrashti\py312\Scripts\python.exe"
& $py -B -m uvicorn backend.main:app --host 127.0.0.1 --port 8001
```

Use the interpreter of your own virtual environment on other machines. The default writable location is `output`. To put the job database, uploads and crops on a drive with more space, set `ANPR_OUTPUT` to a private directory outside the web root before starting the server. Changing this directory switches the history shown. The original fixture remains separate. Uploaded files persist after cancellation. The local service has no multi-user authentication and should not be exposed publicly.

## Using the scanner

- **Saved scan** opens the original 4K video and archived observations. **Open replay** restores the annotated offline demo.
- **Upload video** only previews until **Start analysis**. Use a browser-decodable H.264 MP4 up to 512 MiB and 4K. Each run uses all frames, one preset and Awiros. The worker rejects non-increasing decoded presentation timestamps. Processing can take longer than playback.
- Register a verified camera and enter the recording start in IST to derive sightings. Positive clock adjustment adds seconds to the original time. Corrections are frozen at submission. `ANPR_VISIT_GAP` sets the maximum consecutive gap in seconds (default 0.5). No camera or time means scanner only.
- Open **Analysis history** to revisit a run. **Review camera sightings** shows groups of exact, format-valid reads with spatial continuity. Inspect the crop and video before approval. Only approved visits from the latest completed analysis of identical video bytes are searchable. A new completed run requires new review.
- **Trajectory → Real** searches local approvals. The time window filters daily matches in IST. Expanded journeys stay inside the date range. Unknown vehicle attributes are disabled. Dashed lines connect observations and do not establish the route taken.

## Verification

```powershell
& $py -B -m unittest discover -s . -p "test_*.py"
& $py -B -m backend.smoke output/check-3frames.mp4
```

Supply a short H.264 clip for the optional smoke test. It runs the six model/slicing configurations serially against a temporary database. It checks processing and evidence delivery. OCR accuracy requires separately verified transcripts.

