# Known issues and limitations

This project is **not 100% complete** against the master specification and is not production hardened.

## Unverified external/runtime dependencies
1. Official SIH26101 requirements and compliance remain UNVERIFIED by explicit user waiver.
2. Docker CLI/engine was unavailable in the build workspace. Compose files and build contexts were checked structurally, but image builds and `docker compose up` were NOT executed. Windows CMD scripts were reviewed, not run on Windows.
3. Government SSO and iGOT enrollment/completion exchange are not implemented. Catalogue adapter demo mode is synthetic; configured mode expects an application-side JSON contract, not an asserted official iGOT contract. NSSTA TPAC entries are synthetic, not verified programmes.
4. Production email, Cloudinary/S3, semantic embeddings/pgvector and a configurable generative LLM workflow are absent. Retrieval is lexical, generation is deterministic cloze. No AI accuracy claims.

## Incomplete product requirements
5. Full normalized schema, all requested tables, independent competency-framework/category administration, institutions, programmes and explicit cohort membership management are absent. Many feature entities are JSON records; related IDs inside JSON lack database foreign keys. Domain services/endpoints and frontend features are not fully split into the requested folder architecture.
6. Learning recommendations lack a complete prerequisite graph, scheduling/preferences and learning-path editor. What-If uses fixed illustrative +10 gains, supports courses only, and has a comparison API but no rich comparison UI. No guarantee of skill gain is implied.
7. Trainer profiles/matching do not model scheduling, availability or capacity. Interventions cover repeated failures, not all inactivity/decline/missed-milestone rules.
8. Heatmap has course-owner privacy and scores/freshness, but not full filtering/sorting/report export or explicit cohorts. Admin analytics omit several requested distributions/completion/effectiveness/predictive views and system-setting controls.
9. English/Tamil/Hindi navigation is implemented, but full UI/form/error translation and locale-specific dates/numbers are incomplete. PDF typography uses standard Helvetica and is not validated for Tamil/Hindi display names.
10. PDF/text uploads only; no OCR, presentations, video transcription, semantic embedding pipeline or generated lesson-summary workflow. Draft editing uses JSON rather than a rich question editor. Approved generated practice is deliberately not verified skill evidence.
11. Authored short-answer support is exact-match through the API; the simple frontend authoring form creates one single-choice question. Adaptive thresholds are fixed, not trainer configurable; seed question difficulty coverage is small. The synthetic bank is not a calibrated psychometric instrument.
12. Rubrics have named maxima, assigned scores and overall feedback; independent per-criterion narrative feedback and competency-specific criterion mapping remain incomplete. Skills mapped to a practical course receive the same total rubric score.
13. Portfolio publishing consents to an aggregate view (display name/readiness/skills), not granular project/certificate/evidence-item selection. Public certificate verification intentionally excludes learner identity.
14. Gamification is computed from evidence; no independent immutable award-history ledger. Notifications have no push/email transport.
15. Offline lessons and app shell work; downloaded ZIPs include authorized documents. Browser cached PDF reading, download progress UI, robust content-version checking, storage quota UX and offline-work synchronization are incomplete. Offline study is never auto-verified.
16. Passport includes real evidence/certificate summaries, but no QR code, public identity verification service or well-paginated multilingual design. Certificates and PDFs are application-issued, not government-issued.
17. No complete course/role edit/delete interfaces, comprehensive assessment authoring UI, bulk management, full pagination/filter contracts or all administration settings.
18. Several requested frontend libraries are installed but unused; shadcn/ui is not integrated. Custom accessible native form controls are used instead. NumPy/Pandas/scikit-learn/Sentence Transformers are not required by the delivered deterministic engines and are not installed.

## Security / operational work remaining
19. Development JWTs are in sessionStorage (XSS-sensitive). A production cookie/BFF design, CSP, account lockout/distributed throttling, email verification, password breach checks, secret rotation and independent security review remain necessary. In-process rate limits do not work across multiple workers. No production deployment is authorized or certified.
20. File uploads are size/type checked and never executed, but no antivirus, full malicious-PDF isolation, deduplicated blob lifecycle or orphan cleanup job is provided. Deploy behind HTTPS with backups and resource limits after review.
21. Several multi-record update flows use row locks and uniqueness, but no concurrency/load/failover testing has been performed. Some JSON-backed invariants depend on application code.
22. Automated tests use SQLite for isolated backend tests and PostgreSQL for live browser journeys. No multi-browser, full accessibility, Windows, Docker runtime, large-load or exhaustive acceptance test suite. Freshness boundary is backend-tested, not a seeded 90-day browser scenario.
23. A Starlette TestClient deprecation warning about HTTPX remains; tests pass. It is recorded, not hidden.
24. The optional demo reset and interactive first-admin provisioning scripts have not been exercised destructively/interactively in final acceptance; reset refuses deployments with non-demo users to avoid data loss.

No skipped test is reported as passed. See IMPLEMENTATION_STATUS.md for stage-specific qualifications.
