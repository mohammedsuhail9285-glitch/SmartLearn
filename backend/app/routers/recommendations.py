import io, re
from pathlib import Path
from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile
from app.deps import add, current, db, get, limiter, requirements, rows, scores, view
from app.engines import gaps, order_learning_path, predict_future_scope, readiness
from app.matriculation import get_matriculation_syllabus, resolve_question_to_youtube
from app.schemas import QuestionResolveBody, Simulation, SimulationComparison

router = APIRouter(prefix="/api/v1", tags=["recommendations"])


@router.get("/recommendations/me")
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


@router.post("/simulations")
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


@router.post("/simulations/compare")
def compare_simulations(b: SimulationComparison, u=Depends(current), s=Depends(db)):
    out = []
    for id in b.ids:
        r = get(s, id, "simulation")
        if r.owner != u.id:
            raise HTTPException(403, "Not your simulation")
        out.append(view(r))
    return out


@router.post("/career-outlook/me")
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
                    raise HTTPException(
                        422, "Upload a valid text-based PDF resume"
                    ) from exc
            elif suffix == ".txt":
                try:
                    extracted_file_text = blob.decode("utf-8")
                except UnicodeDecodeError as exc:
                    raise HTTPException(
                        422, "Resume text file must be UTF-8 encoded"
                    ) from exc
            else:
                raise HTTPException(422, "Resume must be a PDF or UTF-8 TXT file")
        finally:
            await file.close()

    resume_text = "\n".join(
        part for part in (resume_text, extracted_file_text) if part
    ).strip()
    if not resume_text:
        raise HTTPException(422, "No readable resume text was found")
    if len(resume_text) > 40000:
        raise HTTPException(413, "Resume text must be 40,000 characters or fewer")

    all_roles = rows(s, "job_role")
    selected_role = None
    if desired_role_id:
        selected_role = next(
            (role for role in all_roles if role.id == desired_role_id), None
        )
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
        requirements_list = role.data.get("requirements", [])
        if not requirements_list:
            continue
        matched = []
        missing = []
        total_weight = 0.0
        matched_weight = 0.0
        for requirement in requirements_list:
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
    resolved_education = education_level.strip() or str(
        u.profile.get("qualifications", "")
    ).strip()
    resolved_status = current_status.strip() or str(
        u.profile.get("designation", "")
    ).strip()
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
            "Directional guidance and future-scope projections only. Skill overlap measures explicit keyword coverage "
            "against this site's role catalogue; it is not a proficiency, hiring, or salary guarantee, and not a reliable forecast. "
            "Resume text is processed for this response and is not saved."
        ),
    )


@router.get("/matriculation/syllabus")
def matriculation_syllabus(
    class_level: str = "",
    subject: str = "",
    q: str = "",
    u=Depends(current),
):
    """Return matriculation syllabus chapters with textbook-question YouTube video links."""
    return get_matriculation_syllabus(class_level=class_level, subject=subject, query=q)


@router.post("/matriculation/resolve-question")
@limiter.limit("30/minute")
def matriculation_resolve_question(
    request: Request, b: QuestionResolveBody, u=Depends(current), s=Depends(db)
):
    """Resolve extracted textbook question text into a direct YouTube lesson URL, cached in DB."""
    norm_q = " ".join(b.question_text.lower().split())
    cache_key = f"{b.class_level.strip().lower()}|{b.subject.strip().lower()}|{norm_q}"
    cached = next(
        (r for r in rows(s, "youtube_cache") if r.data.get("cache_key") == cache_key),
        None,
    )
    if cached:
        return cached.data["result"]
    result = resolve_question_to_youtube(
        question_text=b.question_text,
        class_level=b.class_level,
        subject=b.subject,
    )
    add(s, "youtube_cache", dict(cache_key=cache_key, result=result))
    s.commit()
    return result
