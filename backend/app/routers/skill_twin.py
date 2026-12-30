import io
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from sqlalchemy import select
from app.db import Evidence, Record, User, now
from app.deps import add, admin, course_access, current, db, get, rows, twin, view
from app.schemas import PassportAttestBody, RoleInput, Target

router = APIRouter(prefix="/api/v1", tags=["skill_twin"])


@router.get("/job-roles")
def roles(u=Depends(current), s=Depends(db)):
    return [view(r) for r in rows(s, "job_role")]


@router.post("/job-roles")
def create_role(b: RoleInput, u=Depends(current), s=Depends(db)):
    admin(u)
    if len({x.skill for x in b.requirements}) != len(b.requirements):
        raise HTTPException(422, "Duplicate competency")
    r = add(
        s,
        "job_role",
        dict(title=b.title, requirements=[x.model_dump() for x in b.requirements]),
        u.id,
    )
    s.commit()
    return view(r)


@router.put("/students/me/target-role")
def target(b: Target, u=Depends(current), s=Depends(db)):
    get(s, b.role_id, "job_role")
    u = s.get(User, u.id)
    u.target = b.role_id
    s.commit()
    return twin(s, u)


@router.get("/skill-twin/me")
@router.get("/skill-gap/me")
@router.get("/students/me/role-readiness")
def get_twin(u=Depends(current), s=Depends(db)):
    return twin(s, u)


@router.post("/portfolios/me/publish")
def publish(u=Depends(current), s=Depends(db)):
    old = rows(s, "portfolio", u.id)
    if old:
        return dict(slug=old[0].id)
    r = add(s, "portfolio", {}, u.id)
    s.commit()
    return dict(slug=r.id)


@router.post("/portfolios/me/revoke")
def revoke(u=Depends(current), s=Depends(db)):
    for r in rows(s, "portfolio", u.id):
        s.delete(r)
    s.commit()
    return dict(ok=True)


@router.get("/public/portfolios/{slug}")
def portfolio(slug: str, s=Depends(db)):
    r = get(s, slug, "portfolio")
    u = s.get(User, r.owner)
    t = twin(s, u)
    return dict(name=u.name, readiness=t["readiness"], skills=t["skills"])


@router.get("/skill-passport/me/pdf")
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
    receipts = rows(s, "passport_receipt", u.id)
    if receipts:
        latest_hash = receipts[-1].data.get("hash", "")
        if latest_hash:
            lines += [
                f"SHA-256 Attestation: {latest_hash}",
                f"Verify URL: /verify/{latest_hash}",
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


@router.post("/passport/attest")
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


@router.get("/passport/verify/{hash}")
def verify_passport_hash(hash: str, s=Depends(db)):
    rec = next(
        (r for r in rows(s, "passport_receipt") if r.data.get("hash") == hash.lower()),
        None,
    )
    if not rec:
        raise HTTPException(404, "Passport receipt not found")
    return dict(valid=True, **rec.data)


@router.get("/certificates/me")
def certificates(u=Depends(current), s=Depends(db)):
    return [view(r) for r in rows(s, "certificate", u.id)]


@router.post("/courses/{id}/certificate")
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


@router.get("/certificates/verify/{code}")
def verify_certificate(code: str, s=Depends(db)):
    r = get(s, code, "certificate")
    return dict(code=r.id, title=r.data["title"], issued=r.created, valid=True)


@router.get("/certificates/{id}/pdf")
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
