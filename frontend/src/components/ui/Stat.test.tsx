// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { Stat } from "./Stat";
afterEach(cleanup);
describe("database-backed statistic display", () => {
  it("renders a real zero rather than inventing progress", () => {
    render(
      <Stat
        label="Verified skills"
        value={0}
        note="No evidence yet"
        icon={<span />}
      />,
    );
    expect(screen.getByLabelText("Verified skills").textContent).toContain("0");
    expect(screen.getByText("No evidence yet")).toBeTruthy();
  });
  it("renders the supplied verified readiness without changing its value", () => {
    render(
      <Stat
        label="Readiness"
        value="75%"
        note="Weighted attainment"
        icon={<span />}
      />,
    );
    expect(screen.getByText("75%")).toBeTruthy();
  });
});
