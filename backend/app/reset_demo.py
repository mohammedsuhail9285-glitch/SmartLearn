"""Explicit synthetic-data reset; refuses any deployment with non-demo users."""

import argparse, os
from sqlalchemy import select, delete
from app.db import Session, User, Record, Evidence, Refresh
from app.seed import seed


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--confirm-demo-owned-only", action="store_true")
    a = p.parse_args()
    if not a.confirm_demo_owned_only:
        raise SystemExit("Explicit --confirm-demo-owned-only authorization required")
    if (
        os.getenv("APP_ENV", "development") == "production"
        or os.getenv("DEMO_MODE", "true").lower() != "true"
    ):
        raise SystemExit("Forbidden outside demo development")
    with Session() as s:
        users = s.scalars(select(User)).all()
        if any(not u.email.endswith("@demo.invalid") for u in users):
            raise SystemExit(
                "Reset refused: non-demo accounts exist. Use a separate demonstration database; no data was changed."
            )
        ids = [u.id for u in users]
        for model, column in [
            (Evidence, Evidence.owner),
            (Refresh, Refresh.owner),
            (Record, Record.owner),
        ]:
            s.execute(delete(model).where(column.in_(ids)))
        for r in s.scalars(select(Record).where(Record.kind == "job_role")):
            if (
                r.data.get("provenance")
                == "Synthetic framework; not an official matrix"
            ):
                s.delete(r)
        s.execute(delete(User).where(User.id.in_(ids)))
        s.commit()
    seed()
    print("Demo-owned records reset; non-demo data is never reset.")


if __name__ == "__main__":
    main()
