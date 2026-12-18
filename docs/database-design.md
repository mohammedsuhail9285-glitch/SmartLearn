# Database design

Authoritative migrations: backend/alembic/versions/0001_initial.py. PostgreSQL schema snapshot: database/schema.sql.

Tables:
- users: UUID-string ID, unique email, Argon2 hash, role, contextual profile JSON, target-role record reference.
- refresh_tokens: SHA-256 digest ID, user foreign key, UTC epoch expiry. Raw refresh tokens are never stored.
- skill_evidence: UUID-string ID, user foreign key, competency, numeric score, source record, feedback, UTC ISO timestamp. Unique (source, skill, owner) prevents duplicate source evidence.
- records: UUID-string ID, indexed kind/owner, owner foreign key, JSON data and UTC ISO timestamp. Kinds include courses, job roles, enrollments, assessments, attempts, submissions, documents, drafts, portfolios, simulations, certificates, notifications, audit events, trainer applications and enquiries.
- alembic_version: migration tracking.

IDs are UUID strings rather than native PostgreSQL UUID columns for the SQLite test fallback. Timestamps use UTC ISO strings/epoch rather than TIMESTAMPTZ. These are explicit specification deviations. Generic JSON relationships lack full foreign-key constraints; a future normalization migration is required before production scale.

Scores use the latest verified evidence per competency, not an unvalidated weighted ML model. Evidence chronology also supplies the score history/timeline. PostgreSQL row locks protect record-based submission/attempt evaluation; transactions commit all evidence with the final evaluation. Refresh rotation locks the old digest row. SQLite unit tests do not validate PostgreSQL concurrency.

Never reset a real database automatically. Demonstration reset is explicit, production-blocked and refuses non-demo users.
