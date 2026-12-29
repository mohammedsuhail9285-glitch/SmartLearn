import os, secrets, hashlib, time
from collections import defaultdict, deque
from pathlib import Path
import jwt
from argon2 import PasswordHasher
from fastapi import Depends, HTTPException, Request
from slowapi import Limiter
from sqlalchemy import select
from dotenv import load_dotenv
from app.db import Session, User, Record, Evidence, Refresh, now, uid
from app.engines import readiness, gaps, freshness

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

def client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for", "").split(",")[0].strip()
    if forwarded:
        return forwarded
    return request.client.host if request.client else "127.0.0.1"


ph = PasswordHasher()
limits = defaultdict(deque)
limiter = Limiter(key_func=client_ip)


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


def course_access(s, id, u):
    c = get(s, id, "course")
    if u.role in ["admin", "superadmin"] or c.owner == u.id:
        return c
    if not any(e.data["course_id"] == id for e in rows(s, "enrollment", u.id)):
        raise HTTPException(403, "Course enrollment required")
    return c


def heatmap_data(u, s):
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
