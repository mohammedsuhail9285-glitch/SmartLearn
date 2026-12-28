from fastapi import APIRouter, Depends, HTTPException
from app.db import Evidence
from app.deps import add, audit, current, db, get, rows, staff, view
from app.engines import next_difficulty
from app.schemas import AdaptiveAnswer, AssessmentInput, Submit

router = APIRouter(prefix="/api/v1", tags=["assessments"])


@router.get("/assessments")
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


@router.post("/assessments")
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


@router.post("/assessments/{id}/attempts")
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


@router.post("/attempts/{id}/submit")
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


@router.get("/attempts/me/history")
def history(u=Depends(current), s=Depends(db)):
    return [view(r) for r in rows(s, "attempt", u.id)]


@router.post("/assessments/{id}/adaptive-sessions")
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


@router.post("/adaptive-sessions/{id}/answer")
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
