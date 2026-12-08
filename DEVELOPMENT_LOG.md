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
