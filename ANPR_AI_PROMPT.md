# ANPR developer orientation prompt

Open the repository in your AI coding assistant and paste the block below. The [performance handoff](ANPR_PERFORMANCE_HANDOFF.md) contains the complete plan.

```text
I am taking over Marg-Drashti ANPR performance optimization. Start with an assessment only. Do not install packages, edit files, stop jobs, upload footage, change network settings or start heavy benchmarks in this first response.

Read AGENTS.md and the newest DEVELOPMENT_LOG.md entries first. Read ANPR_PERFORMANCE_HANDOFF.md completely, then ANPR_INTEGRATION_HANDOFF.md and AI Model/backend/README.md. Check git status --short and the current commit against integration baseline 85565e1. Inspect actual code and flag any drift. Preserve contributors' work.

Explain the existing scanner, job worker, three detector presets, optional SAHI, Awiros, sightings and Real trajectory flow. Separate measured facts, estimates and proposals. The slow RT640 + SAHI upload produced 111 candidates in seven frames. Six seconds was the median gap between crop writes, not a direct OCR benchmark. The API waited one additional frame. The archived 644-row scan and three-frame smoke test are different datasets.

Assess this laptop's GPU, driver, VRAM, RAM, storage, dependencies and model availability using read-only checks. Verify PyTorch and Paddle support separately for GTX 1650 SM 7.5. Never assume CUDA detection means CUDA OCR. If a check is unavailable, say what remains unknown.

Give me the prioritized first benchmark plan, exact commands suitable for this machine, expected outputs, risks, quality metrics and rollback strategy. Start with a reproducible CPU baseline and local GPU detection without SAHI, then evaluate Awiros, early result publication and OCR batching. Reference the files and functions to change. Wait for authorization before implementation.

When authorized, follow the numbered milestones in the performance handoff. Keep all three detectors, optional SAHI, Awiros, frame-by-frame default, original evidence, demo replay, image scanner, review and trajectory navigation. No object tracking. Keep local access restrictions intact. Validate each change, report actual timings and accuracy separately, and update DEVELOPMENT_LOG.md with results and blockers. Do not invent performance numbers or substitute mock results for real data.
```
