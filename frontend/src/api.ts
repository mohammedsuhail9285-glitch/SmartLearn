import axios from "axios";
export const api = axios.create({ baseURL: "/api/v1" });
api.interceptors.request.use((c) => {
  const token = sessionStorage.getItem("access");
  if (token) c.headers.Authorization = `Bearer ${token}`;
  return c;
});
let renewing: Promise<string> | null = null;
api.interceptors.response.use(
  (r) => r,
  async (e) => {
    const config = e.config;
    if (
      e.response?.status === 401 &&
      !config._retry &&
      !config.url.startsWith("/auth/")
    ) {
      config._retry = true;
      try {
        renewing ||= axios
          .post("/api/v1/auth/refresh", {
            refresh_token: sessionStorage.getItem("refresh"),
          })
          .then((r) => {
            sessionStorage.setItem("access", r.data.access_token);
            sessionStorage.setItem("refresh", r.data.refresh_token);
            return r.data.access_token;
          })
          .finally(() => {
            renewing = null;
          });
        await renewing;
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
export function message(e: unknown) {
  if (axios.isAxiosError(e)) {
    const d = e.response?.data?.detail;
    return typeof d === "string" ? d : JSON.stringify(d || e.message);
  }
  return String(e);
}
