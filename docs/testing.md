# Test methodology and results

## Final clean-package results — 2026-12-16

| Check | Result |
|---|---|
| ZIP extracted to a new directory; source/configuration structure checked | PASS |
| Fresh isolated Python environment; install pinned requirements | PASS |
| Fresh `npm ci` from extracted package lock | PASS |
| Backend HTTP/integration/unit/security tests | **16 passed**, 1 disclosed deprecation warning |
| Frontend API/localization/component tests | **6 passed** |
| Built-frontend Playwright/Chromium workflows against PostgreSQL 17 | **7 passed** |
| TypeScript strict + production Vite build | PASS |
| Fresh PostgreSQL Alembic upgrade/downgrade/re-upgrade | PASS |
| Alembic current/check | **0001 (head)**; no new upgrade operations |
| Native backend and built frontend startup | PASS |
| Compose YAML and Docker build-context structural checks | PASS (not runtime execution) |
| Docker image build / Compose engine startup | **UNVERIFIED — Docker unavailable** |
| Windows execution, other browsers, exhaustive acceptance suite | **UNVERIFIED** |

29 tests passed across the three suites; no skipped tests are counted as passes. Seven browser tests consolidate many steps and are not 20 independent workflow tests. The tested extracted executable source matches the final archive; final changes after those tests are documentation/test-evidence packaging only.

### Fixed issues found during verification
- Short viewport made the sidebar sign-out unreachable: fixed sidebar scrolling/responsive height behavior and reran browser journeys.
- Offline test navigated before asynchronous local storage completed: added explicit wait for the completed-save confirmation.
- Repeated contact tests created identical messages: use a unique per-run message when asserting persistence.

Final command outputs are in test-results/backend-clean.txt, frontend-clean.txt, build-clean.txt and e2e-clean.txt.

Backend tests use an isolated shared in-memory SQLite engine and recreate only that test engine's tables. They test the full HTTP/API/database core journey, auth/rotation/logout, role escalation, practical files and certification, source isolation, real PDF page citations, deterministic draft review/practice, adaptive coverage, short answers, readiness math, simulation purity/comparison, freshness boundaries, local recovery, demo restrictions, contact and lab calculations.

Live browser tests use actual PostgreSQL 17, the FastAPI server and a built frontend through its same-origin proxy. They cover many steps in seven consolidated workflows; this is not a claim that every requested acceptance workflow is independently covered. Dev-only synthetic bank questions are not calibrated assessments.

Alembic upgrade → downgrade → upgrade and `alembic check` were run on a newly created disposable PostgreSQL database, not a reset of existing application data. No drift was detected. Docker CLI/engine and Windows runtime were unavailable, so container startup/image builds/Windows execution are UNVERIFIED, not passed or skipped-as-passed.

See test-results/ for command output and the final clean-package report. A Starlette warning about the TestClient HTTPX integration remains non-fatal and is disclosed.

## Reproduction

See README for Docker/Windows commands. For native development, apply migrations and seed a **new dedicated** test PostgreSQL database, start the API on 8000, build the frontend, and run `npm run preview -- --port 4173`. In frontend run `npm run test:e2e` (default base URL is http://localhost:4173), or set E2E_BASE_URL to the Compose origin.

Do not run browser workflows against production. Tests create persistent registrations/enrollments/submissions. Adaptive attempts are capped at five per assessment per account; use a fresh dedicated test database when demo attempts are exhausted. The demo reset intentionally refuses mixed demo/non-demo deployments.
