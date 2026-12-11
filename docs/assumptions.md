# Assumptions (all guessed rules/numbers are configurable)
| Assumption | Default | Config |
|---|---|---|
| Fee tolerance: a bank amount within this of the payout is a fee, not a mismatch | 20000 minor units (KES 200) | FEE_TOLERANCE_MINOR (KES 200) |
| Date window for a fuzzy match | 3 days | DATE_WINDOW_DAYS |
| Confidence threshold below which a candidate is only 'possible' | 0.60 | CONFIDENCE_THRESHOLD |
| Aging buckets | 1-2, 3-5, 6+ days | fixed in domain/aging (ageBucket) |
| Maximum CSV rows per file | 10,000 | MAX_ROWS |
| Amounts in CSVs are major units (e.g. 10000.00) converted to integer minor units x100 | — | code |
| Reference date for aging defaults to today; demo passes 2026-12-11 | — | referenceDate field |
| PDF is generated with a minimal hand-written PDF writer, not Playwright, because Playwright/browser PDF could not be verified in this VM | — | src/lib/pdf.ts |
| Default store is in-memory; PostgreSQL via DATABASE_URL + migrations, BullMQ via REDIS_URL, when configured | — | env |
| Public Trustpilot themes (delayed payouts, shown complete but not received, 19 reviews) are taken from the build prompt, not re-measured here | — | — |

| Exact match also requires the posting date within the date window, otherwise the row is classified TIMING | 3 days | DATE_WINDOW_DAYS |
