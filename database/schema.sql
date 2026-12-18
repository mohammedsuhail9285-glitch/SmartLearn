-- STATSKILL AI PostgreSQL schema snapshot. Apply Alembic migrations, not this snapshot.

CREATE TABLE users (
	id VARCHAR(36) NOT NULL, 
	email VARCHAR(254) NOT NULL, 
	password VARCHAR(255) NOT NULL, 
	name VARCHAR(120) NOT NULL, 
	role VARCHAR(30) NOT NULL, 
	profile JSON NOT NULL, 
	target VARCHAR(36), 
	PRIMARY KEY (id), 
	UNIQUE (email)
)

;

CREATE TABLE records (
	id VARCHAR(36) NOT NULL, 
	kind VARCHAR(40) NOT NULL, 
	owner VARCHAR(36), 
	data JSON NOT NULL, 
	created VARCHAR(40) NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(owner) REFERENCES users (id)
)

;
CREATE INDEX ix_records_owner ON records (owner);
CREATE INDEX ix_records_kind ON records (kind);

CREATE TABLE refresh_tokens (
	id VARCHAR(64) NOT NULL, 
	owner VARCHAR(36) NOT NULL, 
	expires FLOAT NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(owner) REFERENCES users (id)
)

;

CREATE TABLE skill_evidence (
	id VARCHAR(36) NOT NULL, 
	owner VARCHAR(36) NOT NULL, 
	skill VARCHAR(80) NOT NULL, 
	score FLOAT NOT NULL, 
	source VARCHAR(36) NOT NULL, 
	feedback VARCHAR(2000) NOT NULL, 
	created VARCHAR(40) NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (source, skill, owner), 
	FOREIGN KEY(owner) REFERENCES users (id)
)

;
CREATE INDEX ix_skill_evidence_owner ON skill_evidence (owner);
