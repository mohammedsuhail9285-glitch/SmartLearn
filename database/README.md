# Database
Docker Compose runs PostgreSQL 17 on a private service network; no host database port is exposed.
Persistent data is in the postgres_data volume. Uploaded binaries are in the uploads volume, never relational columns.
Schema migrations: ../backend/alembic/versions.
Run `docker compose exec backend alembic current` to inspect the revision.
Never run `docker compose down -v` unless you intentionally authorize deleting all local application data.

The delivered schema uses normalized users, refresh tokens and skill evidence, with a generic JSON record table for several feature entities. This is an explicitly documented deviation from the master specification's fully normalized entity model. JSON record relationships lack full foreign-key enforcement; do not treat this build as production hardened.
