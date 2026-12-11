# Backlog
- `pnpm audit` (2026-12-11): 21 vulnerabilities — 1 low, 15 moderate, 2 high, 3 critical. Mostly transitive via Vitest/Vite (e.g. Vite <=6.4.3, GHSA-9jrq-w75r-8gcw) and glob via @vitest/coverage-v8. Dev-only paths; no production dependency advisories surfaced in the summary. Triage: upgrade Vitest when a patched release is available; do not ship audit failures silently.
- Postgres/BullMQ end-to-end verification via Docker Compose (blocked in this VM: no Docker daemon).
- Playwright dispute-pack PDF (replacing the minimal hand-written PDF writer) once a browser is available.
