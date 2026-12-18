// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { api, message } from "./api";
import axios from "axios";
import i18n from "./i18n";
describe("API client and localization", () => {
  beforeEach(() => sessionStorage.clear());
  it("attaches bearer authorization from the current session", async () => {
    sessionStorage.setItem("access", "test-token");
    api.defaults.adapter = async (config) => ({
      data: config.headers.Authorization,
      status: 200,
      statusText: "OK",
      headers: {},
      config,
    });
    expect((await api.get("/test")).data).toBe("Bearer test-token");
  });
  it("does not invent authorization for anonymous requests", async () => {
    api.defaults.adapter = async (config) => ({
      data: config.headers.Authorization || null,
      status: 200,
      statusText: "OK",
      headers: {},
      config,
    });
    expect((await api.get("/health")).data).toBe(null);
  });
  it("renders backend validation errors safely as text", () => {
    expect(message(new Error("network"))).toContain("network");
  });
  it("supports Tamil, Hindi, and English navigation", async () => {
    await i18n.changeLanguage("ta");
    expect(i18n.t("dashboard")).toBe("கண்ணோட்டம்");
    await i18n.changeLanguage("hi");
    expect(i18n.t("dashboard")).toBe("अवलोकन");
    await i18n.changeLanguage("en");
    expect(i18n.t("dashboard")).toBe("Overview");
  });
});
