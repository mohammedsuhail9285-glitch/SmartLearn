# STATSKILL AI (SmartLearn)

- **Live Frontend (Vercel):** https://smart-learn-sigma-eight.vercel.app
- **Live Backend API (Render):** https://smartlearn-zlji.onrender.com

> **Render Free-Tier Cold-Start Note:** The backend sleeps after inactivity on Render's free tier and takes **~50 seconds** to wake up on the first request. The login screen automatically sends a background `/api/v1/health` ping on mount to wake the API.

## Architecture Overview

- **Frontend (`frontend/`):** React 19 + TypeScript + Vite + Tailwind CSS, deployed on Vercel (`vercel.json` SPA rewrites) communicating via `VITE_API_URL` and Bearer JWT tokens (`sessionStorage`).
- **Backend (`backend/`):** FastAPI + SQLAlchemy (`pool_pre_ping=True`) + Alembic migrations + Neon PostgreSQL, deployed on Render with `slowapi` rate limiting, Argon2 password hashing, and rotating refresh tokens.
- **AI & Learning Features:** Gemini-grounded Doubt Assistant (SSE streaming) & MCQ Drafting with deterministic offline fallbacks; Future Scope Career Predictor; Skill Twin, Skill Unlock Map, Side-by-Side Role Diff, and SHA-256 Verified Skill Passports (`/verify/:hash` with QR code); Matriculation Syllabus (Classes 9–12) with Photo OCR -> YouTube lessons cached in PostgreSQL.
- **Clerk Google Sign-In Note:** Clerk production keys (`pk_live_...`) require a custom domain (not `*.vercel.app`), so Clerk development keys are expected while the frontend is hosted on `*.vercel.app`.

**Working, tested local-development application. Not a completed implementation of every item in the master specification, and not production certified.**

Official SIH26101 compliance: **UNVERIFIED**. Development without official verification was explicitly authorized by the user. The requested archive filename `STATSKILL_AI_COMPLETE.zip` is a delivery filename, not a claim of complete specification compliance.

## Windows CMD: installation and startup

Prerequisites:
- Docker Desktop with **Linux containers**, Docker Compose v2, and its engine running.
- Node.js **20.19+** (22 LTS also suitable) for the configuration script and optional frontend tests.
- Internet access for the first image/dependency download. Allow several minutes for the first build.
- Port **8080** available. PostgreSQL and the API are not exposed as separate host ports by Compose.

Extract the ZIP, open **Command Prompt**, and run from the extracted project directory:

```cmd
cd /d C:\path\to\statskill-ai
node --version
docker --version
docker compose version
scripts\configure.cmd
docker compose config --quiet
docker compose up --build -d
docker compose ps
docker compose exec backend python -m app.seed
start http://localhost:8080
```

Or, after checking the prerequisites:

```cmd
scripts\start.cmd
```

The configuration script creates random local database/JWT secrets in `.env`, without printing them, and preserves an existing `.env`. **Do not use blank `.env.example` values or share your generated `.env`.** Demo seeding is an explicit command, not automatic application startup. It is idempotent and forbidden in production.

Select **Student**, **Trainer**, **Admin**, or **Super admin** on the login screen. Demo identities and catalogue data are synthetic. The initial learner has a target role but no invented verified skill scores: take an assessment to create evidence.

### Stop, restart, and inspect

```cmd
docker compose logs --tail=100 backend frontend database
docker compose exec backend alembic current
docker compose stop
docker compose start
```

Use `docker compose down` to remove containers while preserving named data volumes. **Do not run `docker compose down -v` unless you explicitly intend to delete your local database and uploads.** Never reset a production database.

### Automated tests on Windows

Start the development Compose services first. Then:

```cmd
docker compose exec backend python -m pytest -q
cd frontend
npm ci
npm run test
npm run build
npx playwright install chromium
set E2E_BASE_URL=http://localhost:8080
npm run test:e2e
```

`npm run test:e2e` deliberately exercises registration, enrollment and other writes. Use an isolated development database, not real student records. Repeated adaptive demo sessions have a five-attempt cap; do not keep rerunning against an exhausted shared demo identity. See `docs/testing.md`.

The equivalent convenience command is `scripts\test.cmd`.

### Explicit demo-only reset

```cmd
docker compose exec backend python -m app.reset_demo --confirm-demo-owned-only
```

This refuses production, requires demo mode, and **refuses to run if any non-demo account exists**. It never deletes a non-demo account. Browser E2E registration creates such an account, so after E2E testing use a separate new development deployment for a fresh demonstration rather than deleting mixed data.

## Verified delivery checks

Clean-extracted project: **16 backend tests + 6 frontend tests + 7 browser workflows passed**; TypeScript/production build and native startup passed; PostgreSQL migration upgrade/downgrade/re-upgrade and schema-drift checks passed. Docker engine and Windows runtime remain unverified. See `docs/testing.md` for evidence and limitations.

## What works

- React 19/TypeScript/Vite/Tailwind responsive learner, trainer, admin and super-admin workspaces.
- Registration, Argon2 passwords, short-lived JWT access, hashed rotating refresh tokens, logout/access revocation, backend roles and resource ownership.
- Configurable target-role requirements and weighted verified attainment.
- Course catalogue, enrollment, lesson completion, manual course authoring.
- Authored assessments: single choice, multiple choice, true/false; exact-match short answers via API.
- Adaptive sessions with unseen question selection, bounded difficulty, hints, attempt caps and final evidence.
- Written/project practicals and safe file attachments; trainer rubric evaluation; duplicate-evaluation prevention.
- Persistent evidence, latest-score Skill Twin, radar, gap explanations, evidence timeline, freshness and reassessment links.
- Gap-ranked recommendations, illustrative What-If scenarios, owned-scenario comparison API.
- Private Career Outlook: analyze a user's pasted resume or text-based PDF/TXT transiently, explain skill-term overlap with available role pathways, and suggest courses mapped to missing catalogue skills. Any deterministic scope scores are unvalidated planning estimates, not reliable forecasts of employability, salary, or career success; no labor-market data is used.
- Authorized PDF/text uploads, page-preserving extraction and course-isolated retrieval-only source search.
- Deterministic source-grounded cloze quiz drafting, trainer JSON editing, approval/rejection, practice checking and flashcards. Practice never creates verified evidence.
- Course-owned cohort heatmap, repeated-failure support signals and course-expertise trainer matching.
- Read/unread notifications, live aggregate analytics, user-role administration, trainer applications and approval, audit events.
- Unique verified-outcome milestones and activity streaks.
- Consent-based public aggregate portfolios with revocation; eligibility-checked course certificates, public verification, PDF certificates and PDF skill passports.
- Downloadable study ZIPs; local-device lesson storage, deletion and actual offline reading with a service worker in production frontend builds.
- English/Tamil/Hindi navigation selection; marketing/about/features/how-it-works/contact/verification pages; local-development password recovery.
- Reproducible educational sampling lab on a synthetic population.

## Important limitations — read before using

The full gap list is in `docs/KNOWN_ISSUES.md`. In particular:

- Docker Compose configuration is included, but **Docker engine startup/build was not executable in the delivery environment**. Native FastAPI + PostgreSQL and the built frontend were run and browser-tested instead. Windows execution itself was not tested.
- No live iGOT/NSSTA enrollment, government SSO, email service, cloud object storage, or official competency-framework verification. The configurable catalogue adapter is NOT a verified official API contract.
- No configured generative LLM or semantic-embedding index. The honest local modes are lexical retrieval and deterministic cloze drafting, not fabricated AI responses or validated ML predictions.
- Career Outlook uses only explicit skill terms, the current role/course catalogue, the user's saved professional designation/qualifications, and their verified evidence. Resume content is not retained. The overlap measure is not a proficiency or success score, and the project has no live labor-market or job-demand data.
- Database uses four application tables plus Alembic metadata, including a generic JSON record store for many entities; it does **not** implement the full normalized table list in the specification.
- Institution/programme/cohort lifecycle management, full trainer scheduling/capacity, full report exports, complete UI translation, richer simulation/prerequisites, and production-scale security/performance work remain incomplete.
- Many features share entrypoint modules rather than the full proposed feature-folder architecture. Several requested libraries are installed but not integrated (e.g. React Hook Form/Zod); shadcn/ui is not included.
- End-to-end tests cover connected major journeys, not every acceptance criterion or all browsers. Synthetic assessment items demonstrate mechanics, not official statistical proficiency or real-world AI accuracy.

## Source layout

```text
frontend/          React source, tests, production Nginx image
backend/           FastAPI, SQLAlchemy models, engines, Alembic migrations, tests
database/         PostgreSQL schema snapshot and operational notes
scripts/           Windows setup/test scripts, package validation
docs/             Requirements/status, security, limitations, test evidence, API schema
docker-compose.yml
.env.example
```

## Native development (optional)

Use Python 3.13 and Node.js 20+. Python 3.12 compatibility is not separately verified. Start your own **dedicated UTF-8 PostgreSQL database**, then in CMD:

```cmd
cd backend
py -3.13 -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
set DATABASE_URL=postgresql+psycopg://YOUR_USER:YOUR_URL_ENCODED_PASSWORD@localhost:5432/YOUR_DATABASE
set APP_ENV=development
set DEMO_MODE=true
alembic upgrade head
python -m app.seed
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

In another CMD window:

```cmd
cd frontend
npm ci
npm run dev
```

Open `http://localhost:5173`. Vite proxies relative `/api` requests to the API; the browser never calls a sandbox-local host directly. For offline/service-worker tests, use `npm run build` followed by `npm run preview -- --port 4173` and open `http://localhost:4173` instead.

Without `DATABASE_URL`, native development falls back to SQLite for convenience. This is NOT the Compose/production database. Apply `alembic upgrade head` before starting either database mode.

## Production warning

Do not expose this development build publicly without completing the security review and outstanding requirements. Production requires `APP_ENV=production`, `DEMO_MODE=false`, an explicit PostgreSQL URL, a strong `JWT_SECRET`, HTTPS/reverse-proxy security, protected backups and operational review. Seed and demo endpoints are blocked in production.

Provision the first account explicitly without passwords in commands or source:

```cmd
docker compose exec backend python -m app.create_admin --email administrator@example.org --name "Platform Administrator"
```

It prompts for a 14+ character password and refuses to overwrite an existing account. Password recovery deliberately returns 503 in production until an email provider is implemented/configured.



## Planned Roadmap (v2)

- **Adaptive AI Mock Interview Simulator:** Resume- and Role-Diff-aware 5-question interviews with typed input plus browser voice capture (`SpeechRecognition` where supported), rubric scoring, and pacing/filler-word feedback.
- **Skill Decay Alerts & Spaced-Repetition Refreshers:** Track `last_verified_at` per skill and surface lightweight refresher quizzes on the Skill Unlock Map when topics haven't been practiced recently.
- **Trainer Cohort Skill-Gap Heatmap:** Aggregated batch readiness grid (learners × target-role skills) with one-click intervention nudges for weak areas.
- **GitHub Evidence Cross-Check:** Public GitHub repository scan to separate code-verified skills from self-reported skills on the Skill Passport.
- **Export Polish:** Downloadable `.ics` weekly study schedule and a copy-friendly LinkedIn credential drawer on `/verify/:hash`.

## Known Constraints & Trade-offs

- **Render free-tier cold start:** Initial API requests after idle periods can take ~50s to wake the server; the login page silently pings `/api/v1/health` on load to warm it up.
- **Auth:** Uses `Authorization: Bearer` tokens rather than cross-site `SameSite=Lax` cookies because the frontend (`vercel.app`) and backend (`onrender.com`) live on separate domains. Clerk stays on development keys until a custom domain is attached.
