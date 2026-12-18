"""Explicit interactive administrator provisioning. Does not overwrite existing accounts."""

import argparse, getpass
from sqlalchemy import select
from app.db import Session, User
from app.main import ph, audit


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--email", required=True)
    p.add_argument("--name", required=True)
    a = p.parse_args()
    if "@" not in a.email or len(a.name) < 2:
        raise SystemExit("Valid email and display name required")
    password = getpass.getpass("New super administrator password (14+ characters): ")
    if len(password) < 14 or getpass.getpass("Confirm password: ") != password:
        raise SystemExit("Password requirements or confirmation failed")
    with Session() as s:
        if s.scalar(select(User).where(User.email == a.email.lower())):
            raise SystemExit("Account exists; no changes made")
        u = User(
            email=a.email.lower(),
            name=a.name,
            password=ph.hash(password),
            role="superadmin",
            profile={},
        )
        s.add(u)
        s.flush()
        audit(s, u, "administrator_provisioned", u.id)
        s.commit()
    print("Super administrator provisioned. No password was written to logs.")


if __name__ == "__main__":
    main()
