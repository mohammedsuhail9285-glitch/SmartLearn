// @vitest-environment jsdom
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import "../i18n";
import { api } from "../api";
import { SkillPassportButton } from "./SkillPassportButton";

describe("SkillPassportButton", () => {
  it("opens passport preview with SHA-256 receipt and verifies canonical JSON", async () => {
    const spy = vi.spyOn(api, "post").mockResolvedValue({ data: {} });
    render(
      <SkillPassportButton
        learnerName="Ananya Rao"
        learnerEmail="ananya@example.com"
        targetRole="Data Analyst"
        readiness={50}
        competencies={[
          {
            skill: "Python",
            current: 80,
            target: 80,
            weight: 1,
            gap: 0,
            explanation: "",
          },
          {
            skill: "SQL",
            current: 0,
            target: 70,
            weight: 1,
            gap: 70,
            explanation: "",
          },
        ]}
      />,
    );

    fireEvent.click(screen.getByText(/Export Skill Passport/));
    await waitFor(() =>
      expect(screen.getByText(/SHA-256 Attestation Receipt/)).toBeTruthy(),
    );
    expect(screen.getByText(/No Evidence/)).toBeTruthy();
    expect(screen.getByText(/^Verified$/)).toBeTruthy();

    fireEvent.click(screen.getByText(/Verify a Receipt/));
    fireEvent.change(screen.getByPlaceholderText(/Paste canonical JSON/), {
      target: { value: "{bad-json" },
    });
    fireEvent.click(screen.getByText(/Verify Hash/));
    expect(screen.getByText(/Invalid JSON payload/)).toBeTruthy();
    spy.mockRestore();
  });
});
