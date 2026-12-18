import os, secrets
from sqlalchemy import select
from app.db import Session, User
from app.main import ph, add, DEMO


def seed():
    if os.getenv("APP_ENV", "development") == "production" or not DEMO:
        raise RuntimeError("Demo seed forbidden")
    with Session() as s:
        if s.scalar(select(User).where(User.email == "student@demo.invalid")):
            return
        people = {}
        for role, name in [
            ("student", "Ananya Rao"),
            ("trainer", "Dr. Meera Iyer"),
            ("admin", "Arjun Nair"),
            ("superadmin", "Platform Operator"),
        ]:
            u = User(
                email=f"{role}@demo.invalid",
                name=name + " (Synthetic Demo)",
                role=role,
                password=ph.hash(secrets.token_urlsafe(24)),
                profile={
                    "department": "Demo Statistical Office",
                    "designation": "Statistical Officer",
                    "experience": 3,
                },
            )
            s.add(u)
            s.flush()
            people[role] = u
        for i in range(4):
            s.add(
                User(
                    email=f"learner{i}@demo.invalid",
                    name=f"Synthetic Learner {i + 2}",
                    role="student",
                    password=ph.hash(secrets.token_urlsafe(24)),
                    profile={},
                )
            )
        s.add(
            User(
                email="trainer2@demo.invalid",
                name="Synthetic Trainer Two",
                role="trainer",
                password=ph.hash(secrets.token_urlsafe(24)),
                profile={},
            )
        )
        skills = [
            "Python",
            "SQL",
            "Survey Design",
            "Data Quality",
            "Data Privacy",
            "Communication",
        ]
        for title, ss in [
            ("Statistical Officer", skills),
            ("Data Analyst", skills[:4]),
            ("Backend Engineer", skills[:2]),
            ("Full-Stack Developer", skills[:2]),
            ("Frontend Developer", skills[3:]),
            ("AI/ML Engineer", skills[:4]),
            ("Software Engineer", skills[:2]),
        ]:
            r = add(
                s,
                "job_role",
                dict(
                    title=title,
                    requirements=[
                        dict(
                            skill=x,
                            target=80 if i % 2 == 0 else 70,
                            weight=2 if i == 0 else 1,
                        )
                        for i, x in enumerate(ss)
                    ],
                    provenance="Synthetic framework; not an official matrix",
                ),
            )
            if title == "Statistical Officer":
                people["student"].target = r.id
        for i, skill in enumerate(skills):
            add(
                s,
                "course",
                dict(
                    title=f"{skill} for Statistical Practice",
                    description=f"Build demonstrated {skill.lower()} competency with guided study and a reviewed practical.",
                    skills=[skill],
                    hours=4 + i,
                    source="Synthetic NSSTA TPAC programme"
                    if i == 2
                    else "Synthetic iGOT-style demo course",
                    lessons=[
                        dict(
                            title="Foundations",
                            content=f"{skill} requires clear definitions, reliable sources, input validation and reproducible analysis. Document the purpose and limitations of each operation.",
                        ),
                        dict(
                            title="Applied practice",
                            content="Check missing values and duplicates before drawing conclusions. Separate uncertainty from error. Record assumptions, validate results against known examples, and submit a reproducible report for trainer review.",
                        ),
                    ],
                    rubric=[
                        dict(name=n, maximum=25)
                        for n in [
                            "Correctness",
                            "Reasoning",
                            "Documentation",
                            "Implementation",
                        ]
                    ],
                    synthetic=True,
                ),
                people["trainer"].id,
            )
            qs = [
                dict(
                    prompt=f"Which approach supports reliable {skill.lower()} work?",
                    options=[
                        "A validated process",
                        "An unchecked assumption",
                        "A random guess",
                        "An unsupported claim",
                    ],
                    correct=[0],
                    explanation="Validation provides a reproducible foundation.",
                    difficulty=3,
                    type="single",
                ),
                dict(
                    prompt="Select both trustworthy practices.",
                    options=[
                        "Validate inputs",
                        "Document limitations",
                        "Ignore errors",
                        "Hide uncertainty",
                    ],
                    correct=[0, 1],
                    explanation="Validation and transparency support reliable work.",
                    difficulty=3,
                    type="multiple",
                ),
                dict(
                    prompt="Missing evidence proves mastery.",
                    options=["True", "False"],
                    correct=[1],
                    explanation="Missing evidence is unassessed, not mastery.",
                    difficulty=2,
                    type="boolean",
                ),
            ]
            add(
                s,
                "assessment",
                dict(
                    title=f"{skill} baseline (synthetic authored bank)",
                    skill=skill,
                    questions=qs,
                ),
                people["trainer"].id,
            )
        s.commit()


if __name__ == "__main__":
    seed()
