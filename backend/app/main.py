import math, os, random, statistics, time, traceback
from datetime import date, timedelta
from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from sqlalchemy import select
from app.db import Evidence, Refresh, User
from app.deps import (
    DEMO,
    ENV,
    add,
    admin,
    audit,
    current,
    db,
    get,
    heatmap_data,
    limiter,
    limits,
    ph,
    public,
    requirements,
    rows,
    scores,
    staff,
    twin,
    view,
)
from app.engines import gaps
from app.routers import assessments, auth, courses, recommendations, skill_twin
from app.schemas import ContactInput, DraftEdit, Question, RoleUpdate, SamplingInput

app = FastAPI(
    title="STATSKILL AI",
    version="0.1.0",
    docs_url=None if ENV == "production" else "/docs",
    redoc_url=None if ENV == "production" else "/redoc",
    openapi_url=None if ENV == "production" else "/openapi.json",
)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)


@app.middleware("http")
async def rate_limit(request: Request, call_next):
    if request.url.path.endswith(
        (
            "/login",
            "/register",
            "/demo",
            "/recovery",
            "/reset-password",
            "/contact",
            "/career-outlook/me",
        )
    ):
        host = request.client.host if request.client else "127.0.0.1"
        q = limits[host]
        t = time.time()
        while q and q[0] < t - 60:
            q.popleft()
        if len(q) >= 30:
            return Response("Too many requests", 429)
        q.append(t)
    try:
        response = await call_next(request)
    except Exception:
        traceback.print_exc()
        response = JSONResponse(
            status_code=500,
            content={"detail": "Internal server error"},
        )
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["X-Frame-Options"] = "DENY"
    return response


app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv(
        "CORS_ORIGINS", "http://localhost:5173,http://localhost:8080"
    ).split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)


app.include_router(auth.router)
app.include_router(courses.router)
app.include_router(assessments.router)
app.include_router(skill_twin.router)
app.include_router(recommendations.router)


@app.get("/api/v1/trainer/content-drafts")
def drafts(u=Depends(current), s=Depends(db)):
    staff(u)
    return [view(r) for r in rows(s, "draft", u.id if u.role == "trainer" else None)]


@app.post("/api/v1/trainer/content-drafts/{id}/approve")
def approve(id: str, u=Depends(current), s=Depends(db)):
    staff(u)
    r = get(s, id, "draft")
    if u.role == "trainer" and r.owner != u.id:
        raise HTTPException(403, "Not your draft")
    if r.data["status"] != "draft":
        raise HTTPException(409, "Already approved")
    r.data = {**r.data, "status": "approved"}
    s.commit()
    return view(r)


@app.put("/api/v1/trainer/content-drafts/{id}")
def edit_draft(id: str, b: DraftEdit, u=Depends(current), s=Depends(db)):
    staff(u)
    r = get(s, id, "draft")
    if u.role == "trainer" and r.owner != u.id:
        raise HTTPException(403, "Not your draft")
    if r.data["status"] != "draft":
        raise HTTPException(409, "Only unpublished drafts can be edited")
    for q in b.questions:
        if (
            not isinstance(q.correct, list)
            or not q.correct
            or any(i < 0 or i >= len(q.options) for i in q.correct)
        ):
            raise HTTPException(422, "Invalid draft answer mapping")
    r.data = {
        **r.data,
        "questions": [
            dict(
                **q.model_dump(),
                page=r.data["questions"][min(i, len(r.data["questions"]) - 1)].get(
                    "page", 1
                ),
            )
            for i, q in enumerate(b.questions)
        ],
    }
    s.commit()
    return view(r)


@app.post("/api/v1/trainer/content-drafts/{id}/reject")
def reject_draft(id: str, u=Depends(current), s=Depends(db)):
    staff(u)
    r = get(s, id, "draft")
    if u.role == "trainer" and r.owner != u.id:
        raise HTTPException(403, "Not your draft")
    if r.data["status"] != "draft":
        raise HTTPException(409, "Only drafts can be rejected")
    r.data = {**r.data, "status": "rejected"}
    s.commit()
    return view(r)


@app.get("/api/v1/trainer/heatmap")
def heatmap(u=Depends(current), s=Depends(db)):
    return heatmap_data(u, s)


@app.get("/api/v1/trainer/interventions")
def interventions(u=Depends(current), s=Depends(db)):
    staff(u)
    allowed = {x["id"] for x in heatmap_data(u, s)}
    out = []
    for student in s.scalars(select(User).where(User.role == "student")):
        if student.id not in allowed:
            continue
        attempts = [
            r
            for r in rows(s, "attempt", student.id)
            if r.data.get("status") == "completed"
        ]
        failures = sum(r.data.get("score", 100) < 60 for r in attempts)
        if failures >= 2:
            out.append(
                dict(
                    student_id=student.id,
                    student=student.name,
                    reason=f"{failures} assessment scores below 60%",
                    action="Offer a targeted review session and a lower-difficulty practice exercise.",
                )
            )
    return out


@app.post("/api/v1/trainer/interventions/{student_id}/nudge")
def nudge_student(student_id: str, u=Depends(current), s=Depends(db)):
    staff(u)
    student = s.get(User, student_id)
    if not student or student.role != "student":
        raise HTTPException(404, "Student not found")
    add(
        s,
        "notification",
        dict(
            title="Trainer Review Nudge: Targeted review session and practice exercise recommended.",
            read=False,
        ),
        student.id,
    )
    audit(s, u, "trainer_nudge", student.id)
    s.commit()
    return {"ok": True, "student_id": student.id}


@app.get("/api/v1/trainer/cohort-export.csv")
def export_cohort_csv(u=Depends(current), s=Depends(db)):
    staff(u)
    cohort = heatmap_data(u, s)
    lines = ["student,email,skill,score,needs_refresh"]
    for row in cohort:
        name = str(row.get("student", "")).replace('"', '""')
        email = str(row.get("email", "")).replace('"', '""')
        cells = row.get("cells", [])
        if not cells:
            lines.append(f'"{name}","{email}","",0,false')
        else:
            for cell in cells:
                sk = str(cell.get("skill", "")).replace('"', '""')
                sc = cell.get("score", 0)
                nr = str(bool(cell.get("needs_refresh", False))).lower()
                lines.append(f'"{name}","{email}","{sk}",{sc},{nr}')
    return Response(
        content="\n".join(lines),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="cohort-scores.csv"'},
    )


@app.get("/api/v1/trainer-matches/me")
def matches(u=Depends(current), s=Depends(db)):
    needed = {
        g["skill"] for g in gaps(requirements(s, u), scores(s, u.id)) if g["gap"] > 0
    }
    out = []
    for trainer in s.scalars(select(User).where(User.role == "trainer")):
        expertise = {
            skill for c in rows(s, "course", trainer.id) for skill in c.data["skills"]
        }
        shared = sorted(needed & expertise)
        if shared:
            out.append(
                dict(
                    id=trainer.id,
                    name=trainer.name,
                    matched_skills=shared,
                    explanation="Course-backed expertise addresses: "
                    + ", ".join(shared)
                    + ". Availability and capacity are not yet modeled.",
                )
            )
    return out


@app.post("/api/v1/trainer-applications")
def apply_trainer(b: Question, u=Depends(current), s=Depends(db)):
    if u.role != "student":
        raise HTTPException(409, "Only learners can apply")
    if any(r.data["status"] == "pending" for r in rows(s, "trainer_application", u.id)):
        raise HTTPException(409, "Application pending")
    r = add(
        s,
        "trainer_application",
        dict(qualifications=b.question, status="pending"),
        u.id,
    )
    s.commit()
    return view(r)


@app.get("/api/v1/admin/analytics")
def analytics(u=Depends(current), s=Depends(db)):
    admin(u)
    users = s.scalars(select(User)).all()
    students = [x for x in users if x.role == "student"]
    return dict(
        students=len(students),
        trainers=sum(x.role == "trainer" for x in users),
        courses=len(rows(s, "course")),
        enrollments=len(rows(s, "enrollment")),
        verified_evidence=len(s.scalars(select(Evidence)).all()),
        average_readiness=round(
            sum(twin(s, x)["readiness"] for x in students) / len(students), 2
        )
        if students
        else 0,
        audit=[view(r) for r in rows(s, "audit")][-50:],
    )


@app.get("/api/v1/admin/users")
def list_users(u=Depends(current), s=Depends(db)):
    admin(u)
    return [public(x) for x in s.scalars(select(User))]


@app.put("/api/v1/admin/users/{id}/role")
def update_role(id: str, b: RoleUpdate, u=Depends(current), s=Depends(db)):
    admin(u)
    if b.role not in ["student", "trainer", "admin", "superadmin"]:
        raise HTTPException(422, "Invalid role")
    target = s.get(User, id)
    if not target:
        raise HTTPException(404, "User not found")
    if id == u.id:
        raise HTTPException(409, "Cannot change own role")
    if (
        b.role in ["admin", "superadmin"] or target.role in ["admin", "superadmin"]
    ) and u.role != "superadmin":
        raise HTTPException(403, "Super administrator required")
    target.role = b.role
    for token in s.scalars(select(Refresh).where(Refresh.owner == id)):
        s.delete(token)
    audit(s, u, "user_role_changed", id)
    s.commit()
    return public(target)


@app.get("/api/v1/admin/trainer-applications")
def applications(u=Depends(current), s=Depends(db)):
    admin(u)
    return [
        dict(**view(r), name=s.get(User, r.owner).name)
        for r in rows(s, "trainer_application")
    ]


@app.post("/api/v1/admin/trainer-applications/{id}/approve")
def approve_trainer(id: str, u=Depends(current), s=Depends(db)):
    admin(u)
    r = get(s, id, "trainer_application")
    if r.data["status"] != "pending":
        raise HTTPException(409, "Already processed")
    r.data = {**r.data, "status": "approved"}
    s.get(User, r.owner).role = "trainer"
    audit(s, u, "trainer_approved", r.owner)
    s.commit()
    return view(r)


@app.get("/api/v1/admin/enquiries")
def enquiries(u=Depends(current), s=Depends(db)):
    admin(u)
    return [view(r) for r in rows(s, "enquiry")]


@app.get("/api/v1/notifications/me")
def notifications(u=Depends(current), s=Depends(db)):
    return [view(r) for r in rows(s, "notification", u.id)]


@app.post("/api/v1/notifications/{id}/read")
def read_notification(id: str, u=Depends(current), s=Depends(db)):
    r = get(s, id, "notification")
    if r.owner != u.id:
        raise HTTPException(403, "Not yours")
    r.data = {**r.data, "read": True}
    s.commit()
    return view(r)


@app.get("/api/v1/integrations/catalogue")
def integration(u=Depends(current), s=Depends(db)):
    from app.integrations.igot import IgotAdapter

    try:
        return IgotAdapter().fetch([view(c) for c in rows(s, "course")])
    except Exception:
        raise HTTPException(
            503,
            "Remote catalogue unavailable or adapter mapping is not configured; no live integration is claimed",
        )


@app.get("/api/v1/gamification/me")
def gamification(u=Depends(current), s=Depends(db)):
    es = s.scalars(select(Evidence).where(Evidence.owner == u.id)).all()
    badges = []
    if es:
        badges.append(
            dict(
                id="first-evidence",
                title="First verified step",
                explanation="Earned your first verified assessment or practical evidence.",
            )
        )
    for skill, score in scores(s, u.id).items():
        if score >= 80:
            badges.append(
                dict(
                    id="mastery-" + skill,
                    title=skill + " milestone",
                    explanation="Latest verified score is at least 80%.",
                )
            )
    days = {e.created[:10] for e in es}
    ordered = sorted(date.fromisoformat(d) for d in days)
    longest = 0
    run = 0
    previous = None
    for d in ordered:
        run = run + 1 if previous and d == previous + timedelta(days=1) else 1
        longest = max(longest, run)
        previous = d
    streak = 0
    cursor = date.today()
    if cursor.isoformat() not in days:
        cursor -= timedelta(days=1)
    while cursor.isoformat() in days:
        streak += 1
        cursor -= timedelta(days=1)
    return dict(
        badges=badges,
        current_streak=streak,
        longest_streak=longest,
        verified_activity_days=len(days),
        policy="Unique milestones; repeated attempts do not multiply badges. Passive viewing earns no skill badges.",
    )


@app.post("/api/v1/public/contact")
def contact(b: ContactInput, s=Depends(db)):
    if "@" not in b.email:
        raise HTTPException(422, "Valid email required")
    r = add(s, "enquiry", b.model_dump())
    s.commit()
    return dict(
        reference=r.id,
        message="Saved for local administrator review. No email has been sent.",
    )


@app.post("/api/v1/labs/sampling")
def sampling_lab(b: SamplingInput, u=Depends(current)):
    rng = random.Random(42)
    population = [rng.gauss(100, 20) for _ in range(10000)]
    means = [
        statistics.mean(rng.sample(population, b.sample_size)) for _ in range(b.trials)
    ]
    return dict(
        population_mean=round(statistics.mean(population), 3),
        observed_mean=round(statistics.mean(means), 3),
        observed_standard_error=round(statistics.stdev(means), 3),
        theoretical_standard_error=round(
            statistics.pstdev(population) / math.sqrt(b.sample_size), 3
        ),
        means=means[:30],
        notice="Educational Monte Carlo lab. Synthetic normal population; fixed seed 42 for reproducibility. No evidence is created.",
    )
