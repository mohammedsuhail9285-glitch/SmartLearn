"""Configurable catalogue adapter, NOT a verified government API contract.
Production onboarding and actual API field mapping require authorized documentation.
No enrollment/completion writes are simulated as successful government operations.
"""

import os
import httpx


class IgotAdapter:
    def __init__(self):
        self.mode = os.getenv("IGOT_MODE", "demo")
        self.url = os.getenv("IGOT_CATALOGUE_URL", "")
        self.token = os.getenv("IGOT_API_TOKEN", "")

    def fetch(self, demo_courses):
        if self.mode == "demo":
            return {
                "mode": "DEMO — synthetic catalogue, no government connection",
                "courses": demo_courses,
            }
        if self.mode != "configured" or not self.url.startswith("https://"):
            raise ValueError(
                "Set an authorized HTTPS catalogue URL and IGOT_MODE=configured"
            )
        with httpx.Client(timeout=15, follow_redirects=False) as client:
            response = client.get(
                self.url,
                headers={"Authorization": f"Bearer {self.token}"} if self.token else {},
            )
            response.raise_for_status()
            payload = response.json()
        # Deliberately explicit app-side contract, NOT asserted to be an official iGOT schema.
        if not isinstance(payload, dict) or not isinstance(
            payload.get("courses"), list
        ):
            raise ValueError(
                "Configure upstream mapping to an object containing a courses list"
            )
        return {
            "mode": "Configured remote catalogue; official compatibility unverified",
            "courses": payload["courses"],
        }
