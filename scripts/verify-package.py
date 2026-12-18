"""Validate an extracted source delivery without accessing credentials or altering data."""

from pathlib import Path
import json, sys

root = Path(__file__).resolve().parents[1]
required = [
    "README.md",
    ".env.example",
    "docker-compose.yml",
    "frontend/package.json",
    "frontend/package-lock.json",
    "frontend/src/main.tsx",
    "frontend/Dockerfile",
    "backend/requirements.txt",
    "backend/app/main.py",
    "backend/alembic.ini",
    "backend/alembic/versions/0001_initial.py",
    "database/README.md",
    "docs/KNOWN_ISSUES.md",
]
missing = [p for p in required if not (root / p).is_file()]
assert not missing, f"Missing files: {missing}"
json.loads((root / "frontend/package.json").read_text())
json.loads((root / "frontend/package-lock.json").read_text())
for p in root.rglob("*"):
    if (
        p.name in [".env", "node_modules", ".venv", "__pycache__", ".pytest_cache"]
        or p.suffix == ".db"
    ):
        raise SystemExit(f"Unwanted packaged file: {p.relative_to(root)}")
print(
    "PASS: required source, dependency locks, migrations and configuration present; no runtime secret/database/cache files."
)
