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
