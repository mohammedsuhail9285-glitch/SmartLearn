from datetime import datetime, timezone


def readiness(requirements, scores):
    total = sum(x["weight"] for x in requirements)
    return (
        round(
            100
            * sum(
                min(scores.get(x["skill"], 0) / x["target"], 1) * x["weight"]
                for x in requirements
            )
            / total,
            2,
        )
        if total
        else 0
    )


def next_difficulty(current, score):
    return max(1, min(5, current + (1 if score > 80 else -1 if score < 60 else 0)))


def freshness(date):
    return (datetime.now(timezone.utc) - datetime.fromisoformat(date)).days >= 90


def gaps(requirements, scores):
    return sorted(
        [
            dict(
                **x,
                current=scores.get(x["skill"], 0),
                gap=max(0, x["target"] - scores.get(x["skill"], 0)),
                explanation=f"Verified score {scores.get(x['skill'], 0):.0f}; role requires {x['target']}. Missing evidence counts as zero attainment, not verified ability.",
            )
            for x in requirements
        ],
        key=lambda x: x["gap"] * x["weight"],
        reverse=True,
    )


_CAREER_LADDERS = {
    "data analyst": ["Senior Data Analyst", "Statistical Officer", "Analytics Lead"],
    "statistical officer": [
        "Senior Statistical Officer",
        "Principal Data Strategist",
        "Director of Analytics",
    ],
    "backend engineer": [
        "Senior Backend Engineer",
        "Systems Architect",
        "Platform Engineering Lead",
    ],
    "frontend developer": [
        "Senior Frontend Engineer",
        "UI/UX Architect",
        "Full-Stack Lead",
    ],
    "full-stack developer": [
        "Senior Full-Stack Engineer",
        "Technical Architect",
        "Engineering Manager",
    ],
    "ai/ml engineer": [
        "Senior ML Engineer",
        "Applied AI Scientist",
        "AI Systems Architect",
    ],
    "software engineer": [
        "Senior Software Engineer",
        "Staff Engineer",
        "Solutions Architect",
    ],
}


def _education_score(education_level: str) -> int:
    text = (education_level or "").casefold()
    if any(k in text for k in ("phd", "doctorate", "d.phil")):
        return 95
    if any(k in text for k in ("master", "m.sc", "msc", "m.tech", "mba", "postgrad")):
        return 85
    if any(k in text for k in ("bachelor", "b.tech", "b.sc", "bsc", "b.e", "degree", "graduate")):
        return 72
    if any(k in text for k in ("diploma", "certificate", "associate")):
        return 58
    if any(k in text for k in ("high school", "secondary", "12th", "10th")):
        return 42
    return 50


def _career_ladder_for(title: str) -> list[str]:
    key = title.strip().casefold()
    if key in _CAREER_LADDERS:
        return _CAREER_LADDERS[key]
    for pattern, ladder in _CAREER_LADDERS.items():
        if pattern in key:
            return ladder
    return [f"Senior {title}", f"Lead {title}", f"{title} Specialist"]


def predict_future_scope(
    *,
    paths: list[dict],
    detected_skills: list[dict],
    verified_scores: dict[str, float],
    all_roles: list,
    total_catalog_skills: int,
    years_experience: float = 0.0,
    education_level: str = "",
    current_status: str = "",
    interests: str = "",
) -> dict:
    """Compute an explainable future-scope prediction from resume, profile, and verified evidence."""
    exp_years = max(0.0, float(years_experience or 0.0))
    exp_score = min(100, round(exp_years * 14))
    edu_score = _education_score(education_level)
    top_alignment = max((p["alignment_percent"] for p in paths), default=0)
    breadth_score = min(
        100,
        round(100 * len(detected_skills) / max(1, min(total_catalog_skills, 8))),
    )
    verified_avg = (
        round(sum(verified_scores.values()) / len(verified_scores))
        if verified_scores
        else 0
    )

    if verified_scores:
        overall_scope_score = round(
            0.45 * top_alignment
            + 0.20 * verified_avg
            + 0.15 * breadth_score
            + 0.12 * exp_score
            + 0.08 * edu_score
        )
    else:
        overall_scope_score = round(
            0.50 * top_alignment
            + 0.25 * breadth_score
            + 0.15 * exp_score
            + 0.10 * edu_score
        )
    overall_scope_score = max(0, min(100, overall_scope_score))

    if overall_scope_score >= 80:
        readiness_tier = "Strong Profile Signal"
    elif overall_scope_score >= 60:
        readiness_tier = "Developing Profile Signal"
    elif overall_scope_score >= 40:
        readiness_tier = "Emerging Profile Signal"
    else:
        readiness_tier = "Foundational Profile Signal"

    interest_tokens = {
        tok.casefold()
        for tok in interests.replace(",", " ").split()
        if len(tok.strip()) >= 2
    }

    predicted_roles = []
    for path in paths[:4]:
        current_fit = path["alignment_percent"]
        missing_count = len(path["missing_skills"])
        covered_by_courses = {
            s.casefold()
            for course in path["courses"]
            for s in course.get("skills", [])
        }
        coverage_ratio = (
            len(covered_by_courses) / missing_count if missing_count > 0 else 1.0
        )
        gain_factor = 0.45 + 0.35 * coverage_ratio
        projected_fit = max(
            current_fit,
            min(98, current_fit + round((100 - current_fit) * gain_factor)),
        )
        total_hours = sum(int(c.get("hours") or 6) for c in path["courses"])
        estimated_ramp_weeks = (
            max(2, round((total_hours + missing_count * 4) / 6))
            if missing_count > 0
            else 2
        )
        title_lower = path["title"].casefold()
        interest_match = bool(
            interest_tokens and any(tok in title_lower for tok in interest_tokens)
        )
        if current_fit >= 70:
            growth_outlook = "Strong Catalogue Match"
        elif projected_fit >= 75:
            growth_outlook = "Potential With Learning"
        elif current_fit >= 35 or interest_match:
            growth_outlook = "Exploration Pathway"
        else:
            growth_outlook = "Foundation Pathway"

        predicted_roles.append(
            dict(
                id=path["id"],
                title=path["title"],
                current_fit_percent=current_fit,
                projected_fit_percent=projected_fit,
                growth_outlook=growth_outlook,
                estimated_ramp_weeks=estimated_ramp_weeks,
                career_ladder=_career_ladder_for(path["title"]),
                interest_match=interest_match,
            )
        )

    top_role_title = predicted_roles[0]["title"] if predicted_roles else "Target Role"
    top_ladder = (
        predicted_roles[0]["career_ladder"]
        if predicted_roles
        else ["Senior Specialist", "Team Lead", "Principal Strategist"]
    )
    top_missing = paths[0]["missing_skills"][:2] if paths else []
    top_course = (
        paths[0]["courses"][0]["title"]
        if paths and paths[0]["courses"]
        else "catalogue skill courses"
    )

    growth_trajectory = [
        dict(
            horizon="0–6 Months",
            label="Near-Term Readiness",
            projected_score=min(95, overall_scope_score + 15),
            milestone=(
                f"Verify your {len(detected_skills)} detected skill(s) via assessments and start {top_course}."
                if detected_skills
                else f"Build core foundations through {top_course} and complete your first verified assessment."
            ),
        ),
        dict(
            horizon="6–18 Months",
            label="Mid-Term Role Target",
            projected_score=min(97, overall_scope_score + 28),
            milestone=(
                f"Close priority gaps ({', '.join(top_missing)}) to reach job-ready fit for {top_role_title}."
                if top_missing
                else f"Deliver applied practicals and transition into {top_role_title}."
            ),
        ),
        dict(
            horizon="1–3 Years",
            label="Long-Term Planning",
            projected_score=min(99, overall_scope_score + 38),
            milestone=f"Advance toward {top_ladder[0]} or {top_ladder[1]} with cross-functional project depth.",
        ),
    ]

    role_skill_counts: dict[str, int] = {}
    for role in all_roles:
        seen_in_role = set()
        for req in role.data.get("requirements", []):
            sk = str(req.get("skill", "")).strip()
            if sk and sk.casefold() not in seen_in_role:
                seen_in_role.add(sk.casefold())
                role_skill_counts[sk.casefold()] = role_skill_counts.get(sk.casefold(), 0) + 1

    total_roles = max(1, len(all_roles))
    skill_versatility = [
        dict(
            skill=item["skill"],
            role_count=role_skill_counts.get(item["skill"].casefold(), 0),
            total_roles=total_roles,
        )
        for item in detected_skills[:6]
    ]
    skill_versatility.sort(key=lambda x: x["role_count"], reverse=True)

    action_plan = []
    if not verified_scores:
        action_plan.append(
            "Take an adaptive or skill assessment to convert self-reported resume skills into verified evidence."
        )
    if paths and paths[0]["courses"]:
        first_course = paths[0]["courses"][0]
        action_plan.append(
            f"Enroll in '{first_course['title']}' to cover {', '.join(first_course['skills'])}."
        )
    if top_missing:
        action_plan.append(
            f"Prioritize learning {', '.join(top_missing)} to boost your {top_role_title} fit."
        )
    action_plan.append(
        f"Target {top_role_title} now, then build toward {top_ladder[0]} over the next 1–3 years."
    )

    return dict(
        overall_scope_score=overall_scope_score,
        readiness_tier=readiness_tier,
        student_context=dict(
            education_level=education_level or "Not specified",
            years_experience=exp_years,
            current_status=current_status or "Not specified",
            interests=interests or "Open to all pathways",
        ),
        predicted_roles=predicted_roles,
        growth_trajectory=growth_trajectory,
        skill_versatility=skill_versatility,
        action_plan=action_plan,
        confidence_note=(
            "These deterministic estimates are unvalidated planning aids based on resume keywords, "
            "profile details, verified assessments, and this platform's role/course catalogue. "
            "They are not a reliable forecast of employability, salary, or career success; no labor-market data is used."
        ),
    )


SKILL_PREREQUISITES: dict[str, list[str]] = {
    "Python": [],
    "SQL": [],
    "Communication": [],
    "Data Quality": ["SQL"],
    "Survey Design": ["Data Quality"],
    "Data Privacy": ["Data Quality", "SQL"],
}


def order_learning_path(
    recommended_courses: list[dict],
    verified_scores: dict[str, float],
    threshold: float = 60.0,
) -> list[dict]:
    """Tag and order recommended courses into Foundation and Next Stage based on skill prerequisites."""
    enriched: list[dict] = []
    for course in recommended_courses:
        prereqs: list[str] = []
        seen: set[str] = set()
        for skill in course.get("skills", []):
            for req in SKILL_PREREQUISITES.get(skill, []):
                if req not in seen and req not in course.get("skills", []):
                    seen.add(req)
                    prereqs.append(req)
        met = [req for req in prereqs if verified_scores.get(req, 0) >= threshold]
        missing = [req for req in prereqs if verified_scores.get(req, 0) < threshold]
        stage = "Next Stage" if missing else "Foundation"
        enriched.append(
            dict(
                **course,
                stage=stage,
                prerequisites_met=met,
                prerequisites_missing=missing,
            )
        )

    enriched.sort(
        key=lambda c: (
            0 if c["stage"] == "Foundation" else 1,
            len(c["prerequisites_missing"]),
            -float(c.get("priority", 0)),
        )
    )
    for idx, course in enumerate(enriched, start=1):
        course["recommended_order"] = idx
    return enriched
