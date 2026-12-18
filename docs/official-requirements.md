# STATSKILL AI — provisional requirements and official verification

Date: 2026-12-16.

## Authority and verification

**Official SIH26101 compliance: UNVERIFIED.** The user explicitly authorized implementation without the official statement and instructed that their supplied master specification be the provisional product requirements. No official judging criteria or government certification are inferred.

An official listing was located at https://sih.gov.in/sih2026PS . Page retrieval failed and a direct request returned HTTP 403. Searches did not yield primary-source text for the specific entry. Third-party mirrors are not accepted as official verification. ID SIH26101 is user-supplied; its official title, sponsoring organization/department and mandatory wording remain unverified.

## Required under the user contract — NOT certified official requirements

| Product requirement | Implemented surface | Evidence / limitation |
|---|---|---|
| Persistent full-stack application | frontend/, backend/, database/, Compose | Native PostgreSQL + browser journeys tested; Compose engine execution unverified |
| Authentication and RBAC | /auth, role/resource checks | Registration, rotation, logout, escalation/ownership tests |
| Courses, progress, practicals | /courses, /submissions | Browser core journey and attachment tests |
| Rubric verification | /submissions/{id}/evaluate | Evidence only on completion; course ownership enforced |
| Skill Twin and score history | /skill-twin/me | Radar + evidence-derived history; no separate score-history table |
| Skill gaps, target roles, readiness | job roles + requirements in JSON | Weighted formula tested; no competency_requirements table |
| Recommendations | /recommendations/me | Gap/skill matching; prerequisite graph and richer planning incomplete |
| Adaptive assessment | adaptive sessions | Non-repetition, coverage, hints, difficulty history, attempt limits |
| Uploaded-material quiz generation | documents + drafts | Deterministic cloze, trainer review; not an LLM |
| Grounded learning assistant | course document search | Lexical retrieval-only, pages/citations, enrolled-course isolation |
| iGOT / NSSTA recommendations | explicit synthetic catalogue + configurable adapter | No official API access or verified real programme records |
| Learner/staff dashboards | role navigation + backend authorization | Browser-tested learner/trainer/admin/superadmin |
| Full normalized schema and complete module list | Partial | Generic JSON store; see known issues |
| Automated tests / ZIP | backend/frontend/E2E and clean-package checks | Recorded results; not exhaustive acceptance coverage |

## Relevant additional features preserved

What-If simulation and comparison API; freshness separate from mastery; consent-based portfolios; verified-outcome badges/streaks; multilingual navigation; offline packs and cached lesson reading; trainer matching; intervention signals; PDF passports/certificates; public verification; notifications; admin analytics; audit records; public pages; local password recovery; educational sampling lab.

## External dependencies

- Official problem statement and framework validation require primary documents/domain review.
- Live iGOT catalogue/enrollment/completion and government SSO require authorized API contracts, onboarding and credentials. No live connection is claimed.
- NSSTA TPAC data must be sourced/verified before replacing demo records.
- Email, cloud storage, optional LLM/embeddings and production deployment require further implementation/configuration and testing.

## Unverified assumptions

All seeded roles, targets, competency mappings, courses, programme metadata, rubric defaults and assessment items are synthetic demonstration choices, not official standards. A profile is self-reported context, never verified competency. A score is the latest eligible authored assessment or trainer-reviewed practical evidence; this is a documented product policy, not a validated psychometric model. The project is not certified compliant with government cybersecurity/data-privacy guidelines.
