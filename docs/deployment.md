# Local startup and deployment boundary

Use the exact Windows CMD instructions in README.md. Compose has database health ordering, backend migration-before-start, a backend HTTP health check and an Nginx frontend. Named volumes preserve PostgreSQL and uploaded files. Only port 8080 is exposed.

First-time setup generates local secrets via scripts/configure.cmd (Node required). Run `docker compose config --quiet`, build/start, then explicitly seed development data. Seed is NOT automatic production startup. Stop without `-v` to preserve data. Production needs explicit APP_ENV=production and DEMO_MODE=false, protected secrets, reviewed HTTPS/proxy/backups and first-admin provisioning.

Native application startup was verified with PostgreSQL 17 and the built frontend using Vite preview. **Docker engine/image startup and Windows execution were not available/tested here**; do not misreport structural Compose validation as successful container startup.

Production integration/provider gaps are listed in KNOWN_ISSUES.md. No public deployment was performed or authorized.
