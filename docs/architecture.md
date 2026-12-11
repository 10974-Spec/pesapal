# Architecture
```mermaid
flowchart LR
UI["Upload and report UI"] --> API["REST API"]
API --> DB[("PostgreSQL")]
API --> Q["Queue"]
Q --> W["Matching worker"]
W --> DB
API --> PDF["Dispute pack generator"]
```
Layered: routes (thin) > services > domain (pure, no framework/DB imports) > repositories (in-memory by default, Postgres migrations provided). Side effects (clock via referenceDate, queue) are injected/optional so tests are deterministic.
State machine: UPLOADED > VALIDATED > MATCHING > REPORTED; any step can move to FAILED.
