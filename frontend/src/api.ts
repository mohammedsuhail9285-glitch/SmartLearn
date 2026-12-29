import axios from "axios";

const API_ORIGIN = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");
export const API_BASE = `${API_ORIGIN}/api/v1`;

export const api = axios.create({ baseURL: API_BASE, timeout: 55000 });

api.interceptors.request.use((c) => {
  const token = sessionStorage.getItem("access");
  if (token) c.headers.Authorization = `Bearer ${token}`;
  return c;
});

let refreshPromise: Promise<string> | null = null;

api.interceptors.response.use(
  (r) => r,
  async (e) => {
    const config = e.config;
    if (
      e.response?.status === 401 &&
      config &&
      !config._retry &&
      !String(config.url || "").includes("/auth/")
    ) {
      const refreshToken = sessionStorage.getItem("refresh");
      if (!refreshToken) {
        return Promise.reject(e);
      }
      config._retry = true;
      try {
        if (!refreshPromise) {
          refreshPromise = axios
            .post(`${API_BASE}/auth/refresh`, {
              refresh_token: refreshToken,
            })
            .then((r) => {
              sessionStorage.setItem("access", r.data.access_token);
              sessionStorage.setItem("refresh", r.data.refresh_token);
              return r.data.access_token as string;
            })
            .finally(() => {
              refreshPromise = null;
            });
        }
        const nextAccess = await refreshPromise;
        config.headers = config.headers || {};
        config.headers.Authorization = `Bearer ${nextAccess}`;
        return api(config);
      } catch {
        sessionStorage.clear();
        location.assign("/");
      }
    }
    return Promise.reject(e);
  },
);

export async function download(path: string, name: string) {
  const r = await api.get(path, { responseType: "blob" });
  const url = URL.createObjectURL(r.data);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export function message(e: unknown): string {
  if (axios.isAxiosError(e)) {
    if (e.code === "ECONNABORTED" || e.message.toLowerCase().includes("timeout")) {
      return "Request timed out — the server may be waking up. Please try again in a few seconds.";
    }
    if (!e.response) {
      return "Unable to reach the server. Check your internet connection or wait a moment if the server is waking up.";
    }
    if (e.response.status >= 500) {
      const detail = e.response.data?.detail;
      return typeof detail === "string" && detail.trim()
        ? detail
        : "Server error occurred. Please try again shortly.";
    }
    const d = e.response.data?.detail;
    if (typeof d === "string") return d;
    if (Array.isArray(d)) {
      const msgs = d
        .map((item) => (typeof item?.msg === "string" ? item.msg : ""))
        .filter(Boolean);
      if (msgs.length) return msgs.join("; ");
    }
    return e.message || "Request failed.";
  }
  if (e instanceof Error) return e.message;
  return String(e);
}
