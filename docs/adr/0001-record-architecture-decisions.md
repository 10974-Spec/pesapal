# ADR 0001: Record architecture decisions
Status: Accepted. Context: proposal demo, no Docker/Postgres in build VM. Decision: layered Fastify + TypeScript, pure domain, in-memory store by default with versioned Postgres migrations and BullMQ optional via env. Consequences: runs anywhere without infra; Postgres/Redis paths are present but not verified in this VM (see README limitations).
