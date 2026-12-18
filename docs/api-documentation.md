# API documentation

All application routes are under /api/v1/. Request/response schemas: openapi.json. Native interactive API documentation: http://localhost:8000/docs. Compose exposes only frontend port 8080, so use the checked-in schema or access the backend through an explicitly configured development port if you need Swagger UI.

Authentication: Authorization: Bearer <access_token>. Access lasts 15 minutes; refresh lasts seven days. /auth/refresh rotates the digest and invalidates the previous session/access linkage; /auth/logout deletes it. Frontend retries an unauthorized authenticated request once through a shared refresh promise.

Groups: /auth; /courses; /enrollments/me; /assessments; /attempts; /adaptive-sessions; /submissions; /job-roles; /skill-twin/me; /skill-gap/me; /recommendations/me; /simulations; /trainer; /admin; /documents; /practice-drafts; /portfolios; /public/portfolios; /certificates; /skill-passport; /gamification; /notifications; /offline-packs; /integrations/catalogue; /labs/sampling.

Students see own records; trainers evaluate only courses they own and see only enrolled learners in heatmaps. Admins manage users; only super administrators may promote/demote administrator-level users. Publishing/revoking portfolios requires authentication; public reads have an unpredictable identifier. Private source downloads re-check enrollment/ownership every time.

Validation failures use 422; unauthenticated 401; forbidden 403; missing 404; already-completed/conflicting operations 409; oversize uploads 413; unavailable providers 503. Not every collection implements full requested pagination/filtering; see known issues.
