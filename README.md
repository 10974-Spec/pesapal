# Payout Reconciler

> **Unofficial demo — not affiliated with Pesapal.** A portfolio-quality proposal demo built from public information only, using synthetic data only. No real customer, payment or location data is used anywhere in this project.

## Problem
Public Trustpilot themes for Pesapal include delayed payouts and transfers shown as complete but not received (small sample, 19 reviews). Merchants need to see quickly which payouts do not match. Payout Reconciler lets a merchant accountant upload a payout export and a bank statement (both made-up in the demo), matches them, flags the rest, and tells the merchant what to do next — so cash-flow gaps are found in minutes, not at month-end, and support receives evidence, so disputes close faster.

## Architecture
```mermaid
flowchart LR
UI["Upload and report UI"] --> API["REST API"]
API --> DB[("PostgreSQL")]
API --> Q["Queue"]
Q --> W["Matching worker"]
W --> DB
API --> PDF["Dispute pack generator"]
```
Layered: routes (thin) > services > domain (pure rules, state machine) > repositories. The domain layer imports nothing from frameworks or the database. See [docs/architecture.md](docs/architecture.md).

## Quick start (3 commands)
```bash
pnpm install
pnpm dev        # or: pnpm build && pnpm start
curl localhost:3000/health
```
Requires Node >= 22 (built and tested here on Node 24.22.1, pnpm 12.29.0). By default the app runs on an **in-memory store and queue** — no database needed. With `DATABASE_URL` set, versioned migrations in `src/db/migrations/` apply to PostgreSQL; with `REDIS_URL` set, BullMQ is used for the reconcile queue. Docker Compose (`docker-compose.yml`) provides app + Postgres + Redis.

## Demo script
```bash
pnpm demo   # uploads simulators/payouts.csv + simulators/bank.csv, prints the report
```
The two made-up CSVs contain five planted problems, all found with reasons: **FEE_DIFFERENCE** (PSP-1002, bank KES 300 less), **TIMING** (PSP-1003, posted 5 days later), **MISSING_IN_BANK** (PSP-1004), **DUPLICATE** (PSP-1005 listed twice), **AMOUNT_MISMATCH** (PSP-1006, bank KES 3,000 less). The demo also fetches the dispute-pack PDF and the weekly digest. A bad-date file (`simulators/invalid-date.csv`) is rejected with row-level errors.

## API overview
OpenAPI: [`docs/openapi.yaml`](docs/openapi.yaml), served at `GET /docs`. Also `/health`, `/ready`, `/metrics`.

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/v1/imports` | Upload both CSV files (multipart `payouts` + `bank`, or JSON `{payoutCsv, bankCsv, referenceDate?}`) |
| GET | `/v1/imports/{id}` | Status and totals |
| GET | `/v1/imports/{id}/exceptions` | Unmatched payouts with reasons (paginated) |
| POST | `/v1/exceptions/{id}/resolve` | Mark resolved with a note |
| GET | `/v1/imports/{id}/dispute-pack.pdf` | Evidence PDF |
| GET | `/v1/digests/weekly` | Summary data |

Errors are one shape: `{ "code": "...", "message": "...", "requestId": "..." }`. Input is validated with Zod (unknown fields rejected); mutating endpoints accept `Idempotency-Key`; list endpoints paginate with `limit` + `cursor`.

## Design decisions and trade-offs
- **In-memory by default, Postgres/BullMQ optional:** the build VM has no Docker daemon or Postgres, so the demo must run without infra; the Postgres schema, migrations and BullMQ worker exist and are wired by env, but were not verified end-to-end here (see Limitations).
- **Exact match also requires the posting date inside the date window**, otherwise the row is classified TIMING rather than silently matched late.
- **Reference similarity:** fuzzy matching needs similarity ≥ 0.8 plus amount within fee tolerance plus date within window; mismatch classification needs similarity ≥ 0.9, because sequential references (e.g. PSP-1004 vs PSP-1005) score 0.86 and must not be treated as the same payout.
- **Dispute-pack PDF** is generated with a minimal hand-written PDF writer (`src/lib/pdf.ts`), not Playwright, because a browser PDF could not be verified in this VM. It produces a valid single-page PDF; swap in Playwright when a browser is available.
- **Confidence below the threshold (0.6) is shown as 'possible', never as matched.**

## Assumptions
See [docs/assumptions.md](docs/assumptions.md). Every guessed rule/number (fee tolerance KES 200, date window 3 days, confidence threshold 0.6, aging buckets 1-2 / 3-5 / 6+ days, max 10,000 rows) is configurable via env.

## Limitations
- **Docker Compose / real Postgres were not verified in this build VM** (no Docker daemon, no `psql`/Postgres available). The compose file and migrations are provided; integration tests against a real Postgres container are written to skip cleanly when Postgres is unavailable.
- No authentication (proposal demo, synthetic data only) — add auth before any real deployment. See [docs/security.md](docs/security.md).
- No performance or accuracy numbers are claimed; none were measured.
- Extras implemented: fuzzy matching, aging buckets, explain-why, document checklist, plus basic weekly digest and dispute-pack PDF (extras 5–6 in basic form, as the API contract requires them).

## Tests
```bash
pnpm lint && pnpm typecheck && pnpm test
pnpm test:coverage   # gate: 80% on src/domain and src/modules
```
25 tests: unit (state machine — every legal/illegal transition, matching, CSV parsing, property-based tests with fast-check), integration (full API flow, five planted problems, bad-date rejection, 404 error shape), e2e (demo scenario).

## Roadmap
- Real Postgres verification via Docker Compose; Playwright dispute-pack PDF; authenticated multi-merchant support; scheduled weekly digest email; support-ticket integration.

## Branch protection
Protect `main`: require passing CI and one review before merging (GitHub repository settings > Branches). Releases are tagged from `main`: `v0.1.0`, `v0.2.0`, `v1.0.0`.
