# Security implementation and review boundary

Implemented: Argon2 password hashing; HS256 JWT access lifetime; server-stored hashed rotating refresh digests; immediate access invalidation on logout/rotation; backend role/resource checks; role escalation restricted to superadmin; revocation when changing a user's role; one-use password reset token hashing/expiry; CORS allowlist; limited in-process auth/contact throttling; parameterized SQLAlchemy queries; size/type checked generated upload storage names; no uploaded code execution; portfolio consent/revocation; course-isolated documents; selected audit events.

Production startup rejects missing/weak JWT secret, non-PostgreSQL configuration, invalid APP_ENV and DEMO_MODE other than false. Demo endpoints return 404 and the seed refuses execution. Development sessions use a process-random key unless configured, so native server restarts invalidate sessions unless JWT_SECRET is set. Compose supplies a generated persistent local key.

Operational provisioning does not print or store plaintext passwords in source. `.env` must remain local. Never expose unreviewed development services or demo access publicly.

Not production certified: sessionStorage tokens, incomplete CSP/security headers, single-process rate limiting, incomplete account lifecycle/security audit, no malware scanner/resource sandbox for PDFs, no distributed/recovery/concurrency/load test, incomplete normalized constraints and no SSO/email transport. See KNOWN_ISSUES.md. Existing mitigations do not constitute compliance with government cybersecurity/privacy guidelines.
