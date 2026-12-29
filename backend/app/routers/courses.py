import io, json, os, re, zipfile
from pathlib import Path
from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile
from fastapi.responses import Response, StreamingResponse
from app.ai_service import (
    cache_get,
    cache_set,
    check_ai_rate_limit,
    generate_mcq_drafts,
    stream_doubt_answer,
    synthesize_doubt_answer,
)
from app.db import Evidence
from app.deps import (
    UPLOAD,
    add,
    audit,
    course_access,
    current,
    db,
    get,
    limiter,
    rows,
    staff,
    uid,
    view,
)
from app.schemas import CourseInput, Grade, Practical, Question, Submit

router = APIRouter(prefix="/api/v1", tags=["courses"])


@router.get("/courses")
def courses(u=Depends(current), s=Depends(db)):
    return [view(r) for r in rows(s, "course")]


@router.post("/courses")
def create_course(b: CourseInput, u=Depends(current), s=Depends(db)):
    staff(u)
    r = add(s, "course", dict(**b.model_dump(), source="Local authored course"), u.id)
    s.commit()
    return view(r)


@router.get("/courses/{id}")
def course(id: str, u=Depends(current), s=Depends(db)):
    return view(get(s, id, "course"))


@router.post("/courses/{id}/enroll")
def enroll(id: str, u=Depends(current), s=Depends(db)):
    get(s, id, "course")
    old = next(
        (r for r in rows(s, "enrollment", u.id) if r.data["course_id"] == id), None
    )
    r = old or add(s, "enrollment", dict(course_id=id, completed=[]), u.id)
    s.commit()
    return view(r)


@router.get("/enrollments/me")
def enrollments(u=Depends(current), s=Depends(db)):
    return [view(r) for r in rows(s, "enrollment", u.id)]


@router.post("/courses/{id}/lessons/{index}/complete")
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


@router.post("/submissions")
def practical(b: Practical, u=Depends(current), s=Depends(db)):
    get(s, b.course_id, "course")
    if not any(e.data["course_id"] == b.course_id for e in rows(s, "enrollment", u.id)):
        raise HTTPException(403, "Enroll first")
    r = add(s, "submission", dict(**b.model_dump(), status="pending"), u.id)
    s.commit()
    return view(r)


@router.get("/submissions")
def submissions(u=Depends(current), s=Depends(db)):
    return [
        view(r)
        for r in rows(s, "submission", u.id if u.role == "student" else None)
        if u.role != "trainer" or get(s, r.data["course_id"], "course").owner == u.id
    ]


@router.post("/submissions/{id}/evaluate")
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


@router.post("/submissions/{id}/attachment")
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


@router.get("/submissions/{id}/attachment")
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


@router.post("/courses/{id}/documents")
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


@router.get("/courses/{id}/documents")
def documents(id: str, u=Depends(current), s=Depends(db)):
    course_access(s, id, u)
    return [
        dict(id=r.id, name=r.data["name"])
        for r in rows(s, "document")
        if r.data["course_id"] == id
    ]


@router.get("/documents/{id}/download")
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


@router.post("/courses/{id}/doubt-assistant")
@limiter.limit("30/minute")
def doubt(request: Request, id: str, b: Question, u=Depends(current), s=Depends(db)):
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


@router.post("/courses/{id}/doubt-assistant/stream")
@limiter.limit("30/minute")
def doubt_stream(request: Request, id: str, b: Question, u=Depends(current), s=Depends(db)):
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


@router.post("/documents/{id}/draft-quiz")
@limiter.limit("20/minute")
def draft(request: Request, id: str, u=Depends(current), s=Depends(db)):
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


@router.get("/offline-packs/{id}/download")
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


@router.get("/courses/{id}/practice-drafts")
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


@router.post("/practice-drafts/{id}/check")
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


@router.get("/courses/{id}/flashcards")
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
