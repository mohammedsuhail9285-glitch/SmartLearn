import os
import tempfile

os.environ["DATABASE_URL"] = "sqlite://"
os.environ["JWT_SECRET"] = "test-secret-for-local-testing-only-123456789"
os.environ["UPLOAD_DIR"] = os.path.join(tempfile.gettempdir(), "statskill-test-uploads")
from sqlalchemy import create_engine, select
from sqlalchemy.pool import StaticPool
from app import db

db.engine = create_engine(
    "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
)
db.Session.configure(bind=db.engine)
from app.main import app, limits
from app.db import Base, Record
from fastapi.testclient import TestClient
from app.seed import seed
from app.engines import readiness, next_difficulty
import pytest


@pytest.fixture(autouse=True)
def clean():
    limits.clear()
    Base.metadata.create_all(db.engine)
    seed()
    yield
    Base.metadata.drop_all(db.engine)


@pytest.fixture
def c():
    return TestClient(app)


def auth(c, role="student"):
    r = c.post("/api/v1/auth/demo", json={"role": role})
    assert r.status_code == 200
    return {"Authorization": "Bearer " + r.json()["access_token"]}


def test_core_journey(c):
    h = auth(c)
    t = auth(c, "trainer")
    a = auth(c, "admin")
    role = c.get("/api/v1/job-roles", headers=h).json()[0]
    assert (
        c.put(
            "/api/v1/students/me/target-role", headers=h, json={"role_id": role["id"]}
        ).status_code
        == 200
    )
    ass = c.get("/api/v1/assessments", headers=h).json()[0]
    attempt = c.post(f"/api/v1/assessments/{ass['id']}/attempts", headers=h).json()
    assert "correct" not in attempt["questions"][0]
    url = f"/api/v1/attempts/{attempt['id']}/submit"
    assert (
        c.post(
            url, headers=h, json={"answers": {"0": [1], "1": [0, 1], "2": [1]}}
        ).status_code
        == 200
    )
    assert c.post(url, headers=h, json={"answers": {}}).status_code == 409
    before = c.get("/api/v1/skill-twin/me", headers=h).json()
    assert before["skills"]
    assert c.get("/api/v1/recommendations/me", headers=h).json()
    course = next(
        x
        for x in c.get("/api/v1/courses", headers=h).json()
        if ass["skill"] in x["skills"]
    )
    cid = course["id"]
    assert c.post(f"/api/v1/courses/{cid}/enroll", headers=h).status_code == 200
    assert (
        c.post(f"/api/v1/courses/{cid}/lessons/0/complete", headers=h).status_code
        == 200
    )
    sub = c.post(
        "/api/v1/submissions",
        headers=h,
        json={
            "course_id": cid,
            "title": "Practical report",
            "content": "A reproducible and sufficiently detailed report.",
        },
    ).json()
    url = f"/api/v1/submissions/{sub['id']}/evaluate"
    body = {"criteria": [25, 25, 25, 25], "feedback": "Meets the documented criteria."}
    assert c.post(url, headers=h, json=body).status_code == 403
    assert c.post(url, headers=t, json=body).status_code == 200
    after = c.get("/api/v1/skill-twin/me", headers=h).json()
    assert after["readiness"] > before["readiness"]
    assert len(after["evidence"]) == 2
    assert c.post(url, headers=t, json=body).status_code == 409
    assert c.get("/api/v1/trainer/heatmap", headers=t).json()
    assert c.get("/api/v1/admin/analytics", headers=a).json()["verified_evidence"] == 2


def test_auth(c):
    r = c.post(
        "/api/v1/auth/register",
        json={
            "name": "New Learner",
            "email": "new@example.test",
            "password": "long-enough-password",
        },
    )
    assert r.status_code == 200
    token = r.json()["refresh_token"]
    assert (
        c.post("/api/v1/auth/refresh", json={"refresh_token": token}).status_code == 200
    )
    assert (
        c.post("/api/v1/auth/refresh", json={"refresh_token": token}).status_code == 401
    )
    assert (
        c.post(
            "/api/v1/auth/login",
            json={"email": "new@example.test", "password": "wrong"},
        ).status_code
        == 401
    )
    assert c.get("/api/v1/admin/analytics", headers=auth(c)).status_code == 403
    assert c.get("/api/v1/courses").status_code == 401


def test_rag_drafts_isolation(c):
    h = auth(c)
    t = auth(c, "trainer")
    cs = c.get("/api/v1/courses", headers=h).json()
    cid = cs[0]["id"]
    assert (
        c.post(
            f"/api/v1/courses/{cid}/doubt-assistant",
            headers=h,
            json={"question": "sampling"},
        ).status_code
        == 403
    )
    c.post(f"/api/v1/courses/{cid}/enroll", headers=h)
    text = b"Stratification partitions populations into meaningful distinct statistical groups. Sampling uncertainty requires transparent documentation and careful validation."
    r = c.post(
        f"/api/v1/courses/{cid}/documents",
        headers=t,
        files={"file": ("notes.txt", text, "text/plain")},
    )
    assert r.status_code == 200
    doc = r.json()["id"]
    assert (
        c.post(
            f"/api/v1/courses/{cid}/doubt-assistant",
            headers=h,
            json={"question": "Explain stratification"},
        ).json()["citations"][0]["page"]
        == 1
    )
    assert (
        c.post(
            f"/api/v1/courses/{cid}/doubt-assistant",
            headers=h,
            json={"question": "xylophone"},
        ).json()["citations"]
        == []
    )
    draft = c.post(f"/api/v1/documents/{doc}/draft-quiz", headers=t)
    assert draft.status_code == 200
    assert (
        c.post(
            f"/api/v1/trainer/content-drafts/{draft.json()['id']}/approve", headers=t
        ).status_code
        == 200
    )
    assert c.get("/api/v1/skill-twin/me", headers=h).json()["evidence"] == []
    assert (
        c.post(
            f"/api/v1/courses/{cs[1]['id']}/doubt-assistant",
            headers=h,
            json={"question": "stratification"},
        ).status_code
        == 403
    )


def test_simulation_portfolio_exports(c):
    h = auth(c)
    cid = c.get("/api/v1/courses", headers=h).json()[0]["id"]
    before = c.get("/api/v1/skill-twin/me", headers=h).json()
    assert (
        c.post("/api/v1/simulations", headers=h, json={"course_ids": [cid]}).status_code
        == 200
    )
    assert (
        c.get("/api/v1/skill-twin/me", headers=h).json()["evidence"]
        == before["evidence"]
    )
    slug = c.post("/api/v1/portfolios/me/publish", headers=h).json()["slug"]
    p = c.get(f"/api/v1/public/portfolios/{slug}")
    assert p.status_code == 200
    assert "email" not in p.json()
    c.post("/api/v1/portfolios/me/revoke", headers=h)
    assert c.get(f"/api/v1/public/portfolios/{slug}").status_code == 404
    assert c.get("/api/v1/skill-passport/me/pdf", headers=h).content.startswith(b"%PDF")
    assert c.get(f"/api/v1/offline-packs/{cid}/download", headers=h).status_code == 403
    c.post(f"/api/v1/courses/{cid}/enroll", headers=h)
    assert c.get(f"/api/v1/offline-packs/{cid}/download", headers=h).content.startswith(
        b"PK"
    )


def test_career_outlook_is_explainable_and_transient(c):
    h = auth(c)
    roles = c.get("/api/v1/job-roles", headers=h).json()
    desired_role = next(role for role in roles if role["title"] == "Data Analyst")
    resume = "I have used Python and SQL to prepare reports and validate datasets."
    response = c.post(
        "/api/v1/career-outlook/me",
        headers=h,
        data={
            "resume_text": resume,
            "desired_role_id": desired_role["id"],
        },
    )
    assert response.status_code == 200
    result = response.json()
    assert result["paths"][0]["title"] == "Data Analyst"
    assert result["paths"][0]["alignment_percent"] == 60
    assert {item["skill"] for item in result["detected_skills"]} >= {
        "Python",
        "SQL",
    }
    assert "not a proficiency" in result["notice"]
    assert resume not in response.text
    before_evidence = c.get("/api/v1/skill-twin/me", headers=h).json()["evidence"]
    assert c.post(
        "/api/v1/career-outlook/me",
        headers=h,
        files={"file": ("resume.txt", b"Python, SQL, and survey design", "text/plain")},
    ).status_code == 200
    import io
    from reportlab.pdfgen import canvas

    pdf_buffer = io.BytesIO()
    pdf = canvas.Canvas(pdf_buffer)
    pdf.drawString(40, 700, "Python and SQL resume")
    pdf.save()
    pdf_response = c.post(
        "/api/v1/career-outlook/me",
        headers=h,
        files={"file": ("resume.pdf", pdf_buffer.getvalue(), "application/pdf")},
    )
    assert pdf_response.status_code == 200
    assert {item["skill"] for item in pdf_response.json()["detected_skills"]} >= {
        "Python",
        "SQL",
    }
    assert c.post("/api/v1/career-outlook/me", headers=h, data={}).status_code == 422
    assert c.post(
        "/api/v1/career-outlook/me",
        files={"file": ("resume.exe", b"content", "application/octet-stream")},
    ).status_code == 401
    assert c.get("/api/v1/skill-twin/me", headers=h).json()["evidence"] == before_evidence
    with db.Session() as session:
        assert not session.scalars(
            select(Record).where(Record.kind == "career_outlook")
        ).all()


def test_future_scope_prediction_with_student_details(c):
    h = auth(c)
    roles = c.get("/api/v1/job-roles", headers=h).json()
    analyst = next(role for role in roles if role["title"] == "Data Analyst")

    entry_res = c.post(
        "/api/v1/career-outlook/me",
        headers=h,
        data={
            "resume_text": "Python basics",
            "education_level": "High School",
            "years_experience": "0",
            "current_status": "Student",
            "interests": "Analytics",
        },
    )
    assert entry_res.status_code == 200
    entry_scope = entry_res.json()["future_scope"]
    assert 0 <= entry_scope["overall_scope_score"] <= 100
    assert entry_scope["student_context"]["education_level"] == "High School"
    assert entry_scope["student_context"]["years_experience"] == 0.0
    assert len(entry_scope["growth_trajectory"]) == 3

    strong_res = c.post(
        "/api/v1/career-outlook/me",
        headers=h,
        data={
            "resume_text": "Python, SQL, Survey Design, Data Quality, and Data Privacy projects",
            "desired_role_id": analyst["id"],
            "education_level": "Master's Degree",
            "years_experience": "5",
            "current_status": "Data Analyst",
            "interests": "Data Analyst, AI/ML",
        },
    )
    assert strong_res.status_code == 200
    strong_scope = strong_res.json()["future_scope"]
    assert strong_scope["overall_scope_score"] > entry_scope["overall_scope_score"]
    assert strong_scope["predicted_roles"][0]["title"] == "Data Analyst"
    assert (
        strong_scope["predicted_roles"][0]["projected_fit_percent"]
        >= strong_scope["predicted_roles"][0]["current_fit_percent"]
    )
    assert len(strong_scope["predicted_roles"][0]["career_ladder"]) >= 2
    assert len(strong_scope["skill_versatility"]) >= 1
    assert len(strong_scope["action_plan"]) >= 1
    assert strong_scope["predicted_roles"][0]["interest_match"] is True
    assert "unvalidated planning aids" in strong_scope["confidence_note"]
    assert "no labor-market data is used" in strong_scope["confidence_note"]
    assert "not a reliable forecast" in strong_res.json()["notice"]


def test_matriculation_syllabus_youtube_links(c):
    assert c.get("/api/v1/matriculation/syllabus").status_code == 401
    h = auth(c)
    res = c.get("/api/v1/matriculation/syllabus", headers=h)
    assert res.status_code == 200
    body = res.json()
    assert body["total_questions"] >= 45
    assert body["classes"] == ["Class 9", "Class 10", "Class 11", "Class 12"]
    assert "Mathematics" in body["subjects"]
    for unit in body["units"]:
        for chapter in unit["chapters"]:
            for q in chapter["questions"]:
                assert q["youtube_url"].startswith("https://www.youtube.com/watch?v=")

    filtered = c.get(
        "/api/v1/matriculation/syllabus",
        headers=h,
        params={"class_level": "Class 10", "subject": "Mathematics"},
    )
    assert filtered.status_code == 200
    assert len(filtered.json()["units"]) == 1
    assert filtered.json()["units"][0]["subject"] == "Mathematics"

    resolved = c.post(
        "/api/v1/matriculation/resolve-question",
        headers=h,
        json={"question_text": "State Newton's second law of motion and derive F = ma"},
    )
    assert resolved.status_code == 200
    rdata = resolved.json()
    assert rdata["youtube_url"].startswith("https://www.youtube.com/watch?v=")
    assert rdata["matched_question"]["subject"] == "Science"


def test_math():
    assert (
        readiness(
            [
                {"skill": "P", "target": 80, "weight": 1},
                {"skill": "D", "target": 70, "weight": 1},
                {"skill": "S", "target": 90, "weight": 1},
            ],
            {"P": 60, "D": 70, "S": 45},
        )
        == 75
    )
    assert next_difficulty(3, 81) == 4
    assert next_difficulty(3, 59) == 2
    assert next_difficulty(3, 80) == 3


def test_logout_revokes_access(c):
    r = c.post("/api/v1/auth/demo", json={"role": "student"}).json()
    h = {"Authorization": "Bearer " + r["access_token"]}
    assert c.get("/api/v1/auth/me", headers=h).status_code == 200
    c.post("/api/v1/auth/logout", json={"refresh_token": r["refresh_token"]})
    assert c.get("/api/v1/auth/me", headers=h).status_code == 401


def test_adaptive_coverage_and_limit(c):
    h = auth(c)
    aid = c.get("/api/v1/assessments", headers=h).json()[0]["id"]
    r = c.post(f"/api/v1/assessments/{aid}/adaptive-sessions", headers=h).json()
    sid = r["id"]
    seen = []
    for _ in range(3):
        assert "correct" not in r["question"]
        assert r["question"]["prompt"] not in seen
        seen.append(r["question"]["prompt"])
        r = c.post(
            f"/api/v1/adaptive-sessions/{sid}/answer", headers=h, json={"answer": [0]}
        ).json()
    assert r["completed"]
    assert len(seen) == 3
    assert len(c.get("/api/v1/skill-twin/me", headers=h).json()["evidence"]) == 1
    assert (
        c.post(
            f"/api/v1/adaptive-sessions/{sid}/answer", headers=h, json={"answer": [0]}
        ).status_code
        == 409
    )


def test_authoring_and_admin_boundaries(c):
    h = auth(c)
    t = auth(c, "trainer")
    a = auth(c, "admin")
    superh = auth(c, "superadmin")
    body = {
        "title": "Custom Role",
        "requirements": [{"skill": "Python", "target": 80, "weight": 2}],
    }
    assert c.post("/api/v1/job-roles", headers=h, json=body).status_code == 403
    assert c.post("/api/v1/job-roles", headers=a, json=body).status_code == 200
    body["requirements"][0]["target"] = 0
    assert c.post("/api/v1/job-roles", headers=a, json=body).status_code == 422
    user = c.get("/api/v1/auth/me", headers=h).json()
    assert (
        c.put(
            f"/api/v1/admin/users/{user['id']}/role",
            headers=a,
            json={"role": "superadmin"},
        ).status_code
        == 403
    )
    assert (
        c.put(
            f"/api/v1/admin/users/{user['id']}/role",
            headers=superh,
            json={"role": "trainer"},
        ).status_code
        == 200
    )
    assert c.get("/api/v1/auth/me", headers=h).status_code == 401


def test_certificate_and_attachment(c):
    h = auth(c)
    t = auth(c, "trainer")
    cid = c.get("/api/v1/courses", headers=h).json()[0]["id"]
    c.post(f"/api/v1/courses/{cid}/enroll", headers=h)
    assert c.post(f"/api/v1/courses/{cid}/certificate", headers=h).status_code == 409
    for i in [0, 1]:
        c.post(f"/api/v1/courses/{cid}/lessons/{i}/complete", headers=h)
    sub = c.post(
        "/api/v1/submissions",
        headers=h,
        json={
            "course_id": cid,
            "title": "Certificate practical",
            "content": "Reproducible method with verified results.",
        },
    ).json()
    sid = sub["id"]
    assert (
        c.post(
            f"/api/v1/submissions/{sid}/attachment",
            headers=h,
            files={"file": ("bad.exe", b"not allowed")},
        ).status_code
        == 422
    )
    assert (
        c.post(
            f"/api/v1/submissions/{sid}/attachment",
            headers=h,
            files={"file": ("report.txt", b"Practical evidence")},
        ).status_code
        == 200
    )
    assert (
        c.get(f"/api/v1/submissions/{sid}/attachment", headers=t).content
        == b"Practical evidence"
    )
    c.post(
        f"/api/v1/submissions/{sid}/evaluate",
        headers=t,
        json={"criteria": [25, 25, 25, 25], "feedback": "All criteria satisfied."},
    )
    cert = c.post(f"/api/v1/courses/{cid}/certificate", headers=h)
    assert cert.status_code == 200
    code = cert.json()["id"]
    assert c.get(f"/api/v1/certificates/verify/{code}").json()["valid"]
    assert c.get(f"/api/v1/certificates/{code}/pdf", headers=h).content.startswith(
        b"%PDF"
    )
    assert c.get("/api/v1/gamification/me", headers=h).json()["badges"]


def test_production_guards():
    import subprocess, sys
    from pathlib import Path

    env = {
        **os.environ,
        "PYTHONPATH": str(Path(__file__).resolve().parents[1]),
        "APP_ENV": "production",
        "JWT_SECRET": "",
        "DEMO_MODE": "true",
    }
    r = subprocess.run(
        [sys.executable, "-c", "import app.main"], env=env, capture_output=True
    )
    assert r.returncode != 0
    env.update(
        JWT_SECRET="secure-test-only-value-at-least-32-characters",
        DEMO_MODE="false",
        DATABASE_URL="postgresql+psycopg://unused@127.0.0.1/unused",
    )
    r = subprocess.run(
        [
            sys.executable,
            "-c",
            "from app.main import app;from fastapi.testclient import TestClient;assert TestClient(app).post('/api/v1/auth/demo',json={'role':'student'}).status_code==404",
        ],
        env=env,
        capture_output=True,
    )
    assert r.returncode == 0, r.stderr
    r = subprocess.run([sys.executable, "-m", "app.seed"], env=env, capture_output=True)
    assert r.returncode != 0


def test_recovery_and_trainer_approval(c):
    h = auth(c)
    a = auth(c, "admin")
    r = c.post(
        "/api/v1/trainer-applications",
        headers=h,
        json={"question": "Experienced statistical methods trainer"},
    )
    assert r.status_code == 200
    assert (
        c.post(
            f"/api/v1/admin/trainer-applications/{r.json()['id']}/approve", headers=a
        ).status_code
        == 200
    )
    c.post(
        "/api/v1/auth/register",
        json={
            "email": "reset@example.test",
            "password": "original-password",
            "name": "Reset Learner",
        },
    )
    r = c.post("/api/v1/auth/recovery", json={"email": "reset@example.test"})
    token = r.json()["development_token"]
    assert (
        c.post(
            "/api/v1/auth/reset-password",
            json={"token": token, "password": "new-long-password"},
        ).status_code
        == 200
    )
    assert (
        c.post(
            "/api/v1/auth/reset-password",
            json={"token": token, "password": "other-long-password"},
        ).status_code
        == 400
    )
    assert (
        c.post(
            "/api/v1/auth/login",
            json={"email": "reset@example.test", "password": "new-long-password"},
        ).status_code
        == 200
    )


def test_generated_practice_review_and_no_evidence(c):
    h = auth(c)
    t = auth(c, "trainer")
    cid = c.get("/api/v1/courses", headers=h).json()[0]["id"]
    c.post(f"/api/v1/courses/{cid}/enroll", headers=h)
    text = b"Stratification partitions populations into meaningful distinct statistical groups."
    doc = c.post(
        f"/api/v1/courses/{cid}/documents",
        headers=t,
        files={"file": ("notes.txt", text)},
    ).json()["id"]
    draft = c.post(f"/api/v1/documents/{doc}/draft-quiz", headers=t).json()
    id = draft["id"]
    assert (
        c.post(
            f"/api/v1/practice-drafts/{id}/check", headers=h, json={"answers": {}}
        ).status_code
        == 403
    )
    assert (
        c.put(
            f"/api/v1/trainer/content-drafts/{id}",
            headers=t,
            json={"questions": draft["questions"]},
        ).status_code
        == 200
    )
    c.post(f"/api/v1/trainer/content-drafts/{id}/approve", headers=t)
    assert c.get(f"/api/v1/courses/{cid}/practice-drafts", headers=h).status_code == 200
    response = c.post(
        f"/api/v1/practice-drafts/{id}/check", headers=h, json={"answers": {"0": [0]}}
    )
    assert response.status_code == 200
    assert response.json()["results"][0]["correct"]
    assert c.get(f"/api/v1/courses/{cid}/flashcards", headers=h).json()
    assert c.get("/api/v1/skill-twin/me", headers=h).json()["evidence"] == []


def test_lab_comparison_and_freshness(c):
    from app.engines import freshness
    from datetime import datetime, timezone, timedelta

    h = auth(c)
    cid = c.get("/api/v1/courses", headers=h).json()[0]["id"]
    sims = [
        c.post("/api/v1/simulations", headers=h, json={"course_ids": ids}).json()["id"]
        for ids in [[], [cid]]
    ]
    assert (
        len(c.post("/api/v1/simulations/compare", headers=h, json={"ids": sims}).json())
        == 2
    )
    lab = c.post(
        "/api/v1/labs/sampling", headers=h, json={"sample_size": 30, "trials": 200}
    )
    assert lab.status_code == 200
    assert 2 < lab.json()["observed_standard_error"] < 5
    assert (
        c.post(
            "/api/v1/labs/sampling", headers=h, json={"sample_size": 0, "trials": 200}
        ).status_code
        == 422
    )
    assert freshness((datetime.now(timezone.utc) - timedelta(days=91)).isoformat())
    assert not freshness(datetime.now(timezone.utc).isoformat())


def test_contact_and_short_answer(c):
    h = auth(c)
    t = auth(c, "trainer")
    a = auth(c, "admin")
    assert (
        c.post(
            "/api/v1/public/contact",
            json={
                "name": "Enquirer",
                "email": "contact@example.test",
                "message": "Please review my competency framework.",
            },
        ).status_code
        == 200
    )
    assert c.get("/api/v1/admin/enquiries", headers=a).json()
    authored = c.post(
        "/api/v1/assessments",
        headers=t,
        json={
            "title": "Short answer baseline",
            "skill": "SQL",
            "questions": [
                {
                    "prompt": "Name the row filtering SQL keyword.",
                    "type": "short",
                    "correct": "WHERE",
                    "explanation": "WHERE filters rows before aggregation.",
                    "difficulty": 2,
                }
            ],
        },
    ).json()["id"]
    attempt = c.post(f"/api/v1/assessments/{authored}/attempts", headers=h).json()["id"]
    assert (
        c.post(
            f"/api/v1/attempts/{attempt}/submit",
            headers=h,
            json={"answers": {"0": "where"}},
        ).json()["score"]
        == 100
    )
    session = c.post(
        f"/api/v1/assessments/{authored}/adaptive-sessions", headers=h
    ).json()["id"]
    assert (
        c.post(
            f"/api/v1/adaptive-sessions/{session}/answer",
            headers=h,
            json={"answer": "WHERE"},
        ).json()["score"]
        == 100
    )


def test_pdf_page_citations_and_trainer_ownership(c):
    import io
    from reportlab.pdfgen import canvas

    h = auth(c)
    t = auth(c, "trainer")
    a = auth(c, "admin")
    cid = c.get("/api/v1/courses", headers=h).json()[0]["id"]
    c.post(f"/api/v1/courses/{cid}/enroll", headers=h)
    out = io.BytesIO()
    pdf = canvas.Canvas(out)
    pdf.drawString(40, 700, "Introduction to statistical practice.")
    pdf.showPage()
    pdf.drawString(
        40, 700, "Stratification partitions the population into disjoint groups."
    )
    pdf.save()
    r = c.post(
        f"/api/v1/courses/{cid}/documents",
        headers=t,
        files={"file": ("reference.pdf", out.getvalue(), "application/pdf")},
    )
    assert r.status_code == 200
    result = c.post(
        f"/api/v1/courses/{cid}/doubt-assistant",
        headers=h,
        json={"question": "Explain stratification"},
    ).json()
    assert result["citations"][0]["page"] == 2
    new = c.post(
        "/api/v1/auth/register",
        json={
            "name": "Other Trainer",
            "email": "other@example.test",
            "password": "other-long-password",
        },
    ).json()
    c.put(
        f"/api/v1/admin/users/{new['user']['id']}/role",
        headers=a,
        json={"role": "trainer"},
    )
    new = c.post(
        "/api/v1/auth/login",
        json={"email": "other@example.test", "password": "other-long-password"},
    ).json()
    other = {"Authorization": "Bearer " + new["access_token"]}
    assert (
        c.post(
            f"/api/v1/courses/{cid}/documents",
            headers=other,
            files={"file": ("notes.txt", b"Text notes")},
        ).status_code
        == 403
    )


def test_cross_user_attempt_denied(c):
    h = auth(c)
    aid = c.get("/api/v1/assessments", headers=h).json()[0]["id"]
    attempt = c.post(f"/api/v1/assessments/{aid}/attempts", headers=h).json()["id"]
    new = c.post(
        "/api/v1/auth/register",
        json={
            "name": "Other Learner",
            "email": "second@example.test",
            "password": "second-long-password",
        },
    ).json()
    other = {"Authorization": "Bearer " + new["access_token"]}
    assert (
        c.post(
            f"/api/v1/attempts/{attempt}/submit", headers=other, json={"answers": {}}
        ).status_code
        == 403
    )


def test_prerequisite_learning_path_and_health_ai_mode(c, monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    assert c.get("/api/v1/health").json()["ai_mode"] == "retrieval-only / deterministic"
    monkeypatch.setenv("GEMINI_API_KEY", "test-key-123")
    assert (
        c.get("/api/v1/health").json()["ai_mode"]
        == "gemini-grounded + deterministic fallback"
    )
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)

    h = auth(c)
    recs = c.get("/api/v1/recommendations/me", headers=h).json()
    assert recs
    assert [r["recommended_order"] for r in recs] == list(range(1, len(recs) + 1))
    stages = [r["stage"] for r in recs]
    assert "Foundation" in stages
    assert "Next Stage" in stages
    first_next = stages.index("Next Stage")
    assert all(s == "Foundation" for s in stages[:first_next])
    for r in recs:
        assert "prerequisites_missing" in r
        assert "prerequisites_met" in r


def test_trainer_intervention_nudge(c):
    h = auth(c)
    t = auth(c, "trainer")
    me = c.get("/api/v1/auth/me", headers=h).json()
    res = c.post(f"/api/v1/trainer/interventions/{me['id']}/nudge", headers=h)
    assert res.status_code == 403
    nudge = c.post(f"/api/v1/trainer/interventions/{me['id']}/nudge", headers=t)
    assert nudge.status_code == 200
    assert nudge.json()["ok"] is True
    notifs = c.get("/api/v1/notifications/me", headers=h).json()
    assert any("Trainer Review Nudge:" in n["title"] for n in notifs)


def test_phase1_phase2_features(c):
    from app.ai_service import check_ai_rate_limit, reset_ai_state

    reset_ai_state()
    for _ in range(30):
        assert check_ai_rate_limit("u-test", limit=30, window=60) is True
    assert check_ai_rate_limit("u-test", limit=30, window=60) is False
    reset_ai_state()

    h = auth(c)
    t = auth(c, "trainer")
    fake_hash = "a" * 64
    res = c.post(
        "/api/v1/passport/attest",
        headers=h,
        json={
            "hash": fake_hash,
            "learner_name": "Ananya Rao",
            "target_role": "Data Analyst",
            "readiness": 42.5,
            "competencies": [
                {"skill": "Python", "score": 85, "target": 80, "gap": 0, "status": "Verified"}
            ],
            "generated_at": "2026-12-28T10:00:00Z",
        },
    )
    assert res.status_code == 200
    pub = c.get(f"/api/v1/passport/verify/{fake_hash}")
    assert pub.status_code == 200
    assert pub.json()["valid"] is True
    assert pub.json()["learner_name"] == "Ananya Rao"

    csv_res = c.get("/api/v1/trainer/cohort-export.csv", headers=t)
    assert csv_res.status_code == 200
    assert "student,email,skill,score,needs_refresh" in csv_res.text

    cid = c.get("/api/v1/courses", headers=h).json()[0]["id"]
    c.post(f"/api/v1/courses/{cid}/enroll", headers=h)
    stream_res = c.post(
        f"/api/v1/courses/{cid}/doubt-assistant/stream",
        headers=h,
        json={"question": "sampling"},
    )
    assert stream_res.status_code == 200
    assert '"type": "done"' in stream_res.text

    assert c.get("/api/v1/health").json()["db"] == "ok"
    bad_reg = c.post(
        "/api/v1/auth/register",
        json={"name": "Bad Email", "email": "not-an-email", "password": "long-enough-password"},
    )
    assert bad_reg.status_code == 422
