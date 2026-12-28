import { SamplingLab } from "./features/lab/SamplingLab";
import { Empty } from "./components/ui/Empty";
import { useData } from "./hooks";
import type { Act } from "./hooks";
import { Stat } from "./components/ui/Stat";
import { SkillUnlockMap } from "./components/SkillUnlockMap";
import { SkillPassportButton } from "./components/SkillPassportButton";
import { RoleDiffPanel } from "./components/RoleDiffPanel";
import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ClerkProvider,
  AuthenticateWithRedirectCallback,
  useSignIn,
  useAuth,
  useUser,
} from "@clerk/react";
import {
  BrowserRouter,
  useNavigate,
  useLocation,
  Link,
} from "react-router-dom";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  LayoutDashboard,
  Hexagon,
  BookOpen,
  ClipboardCheck,
  FlaskConical,
  MessageSquare,
  Sparkles,
  Share2,
  Users,
  Shield,
  LogOut,
  ArrowUpRight,
  ArrowRight,
  Check,
  Download,
  Bell,
  ChevronRight,
  Search,
  Target,
  Activity,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  Compass,
  FileText,
  Upload,
  GraduationCap,
  PlayCircle,
  CheckCircle2,
  Eye,
  EyeOff,
} from "lucide-react";
import {
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  Radar,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { api, download, message } from "./api";
import type {
  User,
  Twin,
  Course,
  JobRole,
  Assessment,
  Attempt,
  Submission,
  CareerOutlookResult,
  MatriculationSyllabus,
} from "./types";
import "./i18n";
import "./style.css";
const CLERK_KEY = String(import.meta.env.VITE_CLERK_PUBLISHABLE_KEY || "").trim();

const qc = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});

function App() {
  const nav = useNavigate(),
    location = useLocation(),
    { t, i18n } = useTranslation();
  const [user, setUser] = useState<User | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [menu, setMenu] = useState(false),
    [collapsed, setCollapsed] = useState(false),
    [authMode, setAuthMode] = useState<"signin" | "register" | "recover">("signin"),
    [showPassword, setShowPassword] = useState(false);
  const health = useData<{ demo: boolean }>("health", "/health");
  const me = useData<User>(
    "me",
    "/auth/me",
    !!sessionStorage.getItem("access"),
  );
  const u = user || me.data;
  const page = location.pathname.slice(1) || "dashboard";
  async function act(fn: () => Promise<unknown>) {
    setError("");
    setBusy(true);
    try {
      await fn();
      await qc.invalidateQueries();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  async function login(form: HTMLFormElement) {
    await act(async () => {
      const data = Object.fromEntries(new FormData(form));
      const r = await api.post("/auth/login", data);
      sessionStorage.setItem("access", r.data.access_token);
      sessionStorage.setItem("refresh", r.data.refresh_token);
      setUser(r.data.user);
      nav("/dashboard");
    });
  }
  if (page === "sso-callback" && CLERK_KEY) {
    return (
      <div className="auth-sso-loading">
        <div className="auth-card" style={{ textAlign: "center" }}>
          <AuthenticateWithRedirectCallback
            signInFallbackRedirectUrl="/dashboard"
            signUpFallbackRedirectUrl="/dashboard"
          />
          <ClerkSessionBridge
            onError={(msg) => setError(msg)}
            onSignedIn={(uData, access, refresh) => {
              sessionStorage.setItem("access", access);
              sessionStorage.setItem("refresh", refresh);
              setUser(uData);
              nav("/dashboard");
            }}
          />
          <span className="auth-spinner" style={{ borderColor: "#cbd5e1", borderTopColor: "#4f46e5", margin: "0 auto 12px", display: "block" }} />
          <p style={{ margin: "0 0 12px", fontWeight: 600 }}>Completing Google sign-in…</p>
          {error && (
            <p role="alert" className="error" style={{ marginBottom: 12 }}>
              {error}
            </p>
          )}
          <Link to="/dashboard" className="text-button" style={{ justifyContent: "center" }}>
            Return to sign in
          </Link>
        </div>
      </div>
    );
  }
  if (
    [
      "welcome",
      "about",
      "features",
      "how-it-works",
      "contact",
      "verify",
    ].includes(page)
  )
    return <PublicPages page={page} act={act} />;
  if (page === "offline") return <OfflineStudy />;
  if (page.startsWith("public/"))
    return <PublicPortfolio slug={page.split("/")[1]} />;
  if (page.startsWith("verify/"))
    return <VerifyPassport hash={page.split("/")[1]} />;
  if (!u)
    return (
      <div className="auth">
        <section className="auth-story" aria-label="Platform highlights">
          <div className="auth-glow auth-glow-1" aria-hidden="true" />
          <div className="auth-glow auth-glow-2" aria-hidden="true" />
          <Logo />
          <div className="auth-hero-copy">
            <span className="auth-pill-badge">CAREER &amp; LEARNING INTELLIGENCE</span>
            <h1>
              Predict your future.
              <br />
              Master every skill.
            </h1>
            <p className="auth-tagline">
              AI career forecasting and instant textbook video learning in one place.
            </p>
            <ul className="auth-feature-grid">
              <li className="auth-feature-card">
                <span className="auth-feature-icon" aria-hidden="true">
                  <Sparkles size={17} />
                </span>
                <div>
                  <strong>AI Future Scope</strong>
                  <span>3-year trajectory from your resume</span>
                </div>
              </li>
              <li className="auth-feature-card">
                <span className="auth-feature-icon" aria-hidden="true">
                  <PlayCircle size={17} />
                </span>
                <div>
                  <strong>Textbook → YouTube</strong>
                  <span>Scan any question for instant video</span>
                </div>
              </li>
              <li className="auth-feature-card">
                <span className="auth-feature-icon" aria-hidden="true">
                  <Target size={17} />
                </span>
                <div>
                  <strong>Verified Skill Twin</strong>
                  <span>Adaptive labs &amp; gap tracking</span>
                </div>
              </li>
            </ul>
          </div>
          <div className="auth-story-footer">
            <Link to="/welcome">
              Explore platform <ArrowUpRight size={15} />
            </Link>
          </div>
        </section>
        <section className="auth-form" aria-label="Sign in">
          <div className="auth-card">
            <div className="auth-card-head">
              <h2>
                {authMode === "signin"
                  ? "Welcome back"
                  : authMode === "register"
                    ? "Create your account"
                    : "Reset password"}
              </h2>
              <p className="muted">
                {authMode === "signin"
                  ? "Sign in to your STATSKILL AI workspace."
                  : authMode === "register"
                    ? "Start predicting your future career scope."
                    : "Recover access in local development."}
              </p>
            </div>
            <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
              <button
                type="button"
                role="tab"
                aria-selected={authMode === "signin"}
                className={authMode === "signin" ? "active" : ""}
                onClick={() => setAuthMode("signin")}
              >
                Sign in
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={authMode === "register"}
                className={authMode === "register" ? "active" : ""}
                onClick={() => setAuthMode("register")}
              >
                Create account
              </button>
            </div>

            {authMode === "signin" && (
              <form
                key="signin"
                className="auth-fields auth-tab-panel"
                onSubmit={(e) => {
                  e.preventDefault();
                  login(e.currentTarget);
                }}
              >
                <label htmlFor="signin-email">
                  Email address
                  <input
                    id="signin-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    placeholder="you@example.com"
                  />
                </label>
                <label htmlFor="signin-password">
                  Password
                  <div className="password-input-wrap">
                    <input
                      id="signin-password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      required
                      minLength={10}
                      placeholder="Enter your password"
                    />
                    <button
                      type="button"
                      className="password-toggle"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      onClick={() => setShowPassword((v) => !v)}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </label>
                <div className="auth-inline-row">
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => setAuthMode("recover")}
                  >
                    Forgot password?
                  </button>
                </div>
                <button className="auth-primary-btn" disabled={busy} aria-busy={busy}>
                  {busy ? (
                    <>
                      <span className="auth-spinner" aria-hidden="true" />
                      Signing in…
                    </>
                  ) : (
                    <>
                      Sign in <ArrowRight size={16} />
                    </>
                  )}
                </button>
              </form>
            )}

            {authMode === "register" && (
              <form
                key="register"
                className="auth-fields auth-tab-panel"
                onSubmit={(e) => {
                  e.preventDefault();
                  const body = Object.fromEntries(new FormData(e.currentTarget));
                  act(async () => {
                    const r = await api.post("/auth/register", body);
                    sessionStorage.setItem("access", r.data.access_token);
                    sessionStorage.setItem("refresh", r.data.refresh_token);
                    setUser(r.data.user);
                    nav("/dashboard");
                  });
                }}
              >
                <label htmlFor="register-name">
                  Full name
                  <input
                    id="register-name"
                    name="name"
                    autoComplete="name"
                    placeholder="Your full name"
                    minLength={2}
                    required
                  />
                </label>
                <label htmlFor="register-email">
                  Email address
                  <input
                    id="register-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    required
                  />
                </label>
                <label htmlFor="register-password">
                  Password
                  <div className="password-input-wrap">
                    <input
                      id="register-password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      minLength={10}
                      placeholder="10+ characters"
                      required
                    />
                    <button
                      type="button"
                      className="password-toggle"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      onClick={() => setShowPassword((v) => !v)}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </label>
                <button className="auth-primary-btn" disabled={busy} aria-busy={busy}>
                  {busy ? (
                    <>
                      <span className="auth-spinner" aria-hidden="true" />
                      Creating account…
                    </>
                  ) : (
                    <>
                      Create account <ArrowRight size={16} />
                    </>
                  )}
                </button>
              </form>
            )}

            {authMode === "recover" && (
              <div className="auth-recover-wrap auth-tab-panel">
                <Recovery act={act} />
                <button
                  type="button"
                  className="text-button"
                  onClick={() => setAuthMode("signin")}
                >
                  Back to sign in
                </button>
              </div>
            )}

            <div className="auth-divider">or</div>
            {CLERK_KEY ? (
              <ClerkGoogleButton
                busy={busy}
                onError={(msg) => setError(msg)}
                onSignedIn={(uData, access, refresh) => {
                  sessionStorage.setItem("access", access);
                  sessionStorage.setItem("refresh", refresh);
                  setUser(uData);
                  nav("/dashboard");
                }}
              />
            ) : (
              <button
                type="button"
                className="auth-google-btn"
                disabled={busy}
                onClick={() =>
                  setError(
                    "Set VITE_CLERK_PUBLISHABLE_KEY in frontend/.env and CLERK_JWKS_URL in backend to enable Continue with Google via Clerk.",
                  )
                }
              >
                <GoogleMark /> Continue with Google
              </button>
            )}
            {health.data?.demo && (
              <div className="auth-demo-row">
                <span>Demo Access:</span>
                <div className="auth-demo-btns">
                  {(["student", "trainer", "admin"] as const).map((r) => (
                    <button
                      type="button"
                      key={r}
                      disabled={busy}
                      onClick={() =>
                        act(async () => {
                          const res = await api.post("/auth/demo", { role: r });
                          sessionStorage.setItem("access", res.data.access_token);
                          sessionStorage.setItem("refresh", res.data.refresh_token);
                          setUser(res.data.user);
                          nav("/dashboard");
                        })
                      }
                    >
                      {r[0].toUpperCase() + r.slice(1)}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="auth-security-note">
              <Shield size={14} />
              <span>Password-protected access · Argon2 &amp; JWT secured</span>
            </div>
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
          </div>
        </section>
      </div>
    );
  const links = [
    ["dashboard", LayoutDashboard],
    ["twin", Hexagon],
    ["courses", BookOpen],
    ["assessments", ClipboardCheck],
    ["practical", FlaskConical],
    ["assistant", MessageSquare],
    ["simulator", Sparkles],
    ["outlook", Compass],
    ["matriculation", GraduationCap],
    ["portfolio", Share2],
    ["achievements", Target],
    ["offline", Download],
    ["lab", FlaskConical],
    ...(u.role !== "student" ? [["trainer", Users]] : []),
    ...(["admin", "superadmin"].includes(u.role) ? [["admin", Shield]] : []),
  ] as const;
  return (
    <div className={`shell${collapsed ? " sidebar-collapsed" : ""}`}>
      {menu && (
        <button
          className="sidebar-backdrop"
          aria-label="Close navigation"
          onClick={() => setMenu(false)}
        />
      )}
      <aside className={menu ? "sidebar open" : "sidebar"}>
        <button
          className="sidebar-collapse"
          type="button"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          onClick={() => setCollapsed(!collapsed)}
        >
          {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
        </button>
        <Logo />
        <div className="workspace-label">YOUR WORKSPACE</div>
        <nav>
          {links.map(([key, Icon]) => (
            <Link
              key={String(key)}
              to={"/" + key}
              onClick={() => setMenu(false)}
              className={page === key ? "active" : ""}
            >
              <Icon size={19} />
              {t(String(key))}
              {key === "twin" && <span className="new">LIVE</span>}
              {key === "outlook" && <span className="new">AI</span>}
              {key === "matriculation" && <span className="new">YT</span>}
            </Link>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="tip">
            <Sparkles size={20} />
            <strong>A little progress, every day.</strong>
            <p>Build skills that open new possibilities.</p>
            <Link to="/courses">
              Find your next course <ArrowUpRight size={14} />
            </Link>
          </div>
          <button className="user-chip" onClick={() => nav("/profile")}>
            <span className="avatar">{u.name[0]}</span>
            <span>
              <b>{u.name.split(" (")[0]}</b>
              <small>{u.role === "student" ? "Learner" : u.role}</small>
            </span>
            <ChevronRight size={16} />
          </button>
          <button
            className="text-button"
            onClick={() =>
              act(async () => {
                await api.post("/auth/logout", {
                  refresh_token: sessionStorage.getItem("refresh"),
                });
                sessionStorage.clear();
                qc.clear();
                setUser(null);
                nav("/");
              })
            }
          >
            <LogOut size={15} />
            {t("logout")}
          </button>
        </div>
      </aside>
      <div className="main">
        <header>
          <div>
            <button className="mobile-toggle" onClick={() => setMenu(!menu)}>
              <Menu size={20} />
            </button>
            <span className="muted">My workspace</span>
            <ChevronRight size={14} />
            <b>{t(page)}</b>
          </div>
          <div>
            <span className="status-dot" />{" "}
            <small>
              {health.data?.demo ? "Demo environment" : "Workspace"}
            </small>
            <select
              aria-label="Language"
              value={i18n.language}
              onChange={(e) => {
                i18n.changeLanguage(e.target.value);
                localStorage.setItem("language", e.target.value);
              }}
            >
              <option value="en">English</option>
              <option value="ta">தமிழ்</option>
              <option value="hi">हिन्दी</option>
            </select>
            <Link to="/notifications" aria-label="Notifications">
              <Bell size={19} />
            </Link>
            <details className="profile-menu">
              <summary aria-label="Open profile menu">
                <span className="avatar small">{u.name[0]}</span>
              </summary>
              <div className="profile-menu-panel">
                <strong>{u.name.split(" (")[0]}</strong>
                <small>{u.email}</small>
                <Link to="/profile">Profile & settings</Link>
                <button
                  type="button"
                  className="text-button"
                  onClick={() =>
                    act(async () => {
                      await api.post("/auth/logout", {
                        refresh_token: sessionStorage.getItem("refresh"),
                      });
                      sessionStorage.clear();
                      qc.clear();
                      setUser(null);
                      nav("/");
                    })
                  }
                >
                  <LogOut size={15} /> {t("logout")}
                </button>
              </div>
            </details>
          </div>
        </header>
        <main>
          {error && (
            <div className="error" role="alert">
              {error}
              <button className="text-button" onClick={() => setError("")}>
                <X size={16} />
              </button>
            </div>
          )}
          {busy && (
            <div role="status" className="loading">
              Saving changes…
            </div>
          )}
          <Workspace page={page} u={u} act={act} busy={busy} />
          <footer>
            <span>STATSKILL AI · Built around your potential.</span>
            <span>
              {health.data?.demo
                ? "Synthetic demonstration"
                : "Local deployment"}{" "}
              · SIH compliance unverified
            </span>
          </footer>
        </main>
      </div>
    </div>
  );
}

function Logo() {
  return (
    <div className="logo">
      <span>
        <Hexagon size={25} />
      </span>
      <b>
        STATSKILL<span> AI</span>
      </b>
      <small>LEARN. PROVE. PROGRESS.</small>
    </div>
  );
}

function RadarView({ twin }: { twin: Twin }) {
  const data = twin.gaps.length
    ? twin.gaps.map((g) => ({
        skill: g.skill,
        verified: g.current,
        target: g.target,
      }))
    : twin.skills.map((s) => ({
        skill: s.skill,
        verified: s.score,
        target: 100,
      }));
  return data.length ? (
    <ResponsiveContainer width="100%" height={285}>
      <RadarChart data={data} outerRadius="68%">
        <PolarGrid stroke="#DDE9E3" />
        <PolarAngleAxis
          dataKey="skill"
          tick={{ fontSize: 11, fill: "#1F2A26" }}
        />
        <Radar
          dataKey="target"
          stroke="#17533C"
          fill="#EAF5F0"
          fillOpacity={0.3}
        />
        <Radar
          dataKey="verified"
          stroke="#25845F"
          fill="#25845F"
          fillOpacity={0.18}
        />
        <Tooltip />
      </RadarChart>
    </ResponsiveContainer>
  ) : (
    <Empty text="Select a target role and take an assessment to map your skills." />
  );
}
function Workspace({
  page,
  u,
  act,
  busy,
}: {
  page: string;
  u: User;
  act: Act;
  busy: boolean;
}) {
  const { t } = useTranslation();
  const nav = useNavigate();
  const twin = useData<Twin>("twin", "/skill-twin/me"),
    courses = useData<Course[]>("courses", "/courses"),
    roles = useData<JobRole[]>("roles", "/job-roles"),
    recs = useData<Course[]>("recs", "/recommendations/me");
  const enrollments = useData<{ course_id: string; completed: number[] }[]>(
    "enrollments",
    "/enrollments/me",
  );
  const [selected, setSelected] = useState<Course | null>(null);
  const [attempt, setAttempt] = useState<Attempt | null>(null),
    [answers, setAnswers] = useState<Record<string, number[] | string>>({}),
    [result, setResult] = useState<{
      score: number;
      results: { correct: boolean; explanation: string }[];
    } | null>(null);
  const assessments = useData<Assessment[]>("assessments", "/assessments");
  const [simulation, setSimulation] = useState<{
      current: number;
      projected: number;
      assumption: string;
    } | null>(null),
    [checked, setChecked] = useState<string[]>([]);
  const [slug, setSlug] = useState("");
  if (twin.isError || courses.isError)
    return (
      <div className="error">
        Could not load workspace. Check the API connection.
        <button
          onClick={() => {
            twin.refetch();
            courses.refetch();
          }}
        >
          Retry
        </button>
      </div>
    );
  if (!twin.data || !courses.data)
    return (
      <div className="skeleton" role="status">
        Loading your workspace…
      </div>
    );
  const tw = twin.data,
    cs = courses.data,
    en = enrollments.data || [];
  const target = roles.data?.find((r) => r.id === u.target);
  const heading = (eyebrow: string, title: string, description: string) => (
    <div className="page-heading">
      <span className="eyebrow">{eyebrow}</span>
      <h1>{title}</h1>
      <p>{description}</p>
    </div>
  );
  const roleSelect = (
    <select
      aria-label="Target role"
      value={u.target || ""}
      onChange={(e) =>
        act(async () => {
          await api.put("/students/me/target-role", {
            role_id: e.target.value,
          });
          location.reload();
        })
      }
    >
      <option value="" disabled>
        Select target role
      </option>
      {roles.data?.map((r) => (
        <option key={r.id} value={r.id}>
          {r.title}
        </option>
      ))}
    </select>
  );
  if (page === "dashboard")
    return (
      <>
        {heading(
          t("overview_eyebrow"),
          `${t("overview_greeting")}, ${u.name.split(" ")[0]}.`,
          t("overview_sub"),
        )}
        <div className="hero">
          <div>
            <span className="tag">YOUR NEXT CHAPTER</span>
            <h2>
              Small steps.
              <br />
              Meaningful possibilities.
            </h2>
            <p>
              Your skills tell a story. Let’s build the evidence
              <br />
              for the role you want to grow into.
            </p>
            <button onClick={() => nav("/assessments")}>
              {t("discover_skills")} <ArrowRight size={17} />
            </button>
            <small>
              <Shield size={13} /> Evidence-based. Always explainable.
            </small>
          </div>
          <div className="hero-art">
            <div className="art-ring r1" />
            <div className="art-ring r2" />
            <div className="art-center">
              <Hexagon size={64} />
              <span>YOUR POTENTIAL</span>
            </div>
            <span className="art-pill p1">
              <Check size={15} /> Verified skills
            </span>
            <span className="art-pill p2">
              <Target size={15} /> Clear direction
            </span>
            <span className="art-pill p3">
              <Sparkles size={15} /> Personal growth
            </span>
          </div>
        </div>
        <div className="dashboard-ai-grid">
          <article className="card dashboard-ai-card">
            <span className="badge">AI FUTURE SCOPE</span>
            <h3>Predict your future career scope</h3>
            <p>
              Explore role pathways and learning steps from your resume and
              student details.
            </p>
            <button type="button" onClick={() => nav("/outlook")}>
              Open Future Scope Predictor <ArrowRight size={15} />
            </button>
          </article>
          <article className="card dashboard-ai-card">
            <span className="badge">MATRICULATION HUB</span>
            <h3>Textbook Questions → YouTube Videos</h3>
            <p>
              For Class 10, 11 &amp; 12 matriculation students: click any textbook
              question to jump straight to its YouTube video explanation.
            </p>
            <button type="button" onClick={() => nav("/matriculation")}>
              Open Matriculation Hub <PlayCircle size={15} />
            </button>
          </article>
        </div>
        <div className="stats">
          <Stat
            label="Role readiness"
            value={`${tw.readiness}%`}
            note={target?.title || "Choose your target role"}
            icon={<Target />}
          />
          <Stat
            label="Verified competencies"
            value={tw.skills.length}
            note="Backed by assessment evidence"
            icon={<Hexagon />}
          />
          <Stat
            label="Learning in progress"
            value={en.length}
            note="Your enrolled courses"
            icon={<BookOpen />}
          />
          <Stat
            label="Evidence collected"
            value={tw.evidence.length}
            note="Your demonstrated capability"
            icon={<ClipboardCheck />}
          />
        </div>
        <div className="two-col">
          <section className="card">
            <div className="card-head">
              <div>
                <h3>Your competency snapshot</h3>
                <p>Where you are. Where you’re headed.</p>
              </div>
              <Link to="/twin">
                View Skill Twin <ArrowUpRight size={14} />
              </Link>
            </div>
            <RadarView twin={tw} />
            <div className="chart-legend">
              <span>● Verified competency</span>
              <span>○ Role requirement</span>
            </div>
          </section>
          <section className="card">
            <div className="card-head">
              <div>
                <h3>A role worth growing into</h3>
                <p>Give your learning a destination.</p>
              </div>
              <Target size={21} />
            </div>
            <div className="role-choice">
              <span className="eyebrow">MY TARGET ROLE</span>
              <h2>{target?.title || "Your future role"}</h2>
              {roleSelect}
              <div className="progress">
                <i style={{ width: `${tw.readiness}%` }} />
              </div>
              <div className="between">
                <b>{tw.readiness}% ready</b>
                <small>Verified evidence only</small>
              </div>
            </div>
            <div className="insight">
              <Sparkles size={19} />
              <p>
                {tw.gaps[0]?.gap
                  ? `Focus on ${tw.gaps[0].skill} next. A little targeted practice can make a real difference.`
                  : "Start with a baseline assessment to make your learning personal."}
              </p>
            </div>
          </section>
        </div>
        <div className="section-title">
          <div>
            <h2>{t("recs_title")}</h2>
            <p>{t("recs_sub")}</p>
          </div>
          <Link to="/courses">
            {t("explore_courses_link")} <ArrowRight size={15} />
          </Link>
        </div>
        <div className="course-grid">
          {(recs.data?.length ? recs.data : cs).slice(0, 3).map((c, i) => (
            <CourseCard
              key={c.id}
              course={c}
              index={i}
              onClick={() => {
                setSelected(c);
                nav("/courses");
              }}
            />
          ))}
        </div>
      </>
    );
  if (page === "twin")
    return (
      <>
        {heading(
          t("twin_eyebrow"),
          t("twin_title"),
          t("twin_sub"),
        )}
        <div className="toolbar">
          {roleSelect}
          <button
            className="secondary"
            onClick={() =>
              act(() =>
                download("/skill-passport/me/pdf", "skill-passport.pdf"),
              )
            }
          >
            <Download size={16} /> {t("skill_passport")}
          </button>
          <SkillPassportButton
            learnerName={u.name}
            learnerEmail={u.email}
            targetRole={target?.title}
            readiness={tw.readiness}
            competencies={tw.gaps}
          />
        </div>
        <div className="two-col">
          <section className="card">
            <h3>Competency radar</h3>
            <RadarView twin={tw} />
          </section>
          <section className="card">
            <h3>Target role readiness</h3>
            <div className="big-number">
              {tw.readiness}
              <small>%</small>
            </div>
            <p>
              100 × weighted mean of min(verified score ÷ required score, 1).
            </p>
            <small>
              Calculated {new Date(tw.calculated_at).toLocaleString()}
            </small>
          </section>
        </div>
        <SkillUnlockMap
          competencies={tw.gaps.map((g) => ({
            skill: g.skill,
            current: g.current,
            target: g.target,
            courseId: cs.find((c) => c.skills.includes(g.skill))?.id,
          }))}
          targetRole={target?.title}
          readiness={tw.readiness}
          onOpenModule={(courseId) => {
            const found = cs.find((c) => c.id === courseId);
            if (found) {
              setSelected(found);
              nav("/courses");
            }
          }}
        />
        <section className="card">
          <h3>Skill gaps & priorities</h3>
          {tw.gaps.length ? (
            tw.gaps.map((g) => (
              <div className="gap-row" key={g.skill}>
                <div>
                  <b>{g.skill}</b>
                  <p>{g.explanation}</p>
                </div>
                <span className={g.gap ? "badge amber" : "badge"}>
                  {g.gap ? `${g.gap.toFixed(0)} point gap` : "On target"}
                </span>
              </div>
            ))
          ) : (
            <Empty />
          )}
        </section>
        <section className="card">
          <h3>Verified evidence timeline</h3>
          {tw.evidence.length ? (
            tw.evidence.map((e) => (
              <div className="gap-row" key={e.id}>
                <div>
                  <b>
                    {e.skill} · {e.score}%
                  </b>
                  <p>{e.feedback}</p>
                  <small>{new Date(e.created).toLocaleString()}</small>
                </div>
                <span className="badge">Verified</span>
              </div>
            ))
          ) : (
            <Empty />
          )}
        </section>
        <section className="card">
          <h3>Skill freshness</h3>
          {tw.skills.map((s) => (
            <p key={s.skill}>
              {s.skill} —{" "}
              {s.needs_refresh ? "Needs refresh (90+ days)" : "Current"} ·{" "}
              {new Date(s.last_verified).toLocaleDateString()} ·{" "}
              <Link to={"/assessments?skill=" + encodeURIComponent(s.skill)}>
                Reassess
              </Link>
            </p>
          ))}
        </section>
      </>
    );
  if (page === "courses")
    return (
      <>
        {heading(
          "CURATED FOR YOUR NEXT STEP",
          "Find your next capability.",
          "All catalogue data is synthetic. No government enrollment is performed.",
        )}
        {selected ? (
          <section className="card">
            <button className="text-button" onClick={() => setSelected(null)}>
              ← Back to catalogue
            </button>
            <h2>{selected.title}</h2>
            <p>{selected.description}</p>
            <span className="badge">{selected.source}</span>
            {!en.some((e) => e.course_id === selected.id) ? (
              <button
                onClick={() =>
                  act(() => api.post(`/courses/${selected.id}/enroll`))
                }
              >
                Enroll in course
              </button>
            ) : (
              <>
                <p className="badge">
                  Enrolled ·{" "}
                  {
                    en.find((e) => e.course_id === selected.id)?.completed
                      .length
                  }
                  /{selected.lessons.length} lessons
                </p>
                {selected.lessons.map((l, i) => (
                  <article className="lesson" key={i}>
                    <h3>{l.title}</h3>
                    <p>{l.content}</p>
                    <button
                      className="secondary"
                      onClick={() =>
                        act(() =>
                          api.post(
                            `/courses/${selected.id}/lessons/${i}/complete`,
                          ),
                        )
                      }
                    >
                      {en
                        .find((e) => e.course_id === selected.id)
                        ?.completed.includes(i)
                        ? "✓ Completed"
                        : "Mark complete"}
                    </button>
                  </article>
                ))}
                <button
                  className="secondary"
                  onClick={() =>
                    act(() =>
                      download(
                        `/offline-packs/${selected.id}/download`,
                        "study-pack.zip",
                      ),
                    )
                  }
                >
                  <Download size={16} /> Download offline study pack
                </button>
                <button
                  className="secondary"
                  onClick={() =>
                    act(async () => {
                      if (await saveOffline(selected))
                        alert(
                          "Saved on this device. Open Offline study to read without a connection.",
                        );
                    })
                  }
                >
                  Save lessons on this device
                </button>
              </>
            )}
          </section>
        ) : (
          <div className="course-grid">
            {cs.map((c, i) => (
              <CourseCard
                key={c.id}
                course={c}
                index={i}
                onClick={() => setSelected(c)}
              />
            ))}
          </div>
        )}
      </>
    );
  if (page === "assessments")
    return (
      <>
        {heading(
          "MEASURE WHAT YOU CAN DO",
          "Make your skills visible.",
          "Authored synthetic assessment bank. Five attempts per assessment. Server-side scoring.",
        )}
        {attempt ? (
          <section className="card">
            <h2>Competency assessment</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                act(async () => {
                  const r = await api.post(`/attempts/${attempt.id}/submit`, {
                    answers,
                  });
                  setResult(r.data);
                  setAttempt(null);
                });
              }}
            >
              {attempt.questions.map((q, i) => (
                <fieldset key={i}>
                  <legend>
                    {i + 1}. {q.prompt}
                  </legend>
                  {q.type === "short" ? (
                    <input
                      aria-label={`Answer ${i + 1}`}
                      required
                      value={String(answers[i] || "")}
                      onChange={(e) =>
                        setAnswers({ ...answers, [i]: e.target.value })
                      }
                    />
                  ) : (
                    q.options.map((o, j) => (
                      <label className="option" key={j}>
                        <input
                          type={q.type === "multiple" ? "checkbox" : "radio"}
                          name={`q${i}`}
                          checked={((answers[i] || []) as number[]).includes(j)}
                          onChange={(e) =>
                            setAnswers({
                              ...answers,
                              [i]:
                                q.type === "multiple"
                                  ? e.target.checked
                                    ? [...((answers[i] || []) as number[]), j]
                                    : ((answers[i] || []) as number[]).filter(
                                        (n) => n !== j,
                                      )
                                  : [j],
                            })
                          }
                        />
                        {o}
                      </label>
                    ))
                  )}
                </fieldset>
              ))}
              <button
                disabled={
                  busy ||
                  Object.keys(answers).length !== attempt.questions.length
                }
              >
                Submit assessment
              </button>
            </form>
          </section>
        ) : (
          <>
            {result && (
              <section className="card">
                <h2>Verified score: {result.score}%</h2>
                {result.results.map((r, i) => (
                  <p key={i}>
                    {r.correct ? "✓" : "✗"} {r.explanation}
                  </p>
                ))}
              </section>
            )}
            <div className="course-grid">
              {assessments.data
                ?.filter(
                  (a) =>
                    !new URLSearchParams(location.search).get("skill") ||
                    a.skill ===
                      new URLSearchParams(location.search).get("skill"),
                )
                .map((a) => (
                  <section className="card" key={a.id}>
                    <span className="badge">{a.skill}</span>
                    <h3>{a.title}</h3>
                    <p>
                      {a.question_count} questions · single, multi-select &
                      true/false
                    </p>
                    <button
                      onClick={() =>
                        act(async () => {
                          setAnswers({});
                          setResult(null);
                          setAttempt(
                            (await api.post(`/assessments/${a.id}/attempts`))
                              .data,
                          );
                        })
                      }
                    >
                      Start assessment <ArrowRight size={16} />
                    </button>
                    <Adaptive assessmentId={a.id} act={act} />
                  </section>
                ))}
            </div>
          </>
        )}
      </>
    );
  if (page === "practical")
    return <PracticalPage cs={cs} act={act} en={en.map((e) => e.course_id)} />;
  if (page === "assistant") return <Assistant cs={cs} act={act} />;
  if (page === "outlook")
    return (
      <CareerOutlook
        roles={roles.data || []}
        profile={u.profile}
        act={act}
      />
    );
  if (page === "matriculation") return <MatriculationHub />;
  if (page === "simulator") {
    const currentVal = simulation ? simulation.current : tw.readiness;
    const projectedVal = simulation ? simulation.projected : tw.readiness;
    const delta = Math.round((projectedVal - currentVal) * 100) / 100;
    const runSim = (nextIds: string[]) => {
      setChecked(nextIds);
      act(async () => {
        const res = await api.post("/simulations", { course_ids: nextIds });
        setSimulation(res.data);
      });
    };
    return (
      <>
        {heading(
          t("sim_eyebrow"),
          t("sim_title"),
          t("sim_sub"),
        )}
        <div className="two-col">
          <section className="card">
            <h3>Build a learning plan</h3>
            <p className="muted" style={{ fontSize: 12, marginBottom: 12 }}>
              Toggle courses below to simulate how each skill lifts your projected readiness.
            </p>
            {cs.map((c) => (
              <label className="option" key={c.id}>
                <input
                  type="checkbox"
                  checked={checked.includes(c.id)}
                  onChange={(e) => {
                    const next = e.target.checked
                      ? [...checked, c.id]
                      : checked.filter((id) => id !== c.id);
                    runSim(next);
                  }}
                />
                <span>{c.title}</span>
              </label>
            ))}
            <button onClick={() => runSim(checked)}>
              {t("sim_explore_btn")} <Sparkles size={16} />
            </button>
          </section>
          <section className="card">
            <div className="between" style={{ marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>Current Readiness vs. Projected Readiness</h3>
              <span className="sim-delta-pill">
                {delta >= 0 ? `+${delta}%` : `${delta}%`} delta
              </span>
            </div>
            <div className="sim-compare-grid">
              <div className="sim-compare-box">
                <small>Current Readiness</small>
                <div className="big-number" style={{ fontSize: 34 }}>
                  {currentVal}
                  <small>%</small>
                </div>
                <div className="progress">
                  <i style={{ width: `${Math.min(100, currentVal)}%` }} />
                </div>
                <span>Verified evidence baseline</span>
              </div>
              <div className="sim-compare-box projected">
                <small>Projected Readiness</small>
                <div className="big-number" style={{ fontSize: 34 }}>
                  {projectedVal}
                  <small>%</small>
                </div>
                <div className="progress">
                  <i style={{ width: `${Math.min(100, projectedVal)}%` }} />
                </div>
                <span>
                  {checked.length
                    ? `${checked.length} course${checked.length === 1 ? "" : "s"} selected`
                    : "Select courses to project"}
                </span>
              </div>
            </div>
            <p style={{ marginTop: 14, fontSize: 12 }}>
              {simulation?.assumption ||
                "Illustrative +10 per mapped skill per course, capped at 100. Not a prediction or verified evidence."}
            </p>
          </section>
        </div>
        <RoleDiffPanel
          roles={roles.data || []}
          skills={tw.skills}
          gaps={tw.gaps}
          activeTargetId={u.target}
          onSelectTargetRole={(roleId) =>
            act(() =>
              api.put("/students/me/target-role", { role_id: roleId }),
            )
          }
          onExportPdf={() =>
            act(() => download("/skill-passport/me/pdf", "skill-passport.pdf"))
          }
        />
      </>
    );
  }
  if (page === "portfolio")
    return (
      <>
        {heading(
          "YOUR SKILLS, YOUR STORY",
          "Share only what you choose.",
          "Publishing shares your display name and skill aggregates, not private assessment responses.",
        )}
        <section className="card">
          <h3>Public skill portfolio</h3>
          <p>
            By publishing, you consent to public sharing of your display name,
            competency scores and role readiness.
          </p>
          <div className="toolbar">
            <button
              onClick={() =>
                act(async () =>
                  setSlug((await api.post("/portfolios/me/publish")).data.slug),
                )
              }
            >
              Consent & publish
            </button>
            <button
              className="secondary"
              onClick={() =>
                act(async () => {
                  await api.post("/portfolios/me/revoke");
                  setSlug("");
                })
              }
            >
              Revoke public access
            </button>
            <button
              className="secondary"
              onClick={() =>
                act(() =>
                  download("/skill-passport/me/pdf", "skill-passport.pdf"),
                )
              }
            >
              Download passport
            </button>
          </div>
          {slug && (
            <p>
              <Link to={"/public/" + slug} target="_blank">
                Open public portfolio <ArrowUpRight size={15} />
              </Link>
            </p>
          )}
        </section>
      </>
    );
  if (page === "lab") return <SamplingLab act={act} />;
  if (page === "achievements") return <Achievements cs={cs} act={act} />;
  if (page === "trainer") return <Trainer cs={cs} act={act} />;
  if (page === "admin") return <Admin act={act} u={u} />;
  if (page === "notifications") return <Notifications act={act} />;
  if (page === "profile")
    return (
      <>
        {heading(
          "YOUR PROFESSIONAL CONTEXT",
          "Make learning personal.",
          "Profile details inform context; self-reported information does not create verified evidence.",
        )}
        <form
          className="card narrow"
          onSubmit={(e) => {
            e.preventDefault();
            act(() =>
              api.put(
                "/auth/me",
                Object.fromEntries(new FormData(e.currentTarget)),
              ),
            );
          }}
        >
          {[
            "name",
            "designation",
            "department",
            "experience",
            "qualifications",
          ].map((k) => (
            <label key={k}>
              {k}
              <input
                name={k}
                type={k === "experience" ? "number" : "text"}
                min={k === "experience" ? 0 : undefined}
                max={k === "experience" ? 60 : undefined}
                defaultValue={k === "name" ? u.name : u.profile[k] || ""}
                required={k === "name"}
              />
            </label>
          ))}
          <button>Save profile</button>
        </form>
        {u.role === "student" && <TrainerApplication act={act} />}
      </>
    );
  return (
    <Empty text="This route does not exist. Choose a workspace page from the navigation." />
  );
}

function CareerOutlook({
  roles,
  profile,
  act,
}: {
  roles: JobRole[];
  profile: User["profile"];
  act: Act;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [report, setReport] = useState<CareerOutlookResult | null>(null);
  return (
    <>
      <div className="page-heading">
        <span className="eyebrow">FUTURE SCOPE &amp; CAREER PREDICTOR</span>
        <h1>Predict your future career scope from your resume and details.</h1>
        <p>
          Explore possible role pathways, compare skill matches, and find
          learning steps based on your resume, education, experience, and interests.
        </p>
      </div>
      <section className="career-disclaimer" role="note">
        <Sparkles size={21} />
        <p>
          These deterministic estimates are unvalidated planning aids based on
          resume keywords, profile details, verified assessments, and this
          catalogue. They are not a reliable forecast of employability, salary,
          or career success; no labor-market data is used.
        </p>
      </section>
      <form
        className="card career-form"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData();
          const values = new FormData(event.currentTarget);
          data.set("resume_text", String(values.get("resume_text") || ""));
          const roleId = String(values.get("desired_role_id") || "");
          if (roleId) data.set("desired_role_id", roleId);
          const education = String(values.get("education_level") || "").trim();
          if (education) data.set("education_level", education);
          const exp = String(values.get("years_experience") || "").trim();
          if (exp !== "") data.set("years_experience", exp);
          const status = String(values.get("current_status") || "").trim();
          if (status) data.set("current_status", status);
          const interests = String(values.get("interests") || "").trim();
          if (interests) data.set("interests", interests);
          if (file) data.set("file", file);
          act(async () => {
            const response = await api.post("/career-outlook/me", data);
            setReport(response.data);
          });
        }}
      >
        <div className="career-form-heading">
          <div className="career-icon"><FileText size={22} /></div>
          <div>
            <h2>Predict your future scope</h2>
            <p>Enter your background details and resume or skill summary below.</p>
          </div>
        </div>
        <div className="career-details-grid">
          <label>
            Career direction you want to explore <span className="optional">Optional</span>
            <select name="desired_role_id" defaultValue="">
              <option value="">Explore all available pathways</option>
              {roles.map((role) => (
                <option key={role.id} value={role.id}>{role.title}</option>
              ))}
            </select>
          </label>
          <label>
            Education / qualification <span className="optional">Optional</span>
            <select name="education_level" defaultValue={profile.qualifications || ""}>
              <option value="">Select qualification level</option>
              <option value="High School">High School / Secondary</option>
              <option value="Diploma">Diploma / Certificate</option>
              <option value="Bachelor's Degree">Bachelor&apos;s Degree</option>
              <option value="Master's Degree">Master&apos;s Degree</option>
              <option value="PhD / Doctorate">PhD / Doctorate</option>
            </select>
          </label>
          <label>
            Years of experience <span className="optional">Optional</span>
            <input
              name="years_experience"
              type="number"
              min={0}
              max={60}
              step="0.5"
              defaultValue={profile.experience ?? ""}
              placeholder="e.g. 0, 2, 5"
            />
          </label>
          <label>
            Current status or role <span className="optional">Optional</span>
            <input
              name="current_status"
              type="text"
              maxLength={120}
              defaultValue={profile.designation || ""}
              placeholder="e.g. Student, Fresher, Analyst"
            />
          </label>
        </div>
        <label>
          Career interests &amp; target domains <span className="optional">Optional</span>
          <input
            name="interests"
            type="text"
            maxLength={300}
            placeholder="e.g. Data Analytics, AI/ML, Backend Engineering, Public Statistics"
          />
        </label>
        <label>
          Resume details
          <textarea
            name="resume_text"
            rows={7}
            maxLength={40000}
            placeholder="Paste relevant skills, qualifications, projects, and work experience. Avoid adding sensitive information you do not need analyzed."
          />
        </label>
        <div className="resume-upload">
          <label className="resume-file">
            <Upload size={19} />
            <span>{file ? file.name : "Or choose a resume file"}</span>
            <small>Text-based PDF or UTF-8 TXT · up to 5 MB</small>
            <input
              type="file"
              accept=".pdf,.txt,application/pdf,text/plain"
              onChange={(event) => setFile(event.target.files?.[0] || null)}
            />
          </label>
          {file && (
            <button type="button" className="text-button" onClick={() => setFile(null)}>
              Remove file
            </button>
          )}
        </div>
        <p className="privacy-note">
          Resume content is processed for this report only. It is not saved to
          your account. Your saved profile context and verified assessment
          evidence may be included in the comparison.
        </p>
        <button type="submit"><Sparkles size={17} /> Predict my future scope</button>
      </form>
      {report && (
        <section className="career-report" aria-live="polite">
          {report.future_scope && (
            <section className="future-scope-section">
              <div className="card future-scope-hero">
                <div className="future-scope-hero-top">
                  <div>
                    <span className="eyebrow">ILLUSTRATIVE CAREER OUTLOOK</span>
                    <h2>{report.future_scope.readiness_tier}</h2>
                    <p>{report.future_scope.confidence_note}</p>
                  </div>
                  <div className="scope-score-ring" aria-label={`Illustrative profile score ${report.future_scope.overall_scope_score} out of 100`}>
                    <strong>{report.future_scope.overall_scope_score}</strong>
                    <small>/ 100 signal</small>
                  </div>
                </div>
                <div className="scope-context-pills">
                  <span>Education: {report.future_scope.student_context.education_level}</span>
                  <span>Experience: {report.future_scope.student_context.years_experience} yr(s)</span>
                  <span>Status: {report.future_scope.student_context.current_status}</span>
                  <span>Interests: {report.future_scope.student_context.interests}</span>
                </div>
              </div>

              <div className="trajectory-grid">
                {report.future_scope.growth_trajectory.map((step) => (
                  <article className="card trajectory-card" key={step.horizon}>
                    <span className="badge">{step.horizon}</span>
                    <h3>{step.label}</h3>
                    <div className="between">
                      <span>Illustrative planning estimate</span>
                      <strong>{step.projected_score}%</strong>
                    </div>
                    <div className="progress" role="img" aria-label={`${step.projected_score}% illustrative planning estimate`}>
                      <i style={{ width: `${step.projected_score}%` }} />
                    </div>
                    <p>{step.milestone}</p>
                  </article>
                ))}
              </div>

              {report.future_scope.predicted_roles.length > 0 && (
                <div className="predicted-roles-block">
                  <div className="section-title">
                    <div>
                      <span className="eyebrow">ROLE PATHWAYS</span>
                      <h2>Possible role pathways &amp; career ladders</h2>
                    </div>
                  </div>
                  <div className="career-path-grid">
                    {report.future_scope.predicted_roles.map((role) => (
                      <article className="card career-path" key={role.id}>
                        <div className="between">
                          <span className="badge">{role.growth_outlook}</span>
                          <small className="ramp-time">~{role.estimated_ramp_weeks} wks learning estimate</small>
                        </div>
                        <h3>{role.title}</h3>
                        <div className="between">
                          <span>Keyword match → Illustrative estimate</span>
                          <strong>{role.current_fit_percent}% → {role.projected_fit_percent}%</strong>
                        </div>
                        <div className="progress" role="img" aria-label={`${role.projected_fit_percent}% illustrative role estimate`}>
                          <i style={{ width: `${role.projected_fit_percent}%` }} />
                        </div>
                        <div className="path-skill-group">
                          <strong>Next-level career ladder</strong>
                          <p>{role.career_ladder.join(" → ")}</p>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              )}

              <div className="scope-bottom-grid">
                {report.future_scope.skill_versatility.length > 0 && (
                  <article className="card">
                    <h3>Skill versatility across roles</h3>
                    <div className="versatility-list">
                      {report.future_scope.skill_versatility.map((item) => (
                        <div className="versatility-row" key={item.skill}>
                          <span>{item.skill}</span>
                          <small>{item.role_count} / {item.total_roles} roles</small>
                        </div>
                      ))}
                    </div>
                  </article>
                )}
                <article className="card">
                  <h3>Recommended action plan</h3>
                  <ol className="action-plan-list">
                    {report.future_scope.action_plan.map((step, index) => (
                      <li key={index}>{step}</li>
                    ))}
                  </ol>
                  <div className="action-plan-links">
                    <Link to="/assessments">Take assessments <ArrowUpRight size={14} /></Link>
                    <Link to="/courses">Explore courses <ArrowUpRight size={14} /></Link>
                  </div>
                </article>
              </div>
            </section>
          )}
          <div className="section-title">
            <div>
              <span className="eyebrow">DIRECTIONAL SKILL MATCH</span>
              <h2>Your pathways to explore</h2>
              <p>
                Based on {report.detected_skills.length} identified skill
                {report.detected_skills.length === 1 ? "" : "s"} and{" "}
                {report.verified_skill_count} verified competency
                {report.verified_skill_count === 1 ? "" : "ies"}.
              </p>
            </div>
          </div>
          {report.detected_skills.length > 0 && (
            <section className="card detected-skills">
              <h3>Skills found in your information</h3>
              <div className="skill-chip-list">
                {report.detected_skills.map((item) => (
                  <span className="skill-chip" key={item.skill}>
                    {item.skill}
                    <small>{item.sources.join(" · ")}</small>
                  </span>
                ))}
              </div>
              <p>
                Resume terms are self-reported. Only verified evidence reflects
                an assessment or reviewed practical.
              </p>
            </section>
          )}
          {report.paths.length ? (
            <div className="career-path-grid">
              {report.paths.map((path) => (
                <article className="card career-path" key={path.id}>
                  <span className="badge">{path.title === report.requested_role ? "Your selected direction" : "Possible pathway"}</span>
                  <h3>{path.title}</h3>
                  <div className="between">
                    <span>Role-skill keyword overlap</span>
                    <strong>{path.alignment_percent}%</strong>
                  </div>
                  <div
                    className="progress"
                    role="img"
                    aria-label={`${path.alignment_percent}% role-skill keyword overlap`}
                  >
                    <i style={{ width: `${path.alignment_percent}%` }} />
                  </div>
                  {path.matched_skills.length > 0 && (
                    <div className="path-skill-group">
                      <strong>Terms in common</strong>
                      <p>
                        {path.matched_skills.map((skill) => skill.skill).join(", ")}
                      </p>
                    </div>
                  )}
                  {path.missing_skills.length > 0 && (
                    <div className="path-skill-group">
                      <strong>Skills to explore</strong>
                      <p>{path.missing_skills.join(", ")}</p>
                    </div>
                  )}
                  {path.courses.length > 0 && (
                    <div className="path-courses">
                      <strong>Learning options in this catalogue</strong>
                      {path.courses.map((course) => (
                        <div className="path-course" key={course.id}>
                          <BookOpen size={16} />
                          <span>{course.title}<small>{course.skills.join(", ")}{course.hours ? ` · ${course.hours} hours` : ""}</small></span>
                        </div>
                      ))}
                      <Link to="/courses">Browse courses <ArrowUpRight size={14} /></Link>
                    </div>
                  )}
                </article>
              ))}
            </div>
          ) : (
            <Empty text="No role pathways are available yet. Add roles and skill requirements to the catalogue, or include more resume details." />
          )}
          <p className="career-report-notice">{report.notice}</p>
        </section>
      )}
      {!report && (
        <Empty text="Add a resume or relevant skills to see possible role pathways and learning options. Nothing is analyzed until you submit." />
      )}
      {profile.designation && (
        <p className="profile-context-note">
          Your profile currently lists: {profile.designation}
          {profile.experience ? ` · ${profile.experience} years of experience` : ""}
        </p>
      )}
    </>
  );
}

function MatriculationHub() {
  const [classLevel, setClassLevel] = useState("");
  const [subject, setSubject] = useState("");
  const [query, setQuery] = useState("");
  const [openHints, setOpenHints] = useState<Record<string, boolean>>({});
  const [scanBusy, setScanBusy] = useState(false);
  const [scanStatus, setScanStatus] = useState("");
  const [scanError, setScanError] = useState("");
  const [scanPreview, setScanPreview] = useState("");
  const [scanText, setScanText] = useState("");
  const [scanResult, setScanResult] = useState<{
    question_text: string;
    youtube_url: string;
    source: string;
    matched_question?: {
      class_level: string;
      subject: string;
      chapter: string;
      question: string;
      answer_hint: string;
    } | null;
  } | null>(null);
  const [revised, setRevised] = useState<Record<string, boolean>>(() => {
    try {
      return JSON.parse(localStorage.getItem("matric_revised") || "{}");
    } catch {
      return {};
    }
  });

  async function resolveQuestionText(text: string) {
    const cleaned = text.trim();
    if (cleaned.length < 3) {
      setScanError("Could not extract enough text from the image. Try a clearer photo or type the question below.");
      return;
    }
    setScanError("");
    setScanStatus("Finding matching YouTube video lesson...");
    try {
      const r = await api.post("/matriculation/resolve-question", {
        question_text: cleaned,
        class_level: classLevel,
        subject,
      });
      setScanResult(r.data);
      setScanStatus("");
    } catch (err) {
      setScanStatus("");
      setScanError(message(err));
    }
  }

  async function handleQuestionPhoto(file: File | null) {
    if (!file) return;
    setScanError("");
    setScanResult(null);
    setScanBusy(true);
    setScanStatus("Reading question text from photo (OCR)...");
    setScanPreview(URL.createObjectURL(file));
    try {
      const { recognize } = await import("tesseract.js");
      const out = await recognize(file, "eng", {
        logger: (m) => {
          if (m.status === "recognizing text" && typeof m.progress === "number") {
            setScanStatus(`Extracting text from photo... ${Math.round(m.progress * 100)}%`);
          }
        },
      });
      const extracted = (out.data?.text || "").replace(/\s+/g, " ").trim();
      setScanText(extracted);
      await resolveQuestionText(extracted);
    } catch {
      setScanStatus("");
      setScanError("Failed to read the image. Please try another photo or type the question.");
    } finally {
      setScanBusy(false);
    }
  }

  const syllabus = useQuery<MatriculationSyllabus>({
    queryKey: ["matriculation", classLevel, subject, query],
    queryFn: async () =>
      (
        await api.get("/matriculation/syllabus", {
          params: {
            ...(classLevel ? { class_level: classLevel } : {}),
            ...(subject ? { subject } : {}),
            ...(query.trim() ? { q: query.trim() } : {}),
          },
        })
      ).data,
  });

  function toggleRevised(id: string) {
    setRevised((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      localStorage.setItem("matric_revised", JSON.stringify(next));
      return next;
    });
  }

  const data = syllabus.data;
  const revisedCount = Object.values(revised).filter(Boolean).length;

  return (
    <>
      <div className="page-heading">
        <span className="eyebrow">MATRICULATION SYLLABUS · VIDEO LEARNING</span>
        <h1>Click any textbook question to learn on YouTube.</h1>
        <p>
          Designed for Class 9, 10, 11 &amp; 12 matriculation students. Browse
          chapter formulas, check quick hints, and open direct YouTube video
          lessons for every single textbook question.
        </p>
      </div>

      <section className="card matric-scanner">
        <div className="matric-scanner-head">
          <div>
            <span className="badge">PHOTO TO YOUTUBE · OCR</span>
            <h2>Upload a picture of any question</h2>
            <p>
              Take or upload a photo of a textbook question. We extract the text
              automatically and find the corresponding YouTube video lesson.
            </p>
          </div>
          <label className="matric-upload-btn">
            <Upload size={16} />
            <span>{scanBusy ? "Scanning..." : "Upload Question Photo"}</span>
            <input
              type="file"
              accept="image/*"
              disabled={scanBusy}
              onChange={(e) => handleQuestionPhoto(e.target.files?.[0] || null)}
            />
          </label>
        </div>

        {(scanPreview || scanStatus || scanError || scanText) && (
          <div className="matric-scanner-body">
            {scanPreview && (
              <img
                src={scanPreview}
                alt="Uploaded question preview"
                className="matric-scan-preview"
              />
            )}
            <div className="matric-scan-details">
              {scanStatus && <p className="matric-scan-status">{scanStatus}</p>}
              {scanError && (
                <p role="alert" className="error">
                  {scanError}
                </p>
              )}
              {scanText && (
                <div className="matric-scan-edit">
                  <label>
                    Extracted question text (editable)
                    <textarea
                      rows={3}
                      value={scanText}
                      onChange={(e) => setScanText(e.target.value)}
                    />
                  </label>
                  <button
                    type="button"
                    className="secondary"
                    disabled={scanBusy}
                    onClick={() => resolveQuestionText(scanText)}
                  >
                    Re-match YouTube Video
                  </button>
                </div>
              )}
              {scanResult && (
                <div className="matric-scan-result">
                  {scanResult.matched_question && (
                    <div className="matric-scan-match">
                      <strong>
                        Matched: {scanResult.matched_question.class_level} ·{" "}
                        {scanResult.matched_question.subject} ({scanResult.matched_question.chapter})
                      </strong>
                      <p>{scanResult.matched_question.answer_hint}</p>
                    </div>
                  )}
                  <a
                    className="matric-yt-btn"
                    href={scanResult.youtube_url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <PlayCircle size={17} />
                    Watch Corresponding YouTube Video
                    <ArrowUpRight size={15} />
                  </a>
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      <section className="card matric-controls">
        <div className="matric-filters">
          <div className="matric-pill-group" role="group" aria-label="Class filter">
            <button
              type="button"
              className={classLevel === "" ? "pill-active" : "secondary"}
              onClick={() => setClassLevel("")}
            >
              All Classes
            </button>
            {(data?.classes || ["Class 9", "Class 10", "Class 11", "Class 12"]).map((cls) => (
              <button
                type="button"
                key={cls}
                className={classLevel === cls ? "pill-active" : "secondary"}
                onClick={() => setClassLevel(cls)}
              >
                {cls}
              </button>
            ))}
          </div>
          <div className="matric-search">
            <Search size={16} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search textbook questions, topics, or formulas..."
              aria-label="Search textbook questions"
            />
          </div>
        </div>
        <div className="matric-subject-row">
          <button
            type="button"
            className={subject === "" ? "pill-active" : "secondary"}
            onClick={() => setSubject("")}
          >
            All Subjects
          </button>
          {(data?.subjects || []).map((subj) => (
            <button
              type="button"
              key={subj}
              className={subject === subj ? "pill-active" : "secondary"}
              onClick={() => setSubject(subj)}
            >
              {subj}
            </button>
          ))}
        </div>
        <div className="matric-stats-bar">
          <span>
            Showing <strong>{data?.total_questions ?? 0}</strong> textbook questions
          </span>
          <span>
            Marked revised: <strong>{revisedCount}</strong>
          </span>
        </div>
      </section>

      {syllabus.isLoading ? (
        <Empty text="Loading matriculation syllabus..." />
      ) : !data?.units.length ? (
        <Empty text="No matching textbook questions found. Try clearing your filters." />
      ) : (
        <div className="matric-units">
          {data.units.map((unit) => (
            <section
              className="matric-unit"
              key={`${unit.class_level}-${unit.subject}`}
            >
              <div className="matric-unit-header">
                <div>
                  <span className="badge">{unit.class_level}</span>
                  <h2>{unit.subject}</h2>
                  <p>{unit.description}</p>
                </div>
              </div>
              <div className="matric-chapters">
                {unit.chapters.map((chapter) => (
                  <article className="card matric-chapter" key={chapter.id}>
                    <div className="matric-chapter-head">
                      <div>
                        <h3>{chapter.title}</h3>
                        <p>{chapter.summary}</p>
                      </div>
                    </div>
                    {chapter.key_formulas.length > 0 && (
                      <div className="matric-formulas">
                        <strong>Quick revision &amp; key formulas</strong>
                        <ul>
                          {chapter.key_formulas.map((formula, idx) => (
                            <li key={idx}>{formula}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    <div className="matric-question-list">
                      {chapter.questions.map((q, idx) => {
                        const isDone = !!revised[q.id];
                        const hintOpen = !!openHints[q.id];
                        return (
                          <div
                            className={`matric-question-card${isDone ? " revised" : ""}`}
                            key={q.id}
                          >
                            <div className="matric-q-top">
                              <div className="matric-q-badges">
                                <span className="badge">Q{idx + 1}</span>
                                <span className="matric-mark">{q.marks}</span>
                                <span className="matric-diff">{q.difficulty}</span>
                              </div>
                              <button
                                type="button"
                                className="text-button matric-revise-btn"
                                onClick={() => toggleRevised(q.id)}
                              >
                                <CheckCircle2 size={15} />
                                {isDone ? "Revised" : "Mark revised"}
                              </button>
                            </div>
                            <a
                              className="matric-q-link"
                              href={q.youtube_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Click to watch YouTube video lesson for this question"
                            >
                              {q.question}
                            </a>
                            <div className="matric-q-actions">
                              <a
                                className="matric-yt-btn"
                                href={q.youtube_url}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                <PlayCircle size={16} />
                                Watch YouTube Lesson
                                <ArrowUpRight size={14} />
                              </a>
                              <button
                                type="button"
                                className="secondary matric-hint-btn"
                                onClick={() =>
                                  setOpenHints((prev) => ({
                                    ...prev,
                                    [q.id]: !prev[q.id],
                                  }))
                                }
                              >
                                {hintOpen ? "Hide answer hint" : "Show answer hint"}
                              </button>
                            </div>
                            {hintOpen && (
                              <div className="matric-hint-box">
                                <strong>Quick solution hint:</strong> {q.answer_hint}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  );
}

function CourseCard({
  course: c,
  index,
  onClick,
}: {
  course: Course;
  index: number;
  onClick: () => void;
}) {
  return (
    <article className="course-card">
      <div className={`course-art color${index % 3}`}>
        <span className="badge">{c.skills[0]}</span>
        {index % 3 === 0 ? (
          <span className="code-art">
            {"{ }"}
            <small>build · validate · grow</small>
          </span>
        ) : index % 3 === 1 ? (
          <div className="bar-art">
            {[35, 65, 48, 85, 100].map((n, i) => (
              <i key={i} style={{ height: n }} />
            ))}
          </div>
        ) : (
          <div className="dots-art">
            ◉<span>+&nbsp; · &nbsp;+</span>
          </div>
        )}
        <small>GUIDED LEARNING PATH</small>
      </div>
      <div className="course-body">
        <div className="course-stage-row">
          <small>
            {c.hours} HOURS ·{" "}
            {c.source.startsWith("Synthetic") ? "SYNTHETIC DEMO" : "LOCAL COURSE"}
          </small>
          {c.stage && (
            <span className={`badge${c.stage === "Next Stage" ? " amber" : ""}`}>
              {c.recommended_order ? `#${c.recommended_order} · ` : ""}
              {c.stage}
            </span>
          )}
        </div>
        <h3>{c.title}</h3>
        <p>{c.explanation || c.description}</p>
        {c.prerequisites_missing && c.prerequisites_missing.length > 0 && (
          <small style={{ display: "block", marginBottom: 8, color: "#64748b" }}>
            Prerequisites recommended: {c.prerequisites_missing.join(", ")}
          </small>
        )}
        <div className="between">
          <span>{c.lessons.length} lessons · Practical review</span>
          <button
            className="icon-button"
            aria-label={`Open ${c.title}`}
            onClick={onClick}
          >
            <ArrowUpRight size={19} />
          </button>
        </div>
      </div>
    </article>
  );
}
function PracticalPage({
  cs,
  act,
  en,
}: {
  cs: Course[];
  act: Act;
  en: string[];
}) {
  const subs = useData<Submission[]>("submissions", "/submissions");
  const [selectedFile, setSelectedFile] = useState("");
  const [dragging, setDragging] = useState(false);
  return (
    <>
      <div className="page-heading">
        <span className="eyebrow">PROVE YOUR CAPABILITY</span>
        <h1>Turn your knowledge into real-world skills.</h1>
        <p>
          Show what you can build. Evidence is created only after trainer rubric evaluation.
        </p>
      </div>
      <form
        className="card practical-form"
        onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          const body = {
            course_id: form.get("course_id"),
            title: form.get("title"),
            content: form.get("content"),
          };
          act(async () => {
            const r = await api.post("/submissions", body);
            const file = form.get("attachment");
            if (file instanceof File && file.size) {
              const f = new FormData();
              f.append("file", file);
              await api.post(`/submissions/${r.data.id}/attachment`, f);
            }
          });
        }}
      >
        <div className="form-section">
          <div className="form-section-title">
            <span>01</span>
            <div><h3>Course details</h3><p>Choose the course you are demonstrating.</p></div>
          </div>
          <label>
            Enrolled course
            <select name="course_id" required>
              <option value="">Choose a course</option>
              {cs
                .filter((c) => en.includes(c.id))
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
            </select>
          </label>
        </div>
        <div className="form-section">
          <div className="form-section-title">
            <span>02</span>
            <div><h3>Project details</h3><p>Describe the work and what you learned.</p></div>
          </div>
          <label>
            Project title
            <input name="title" minLength={3} maxLength={200} required placeholder="Name your practical project" />
          </label>
          <label>
            Practical report
            <textarea
              name="content"
              minLength={10}
              maxLength={20000}
              rows={8}
              required
              placeholder="Describe your methodology, implementation, test results, and limitations."
            />
          </label>
        </div>
        <div className="form-section">
          <div className="form-section-title">
            <span>03</span>
            <div><h3>Supporting file</h3><p>Attach one reproducible report or archive.</p></div>
          </div>
          <label
            className={`upload-zone${dragging ? " dragging" : ""}`}
            onDragEnter={(e) => { e.preventDefault(); setDragging(true); }}
            onDragOver={(e) => e.preventDefault()}
            onDragLeave={() => setDragging(false)}
            onDrop={() => setDragging(false)}
          >
            <FlaskConical size={28} />
            <strong>{selectedFile || "Drop a file here or browse"}</strong>
            <small>.txt, .pdf, or .zip · maximum 5 MB</small>
            <input
              name="attachment"
              type="file"
              accept=".txt,.pdf,.zip"
              onChange={(e) => setSelectedFile(e.target.files?.[0]?.name || "")}
            />
          </label>
        </div>
        <div className="form-submit">
          <span>By submitting, you confirm this is work you completed.</span>
          <button><FlaskConical size={17} /> Submit for review</button>
        </div>
      </form>
      <section className="card">
        <h3>Your submissions</h3>
        {subs.data?.length ? (
          subs.data.map((s) => (
            <div className="gap-row" key={s.id}>
              <div>
                <b>{s.title}</b>
                <p>{s.feedback || "Awaiting structured trainer review."}</p>
              </div>
              <span className="badge">
                {s.status}
                {s.score !== undefined ? ` · ${s.score}%` : ""}
              </span>
            </div>
          ))
        ) : (
          <Empty />
        )}
      </section>
    </>
  );
}
interface Citation {
  document_id: string;
  document: string;
  page: number;
  excerpt: string;
}
function Assistant({ cs, act }: { cs: Course[]; act: Act }) {
  const [cid, setCid] = useState(cs[0]?.id || ""),
    [answer, setAnswer] = useState<{
      answer: string;
      mode: string;
      citations: Citation[];
    } | null>(null);
  return (
    <>
      <div className="page-heading">
        <span className="eyebrow">LEARN WITH YOUR SOURCES</span>
        <h1>A little clarity goes a long way.</h1>
        <p>
          Source-grounded AI answers with page citations (automatic offline fallback).
        </p>
      </div>
      <section className="card">
        <label>
          Course
          <select
            value={cid}
            onChange={(e) => {
              setCid(e.target.value);
              setAnswer(null);
            }}
          >
            {cs.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </label>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const question = String(f.get("question") || "");
            act(async () => {
              const token = sessionStorage.getItem("access");
              const res = await fetch(
                `/api/v1/courses/${cid}/doubt-assistant/stream`,
                {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                    ...(token ? { Authorization: `Bearer ${token}` } : {}),
                  },
                  body: JSON.stringify({ question }),
                },
              );
              if (!res.ok || !res.body) {
                setAnswer(
                  (
                    await api.post(`/courses/${cid}/doubt-assistant`, {
                      question,
                    })
                  ).data,
                );
                return;
              }
              const reader = res.body.getReader();
              const decoder = new TextDecoder();
              let buffer = "";
              let acc = "";
              setAnswer({ answer: "", mode: "streaming…", citations: [] });
              while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                buffer += decoder.decode(value, { stream: true });
                const events = buffer.split("\n\n");
                buffer = events.pop() || "";
                for (const evt of events) {
                  const line = evt
                    .split("\n")
                    .find((l) => l.startsWith("data: "));
                  if (!line) continue;
                  const msg = JSON.parse(line.slice(6));
                  if (msg.type === "delta") {
                    acc += msg.text;
                    setAnswer({
                      answer: acc,
                      mode: "streaming…",
                      citations: [],
                    });
                  } else if (msg.type === "done") {
                    setAnswer({
                      answer: acc || "Relevant source excerpts below.",
                      mode: msg.mode,
                      citations: msg.citations || [],
                    });
                  }
                }
              }
            });
          }}
        >
          <label>
            Your question
            <textarea
              name="question"
              minLength={3}
              maxLength={1000}
              required
              placeholder="What would you like to understand?"
            />
          </label>
          <button>
            Search my course sources <Search size={16} />
          </button>
        </form>
      </section>
      {answer && (
        <section className="card">
          <span className="badge">{answer.mode}</span>
          <h3>{answer.answer}</h3>
          {answer.citations.map((c, i) => (
            <blockquote key={i}>
              <p>{c.excerpt}</p>
              <button
                className="text-button"
                onClick={() =>
                  act(() =>
                    download(
                      `/documents/${c.document_id}/download`,
                      c.document,
                    ),
                  )
                }
              >
                {c.document} · page {c.page} <Download size={14} />
              </button>
            </blockquote>
          ))}
        </section>
      )}
      <CoursePractice cid={cid} act={act} />
    </>
  );
}
function Trainer({ cs, act }: { cs: Course[]; act: Act }) {
  const subs = useData<Submission[]>("submissions", "/submissions"),
    heat = useData<({ id: string; name: string } & Twin)[]>(
      "heatmap",
      "/trainer/heatmap",
    ),
    drafts = useData<
      {
        id: string;
        title: string;
        status: string;
        questions: { prompt: string; options: string[]; explanation: string }[];
      }[]
    >("drafts", "/trainer/content-drafts");
  const [cid, setCid] = useState(cs[0]?.id || "");
  const docs = useData<{ id: string; name: string }[]>(
    "docs" + cid,
    `/courses/${cid}/documents`,
  );
  return (
    <>
      <div className="page-heading">
        <span className="eyebrow">ENABLE SOMEONE’S NEXT STEP</span>
        <h1>Your trainer workspace.</h1>
        <p>
          Course-owned evaluation, source-grounded practice drafting and
          authorized cohort analytics.
        </p>
      </div>
      <section className="card">
        <h3>Pending practical evaluations</h3>
        {subs.data
          ?.filter((s) => s.status === "pending")
          .map((s) => {
            const course = cs.find((c) => c.id === s.course_id);
            return (
              <form
                className="lesson"
                key={s.id}
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  act(() =>
                    api.post(`/submissions/${s.id}/evaluate`, {
                      criteria: course?.rubric.map((_, i) =>
                        Number(f.get("c" + i)),
                      ),
                      feedback: f.get("feedback"),
                    }),
                  );
                }}
              >
                <h3>{s.title}</h3>
                <p className="pre-wrap">{s.content}</p>
                {s.attachment && (
                  <button
                    type="button"
                    className="secondary"
                    onClick={() =>
                      act(() =>
                        download(
                          `/submissions/${s.id}/attachment`,
                          "practical-file",
                        ),
                      )
                    }
                  >
                    Download practical file
                  </button>
                )}
                <div className="rubric">
                  {course?.rubric.map((r, i) => (
                    <label key={i}>
                      {r.name} / {r.maximum}
                      <input
                        name={"c" + i}
                        type="number"
                        min={0}
                        max={r.maximum}
                        step="0.5"
                        required
                      />
                    </label>
                  ))}
                </div>
                <label>
                  Feedback
                  <textarea
                    name="feedback"
                    minLength={3}
                    maxLength={2000}
                    required
                  />
                </label>
                <button>Complete evaluation & verify evidence</button>
              </form>
            );
          })}
        {!subs.data?.some((s) => s.status === "pending") && (
          <Empty text="No practical work awaiting review." />
        )}
      </section>
      <section className="card">
        <h3>Course materials & grounded quiz drafts</h3>
        <select value={cid} onChange={(e) => setCid(e.target.value)}>
          {cs.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            act(() => api.post(`/courses/${cid}/documents`, form));
          }}
        >
          <label>
            PDF or UTF-8 text · up to 5 MB
            <input name="file" type="file" accept=".pdf,.txt" required />
          </label>
          <button>Upload material</button>
        </form>
        {docs.data?.map((d) => (
          <div className="gap-row" key={d.id}>
            <span>{d.name}</span>
            <button
              className="secondary"
              onClick={() =>
                act(() => api.post(`/documents/${d.id}/draft-quiz`))
              }
            >
              Generate practice draft
            </button>
          </div>
        ))}
      </section>
      <section className="card">
        <h3>Human-reviewed draft practice</h3>
        {drafts.data?.map((d) => (
          <details key={d.id}>
            <summary>
              {d.title} · {d.status}
            </summary>
            {d.questions.map((q, i) => (
              <div key={i}>
                <p>{q.prompt}</p>
                <small>{q.options.join(" · ")}</small>
                <p>{q.explanation}</p>
              </div>
            ))}
            {d.status === "draft" && (
              <div>
                <DraftEditor id={d.id} questions={d.questions} act={act} />
                <button
                  onClick={() =>
                    act(() =>
                      api.post(`/trainer/content-drafts/${d.id}/approve`),
                    )
                  }
                >
                  Approve practice draft
                </button>
                <button
                  className="secondary"
                  onClick={() =>
                    act(() =>
                      api.post(`/trainer/content-drafts/${d.id}/reject`),
                    )
                  }
                >
                  Reject draft
                </button>
              </div>
            )}
          </details>
        ))}
      </section>
      <section className="card table-wrap">
        <div className="between" style={{ marginBottom: 8 }}>
          <h3 style={{ margin: 0 }}>Cohort competency heatmap</h3>
          <button
            type="button"
            className="secondary"
            onClick={() =>
              act(() => download("/trainer/cohort-export.csv", "cohort-scores.csv"))
            }
          >
            <Download size={15} /> Export Cohort CSV
          </button>
        </div>
        <p>
          Missing evidence is shown as —, never mastery. Only enrolled learners
          are visible to trainers.
        </p>
        <table>
          <thead>
            <tr>
              <th>Learner</th>
              <th>Readiness</th>
              {[
                "Python",
                "SQL",
                "Survey Design",
                "Data Quality",
                "Data Privacy",
                "Communication",
              ].map((k) => (
                <th key={k}>{k}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {heat.data?.map((x) => (
              <tr key={x.id}>
                <td>{x.name}</td>
                <td>{x.readiness}%</td>
                {[
                  "Python",
                  "SQL",
                  "Survey Design",
                  "Data Quality",
                  "Data Privacy",
                  "Communication",
                ].map((k) => {
                  const skill = x.skills.find((s) => s.skill === k);
                  return (
                    <td
                      key={k}
                      className={
                        skill
                          ? skill.score >= 75
                            ? "heat-good"
                            : "heat-low"
                          : ""
                      }
                    >
                      {skill
                        ? `${skill.score}%${skill.needs_refresh ? " ↻" : ""}`
                        : "—"}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <CourseAuthor act={act} />
      <AssessmentAuthor act={act} />
      <Interventions act={act} />
    </>
  );
}
function Admin({ act, u }: { act: Act; u: User }) {
  const data = useData<{
    students: number;
    trainers: number;
    courses: number;
    enrollments: number;
    verified_evidence: number;
    average_readiness: number;
    audit: { id: string; event: string; created: string }[];
  }>("analytics", "/admin/analytics");
  return (
    <>
      <div className="page-heading">
        <span className="eyebrow">ORGANIZATION INTELLIGENCE</span>
        <h1>A clearer view of collective growth.</h1>
        <p>
          Live database aggregates. Government integrations are in explicitly
          synthetic demo mode.
        </p>
      </div>
      {data.isError && (
        <p className="error">Administrator authorization required.</p>
      )}
      {data.data && (
        <>
          <div className="stats">
            {Object.entries(data.data)
              .filter(([k]) => k !== "audit")
              .map(([k, v]) => (
                <Stat
                  key={k}
                  label={k.replaceAll("_", " ")}
                  value={String(v)}
                  note="Live database query"
                  icon={<Activity />}
                />
              ))}
          </div>
          <section className="card">
            <h3>Audit trail</h3>
            {data.data.audit.map((a) => (
              <div className="gap-row" key={a.id}>
                <b>{a.event}</b>
                <small>{new Date(a.created).toLocaleString()}</small>
              </div>
            ))}
          </section>
          <Management act={act} u={u} />
          <Enquiries />
        </>
      )}
    </>
  );
}
function Notifications({ act }: { act: Act }) {
  const ns = useData<{ id: string; title: string; read: boolean }[]>(
    "notifications",
    "/notifications/me",
  );
  return (
    <>
      <h1>Notifications</h1>
      <section className="card">
        {ns.data?.length ? (
          ns.data.map((n) => (
            <div className="gap-row" key={n.id}>
              <span>{n.title}</span>
              {!n.read && (
                <button
                  className="secondary"
                  onClick={() =>
                    act(() => api.post(`/notifications/${n.id}/read`))
                  }
                >
                  Mark read
                </button>
              )}
            </div>
          ))
        ) : (
          <Empty text="You’re all caught up." />
        )}
      </section>
    </>
  );
}
function VerifyPassport({ hash }: { hash: string }) {
  const q = useQuery({
    queryKey: ["verify-passport", hash],
    queryFn: async () => (await api.get(`/passport/verify/${hash}`)).data,
  });
  return (
    <div className="public-page" style={{ margin: "32px auto" }}>
      <header className="public-top">
        <Logo />
        <Link to="/welcome">
          Back to platform <ArrowRight size={14} />
        </Link>
      </header>
      <section className="card">
        <span className="eyebrow">PUBLIC SKILL PASSPORT VERIFICATION</span>
        {q.isLoading ? (
          <p>Verifying SHA-256 passport receipt…</p>
        ) : q.isError || !q.data ? (
          <p role="alert" className="error">
            Passport receipt not found or invalid hash.
          </p>
        ) : (
          <>
            <div className="between" style={{ marginTop: 8 }}>
              <div>
                <h1 style={{ margin: 0 }}>{q.data.learner_name}</h1>
                <p style={{ margin: "4px 0 0" }}>
                  Target role: <strong>{q.data.target_role}</strong> ·{" "}
                  <strong>{q.data.readiness}%</strong> readiness
                </p>
              </div>
              <span className="badge">Verified SHA-256 Receipt</span>
            </div>
            <p className="font-mono" style={{ fontSize: 11, marginTop: 12, wordBreak: "break-all" }}>
              SHA-256: {q.data.hash} · Issued {new Date(q.data.generated_at).toLocaleString()}
            </p>
            <table style={{ marginTop: 14 }}>
              <thead>
                <tr>
                  <th>Competency</th>
                  <th>Score</th>
                  <th>Target</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {(q.data.competencies || []).map(
                  (c: { skill: string; score: number; target: number; status: string }) => (
                    <tr key={c.skill}>
                      <td>{c.skill}</td>
                      <td>{c.score}%</td>
                      <td>{c.target}%</td>
                      <td>
                        <span className="badge">{c.status}</span>
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </>
        )}
      </section>
    </div>
  );
}
function PublicPortfolio({ slug }: { slug: string }) {
  const p = useData<{
    name: string;
    readiness: number;
    skills: { skill: string; score: number }[];
  }>("public" + slug, "/public/portfolios/" + slug);
  return (
    <div className="public-page">
      <Logo />
      <section className="card">
        <span className="eyebrow">CONSENT-BASED SKILL PORTFOLIO</span>
        {p.data ? (
          <>
            <h1>{p.data.name}</h1>
            <h2>{p.data.readiness}% target role readiness</h2>
            {p.data.skills.map((s) => (
              <div className="gap-row" key={s.skill}>
                <b>{s.skill}</b>
                <span className="badge">{s.score}% verified</span>
              </div>
            ))}
          </>
        ) : (
          <p>
            {p.isError
              ? "Portfolio is unavailable or sharing was revoked."
              : "Loading portfolio…"}
          </p>
        )}
      </section>
    </div>
  );
}
function GoogleMark() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.8-5.5 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-2H12z"
      />
      <path
        fill="#34A853"
        d="M3.6 7.4l3.2 2.4C7.7 7.6 9.7 6 12 6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5c-3.7 0-6.9 2.1-8.4 4.9z"
      />
      <path
        fill="#FBBC05"
        d="M12 21.5c2.5 0 4.7-.8 6.3-2.3l-2.9-2.4c-.8.6-1.9 1-3.4 1-2.6 0-4.8-1.7-5.6-4.1l-3.2 2.5c1.5 3.1 4.8 5.3 8.8 5.3z"
      />
      <path
        fill="#4285F4"
        d="M21.1 12.2c0-.6-.1-1.1-.2-2H12v3.9h5.5c-.3 1.3-1.1 2.4-2.1 3.1l2.9 2.4c1.7-1.6 2.8-4 2.8-7.4z"
      />
    </svg>
  );
}

function ClerkSessionBridge({
  onError,
  onSignedIn,
  force = false,
}: {
  onError: (msg: string) => void;
  onSignedIn: (user: User, access: string, refresh: string) => void;
  force?: boolean;
}) {
  const { isSignedIn, getToken } = useAuth();
  const { user: clerkUser } = useUser();
  const attempted = useRef(false);

  useEffect(() => {
    const pending =
      force ||
      sessionStorage.getItem("clerk_oauth_pending") === "1" ||
      window.location.pathname === "/sso-callback";
    if (
      !pending ||
      !isSignedIn ||
      !clerkUser ||
      sessionStorage.getItem("access") ||
      attempted.current
    )
      return;
    attempted.current = true;
    sessionStorage.removeItem("clerk_oauth_pending");
    (async () => {
      try {
        const token = await getToken();
        if (!token) throw new Error("Missing Clerk session token");
        const email =
          clerkUser.primaryEmailAddress?.emailAddress ||
          clerkUser.emailAddresses?.[0]?.emailAddress ||
          "";
        const name = clerkUser.fullName || clerkUser.firstName || "";
        const r = await api.post("/auth/clerk", { token, email, name });
        onSignedIn(r.data.user, r.data.access_token, r.data.refresh_token);
      } catch (err) {
        onError(message(err));
      }
    })();
  }, [force, isSignedIn, clerkUser, getToken, onError, onSignedIn]);

  return null;
}

function ClerkGoogleButton({
  busy,
  onError,
  onSignedIn,
}: {
  busy: boolean;
  onError: (msg: string) => void;
  onSignedIn: (user: User, access: string, refresh: string) => void;
}) {
  const { signIn, fetchStatus } = useSignIn();
  const { isSignedIn, getToken } = useAuth();
  const { user: clerkUser } = useUser();
  const [clicking, setClicking] = useState(false);

  return (
    <>
      <ClerkSessionBridge onError={onError} onSignedIn={onSignedIn} />
      <button
        type="button"
        className="auth-google-btn"
        disabled={busy || clicking || fetchStatus === "fetching" || !signIn}
        onClick={async () => {
          setClicking(true);
          try {
            if (isSignedIn && clerkUser) {
              const token = await getToken();
              if (!token) throw new Error("Missing Clerk session token");
              const email =
                clerkUser.primaryEmailAddress?.emailAddress ||
                clerkUser.emailAddresses?.[0]?.emailAddress ||
                "";
              const name = clerkUser.fullName || clerkUser.firstName || "";
              const r = await api.post("/auth/clerk", { token, email, name });
              onSignedIn(r.data.user, r.data.access_token, r.data.refresh_token);
              return;
            }
            if (!signIn) return;
            sessionStorage.setItem("clerk_oauth_pending", "1");
            const res = await signIn.sso({
              strategy: "oauth_google",
              redirectUrl: "/sso-callback",
              redirectCallbackUrl: "/sso-callback",
            });
            if (res?.error) {
              sessionStorage.removeItem("clerk_oauth_pending");
              onError(res.error.message || "Google sign-in failed");
            }
          } catch (err) {
            sessionStorage.removeItem("clerk_oauth_pending");
            onError(message(err));
          } finally {
            setClicking(false);
          }
        }}
      >
        <GoogleMark /> {clicking ? "Connecting to Google..." : "Continue with Google"}
      </button>
    </>
  );
}

const appTree = (
  <React.StrictMode>
    <QueryClientProvider client={qc}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>
);

createRoot(document.getElementById("root")!).render(
  CLERK_KEY ? (
    <ClerkProvider publishableKey={CLERK_KEY}>{appTree}</ClerkProvider>
  ) : (
    appTree
  ),
);
function Recovery({ act }: { act: Act }) {
  const [token, setToken] = useState(""),
    [done, setDone] = useState(false);
  return (
    <details>
      <summary>Recover password (local development)</summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const email = new FormData(e.currentTarget).get("email");
          act(async () => {
            const r = await api.post("/auth/recovery", { email });
            setToken(r.data.development_token || "");
            if (!r.data.development_token) throw Error(r.data.message);
          });
        }}
      >
        <input type="email" name="email" required placeholder="Account email" />
        <button className="secondary">Request local reset token</button>
      </form>
      {token && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const password = new FormData(e.currentTarget).get("password");
            act(async () => {
              await api.post("/auth/reset-password", { token, password });
              setToken("");
              setDone(true);
            });
          }}
        >
          <p className="muted">
            Local recovery token generated. No email is sent.
          </p>
          <input
            type="password"
            name="password"
            minLength={10}
            required
            placeholder="New password"
          />
          <button>Set new password</button>
        </form>
      )}
      {done && <p>Password updated. You can sign in now.</p>}
    </details>
  );
}
function Achievements({ cs, act }: { cs: Course[]; act: Act }) {
  const badges = useData<{
      badges: { id: string; title: string; explanation: string }[];
      current_streak: number;
      longest_streak: number;
      verified_activity_days: number;
      policy: string;
    }>("badges", "/gamification/me"),
    certs = useData<{ id: string; title: string; created: string }[]>(
      "certificates",
      "/certificates/me",
    ),
    matches = useData<{ id: string; name: string; explanation: string }[]>(
      "matches",
      "/trainer-matches/me",
    );
  const [verified, setVerified] = useState("");
  return (
    <>
      <div className="page-heading">
        <span className="eyebrow">PROGRESS YOU CAN PROVE</span>
        <h1>Every milestone has a story.</h1>
        <p>Badges come from demonstrated outcomes, never passive watching.</p>
      </div>
      <section className="card">
        <h3>Your verified milestones</h3>
        <p>
          {badges.data?.verified_activity_days || 0} verified activity days ·{" "}
          {badges.data?.current_streak || 0} day streak · best{" "}
          {badges.data?.longest_streak || 0} days
        </p>
        <div className="course-grid">
          {badges.data?.badges.map((b) => (
            <article className="lesson" key={b.id}>
              <span className="badge">Verified milestone</span>
              <h3>{b.title}</h3>
              <p>{b.explanation}</p>
            </article>
          ))}
        </div>
        {!badges.data?.badges.length && (
          <Empty text="Complete an assessment to earn your first verified milestone." />
        )}
      </section>
      <section className="card">
        <h3>Course certificates</h3>
        <p>
          Complete all lessons and achieve 70%+ on a trainer-verified practical
          to qualify.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const id = new FormData(e.currentTarget).get("course");
            act(() => api.post(`/courses/${id}/certificate`));
          }}
        >
          <select name="course">
            {cs.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
          <button>Check eligibility & issue</button>
        </form>
        {certs.data?.map((c) => (
          <div className="gap-row" key={c.id}>
            <b>{c.title}</b>
            <button
              className="secondary"
              onClick={() =>
                act(() =>
                  download(`/certificates/${c.id}/pdf`, "certificate.pdf"),
                )
              }
            >
              Download PDF
            </button>
            <button
              className="secondary"
              onClick={() =>
                act(async () => {
                  const r = await api.get("/certificates/verify/" + c.id);
                  setVerified(
                    `${r.data.valid ? "Valid" : "Invalid"} · ${r.data.title} · ${r.data.code}`,
                  );
                })
              }
            >
              Verify certificate
            </button>
          </div>
        ))}
        {verified && <p>{verified}</p>}
      </section>
      <section className="card">
        <h3>Trainers matched to your gaps</h3>
        {matches.data?.map((m) => (
          <div className="lesson" key={m.id}>
            <b>{m.name}</b>
            <p>{m.explanation}</p>
          </div>
        ))}
        {!matches.data?.length && (
          <Empty text="No matching trainers for your current target-role gaps." />
        )}
      </section>
    </>
  );
}
function CourseAuthor({ act }: { act: Act }) {
  const [success, setSuccess] = useState(false);
  return (
    <section className="card">
      <h3>Create a course</h3>
      <p>
        Author a local course, two lessons, competency mappings and an
        evaluation rubric.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          act(async () => {
            await api.post("/courses", {
              title: f.get("title"),
              description: f.get("description"),
              skills: String(f.get("skills"))
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean),
              hours: Number(f.get("hours")),
              lessons: [
                { title: "Foundations", content: f.get("lesson1") },
                { title: "Applied practice", content: f.get("lesson2") },
              ],
              rubric: [
                "Correctness",
                "Reasoning",
                "Documentation",
                "Implementation",
              ].map((name) => ({ name, maximum: 25 })),
            });
            setSuccess(true);
          });
        }}
      >
        <label>
          Title
          <input name="title" minLength={3} maxLength={160} required />
        </label>
        <label>
          Description
          <textarea
            name="description"
            minLength={10}
            maxLength={2000}
            required
          />
        </label>
        <label>
          Competencies (comma-separated)
          <input name="skills" required placeholder="Python, SQL" />
        </label>
        <label>
          Learning hours
          <input name="hours" type="number" min={1} max={500} required />
        </label>
        {[1, 2].map((i) => (
          <label key={i}>
            Lesson {i} content
            <textarea
              name={"lesson" + i}
              minLength={10}
              maxLength={20000}
              required
            />
          </label>
        ))}
        <button>Publish authored course</button>
        {success && <p>Course created and available in the catalogue.</p>}
      </form>
    </section>
  );
}
function Management({ act, u }: { act: Act; u: User }) {
  const users = useData<User[]>("users", "/admin/users"),
    apps = useData<
      { id: string; name: string; qualifications: string; status: string }[]
    >("applications", "/admin/trainer-applications");
  return (
    <>
      <section className="card table-wrap">
        <h3>User access management</h3>
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
            </tr>
          </thead>
          <tbody>
            {users.data?.map((x) => (
              <tr key={x.id}>
                <td>{x.name}</td>
                <td>{x.email}</td>
                <td>
                  <select
                    disabled={x.id === u.id}
                    value={x.role}
                    onChange={(e) =>
                      act(() =>
                        api.put(`/admin/users/${x.id}/role`, {
                          role: e.target.value,
                        }),
                      )
                    }
                  >
                    {["student", "trainer", "admin", "superadmin"].map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="card">
        <h3>Trainer applications</h3>
        {apps.data?.length ? (
          apps.data.map((a) => (
            <div className="gap-row" key={a.id}>
              <div>
                <b>{a.name}</b>
                <p>{a.qualifications}</p>
              </div>
              {a.status === "pending" ? (
                <button
                  onClick={() =>
                    act(() =>
                      api.post(`/admin/trainer-applications/${a.id}/approve`),
                    )
                  }
                >
                  Approve trainer
                </button>
              ) : (
                <span className="badge">Approved</span>
              )}
            </div>
          ))
        ) : (
          <Empty text="No trainer applications yet." />
        )}
      </section>
      <section className="card">
        <h3>Configure a target role</h3>
        <p>
          Create a role requirement; weights and targets are explicitly
          administrator-defined, not official benchmarks.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            act(() =>
              api.post("/job-roles", {
                title: f.get("title"),
                requirements: [
                  {
                    skill: f.get("skill"),
                    target: Number(f.get("target")),
                    weight: Number(f.get("weight")),
                  },
                ],
              }),
            );
          }}
        >
          <label>
            Role title
            <input name="title" minLength={3} maxLength={120} required />
          </label>
          <label>
            Competency
            <input name="skill" minLength={2} maxLength={80} required />
          </label>
          <div className="two-col">
            <label>
              Target / 100
              <input name="target" type="number" min={1} max={100} required />
            </label>
            <label>
              Weight
              <input
                name="weight"
                type="number"
                min={0.1}
                max={100}
                step={0.1}
                required
              />
            </label>
          </div>
          <button>Create target role</button>
        </form>
      </section>
      <CourseAuthor act={act} />
    </>
  );
}
function TrainerApplication({ act }: { act: Act }) {
  const [done, setDone] = useState(false);
  return (
    <form
      className="card narrow"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        act(async () => {
          await api.post("/trainer-applications", {
            question: f.get("qualifications"),
          });
          setDone(true);
        });
      }}
    >
      <h3>Apply for trainer access</h3>
      <label>
        Expertise and qualifications
        <textarea
          name="qualifications"
          minLength={3}
          maxLength={1000}
          required
        />
      </label>
      <button>Submit application</button>
      {done && <p>Submitted for administrator review.</p>}
    </form>
  );
}
interface AdaptiveState {
  id: string;
  difficulty: number;
  question?: { prompt: string; options: string[]; type: string };
  completed?: boolean;
  score?: number;
  explanation?: string;
  hint?: string;
}
function Adaptive({ assessmentId, act }: { assessmentId: string; act: Act }) {
  const [state, setState] = useState<AdaptiveState | null>(null),
    [selected, setSelected] = useState<number[]>([]),
    [short, setShort] = useState("");
  return (
    <details>
      <summary>Adaptive practice & assessment</summary>
      <p>
        Starts at difficulty 3. Correct: increase; incorrect: decrease and show
        a hint. Closest available unseen item is selected.
      </p>
      {!state && (
        <button
          className="secondary"
          onClick={() =>
            act(async () =>
              setState(
                (
                  await api.post(
                    `/assessments/${assessmentId}/adaptive-sessions`,
                  )
                ).data,
              ),
            )
          }
        >
          Start adaptive session
        </button>
      )}
      {state && (
        <>
          <span className="badge">Difficulty {state.difficulty}/5</span>
          {state.explanation && <p>{state.explanation}</p>}
          {state.hint && <p>{state.hint}</p>}
          {state.completed ? (
            <h3>Verified adaptive score: {state.score}%</h3>
          ) : (
            state.question && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  act(async () => {
                    const r = await api.post(
                      `/adaptive-sessions/${state.id}/answer`,
                      {
                        answer:
                          state.question?.type === "short" ? short : selected,
                      },
                    );
                    setState({ ...r.data, id: state.id });
                    setSelected([]);
                    setShort("");
                  });
                }}
              >
                <h3>{state.question.prompt}</h3>
                {state.question.type === "short" ? (
                  <input
                    aria-label="Short answer"
                    required
                    value={short}
                    onChange={(e) => setShort(e.target.value)}
                  />
                ) : (
                  state.question.options.map((o, i) => (
                    <label className="option" key={i}>
                      <input
                        type={
                          state.question?.type === "multiple"
                            ? "checkbox"
                            : "radio"
                        }
                        checked={selected.includes(i)}
                        onChange={(e) =>
                          setSelected(
                            state.question?.type === "multiple"
                              ? e.target.checked
                                ? [...selected, i]
                                : selected.filter((n) => n !== i)
                              : [i],
                          )
                        }
                      />
                      {o}
                    </label>
                  ))
                )}
                <button
                  disabled={
                    state.question?.type === "short"
                      ? !short.trim()
                      : !selected.length
                  }
                >
                  Check answer & continue
                </button>
              </form>
            )
          )}
        </>
      )}
    </details>
  );
}
function AssessmentAuthor({ act }: { act: Act }) {
  const [done, setDone] = useState(false);
  return (
    <section className="card">
      <h3>Author a competency assessment</h3>
      <p>
        Manual authoring creates a reviewed single-question baseline. Generated
        cloze drafts remain separate practice.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          act(async () => {
            await api.post("/assessments", {
              title: f.get("title"),
              skill: f.get("skill"),
              questions: [
                {
                  prompt: f.get("prompt"),
                  type: "single",
                  options: [f.get("correct"), f.get("alternative")],
                  correct: [0],
                  explanation: f.get("explanation"),
                  difficulty: Number(f.get("difficulty")),
                },
              ],
            });
            setDone(true);
          });
        }}
      >
        {[
          "title",
          "skill",
          "prompt",
          "correct",
          "alternative",
          "explanation",
        ].map((k) => (
          <label key={k}>
            {k}
            <input name={k} minLength={3} required />
          </label>
        ))}
        <label>
          Difficulty
          <input
            type="number"
            name="difficulty"
            min={1}
            max={5}
            defaultValue={3}
            required
          />
        </label>
        <button>Publish authored assessment</button>
        {done && <p>Assessment available to learners.</p>}
      </form>
    </section>
  );
}
function PublicPages({ page, act }: { page: string; act: Act }) {
  const [notice, setNotice] = useState("");
  return (
    <div className="public-page">
      <div className="toolbar">
        <Logo />
        <Link to="/">Sign in →</Link>
      </div>
      <nav className="toolbar">
        {[
          "welcome",
          "about",
          "features",
          "how-it-works",
          "contact",
          "verify",
          "offline",
        ].map((p) => (
          <Link key={p} to={"/" + p}>
            {p.replaceAll("-", " ")}
          </Link>
        ))}
      </nav>
      <section className="card">
        {page === "welcome" ? (
          <>
            <span className="eyebrow">
              EVIDENCE-BASED COMPETENCY DEVELOPMENT
            </span>
            <h1>Your potential deserves proof.</h1>
            <p>
              STATSKILL AI connects assessment, skill gaps, guided learning and
              practical evaluation in a transparent growth loop.
            </p>
            <Link to="/">
              Start your journey <ArrowRight size={17} />
            </Link>
          </>
        ) : page === "about" ? (
          <>
            <h1>Capability, not just completion.</h1>
            <p>
              STATSKILL AI is a local-development platform for learners,
              trainers and institutions. It tracks verified assessment and
              practical evidence separately from course viewing and hypothetical
              learning scenarios.
            </p>
            <p>
              Official SIH26101 compliance is unverified. Government catalogues
              and NSSTA programmes in demo mode are clearly synthetic, not live
              integrations.
            </p>
          </>
        ) : page === "features" ? (
          <>
            <h1>Learning with a clearer direction.</h1>
            {[
              "Verified Skill Twin with score history and freshness",
              "Explainable role readiness and learning recommendations",
              "Structured trainer evaluation of practical work",
              "Source-grounded document search with citations",
              "Illustrative What-If scenarios separate from evidence",
              "Consent-based public portfolios and PDF passports",
            ].map((x) => (
              <p key={x}>✓ {x}</p>
            ))}
          </>
        ) : page === "how-it-works" ? (
          <>
            <h1>One connected growth loop.</h1>
            {[
              "Choose your target role.",
              "Measure your baseline with an authored assessment.",
              "Review verified gaps and recommended courses.",
              "Study lessons and submit a practical.",
              "Receive rubric-based trainer evaluation.",
              "See evidence, skill scores and readiness update.",
            ].map((x, i) => (
              <p key={x}>
                {i + 1}. {x}
              </p>
            ))}
          </>
        ) : page === "contact" ? (
          <>
            <h1>Contact the local administrator.</h1>
            <p>
              Messages are stored in this deployment for administrator review.
              No email is sent.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const b = Object.fromEntries(new FormData(e.currentTarget));
                act(async () => {
                  const r = await api.post("/public/contact", b);
                  setNotice(r.data.message + " Reference: " + r.data.reference);
                });
              }}
            >
              <label>
                Name
                <input name="name" minLength={2} maxLength={120} required />
              </label>
              <label>
                Email
                <input name="email" type="email" required />
              </label>
              <label>
                Message
                <textarea
                  name="message"
                  minLength={10}
                  maxLength={3000}
                  required
                />
              </label>
              <button>Send enquiry</button>
            </form>
          </>
        ) : (
          <>
            <h1>Verify a course certificate.</h1>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const code = new FormData(e.currentTarget).get("code");
                act(async () => {
                  const r = await api.get("/certificates/verify/" + code);
                  setNotice(
                    `Valid certificate: ${r.data.title}. Issued ${r.data.issued}`,
                  );
                });
              }}
            >
              <label>
                Verification identifier
                <input name="code" required />
              </label>
              <button>Verify certificate</button>
            </form>
          </>
        )}
        {notice && <p role="status">{notice}</p>}
      </section>
    </div>
  );
}
interface OfflinePack {
  id: string;
  title: string;
  lessons: { title: string; content: string }[];
  saved: string;
  version: string;
}
function openPacks(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("statskill-study", 1);
    req.onupgradeneeded = () =>
      req.result.createObjectStore("packs", { keyPath: "id" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function saveOffline(course: Course) {
  if (
    !confirm(
      "Store course lessons on this device? Anyone using this browser can read them. Delete saved packs on shared devices. Offline work is not verified.",
    )
  )
    return false;
  const db = await openPacks();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction("packs", "readwrite");
    tx.objectStore("packs").put({
      id: course.id,
      title: course.title,
      lessons: course.lessons,
      saved: new Date().toISOString(),
      version: "1",
    });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  return true;
}
function OfflineStudy() {
  const [packs, setPacks] = useState<OfflinePack[]>([]),
    [selected, setSelected] = useState<OfflinePack | null>(null),
    [online, setOnline] = useState(navigator.onLine),
    [error, setError] = useState("");
  async function load() {
    try {
      const db = await openPacks();
      const req = db.transaction("packs").objectStore("packs").getAll();
      req.onsuccess = () => {
        setPacks(req.result);
        db.close();
      };
      req.onerror = () => setError("Unable to read browser study storage.");
    } catch {
      setError(
        "Browser study storage is unavailable. Use downloaded ZIP packs instead.",
      );
    }
  }
  React.useEffect(() => {
    load();
    const on = () => setOnline(navigator.onLine);
    window.addEventListener("online", on);
    window.addEventListener("offline", on);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", on);
    };
  }, []);
  return (
    <div className="public-page">
      <Logo />
      <Link to="/dashboard">← Back to workspace</Link>
      <section className="card">
        <span className="badge">
          {online ? "Online" : "Offline"} · Local study only
        </span>
        <h1>Your offline study shelf.</h1>
        <p>
          Saved lessons stay on this device. No administrative records, tokens
          or assessment answers are cached. Work studied offline never becomes
          verified automatically. PDFs are available in separately downloaded
          ZIP packs.
        </p>
        {error && <p className="error">{error}</p>}
        {packs.length ? (
          packs.map((p) => (
            <div className="gap-row" key={p.id}>
              <div>
                <b>{p.title}</b>
                <small style={{ display: "block" }}>
                  Saved {new Date(p.saved).toLocaleString()} · snapshot v
                  {p.version}
                </small>
              </div>
              <button className="secondary" onClick={() => setSelected(p)}>
                Read
              </button>
              <button
                className="text-button"
                onClick={async () => {
                  const db = await openPacks();
                  const tx = db.transaction("packs", "readwrite");
                  tx.objectStore("packs").delete(p.id);
                  tx.oncomplete = () => {
                    db.close();
                    setSelected(null);
                    load();
                  };
                }}
              >
                Delete from device
              </button>
            </div>
          ))
        ) : (
          <Empty text="Save lessons from an enrolled course while online. Downloaded ZIP packs can also be opened on your computer." />
        )}
      </section>
      {selected && (
        <section className="card">
          <h2>{selected.title}</h2>
          {selected.lessons.map((l, i) => (
            <article className="lesson" key={i}>
              <h3>{l.title}</h3>
              <p>{l.content}</p>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
// Cache only the public application shell/assets. API and upload responses are NEVER cached.
if ("serviceWorker" in navigator && import.meta.env.PROD)
  navigator.serviceWorker.register("/sw.js").catch(() => {});
function Enquiries() {
  const q = useData<
    { id: string; name: string; email: string; message: string }[]
  >("enquiries", "/admin/enquiries");
  return (
    <section className="card">
      <h3>Contact enquiries</h3>
      {q.data?.length ? (
        q.data.map((x) => (
          <div className="lesson" key={x.id}>
            <b>
              {x.name} · {x.email}
            </b>
            <p>{x.message}</p>
          </div>
        ))
      ) : (
        <Empty text="No contact enquiries." />
      )}
    </section>
  );
}
function Interventions({ act }: { act: Act }) {
  const q = useData<
    { student_id: string; student: string; reason: string; action: string }[]
  >("interventions", "/trainer/interventions");
  const [nudged, setNudged] = useState<Record<string, boolean>>({});
  return (
    <section className="card">
      <h3>Early support signals</h3>
      <p>
        Rule-based signals, not psychological judgments or predictive claims.
      </p>
      {q.data?.length ? (
        q.data.map((x, i) => (
          <div className="lesson between" key={x.student_id || i}>
            <div>
              <b>{x.student}</b>
              <p>{x.reason}</p>
              <p>{x.action}</p>
            </div>
            <button
              type="button"
              className="secondary"
              disabled={!!nudged[x.student_id]}
              onClick={() =>
                act(async () => {
                  await api.post(`/trainer/interventions/${x.student_id}/nudge`);
                  setNudged((prev) => ({ ...prev, [x.student_id]: true }));
                })
              }
            >
              {nudged[x.student_id] ? "Nudge sent" : "Send Review Nudge"}
            </button>
          </div>
        ))
      ) : (
        <Empty text="No repeated-failure support signals in your authorized cohort." />
      )}
    </section>
  );
}
function DraftEditor({
  id,
  questions,
  act,
}: {
  id: string;
  questions: unknown[];
  act: Act;
}) {
  return (
    <details>
      <summary>Edit draft questions</summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const text = new FormData(e.currentTarget).get("json");
          act(() =>
            api.put(`/trainer/content-drafts/${id}`, {
              questions: JSON.parse(String(text)),
            }),
          );
        }}
      >
        <label>
          Question JSON (prompt, options, correct indices, explanation,
          difficulty)
          <textarea
            name="json"
            rows={14}
            defaultValue={JSON.stringify(questions, null, 2)}
            required
          />
        </label>
        <button>Validate & save draft</button>
      </form>
    </details>
  );
}
function CoursePractice({ cid, act }: { cid: string; act: Act }) {
  const drafts = useData<
      {
        id: string;
        title: string;
        questions: { prompt: string; options: string[] }[];
      }[]
    >("practice" + cid, `/courses/${cid}/practice-drafts`),
    flash = useData<{ front: string; back: string; page: number }[]>(
      "flash" + cid,
      `/courses/${cid}/flashcards`,
    );
  const [result, setResult] = useState<{
    results: { correct: boolean; explanation: string; page: number }[];
    policy: string;
  } | null>(null);
  return (
    <section className="card">
      <h3>Trainer-approved practice & flashcards</h3>
      <p>Rehearsal does not change verified scores.</p>
      {drafts.data?.map((d) => (
        <form
          className="lesson"
          key={d.id}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const answers = Object.fromEntries(
              d.questions.map((_, i) => [String(i), [Number(f.get("q" + i))]]),
            );
            act(async () =>
              setResult(
                (await api.post(`/practice-drafts/${d.id}/check`, { answers }))
                  .data,
              ),
            );
          }}
        >
          <h3>{d.title}</h3>
          {d.questions.map((q, i) => (
            <fieldset key={i}>
              <legend>{q.prompt}</legend>
              {q.options.map((o, j) => (
                <label className="option" key={j}>
                  <input type="radio" name={"q" + i} value={j} required />
                  {o}
                </label>
              ))}
            </fieldset>
          ))}
          <button>Check practice answers</button>
        </form>
      ))}
      {result && (
        <div className="lesson">
          <b>{result.policy}</b>
          {result.results.map((r, i) => (
            <p key={i}>
              {r.correct ? "✓" : "✗"} {r.explanation} · page {r.page}
            </p>
          ))}
        </div>
      )}
      {flash.data?.map((f, i) => (
        <details key={i}>
          <summary>{f.front}</summary>
          <p>
            {f.back} · page {f.page}
          </p>
        </details>
      ))}
      {!drafts.data?.length && (
        <Empty text="No approved source-grounded practice for this course yet. Enroll first to access private course materials." />
      )}
    </section>
  );
}
