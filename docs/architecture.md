# Architecture

STATSKILL AI is a modular-monolith-style local application, not microservices. React 19/TypeScript/Vite/Tailwind calls versioned FastAPI JSON APIs through a same-origin proxy. Nginx serves the production frontend and forwards /api to the backend; Vite provides the development proxy. PostgreSQL stores application data; a volume stores uploads. Alembic owns schema changes; application startup does not call create_all.

Backend code separates database models, deterministic engines, integration adapter and operational commands, but many endpoints/services remain concentrated in app/main.py. Frontend includes typed contracts, Axios token rotation, TanStack Query, Router, i18next, reusable statistic UI and rich workspaces; many feature views remain in src/main.tsx. This is a documented organizational deviation, not a fully feature-isolated architecture.

Trust boundaries: browser requests are untrusted; role/resource checks are server-side. Uploaded material is untrusted data. Retrieval never executes instructions or sends private documents to an external model. Public portfolios expose an explicit limited aggregate. Government catalogue demo mode is labeled synthetic and never writes external enrollment.

Evidence flow: authored assessment submission OR completed trainer rubric → immutable evidence rows → latest per-skill eligible score → gaps/readiness/recommendations derived from current data. Simulation and generated practice never write evidence. A course completion alone is not skill evidence.
