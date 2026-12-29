import hashlib, json, os, secrets, time
import jwt
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select, text
from app.ai_service import ai_mode_label
from app.db import Refresh, User
from app.deps import DEMO, ENV, add, audit, current, db, limiter, ph, public, rows, tokens
from app.schemas import (
    AuthResponse,
    ClerkAuthBody,
    HealthResponse,
    Login,
    Profile,
    RefreshBody,
    Register,
    ResetPassword,
    UserPublic,
)

router = APIRouter(prefix="/api/v1", tags=["auth"])


@router.get("/health", response_model=HealthResponse)
def health(s=Depends(db)):
    db_status = "ok"
    try:
        s.execute(text("SELECT 1"))
    except Exception:
        db_status = "unavailable"
    return dict(
        status="ok" if db_status == "ok" else "degraded",
        demo=DEMO,
        official_compliance="UNVERIFIED",
        integration_mode=os.getenv("IGOT_MODE", "demo"),
        ai_mode=ai_mode_label(),
        db=db_status,
    )


@router.post("/auth/register", response_model=AuthResponse)
@limiter.limit("30/minute")
def register(request: Request, b: Register, s=Depends(db)):
    email = str(b.email).strip().lower()
    if len(b.password) < 10:
        raise HTTPException(422, "Password must contain at least 10 characters")
    if s.scalar(select(User).where(User.email == email)):
        raise HTTPException(409, "Email already registered")
    u = User(
        email=email,
        name=b.name.strip(),
        password=ph.hash(b.password),
        role="student",
        profile={},
    )
    s.add(u)
    s.flush()
    audit(s, u, "register", u.id)
    return tokens(s, u)


@router.post("/auth/login", response_model=AuthResponse)
@limiter.limit("30/minute")
def login(request: Request, b: Login, s=Depends(db)):
    email = str(b.email).strip().lower()
    u = s.scalar(select(User).where(User.email == email))
    if not u:
        raise HTTPException(401, "Invalid credentials")
    try:
        ph.verify(u.password, b.password)
    except Exception:
        raise HTTPException(401, "Invalid credentials")
    return tokens(s, u)


@router.post("/auth/refresh", response_model=AuthResponse)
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


@router.post("/auth/logout")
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


@router.post("/auth/clerk", response_model=AuthResponse)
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
        jwk_data = next((k for k in keys if k.get("kid") == kid), None) or (
            keys[0] if keys else None
        )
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
    display_name = (claims.get("name") or b.name or email.split("@")[0]).strip()[:120]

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


@router.post("/auth/demo", response_model=AuthResponse)
def demo(b: dict, s=Depends(db)):
    if not DEMO:
        raise HTTPException(404, "Not available")
    role = b.get("role", "student")
    if role not in ["student", "trainer", "admin", "superadmin"]:
        raise HTTPException(422, "Invalid role")
    u = s.scalar(select(User).where(User.email == f"{role}@demo.invalid"))
    if not u:
        raise HTTPException(503, "Run the explicit development seed command")
    audit(s, u, "demo_login", u.id)
    return tokens(s, u)


@router.get("/auth/me", response_model=UserPublic)
def me(u=Depends(current)):
    return public(u)


@router.put("/auth/me", response_model=UserPublic)
def update_me(b: Profile, u=Depends(current), s=Depends(db)):
    u = s.get(User, u.id)
    u.profile = b.model_dump()
    s.commit()
    return public(u)


@router.post("/auth/recovery")
@limiter.limit("30/minute")
def recovery(request: Request, b: dict, s=Depends(db)):
    if ENV == "production":
        raise HTTPException(503, "Email recovery provider not configured")
    u = s.scalar(
        select(User).where(User.email == str(b.get("email", "")).strip().lower())
    )
    if not u:
        return dict(ok=True)
    raw = secrets.token_urlsafe(24)
    add(
        s,
        "password_reset",
        dict(hash=hashlib.sha256(raw.encode()).hexdigest(), expires=time.time() + 1800),
        u.id,
    )
    s.commit()
    return dict(
        ok=True,
        development_token=raw,
        note="Development-only token; production requires email delivery.",
    )


@router.post("/auth/reset-password")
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
