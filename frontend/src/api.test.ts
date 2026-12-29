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
    expect(message(new Error("network"))).toBe("network");
    expect(
      message(
        new axios.AxiosError("timeout of 55000ms exceeded", "ECONNABORTED"),
      ),
    ).toContain("timed out");
    expect(
      message(new axios.AxiosError("Network Error", "ERR_NETWORK")),
    ).toContain("Unable to reach the server");
  });
  it("supports Tamil, Hindi, and English navigation", async () => {
    await i18n.changeLanguage("ta");
    expect(i18n.t("dashboard")).toBe("கண்ணோட்டம்");
    await i18n.changeLanguage("hi");
    expect(i18n.t("dashboard")).toBe("अवलोकन");
    await i18n.changeLanguage("en");
    expect(i18n.t("dashboard")).toBe("Overview");
  });
  it("deduplicates concurrent 401 token refreshes with a single-flight lock", async () => {
    sessionStorage.setItem("access", "expired-token");
    sessionStorage.setItem("refresh", "valid-refresh");
    const refreshSpy = vi
      .spyOn(axios, "post")
      .mockResolvedValueOnce({
        data: { access_token: "fresh-token", refresh_token: "fresh-refresh" },
      });
    api.defaults.adapter = async (config) => {
      if (config.headers.Authorization === "Bearer fresh-token") {
        return { data: "ok", status: 200, statusText: "OK", headers: {}, config };
      }
      throw new axios.AxiosError("Unauthorized", "401", config, undefined, {
        status: 401,
        statusText: "Unauthorized",
        headers: {},
        config,
        data: { detail: "expired" },
      });
    };
    const [r1, r2] = await Promise.all([api.get("/one"), api.get("/two")]);
    expect(r1.data).toBe("ok");
    expect(r2.data).toBe("ok");
    expect(refreshSpy).toHaveBeenCalledTimes(1);
    refreshSpy.mockRestore();
  });
});
