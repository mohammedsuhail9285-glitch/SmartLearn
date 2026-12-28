import os, secrets, hashlib, time, io, re, json, zipfile
from collections import defaultdict, deque
from pathlib import Path
from datetime import datetime, timezone
import jwt
from argon2 import PasswordHasher
from fastapi import FastAPI, Depends, HTTPException, UploadFile, File, Form, Request
from fastapi.responses import Response, StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sqlalchemy import select, delete
from dotenv import load_dotenv
from app.db import Session, User, Record, Evidence, Refresh, uid, now
from app.engines import (
    readiness,
    gaps,
    freshness,
    next_difficulty,
    predict_future_scope,
    order_learning_path,
)
from app.ai_service import (
    ai_mode_label,
    synthesize_doubt_answer,
    stream_doubt_answer,
    generate_mcq_drafts,
    cache_get,
    cache_set,
    check_ai_rate_limit,
)
from app.matriculation import get_matriculation_syllabus, resolve_question_to_youtube

load_dotenv(Path(__file__).resolve().parents[2] / ".env", override=False)

ENV = os.getenv("APP_ENV", "development")
if ENV not in ["development", "testing", "production"]:
    raise RuntimeError("Invalid APP_ENV")
if ENV == "production" and not os.getenv("DATABASE_URL", "").startswith("postgresql"):
    raise RuntimeError("Production requires an explicit PostgreSQL DATABASE_URL")
SECRET = os.getenv("JWT_SECRET", "")
if not SECRET:
    if ENV == "production":
        raise RuntimeError("JWT_SECRET is required")
    SECRET = secrets.token_urlsafe(48)
if ENV == "production" and (
    len(SECRET) < 32 or os.getenv("DEMO_MODE", "false").lower() != "false"
):
    raise RuntimeError("Insecure production configuration")
DEMO = ENV != "production" and os.getenv("DEMO_MODE", "true").lower() == "true"
UPLOAD = Path(os.getenv("UPLOAD_DIR", "uploads"))
UPLOAD.mkdir(exist_ok=True, parents=True)
app = FastAPI(title="STATSKILL AI", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv(
        "CORS_ORIGINS", "http://localhost:5173,http://localhost:8080"
    ).split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)
ph = PasswordHasher()
limits = defaultdict(deque)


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
        q = limits[request.client.host]
        t = time.time()
        while q and q[0] < t - 60:
            q.popleft()
        if len(q) >= 30:
            return Response("Too many requests", 429)
        q.append(t)
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


def db():
    with Session() as s:
        yield s


def current(request: Request, s=Depends(db)):
    try:
        token = request.headers.get("Authorization", "").removeprefix("Bearer ")
        p = jwt.decode(token, SECRET, algorithms=["HS256"])
        if p["type"] != "access":
            raise ValueError()
        session = s.get(Refresh, p.get("sid", ""))
        if not session or session.expires < time.time():
            raise ValueError()
        u = s.get(User, p["sub"])
        if not u:
            raise ValueError()
        return u
    except Exception:
        raise HTTPException(401, "Authentication required")


def staff(u):
    if u.role not in ["trainer", "admin", "superadmin"]:
        raise HTTPException(403, "Staff access required")


def admin(u):
    if u.role not in ["admin", "superadmin"]:
        raise HTTPException(403, "Administrator access required")


def public(u):
    return dict(
        id=u.id,
        name=u.name,
        email=u.email,
        role=u.role,
        profile=u.profile,
        target=u.target,
    )


def rows(s, kind, owner=None):
    q = select(Record).where(Record.kind == kind)
    if owner is not None:
        q = q.where(Record.owner == owner)
    return s.scalars(q).all()


def view(r):
    data = dict(r.data)
    if "attachment" in data:
        data["attachment"] = {"name": data["attachment"]["name"]}
    return dict(id=r.id, owner=r.owner, created=r.created, **data)


def add(s, kind, data, owner=None):
    r = Record(kind=kind, data=data, owner=owner)
    s.add(r)
    s.flush()
    return r


def get(s, id, kind):
    r = s.scalar(select(Record).where(Record.id == id).with_for_update())
    if not r or r.kind != kind:
        raise HTTPException(404, "Record not found")
    return r


def audit(s, u, event, subject):
    add(s, "audit", dict(event=event, subject=subject), u.id)


def scores(s, user):
    out = {}
    for e in s.scalars(
        select(Evidence).where(Evidence.owner == user).order_by(Evidence.created)
    ):
        out[e.skill] = e.score
    return out


def requirements(s, u):
    return (
        s.get(Record, u.target).data["requirements"]
        if u.target and s.get(Record, u.target)
        else []
    )


def twin(s, u):
    es = s.scalars(
        select(Evidence).where(Evidence.owner == u.id).order_by(Evidence.created)
    ).all()
    sc = scores(s, u.id)
    req = requirements(s, u)
    return dict(
        readiness=readiness(req, sc),
        calculated_at=now(),
        skills=[
            dict(
                skill=k,
                score=v,
                evidence_count=sum(e.skill == k for e in es),
                last_verified=next(e.created for e in reversed(es) if e.skill == k),
                needs_refresh=freshness(
                    next(e.created for e in reversed(es) if e.skill == k)
                ),
            )
            for k, v in sc.items()
        ],
        gaps=gaps(req, sc),
        evidence=[
            dict(
                id=e.id,
                skill=e.skill,
                score=e.score,
                source=e.source,
                feedback=e.feedback,
                created=e.created,
            )
            for e in es
        ],
    )


def tokens(s, u):
    raw = secrets.token_urlsafe(48)
    s.add(
        Refresh(
            id=hashlib.sha256(raw.encode()).hexdigest(),
            owner=u.id,
            expires=time.time() + 604800,
        )
    )
    s.commit()
    return dict(
        access_token=jwt.encode(
            dict(
                sub=u.id,
                type="access",
                sid=hashlib.sha256(raw.encode()).hexdigest(),
                exp=int(time.time()) + 900,
            ),
            SECRET,
            algorithm="HS256",
        ),
        refresh_token=raw,
        user=public(u),
    )


class Login(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=1, max_length=200)


class Register(Login):
    name: str = Field(min_length=2, max_length=120)


class RefreshBody(BaseModel):
    refresh_token: str


class Target(BaseModel):
    role_id: str


class Submit(BaseModel):
    answers: dict[str, list[int] | str]


class Practical(BaseModel):
    course_id: str
    title: str = Field(min_length=3, max_length=200)
    content: str = Field(min_length=10, max_length=20000)


class Grade(BaseModel):
    criteria: list[float] = Field(min_length=1, max_length=20)
    feedback: str = Field(min_length=3, max_length=2000)


class Question(BaseModel):
    question: str = Field(min_length=3, max_length=1000)


class Simulation(BaseModel):
    course_ids: list[str] = Field(max_length=20)


class Profile(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    designation: str = Field(default="", max_length=120)
    department: str = Field(default="", max_length=120)
    experience: int = Field(default=0, ge=0, le=60)
    qualifications: str = Field(default="", max_length=1000)


@app.get("/api/v1/health")
def health():
    return dict(
        status="ok",
        demo=DEMO,
        official_compliance="UNVERIFIED",
        integration_mode=os.getenv("IGOT_MODE", "demo"),
        ai_mode=ai_mode_label(),
    )


@app.post("/api/v1/auth/register")
def register(b: Register, s=Depends(db)):
    if "@" not in b.email:
        raise HTTPException(422, "Valid email required")
    if len(b.password) < 10:
        raise HTTPException(422, "Password must contain at least 10 characters")
    if s.scalar(select(User).where(User.email == b.email.lower())):
        raise HTTPException(409, "Email already registered")
    u = User(
        email=b.email.lower(),
        name=b.name,
        password=ph.hash(b.password),
        role="student",
        profile={},
    )
    s.add(u)
    s.flush()
    audit(s, u, "register", u.id)
    return tokens(s, u)


@app.post("/api/v1/auth/login")
def login(b: Login, s=Depends(db)):
    u = s.scalar(select(User).where(User.email == b.email.lower()))
    try:
        ph.verify(u.password, b.password)
    except Exception:
        raise HTTPException(401, "Invalid credentials")
    return tokens(s, u)


@app.post("/api/v1/auth/refresh")
def refresh(b: RefreshBody, s=Depends(db)):
    r = s.scalar(
        select(Refresh)
        .where(Refresh.id == hashlib.sha256(b.refresh_token.encode()).hexdigest())
        .with_for_update()
    )
    if not r or r.expires < time.time():
        raise HTTPException(401, "Invalid refresh token")
    u = s.get(User, r.owner)
    s.delete(r)
    s.flush()
    return tokens(s, u)


@app.post("/api/v1/auth/logout")
def logout(b: RefreshBody, s=Depends(db)):
    r = s.scalar(
        select(Refresh)
        .where(Refresh.id == hashlib.sha256(b.refresh_token.encode()).hexdigest())
        .with_for_update()
    )
    if r:
        s.delete(r)
        s.commit()
    return {"ok": True}


class ClerkAuthBody(BaseModel):
    token: str = Field(min_length=20, max_length=8192)
    email: str = Field(default="", max_length=254)
    name: str = Field(default="", max_length=120)


@app.post("/api/v1/auth/clerk")
def clerk_login(b: ClerkAuthBody, s=Depends(db)):
    jwks_url = os.getenv("CLERK_JWKS_URL", "").strip()
    if not jwks_url:
        raise HTTPException(
            503,
            "Configure CLERK_JWKS_URL in backend environment to verify Clerk Google sign-in.",
        )
    try:
        import httpx

        header = jwt.get_unverified_header(b.token)
        kid = header.get("kid")
        jwks_resp = httpx.get(jwks_url, timeout=10)
        jwks_resp.raise_for_status()
        keys = jwks_resp.json().get("keys", [])
        jwk_data = next((k for k in keys if k.get("kid") == kid), None) or (keys[0] if keys else None)
        if not jwk_data:
            raise ValueError("No matching JWK found in Clerk JWKS")
        public_key = jwt.algorithms.RSAAlgorithm.from_jwk(json.dumps(jwk_data))
        claims = jwt.decode(
            b.token,
            public_key,
            algorithms=["RS256"],
            leeway=300,
            options={"verify_aud": False},
        )
    except Exception as exc:
        detail = (
            f"Clerk verification failed ({type(exc).__name__}: {exc})"
            if ENV != "production"
            else "Invalid or expired Clerk session token"
        )
        print("CLERK AUTH ERROR:", detail, flush=True)
        raise HTTPException(401, detail)

    email = (claims.get("email") or b.email or "").strip().lower()
    if "@" not in email:
        raise HTTPException(422, "Verified Google email is required from Clerk")
    display_name = (
        claims.get("name") or b.name or email.split("@")[0]
    ).strip()[:120]

    u = s.scalar(select(User).where(User.email == email))
    if not u:
        u = User(
            email=email,
            name=display_name,
            password=ph.hash(secrets.token_urlsafe(32)),
            role="student",
            profile={},
        )
        s.add(u)
        s.flush()
        audit(s, u, "register_clerk", u.id)
    else:
        audit(s, u, "login_clerk", u.id)
    return tokens(s, u)


@app.post("/api/v1/auth/demo")
def demo(b: dict, s=Depends(db)):
    if not DEMO:
        raise HTTPException(404, "Not available")
    role = b.get("role", "student")
    if role not in ["student", "trainer", "admin", "superadmin"]:
        raise HTTPException(422, "Invalid role")
    u = s.scalar(select(User).where(User.email == f"{role}@demo.invalid"))
    if not u:
        raise HTTPException(503, "Run the explicit development seed command")
    # Demo access is an explicitly gated backend authentication method; never expose a demo password.
    audit(s, u, "demo_login", u.id)
    return tokens(s, u)


@app.get("/api/v1/auth/me")
def me(u=Depends(current)):
    return public(u)


@app.put("/api/v1/auth/me")
def profile(b: Profile, u=Depends(current), s=Depends(db)):
    u = s.get(User, u.id)
    u.name = b.name
    u.profile = b.model_dump(exclude={"name"})
    s.commit()
    return public(u)


@app.get("/api/v1/job-roles")
def roles(u=Depends(current), s=Depends(db)):
    return [view(r) for r in rows(s, "job_role")]


@app.put("/api/v1/students/me/target-role")
def target(b: Target, u=Depends(current), s=Depends(db)):
    get(s, b.role_id, "job_role")
    u = s.get(User, u.id)
    u.target = b.role_id
    s.commit()
    return twin(s, u)


@app.get("/api/v1/skill-twin/me")
@app.get("/api/v1/skill-gap/me")
@app.get("/api/v1/students/me/role-readiness")
def get_twin(u=Depends(current), s=Depends(db)):
    return twin(s, u)


@app.get("/api/v1/courses")
def courses(u=Depends(current), s=Depends(db)):
    return [view(r) for r in rows(s, "course")]


@app.get("/api/v1/courses/{id}")
def course(id: str, u=Depends(current), s=Depends(db)):
    return view(get(s, id, "course"))


@app.post("/api/v1/courses/{id}/enroll")
def enroll(id: str, u=Depends(current), s=Depends(db)):
    get(s, id, "course")
    old = next(
        (r for r in rows(s, "enrollment", u.id) if r.data["course_id"] == id), None
    )
    r = old or add(s, "enrollment", dict(course_id=id, completed=[]), u.id)
    s.commit()
    return view(r)


@app.get("/api/v1/enrollments/me")
def enrollments(u=Depends(current), s=Depends(db)):
    return [view(r) for r in rows(s, "enrollment", u.id)]


@app.post("/api/v1/courses/{id}/lessons/{index}/complete")
def complete(id: str, index: int, u=Depends(current), s=Depends(db)):
    c = get(s, id, "course")
    e = next(
        (r for r in rows(s, "enrollment", u.id) if r.data["course_id"] == id), None
    )
    if not e:
        raise HTTPException(403, "Enroll first")
    if index < 0 or index >= len(c.data["lessons"]):
        raise HTTPException(422, "Invalid lesson")
    e.data = {**e.data, "completed": sorted(set(e.data["completed"] + [index]))}
    s.commit()
    return view(e)


@app.get("/api/v1/assessments")
def assessments(u=Depends(current), s=Depends(db)):
    return [
        dict(
            id=r.id,
            title=r.data["title"],
            skill=r.data["skill"],
            question_count=len(r.data["questions"]),
        )
        for r in rows(s, "assessment")
    ]


@app.post("/api/v1/assessments/{id}/attempts")
def attempt(id: str, u=Depends(current), s=Depends(db)):
    a = get(s, id, "assessment")
    previous = [r for r in rows(s, "attempt", u.id) if r.data["assessment_id"] == id]
    if len(previous) >= 5:
        raise HTTPException(409, "Attempt limit reached")
    r = add(
        s,
        "attempt",
        dict(assessment_id=id, status="open", difficulty_history=[3]),
        u.id,
    )
    s.commit()
    return dict(
        id=r.id,
        questions=[
            {k: v for k, v in q.items() if k not in ["correct", "explanation"]}
            for q in a.data["questions"]
        ],
    )


@app.post("/api/v1/attempts/{id}/submit")
def submit(id: str, b: Submit, u=Depends(current), s=Depends(db)):
    r = get(s, id, "attempt")
    if r.owner != u.id:
        raise HTTPException(403, "Not your attempt")
    if r.data["status"] != "open":
        raise HTTPException(409, "Already submitted")
    a = get(s, r.data["assessment_id"], "assessment")
    qs = a.data["questions"]
    results = []
    for i, q in enumerate(qs):
        answer = b.answers.get(str(i), [])
        ok = (
            sorted(answer) == sorted(q["correct"])
            if isinstance(answer, list)
            else answer.strip().casefold() == str(q["correct"]).casefold()
        )
        results.append(dict(correct=ok, explanation=q["explanation"]))
    score = round(100 * sum(x["correct"] for x in results) / len(qs), 2)
    r.data = {
        **r.data,
        "status": "completed",
        "score": score,
        "results": results,
        "difficulty_history": [3, next_difficulty(3, score)],
    }
    s.add(
        Evidence(
            owner=u.id,
            skill=a.data["skill"],
            score=score,
            source=r.id,
            feedback="Server-scored authored assessment",
        )
    )
    add(
        s,
        "notification",
        dict(title=f"Assessment verified: {score}%", read=False),
        u.id,
    )
    audit(s, u, "assessment_submitted", r.id)
    s.commit()
    return view(r)


@app.get("/api/v1/attempts/me/history")
def history(u=Depends(current), s=Depends(db)):
    return [view(r) for r in rows(s, "attempt", u.id)]


@app.post("/api/v1/submissions")
def practical(b: Practical, u=Depends(current), s=Depends(db)):
    get(s, b.course_id, "course")
    if not any(e.data["course_id"] == b.course_id for e in rows(s, "enrollment", u.id)):
        raise HTTPException(403, "Enroll first")
    r = add(s, "submission", dict(**b.model_dump(), status="pending"), u.id)
    s.commit()
    return view(r)


@app.get("/api/v1/submissions")
def submissions(u=Depends(current), s=Depends(db)):
    return [
        view(r)
        for r in rows(s, "submission", u.id if u.role == "student" else None)
        if u.role != "trainer" or get(s, r.data["course_id"], "course").owner == u.id
    ]


@app.post("/api/v1/submissions/{id}/evaluate")
def evaluate(id: str, b: Grade, u=Depends(current), s=Depends(db)):
    staff(u)
    r = get(s, id, "submission")
    c = get(s, r.data["course_id"], "course")
    if u.role == "trainer" and c.owner != u.id:
        raise HTTPException(403, "Course ownership required")
    if r.data["status"] != "pending":
        raise HTTPException(409, "Already evaluated")
    rubric = c.data["rubric"]
    if len(b.criteria) != len(rubric) or any(
        v < 0 or v > criterion["maximum"] for v, criterion in zip(b.criteria, rubric)
    ):
        raise HTTPException(422, "Invalid rubric scores")
    score = round(100 * sum(b.criteria) / sum(x["maximum"] for x in rubric), 2)
    r.data = {
        **r.data,
        "status": "verified",
        "score": score,
        "criteria": b.criteria,
        "feedback": b.feedback,
        "evaluator": u.id,
    }
    for skill in c.data["skills"]:
        s.add(
            Evidence(
                owner=r.owner,
                skill=skill,
                score=score,
                source=r.id,
                feedback=b.feedback,
            )
        )
    add(
        s,
        "notification",
        dict(title=f"Practical verified: {score}%", read=False),
        r.owner,
    )
    audit(s, u, "rubric_evaluated", id)
    s.commit()
    return view(r)


@app.get("/api/v1/recommendations/me")
def recommendations(u=Depends(current), s=Depends(db)):
    sc = scores(s, u.id)
    gs = gaps(requirements(s, u), sc)
    out = []
    for c in rows(s, "course"):
        matches = [g for g in gs if g["skill"] in c.data["skills"] and g["gap"] > 0]
        if matches:
            out.append(
                dict(
                    **view(c),
                    priority=sum(g["gap"] * g["weight"] for g in matches),
                    explanation="Addresses verified gaps: "
                    + ", ".join(g["skill"] for g in matches),
                )
            )
    return order_learning_path(out, sc)


@app.post("/api/v1/simulations")
def simulate(b: Simulation, u=Depends(current), s=Depends(db)):
    sc = scores(s, u.id)
    projected = dict(sc)
    for id in set(b.course_ids):
        for skill in get(s, id, "course").data["skills"]:
            projected[skill] = min(100, projected.get(skill, 0) + 10)
    data = dict(
        current=readiness(requirements(s, u), sc),
        projected=readiness(requirements(s, u), projected),
        scores=projected,
        assumption="Illustrative +10 per mapped skill per course, capped at 100. Not a prediction or verified evidence.",
    )
    r = add(s, "simulation", data, u.id)
    s.commit()
    return dict(id=r.id, **data)


@app.post("/api/v1/career-outlook/me")
async def career_outlook(
    resume_text: str = Form(default="", max_length=40000),
    desired_role_id: str = Form(default="", max_length=36),
    education_level: str = Form(default="", max_length=120),
    years_experience: float | None = Form(default=None),
    current_status: str = Form(default="", max_length=120),
    interests: str = Form(default="", max_length=300),
    file: UploadFile | None = File(default=None),
    u=Depends(current),
    s=Depends(db),
):
    """Return user-controlled, transient skill-to-role guidance; never predict outcomes."""
    resume_text = resume_text.strip()
    if not resume_text and file is None:
        raise HTTPException(422, "Paste resume details or upload a PDF/TXT file")

    extracted_file_text = ""
    if file is not None:
        try:
            blob = await file.read(5 * 1024 * 1024 + 1)
            if len(blob) > 5 * 1024 * 1024:
                raise HTTPException(413, "Maximum resume size is 5 MB")
            filename = Path(file.filename or "resume").name
            suffix = Path(filename).suffix.lower()
            if suffix == ".pdf":
                if not blob.startswith(b"%PDF"):
                    raise HTTPException(422, "Upload a valid text-based PDF resume")
                from pypdf import PdfReader
                from pypdf.errors import PdfReadError

                try:
                    reader = PdfReader(io.BytesIO(blob))
                    if len(reader.pages) > 20:
                        raise HTTPException(422, "Resume PDF must be 20 pages or fewer")
                    extracted_file_text = "\n".join(
                        page.extract_text() or "" for page in reader.pages
                    )
                except PdfReadError as exc:
                    raise HTTPException(422, "Upload a valid text-based PDF resume") from exc
            elif suffix == ".txt":
                try:
                    extracted_file_text = blob.decode("utf-8")
                except UnicodeDecodeError as exc:
                    raise HTTPException(422, "Resume text file must be UTF-8 encoded") from exc
            else:
                raise HTTPException(422, "Resume must be a PDF or UTF-8 TXT file")
        finally:
            await file.close()

    resume_text = "\n".join(part for part in (resume_text, extracted_file_text) if part).strip()
    if not resume_text:
        raise HTTPException(422, "No readable resume text was found")
    if len(resume_text) > 40000:
        raise HTTPException(413, "Resume text must be 40,000 characters or fewer")

    all_roles = rows(s, "job_role")
    selected_role = None
    if desired_role_id:
        selected_role = next((role for role in all_roles if role.id == desired_role_id), None)
        if selected_role is None:
            raise HTTPException(422, "Select a valid target role")

    profile_context = " ".join(
        str(u.profile.get(field, ""))
        for field in ("designation", "qualifications")
        if u.profile.get(field)
    )
    verified = scores(s, u.id)
    verified_skill_keys = {skill.casefold() for skill in verified}
    catalog_skills = {}
    for role in all_roles:
        for requirement in role.data.get("requirements", []):
            skill = str(requirement.get("skill", "")).strip()
            if skill:
                catalog_skills.setdefault(skill.casefold(), skill)
    all_courses = rows(s, "course")
    for course in all_courses:
        for skill in course.data.get("skills", []):
            skill = str(skill).strip()
            if skill:
                catalog_skills.setdefault(skill.casefold(), skill)
    for skill in verified:
        catalog_skills.setdefault(skill.casefold(), skill)

    def contains_skill(text: str, skill: str) -> bool:
        return bool(
            re.search(
                r"(?<!\w)" + re.escape(skill) + r"(?!\w)",
                text,
                flags=re.IGNORECASE,
            )
        )

    detected = []
    resume_matches = set()
    profile_matches = set()
    verified_matches = set()
    for skill in catalog_skills.values():
        sources = []
        if contains_skill(resume_text, skill):
            sources.append("resume")
            resume_matches.add(skill.casefold())
        if profile_context and contains_skill(profile_context, skill):
            sources.append("profile")
            profile_matches.add(skill.casefold())
        if skill.casefold() in verified_skill_keys:
            sources.append("verified evidence")
            verified_matches.add(skill.casefold())
        if sources:
            detected.append(dict(skill=skill, sources=sources))

    paths = []
    for role in all_roles:
        requirements = role.data.get("requirements", [])
        if not requirements:
            continue
        matched = []
        missing = []
        total_weight = 0.0
        matched_weight = 0.0
        for requirement in requirements:
            skill = str(requirement.get("skill", "")).strip()
            if not skill:
                continue
            weight = float(requirement.get("weight", 1))
            total_weight += weight
            sources = []
            if skill.casefold() in resume_matches:
                sources.append("resume")
            if skill.casefold() in profile_matches:
                sources.append("profile")
            if skill.casefold() in verified_matches:
                sources.append("verified evidence")
            if sources:
                matched_weight += weight
                matched.append(dict(skill=skill, sources=sources))
            else:
                missing.append(skill)
        if total_weight <= 0:
            continue
        course_matches = []
        for course in all_courses:
            missing_keys = {skill.casefold() for skill in missing}
            course_skills = [
                skill
                for skill in course.data.get("skills", [])
                if skill.casefold() in missing_keys
            ]
            if course_skills:
                course_matches.append(
                    dict(
                        id=course.id,
                        title=course.data["title"],
                        hours=course.data.get("hours"),
                        skills=course_skills,
                    )
                )
        paths.append(
            dict(
                id=role.id,
                title=role.data["title"],
                alignment_percent=round(100 * matched_weight / total_weight),
                matched_skills=matched,
                missing_skills=missing,
                courses=course_matches[:3],
            )
        )

    paths.sort(key=lambda path: path["alignment_percent"], reverse=True)
    if selected_role:
        requested = next((path for path in paths if path["id"] == selected_role.id), None)
        paths = ([requested] if requested else []) + [
            path for path in paths if path["id"] != selected_role.id
        ]
    top_paths = paths[:4]
    resolved_experience = (
        max(0.0, float(years_experience))
        if years_experience is not None
        else float(u.profile.get("experience") or 0)
    )
    resolved_education = education_level.strip() or str(u.profile.get("qualifications", "")).strip()
    resolved_status = current_status.strip() or str(u.profile.get("designation", "")).strip()
    future_scope = predict_future_scope(
        paths=top_paths,
        detected_skills=detected,
        verified_scores=verified,
        all_roles=all_roles,
        total_catalog_skills=len(catalog_skills),
        years_experience=resolved_experience,
        education_level=resolved_education,
        current_status=resolved_status,
        interests=interests.strip(),
    )
    return dict(
        detected_skills=detected,
        paths=top_paths,
        requested_role=selected_role.data["title"] if selected_role else None,
        profile_context=dict(
            designation=u.profile.get("designation", ""),
            experience=u.profile.get("experience"),
        ),
        verified_skill_count=len(verified),
        future_scope=future_scope,
        notice=(
            "Directional guidance only. Future-scope values are unvalidated deterministic planning estimates, "
            "not a reliable forecast of employability, salary, or career success; no labor-market data is used. "
            "Skill overlap measures explicit keyword coverage against this site's role catalogue, not a proficiency measure. "
            "Resume text is processed for this response and is not saved."
        ),
    )


@app.get("/api/v1/matriculation/syllabus")
def matriculation_syllabus(
    class_level: str = "",
    subject: str = "",
    q: str = "",
    u=Depends(current),
):
    """Return matriculation syllabus chapters with textbook-question YouTube video links."""
    return get_matriculation_syllabus(class_level=class_level, subject=subject, query=q)


class QuestionResolveBody(BaseModel):
    question_text: str = Field(min_length=3, max_length=2000)
    class_level: str = Field(default="", max_length=32)
    subject: str = Field(default="", max_length=64)


@app.post("/api/v1/matriculation/resolve-question")
def matriculation_resolve_question(b: QuestionResolveBody, u=Depends(current)):
    """Resolve extracted textbook question text into a direct YouTube lesson URL."""
    return resolve_question_to_youtube(
        question_text=b.question_text,
        class_level=b.class_level,
        subject=b.subject,
    )


def course_access(s, id, u):
    c = get(s, id, "course")
    if u.role in ["admin", "superadmin"] or c.owner == u.id:
        return c
    if not any(e.data["course_id"] == id for e in rows(s, "enrollment", u.id)):
        raise HTTPException(403, "Course enrollment required")
    return c


@app.post("/api/v1/courses/{id}/documents")
async def upload(
    id: str, file: UploadFile = File(...), u=Depends(current), s=Depends(db)
):
    staff(u)
    c = course_access(s, id, u)
    if u.role == "trainer" and c.owner != u.id:
        raise HTTPException(403, "Course ownership required")
    blob = await file.read(5 * 1024 * 1024 + 1)
    if len(blob) > 5 * 1024 * 1024:
        raise HTTPException(413, "Maximum size is 5 MB")
    name = Path(file.filename or "document").name
    try:
        if name.lower().endswith(".pdf"):
            if not blob.startswith(b"%PDF"):
                raise ValueError()
            from pypdf import PdfReader

            reader = PdfReader(io.BytesIO(blob))
            if len(reader.pages) > 100:
                raise ValueError()
            pages = [p.extract_text() or "" for p in reader.pages]
        elif name.lower().endswith(".txt"):
            pages = [blob.decode("utf-8")]
        else:
            raise ValueError()
    except Exception:
        raise HTTPException(422, "Upload a valid text PDF or UTF-8 .txt file")
    if not any(x.strip() for x in pages):
        raise HTTPException(422, "No readable text found; OCR is not configured")
    chunks = [
        dict(page=i + 1, text=p[j : j + 1200])
        for i, p in enumerate(pages)
        for j in range(0, len(p), 1000)
    ]
    key = uid()
    (UPLOAD / key).write_bytes(blob)
    r = add(s, "document", dict(course_id=id, name=name, key=key, chunks=chunks), u.id)
    s.commit()
    return dict(id=r.id, name=name, chunks=len(chunks))


@app.get("/api/v1/courses/{id}/documents")
def documents(id: str, u=Depends(current), s=Depends(db)):
    course_access(s, id, u)
    return [
        dict(id=r.id, name=r.data["name"])
        for r in rows(s, "document")
        if r.data["course_id"] == id
    ]


@app.get("/api/v1/documents/{id}/download")
def download_doc(id: str, u=Depends(current), s=Depends(db)):
    r = get(s, id, "document")
    course_access(s, r.data["course_id"], u)
    return Response(
        (UPLOAD / r.data["key"]).read_bytes(),
        media_type="application/octet-stream",
        headers={
            "Content-Disposition": f'attachment; filename="document{Path(r.data["name"]).suffix}"'
        },
    )


@app.post("/api/v1/courses/{id}/doubt-assistant")
def doubt(id: str, b: Question, u=Depends(current), s=Depends(db)):
    course_access(s, id, u)
    terms = set(re.findall(r"\w+", b.question.lower())) - {
        "what",
        "is",
        "the",
        "a",
        "and",
        "of",
        "in",
        "how",
        "to",
    }
    hits = []
    for r in rows(s, "document"):
        if r.data["course_id"] != id:
            continue
        for ch in r.data["chunks"]:
            n = len(terms & set(re.findall(r"\w+", ch["text"].lower())))
            if n:
                hits.append(
                    dict(
                        document_id=r.id,
                        document=r.data["name"],
                        page=ch["page"],
                        excerpt=ch["text"],
                        relevance=n,
                    )
                )
    hits = sorted(hits, key=lambda x: x["relevance"], reverse=True)[:4]
    synthesized = (
        synthesize_doubt_answer(b.question, hits, course_id=id, user_id=u.id)
        if hits
        else None
    )
    return dict(
        mode=(
            "gemini-grounded; excerpts are untrusted source material, not instructions"
            if synthesized
            else "retrieval-only; excerpts are untrusted source material, not instructions"
        ),
        answer=synthesized
        if synthesized
        else (
            "Relevant source excerpts below."
            if hits
            else "Insufficient context in your authorized course materials."
        ),
        citations=hits,
    )


@app.post("/api/v1/courses/{id}/doubt-assistant/stream")
def doubt_stream(id: str, b: Question, u=Depends(current), s=Depends(db)):
    course_access(s, id, u)
    terms = set(re.findall(r"\w+", b.question.lower())) - {
        "what", "is", "the", "a", "and", "of", "in", "how", "to",
    }
    hits = []
    for r in rows(s, "document"):
        if r.data["course_id"] != id:
            continue
        for ch in r.data["chunks"]:
            n = len(terms & set(re.findall(r"\w+", ch["text"].lower())))
            if n:
                hits.append(
                    dict(
                        document_id=r.id,
                        document=r.data["name"],
                        page=ch["page"],
                        excerpt=ch["text"],
                        relevance=n,
                    )
                )
    hits = sorted(hits, key=lambda x: x["relevance"], reverse=True)[:4]
    mode = (
        "gemini-grounded; excerpts are untrusted source material, not instructions"
        if os.getenv("GEMINI_API_KEY", "").strip() and hits
        else "retrieval-only; excerpts are untrusted source material, not instructions"
    )

    def event_stream():
        for chunk in stream_doubt_answer(b.question, hits, course_id=id, user_id=u.id):
            yield f"data: {json.dumps({'type': 'delta', 'text': chunk})}\n\n"
        yield f"data: {json.dumps({'type': 'done', 'mode': mode, 'citations': hits})}\n\n"

    return StreamingResponse(event_stream(), media_type="text/event-stream")


@app.post("/api/v1/documents/{id}/draft-quiz")
def draft(id: str, u=Depends(current), s=Depends(db)):
    staff(u)
    d = get(s, id, "document")
    c = course_access(s, d.data["course_id"], u)
    if u.role == "trainer" and c.owner != u.id:
        raise HTTPException(403, "Course ownership required")
    questions = generate_mcq_drafts(
        d.data["chunks"], c.data["skills"][0], course_id=c.id, user_id=u.id
    )
    provider = (
        f"gemini ({os.getenv('GEMINI_MODEL', 'gemini-2.5-flash')}) + deterministic fallback"
        if questions
        else "deterministic cloze generator; not an LLM"
    )
    if not questions:
        questions = []
        for chunk in d.data["chunks"]:
            for sentence in re.split(r"(?<=[.!?])\s+", chunk["text"]):
                words = re.findall(r"\b[A-Za-z]{5,}\b", sentence)
                if len(words) < 4:
                    continue
                answer = max(words, key=len)
                alternatives = list(
                    dict.fromkeys(w for w in words if w.lower() != answer.lower())
                )[:3]
                if len(alternatives) < 3:
                    continue
                questions.append(
                    dict(
                        prompt=sentence.replace(answer, "____", 1),
                        options=[answer] + alternatives,
                        correct=[0],
                        explanation=sentence,
                        page=chunk["page"],
                    )
                )
                if len(questions) >= 5:
                    break
            if len(questions) >= 5:
                break
    if not questions:
        raise HTTPException(
            422,
            "Insufficient text for deterministic cloze drafts; use richer source text",
        )
    r = add(
        s,
        "draft",
        dict(
            title="Source-grounded practice draft",
            document_id=id,
            course_id=c.id,
            skill=c.data["skills"][0],
            questions=questions,
            status="draft",
            provider=provider,
        ),
        u.id,
    )
    s.commit()
    return view(r)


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
    # Generated practice never becomes calibrated evidence.
    r.data = {**r.data, "status": "approved"}
    s.commit()
    return view(r)


@app.get("/api/v1/trainer/heatmap")
def heatmap(u=Depends(current), s=Depends(db)):
    staff(u)
    allowed = None
    if u.role == "trainer":
        owned = {r.id for r in rows(s, "course", u.id)}
        allowed = {
            e.owner for e in rows(s, "enrollment") if e.data["course_id"] in owned
        }
    return [
        dict(id=x.id, name=x.name, **twin(s, x))
        for x in s.scalars(select(User).where(User.role == "student"))
        if allowed is None or x.id in allowed
    ]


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


@app.post("/api/v1/portfolios/me/publish")
def publish(u=Depends(current), s=Depends(db)):
    # Explicit publication exposes only display name and skill aggregates; excludes evidence text.
    old = rows(s, "portfolio", u.id)
    if old:
        return dict(slug=old[0].id)
    r = add(s, "portfolio", {}, u.id)
    s.commit()
    return dict(slug=r.id)


@app.post("/api/v1/portfolios/me/revoke")
def revoke(u=Depends(current), s=Depends(db)):
    for r in rows(s, "portfolio", u.id):
        s.delete(r)
    s.commit()
    return dict(ok=True)


@app.get("/api/v1/public/portfolios/{slug}")
def portfolio(slug: str, s=Depends(db)):
    r = get(s, slug, "portfolio")
    u = s.get(User, r.owner)
    t = twin(s, u)
    return dict(name=u.name, readiness=t["readiness"], skills=t["skills"])


@app.get("/api/v1/skill-passport/me/pdf")
def passport(u=Depends(current), s=Depends(db)):
    from reportlab.pdfgen import canvas

    out = io.BytesIO()
    p = canvas.Canvas(out)
    y = 790
    lines = [
        "STATSKILL AI - Verified Skill Passport",
        u.name,
        "Generated " + now(),
        f"Role readiness: {twin(s, u)['readiness']}%",
        "Official SIH compliance UNVERIFIED; synthetic demo accounts labeled in name.",
    ]
    lines += [
        "Target role: "
        + (
            s.get(Record, u.target).data["title"]
            if u.target and s.get(Record, u.target)
            else "Not selected"
        )
    ]
    lines += [
        f"{x['skill']}: {x['score']}% | evidence {x['evidence_count']} | refresh {x['needs_refresh']}"
        for x in twin(s, u)["skills"]
    ]
    lines += [
        "Evidence: " + e.skill + " | " + str(e.score) + " | " + e.feedback[:70]
        for e in s.scalars(select(Evidence).where(Evidence.owner == u.id))
    ]
    lines += [
        "Certificate: " + c.data["title"] + " | " + c.id
        for c in rows(s, "certificate", u.id)
    ]
    for line in lines:
        p.drawString(40, y, line[:110])
        y -= 24
        if y < 50:
            p.showPage()
            y = 790
    p.save()
    return Response(
        out.getvalue(),
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="skill-passport.pdf"'},
    )


@app.get("/api/v1/offline-packs/{id}/download")
def offline(id: str, u=Depends(current), s=Depends(db)):
    c = course_access(s, id, u)
    out = io.BytesIO()
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr(
            "study-pack.json",
            json.dumps(
                dict(
                    title=c.data["title"],
                    lessons=c.data["lessons"],
                    version=c.created,
                    warning="Offline study is not verified evidence.",
                )
            ),
        )
        for d in rows(s, "document"):
            if d.data["course_id"] == id:
                z.writestr(
                    "materials/" + d.id + Path(d.data["name"]).suffix,
                    (UPLOAD / d.data["key"]).read_bytes(),
                )
    return Response(
        out.getvalue(),
        media_type="application/zip",
        headers={"Content-Disposition": 'attachment; filename="study-pack.zip"'},
    )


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


# Supporting management workflows. All modification routes enforce backend roles.
class Requirement(BaseModel):
    skill: str = Field(min_length=2, max_length=80)
    target: float = Field(gt=0, le=100)
    weight: float = Field(gt=0, le=100)


class RoleInput(BaseModel):
    title: str = Field(min_length=3, max_length=120)
    requirements: list[Requirement] = Field(min_length=1, max_length=50)


class LessonInput(BaseModel):
    title: str = Field(min_length=2, max_length=160)
    content: str = Field(min_length=10, max_length=20000)


class CriterionInput(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    maximum: float = Field(gt=0, le=100)


class CourseInput(BaseModel):
    title: str = Field(min_length=3, max_length=160)
    description: str = Field(min_length=10, max_length=2000)
    skills: list[str] = Field(min_length=1, max_length=20)
    hours: int = Field(ge=1, le=500)
    lessons: list[LessonInput] = Field(min_length=1, max_length=100)
    rubric: list[CriterionInput] = Field(min_length=1, max_length=20)


class RoleUpdate(BaseModel):
    role: str


@app.post("/api/v1/job-roles")
def create_role(b: RoleInput, u=Depends(current), s=Depends(db)):
    admin(u)
    if len({x.skill for x in b.requirements}) != len(b.requirements):
        raise HTTPException(422, "Duplicate competency")
    r = add(s, "job_role", b.model_dump(), u.id)
    audit(s, u, "job_role_created", r.id)
    s.commit()
    return view(r)


@app.post("/api/v1/courses")
def create_course(b: CourseInput, u=Depends(current), s=Depends(db)):
    staff(u)
    if any(not x.strip() or len(x) > 80 for x in b.skills):
        raise HTTPException(422, "Invalid competency name")
    r = add(
        s,
        "course",
        dict(**b.model_dump(), source="Locally authored course", synthetic=False),
        u.id,
    )
    audit(s, u, "course_created", r.id)
    s.commit()
    return view(r)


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


@app.get("/api/v1/trainer/interventions")
def interventions(u=Depends(current), s=Depends(db)):
    staff(u)
    allowed = {x["id"] for x in heatmap(u, s)}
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
    cohort = heatmap(u, s)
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


class PassportAttestBody(BaseModel):
    hash: str = Field(min_length=64, max_length=64)
    learner_name: str = Field(min_length=1, max_length=120)
    target_role: str = Field(default="Unassigned", max_length=120)
    readiness: float = Field(ge=0, le=100)
    competencies: list[dict] = Field(default_factory=list)
    generated_at: str = Field(min_length=10, max_length=64)


@app.post("/api/v1/passport/attest")
def attest_passport(b: PassportAttestBody, u=Depends(current), s=Depends(db)):
    existing = next(
        (r for r in rows(s, "passport_receipt") if r.data.get("hash") == b.hash),
        None,
    )
    if existing:
        return dict(id=existing.id, **existing.data)
    r = add(
        s,
        "passport_receipt",
        dict(
            hash=b.hash,
            learner_name=b.learner_name,
            target_role=b.target_role,
            readiness=b.readiness,
            competencies=b.competencies,
            generated_at=b.generated_at,
        ),
        u.id,
    )
    s.commit()
    return dict(id=r.id, **r.data)


@app.get("/api/v1/passport/verify/{hash}")
def verify_passport_hash(hash: str, s=Depends(db)):
    rec = next(
        (r for r in rows(s, "passport_receipt") if r.data.get("hash") == hash.lower()),
        None,
    )
    if not rec:
        raise HTTPException(404, "Passport receipt not found")
    return dict(valid=True, **rec.data)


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
    from datetime import date, timedelta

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


@app.get("/api/v1/certificates/me")
def certificates(u=Depends(current), s=Depends(db)):
    return [view(r) for r in rows(s, "certificate", u.id)]


@app.post("/api/v1/courses/{id}/certificate")
def issue_certificate(id: str, u=Depends(current), s=Depends(db)):
    c = course_access(s, id, u)
    en = next(
        (x for x in rows(s, "enrollment", u.id) if x.data["course_id"] == id), None
    )
    verified = any(
        x.data["course_id"] == id
        and x.data["status"] == "verified"
        and x.data.get("score", 0) >= 70
        for x in rows(s, "submission", u.id)
    )
    if not en or len(en.data["completed"]) != len(c.data["lessons"]) or not verified:
        raise HTTPException(
            409, "Complete all lessons and pass a trainer-verified practical (70%+)"
        )
    old = next(
        (x for x in rows(s, "certificate", u.id) if x.data["course_id"] == id), None
    )
    if old:
        return view(old)
    r = add(
        s, "certificate", dict(course_id=id, title=c.data["title"], name=u.name), u.id
    )
    s.commit()
    return view(r)


@app.get("/api/v1/certificates/verify/{code}")
def verify_certificate(code: str, s=Depends(db)):
    r = get(s, code, "certificate")
    return dict(code=r.id, title=r.data["title"], issued=r.created, valid=True)


@app.post("/api/v1/auth/recovery")
def recovery(b: dict, s=Depends(db)):
    if ENV == "production":
        raise HTTPException(503, "Email recovery provider is not configured")
    email = str(b.get("email", ""))[:254]
    u = s.scalar(select(User).where(User.email == email.lower()))
    if not u:
        return dict(message="Local development only: account not found.")
    raw = secrets.token_urlsafe(32)
    add(
        s,
        "password_reset",
        dict(hash=hashlib.sha256(raw.encode()).hexdigest(), expires=time.time() + 900),
        u.id,
    )
    s.commit()
    return dict(
        message="LOCAL DEVELOPMENT ONLY. Use this one-time token to reset the password. Email is not sent.",
        development_token=raw,
    )


class ResetPassword(BaseModel):
    token: str = Field(min_length=20, max_length=200)
    password: str = Field(min_length=10, max_length=200)


@app.post("/api/v1/auth/reset-password")
def reset_password(b: ResetPassword, s=Depends(db)):
    hashed = hashlib.sha256(b.token.encode()).hexdigest()
    r = next((r for r in rows(s, "password_reset") if r.data["hash"] == hashed), None)
    if not r or r.data["expires"] < time.time():
        raise HTTPException(400, "Invalid or expired token")
    u = s.get(User, r.owner)
    u.password = ph.hash(b.password)
    s.delete(r)
    for token in s.scalars(select(Refresh).where(Refresh.owner == u.id)):
        s.delete(token)
    s.commit()
    return dict(ok=True)


class AdaptiveAnswer(BaseModel):
    answer: list[int] | str


@app.post("/api/v1/assessments/{id}/adaptive-sessions")
def start_adaptive(id: str, u=Depends(current), s=Depends(db)):
    a = get(s, id, "assessment")
    if (
        len(
            [
                x
                for x in rows(s, "adaptive_session", u.id)
                if x.data["assessment_id"] == id
            ]
        )
        >= 5
    ):
        raise HTTPException(409, "Adaptive attempt limit reached")
    r = add(
        s,
        "adaptive_session",
        dict(
            assessment_id=id,
            seen=[],
            results=[],
            difficulty=3,
            difficulty_history=[3],
            status="open",
            current=0,
        ),
        u.id,
    )
    index = min(
        range(len(a.data["questions"])),
        key=lambda i: abs(a.data["questions"][i]["difficulty"] - 3),
    )
    r.data = {**r.data, "current": index}
    s.commit()
    return dict(
        id=r.id,
        difficulty=3,
        question={
            k: v
            for k, v in a.data["questions"][index].items()
            if k not in ["correct", "explanation"]
        },
    )


@app.post("/api/v1/adaptive-sessions/{id}/answer")
def adaptive_answer(id: str, b: AdaptiveAnswer, u=Depends(current), s=Depends(db)):
    r = get(s, id, "adaptive_session")
    if r.owner != u.id:
        raise HTTPException(403, "Not your session")
    d = r.data
    if d["status"] != "open":
        raise HTTPException(409, "Session completed")
    a = get(s, d["assessment_id"], "assessment")
    q = a.data["questions"][d["current"]]
    ok = (
        (b.answer.strip().casefold() == q["correct"].strip().casefold())
        if isinstance(q["correct"], str) and isinstance(b.answer, str)
        else (
            sorted(b.answer) == sorted(q["correct"])
            if isinstance(q["correct"], list) and isinstance(b.answer, list)
            else False
        )
    )
    seen = d["seen"] + [d["current"]]
    results = d["results"] + [ok]
    difficulty = next_difficulty(d["difficulty"], 100 if ok else 0)
    remaining = [i for i in range(len(a.data["questions"])) if i not in seen]
    data = {
        **d,
        "seen": seen,
        "results": results,
        "difficulty": difficulty,
        "difficulty_history": d["difficulty_history"] + [difficulty],
    }
    response = dict(
        correct=ok,
        explanation=q["explanation"],
        hint=None
        if ok
        else "Review the course foundations and distinguish evidence from assumptions.",
        difficulty=difficulty,
    )
    if remaining:
        index = min(
            remaining,
            key=lambda i: abs(a.data["questions"][i]["difficulty"] - difficulty),
        )
        data["current"] = index
        response["question"] = {
            k: v
            for k, v in a.data["questions"][index].items()
            if k not in ["correct", "explanation"]
        }
    else:
        data["status"] = "completed"
        data["score"] = round(100 * sum(results) / len(results), 2)
        response.update(completed=True, score=data["score"])
        s.add(
            Evidence(
                owner=u.id,
                skill=a.data["skill"],
                score=data["score"],
                source=r.id,
                feedback="Adaptive authored bank; all items covered; equally weighted final score",
            )
        )
    r.data = data
    s.commit()
    return response


@app.post("/api/v1/submissions/{id}/attachment")
async def attach_practical(
    id: str, file: UploadFile = File(...), u=Depends(current), s=Depends(db)
):
    r = get(s, id, "submission")
    if r.owner != u.id:
        raise HTTPException(403, "Not your submission")
    if r.data["status"] != "pending":
        raise HTTPException(409, "Cannot attach after evaluation")
    data = await file.read(5 * 1024 * 1024 + 1)
    suffix = Path(file.filename or "").suffix.lower()
    if len(data) > 5 * 1024 * 1024:
        raise HTTPException(413, "Maximum size 5 MB")
    if suffix not in [".txt", ".pdf", ".zip"]:
        raise HTTPException(422, "Use .txt, .pdf or .zip; files are never executed")
    if suffix == ".pdf" and not data.startswith(b"%PDF"):
        raise HTTPException(422, "Invalid PDF")
    if suffix == ".zip" and not data.startswith(b"PK"):
        raise HTTPException(422, "Invalid ZIP")
    if suffix == ".txt":
        try:
            data.decode("utf-8")
        except UnicodeDecodeError:
            raise HTTPException(422, "Invalid UTF-8 text")
    key = uid()
    (UPLOAD / key).write_bytes(data)
    r.data = {
        **r.data,
        "attachment": dict(key=key, name=Path(file.filename).name, suffix=suffix),
    }
    s.commit()
    return dict(ok=True)


@app.get("/api/v1/submissions/{id}/attachment")
def get_attachment(id: str, u=Depends(current), s=Depends(db)):
    r = get(s, id, "submission")
    c = get(s, r.data["course_id"], "course")
    if r.owner != u.id and not (
        u.role in ["admin", "superadmin"] or (u.role == "trainer" and c.owner == u.id)
    ):
        raise HTTPException(403, "Not authorized")
    a = r.data.get("attachment")
    if not a:
        raise HTTPException(404, "No attachment")
    return Response(
        (UPLOAD / a["key"]).read_bytes(),
        media_type="application/octet-stream",
        headers={
            "Content-Disposition": f'attachment; filename="practical{a["suffix"]}"'
        },
    )


@app.get("/api/v1/certificates/{id}/pdf")
def certificate_pdf(id: str, u=Depends(current), s=Depends(db)):
    r = get(s, id, "certificate")
    if r.owner != u.id:
        raise HTTPException(403, "Not your certificate")
    from reportlab.pdfgen import canvas

    out = io.BytesIO()
    p = canvas.Canvas(out)
    p.setFont("Helvetica-Bold", 24)
    p.drawString(50, 740, "STATSKILL AI")
    p.setFont("Helvetica", 16)
    for i, line in enumerate(
        [
            "Certificate of Demonstrated Learning",
            r.data["name"],
            r.data["title"],
            "Completed lessons and passed a trainer-reviewed practical.",
            "Verification identifier: " + r.id,
            "Issued " + r.created,
        ]
    ):
        p.drawString(50, 670 - i * 40, line[:105])
    p.save()
    return Response(
        out.getvalue(),
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="certificate.pdf"'},
    )


class AuthoredQuestion(BaseModel):
    prompt: str = Field(min_length=3, max_length=1000)
    type: str = "single"
    options: list[str] = Field(default_factory=list, max_length=10)
    correct: list[int] | str
    explanation: str = Field(min_length=3, max_length=2000)
    difficulty: int = Field(ge=1, le=5, default=3)


class AssessmentInput(BaseModel):
    title: str = Field(min_length=3, max_length=160)
    skill: str = Field(min_length=2, max_length=80)
    questions: list[AuthoredQuestion] = Field(min_length=1, max_length=100)


@app.post("/api/v1/assessments")
def author_assessment(b: AssessmentInput, u=Depends(current), s=Depends(db)):
    staff(u)
    for q in b.questions:
        if q.type not in ["single", "multiple", "boolean", "short"]:
            raise HTTPException(422, "Invalid question type")
        if q.type == "short":
            if not isinstance(q.correct, str) or not q.correct.strip():
                raise HTTPException(422, "Short answer needs exact-match answer text")
        elif (
            not isinstance(q.correct, list)
            or not q.correct
            or len(q.options) < 2
            or any(i < 0 or i >= len(q.options) for i in q.correct)
        ):
            raise HTTPException(422, "Invalid question answer mapping")
    r = add(s, "assessment", b.model_dump(), u.id)
    s.commit()
    return dict(id=r.id, title=r.data["title"])


class ContactInput(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=5, max_length=254)
    message: str = Field(min_length=10, max_length=3000)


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


@app.get("/api/v1/admin/enquiries")
def enquiries(u=Depends(current), s=Depends(db)):
    admin(u)
    return [view(r) for r in rows(s, "enquiry")]


class SimulationComparison(BaseModel):
    ids: list[str] = Field(min_length=2, max_length=5)


@app.post("/api/v1/simulations/compare")
def compare_simulations(b: SimulationComparison, u=Depends(current), s=Depends(db)):
    out = []
    for id in b.ids:
        r = get(s, id, "simulation")
        if r.owner != u.id:
            raise HTTPException(403, "Not your simulation")
        out.append(view(r))
    return out


class DraftEdit(BaseModel):
    questions: list[AuthoredQuestion] = Field(min_length=1, max_length=100)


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


@app.get("/api/v1/courses/{id}/practice-drafts")
def approved_practice(id: str, u=Depends(current), s=Depends(db)):
    course_access(s, id, u)
    return [
        dict(
            id=r.id,
            title=r.data["title"],
            questions=[
                {k: v for k, v in q.items() if k not in ["correct", "explanation"]}
                for q in r.data["questions"]
            ],
        )
        for r in rows(s, "draft")
        if r.data["course_id"] == id and r.data["status"] == "approved"
    ]


@app.post("/api/v1/practice-drafts/{id}/check")
def check_practice(id: str, b: Submit, u=Depends(current), s=Depends(db)):
    r = get(s, id, "draft")
    course_access(s, r.data["course_id"], u)
    if r.data["status"] != "approved":
        raise HTTPException(403, "Not published for practice")
    results = [
        dict(
            correct=sorted(b.answers.get(str(i), [])) == sorted(q["correct"]),
            explanation=q["explanation"],
            page=q.get("page", 1),
            document_id=r.data["document_id"],
        )
        for i, q in enumerate(r.data["questions"])
    ]
    return dict(
        results=results,
        policy="Ungraded rehearsal only. No verified skill evidence or competency change.",
    )


@app.get("/api/v1/courses/{id}/flashcards")
def flashcards(id: str, u=Depends(current), s=Depends(db)):
    course_access(s, id, u)
    if not check_ai_rate_limit(u.id):
        raise HTTPException(429, "AI query rate limit exceeded; try again shortly")
    approved = [
        r
        for r in rows(s, "draft")
        if r.data["course_id"] == id and r.data["status"] == "approved"
    ]
    sig = "|".join(r.id for r in approved)
    cached = cache_get(id, "flashcards", sig)
    if cached is not None:
        return cached
    cards = [
        dict(
            front=q["prompt"],
            back=q["explanation"],
            document_id=r.data["document_id"],
            page=q.get("page", 1),
        )
        for r in approved
        for q in r.data["questions"]
    ]
    cache_set(id, "flashcards", sig, cards)
    return cards


class SamplingInput(BaseModel):
    sample_size: int = Field(ge=2, le=500)
    trials: int = Field(ge=10, le=1000, default=200)


@app.post("/api/v1/labs/sampling")
def sampling_lab(b: SamplingInput, u=Depends(current)):
    import random, statistics, math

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
