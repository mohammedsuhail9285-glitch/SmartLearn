// @vitest-environment jsdom
import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import "../i18n";
import { SkillUnlockMap } from "./SkillUnlockMap";

describe("SkillUnlockMap", () => {
  it("renders Verified, In Progress, and Locked (No Evidence) states honestly", () => {
    const onOpen = vi.fn();
    render(
      <SkillUnlockMap
        targetRole="Data Analyst"
        readiness={45}
        competencies={[
          { skill: "Python", current: 85, target: 80 },
          { skill: "SQL", current: 40, target: 70, courseId: "c-sql" },
          { skill: "Data Quality", current: 0, target: 70, courseId: "c-dq" },
        ]}
        onOpenModule={onOpen}
      />,
    );
    expect(screen.getByText(/1\/3/)).toBeTruthy();
    expect(screen.getByText(/Unlocked & verified/)).toBeTruthy();
    expect(screen.getByText(/Needs \+30 pts to unlock/)).toBeTruthy();
    expect(screen.getAllByText(/Locked \(No Evidence\)/).length).toBeGreaterThan(0);
    fireEvent.click(screen.getAllByText(/Open gap module/)[0]);
    expect(onOpen).toHaveBeenCalledWith("c-sql");
  });

  it("renders nothing when competencies array is empty", () => {
    const { container } = render(<SkillUnlockMap competencies={[]} />);
    expect(container.firstChild).toBeNull();
  });
});
