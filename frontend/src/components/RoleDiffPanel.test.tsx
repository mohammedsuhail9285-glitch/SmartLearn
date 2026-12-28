// @vitest-environment jsdom
import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import "../i18n";
import { RoleDiffPanel } from "./RoleDiffPanel";

const roles = [
  {
    id: "r1",
    title: "Data Analyst",
    requirements: [
      { skill: "Python", target: 80, weight: 2 },
      { skill: "SQL", target: 70, weight: 1 },
    ],
  },
  {
    id: "r2",
    title: "Backend Engineer",
    requirements: [
      { skill: "Python", target: 80, weight: 2 },
      { skill: "Data Quality", target: 70, weight: 1 },
    ],
  },
];

describe("RoleDiffPanel", () => {
  it("renders honest 0% No Evidence for unassessed skills and compares two roles", () => {
    const onSelect = vi.fn();
    render(
      <RoleDiffPanel
        roles={roles}
        skills={[
          {
            skill: "Python",
            score: 80,
            evidence_count: 1,
            last_verified: "2026-12-01T00:00:00Z",
            needs_refresh: false,
          },
        ]}
        onSelectTargetRole={onSelect}
      />,
    );
    expect(screen.getAllByText(/0% · No Evidence/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Equal readiness/)).toBeTruthy();
    fireEvent.click(screen.getAllByText(/Set as Active Target Role/)[0]);
    expect(onSelect).toHaveBeenCalledWith("r1");
  });

  it("returns null when fewer than 2 roles are available", () => {
    const { container } = render(
      <RoleDiffPanel roles={[roles[0]]} skills={[]} />,
    );
    expect(container.firstChild).toBeNull();
  });
});
