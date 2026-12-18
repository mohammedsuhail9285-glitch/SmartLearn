import { SamplingLab } from "./features/lab/SamplingLab";
import { Empty } from "./components/ui/Empty";
import { useData } from "./hooks";
import type { Act } from "./hooks";
import { Stat } from "./components/ui/Stat";
import React, { useState } from "react";
import { createRoot } from "react-dom/client";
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
} from "./types";
import "./i18n";
import "./style.css";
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
    [collapsed, setCollapsed] = useState(false);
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
  async function login(role?: string, form?: HTMLFormElement) {
    await act(async () => {
      const data = form ? Object.fromEntries(new FormData(form)) : {};
      const r = await api.post(
        role ? "/auth/demo" : "/auth/login",
        role ? { role } : data,
      );
      sessionStorage.setItem("access", r.data.access_token);
      sessionStorage.setItem("refresh", r.data.refresh_token);
      setUser(r.data.user);
      nav("/dashboard");
    });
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
  if (!u)
    return (
      <div className="auth">
        <section className="auth-story">
          <Logo />
          <div>
            <span className="eyebrow">EVIDENCE. NOT JUST COMPLETION.</span>
            <h1>
              Your next chapter
              <br />
              starts with a skill.
            </h1>
            <p>
              Discover where you stand. Understand what’s next.
              <br />
              Build capabilities you can prove.
            </p>
            <div className="orbit">
              <Hexagon size={140} />
              <span>ASSESS → LEARN → DEMONSTRATE → GROW</span>
            </div>
          </div>
          <div>
            <Link to="/welcome">
              Explore STATSKILL AI <ArrowUpRight size={15} />
            </Link>
            <small style={{ display: "block", marginTop: 15 }}>
              STATSKILL AI · Official SIH compliance unverified
            </small>
          </div>
        </section>
        <section className="auth-form">
          <span className="tag">COMPETENCY INTELLIGENCE PLATFORM</span>
          <h2>Welcome to your growth space.</h2>
          <p className="muted">Sign in to continue your learning journey.</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              login(undefined, e.currentTarget);
            }}
          >
            <label>
              Email address
              <input
                name="email"
                type="email"
                required
                placeholder="you@example.com"
              />
            </label>
            <label>
              Password
              <input
                name="password"
                type="password"
                required
                minLength={10}
                placeholder="Your password"
              />
            </label>
            <button disabled={busy}>
              Sign in <ArrowRight size={17} />
            </button>
          </form>
          <Recovery act={act} />
          <details>
            <summary>Create a learner account</summary>
            <form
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
              <input
                name="name"
                placeholder="Display name"
                minLength={2}
                required
              />
              <input name="email" type="email" placeholder="Email" required />
              <input
                name="password"
                type="password"
                minLength={10}
                placeholder="Password (10+ characters)"
                required
              />
              <button disabled={busy}>Register</button>
            </form>
          </details>
          {health.data?.demo && (
            <div className="demo">
              <span className="eyebrow">QUICK DEMO LOGIN · SYNTHETIC DATA</span>
              <div className="demo-buttons">
                {["student", "trainer", "admin", "superadmin"].map((r) => (
                  <button
                    className="secondary"
                    key={r}
                    onClick={() => login(r)}
                    disabled={busy}
                  >
                    {r === "superadmin"
                      ? "Super admin"
                      : r[0].toUpperCase() + r.slice(1)}
                  </button>
                ))}
              </div>
              <small>
                Real backend sessions. No live government connection.
              </small>
            </div>
          )}
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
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
          "YOUR LEARNING, WITH DIRECTION",
          `Good to see you, ${u.name.split(" ")[0]}.`,
          "Every skill you build is a step towards what’s next.",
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
              Discover my skills <ArrowRight size={17} />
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
            <h2>Learning that moves you forward</h2>
            <p>Matched to the skills your next role needs.</p>
          </div>
          <Link to="/courses">
            Explore all courses <ArrowRight size={15} />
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
          "YOUR DYNAMIC SKILL TWIN",
          "Capability, backed by evidence.",
          "Latest verified assessment scores; freshness is separate from mastery.",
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
            <Download size={16} /> Skill Passport
          </button>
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
  if (page === "simulator")
    return (
      <>
        {heading(
          "EXPLORE THE POSSIBILITIES",
          "Your what-if learning studio.",
          "Illustrative assumptions, not guaranteed predictions. Never changes verified evidence.",
        )}
        <div className="two-col">
          <section className="card">
            <h3>Build a learning plan</h3>
            {cs.map((c) => (
              <label className="option" key={c.id}>
                <input
                  type="checkbox"
                  checked={checked.includes(c.id)}
                  onChange={(e) =>
                    setChecked(
                      e.target.checked
                        ? [...checked, c.id]
                        : checked.filter((id) => id !== c.id),
                    )
                  }
                />
                {c.title}
              </label>
            ))}
            <button
              onClick={() =>
                act(async () =>
                  setSimulation(
                    (await api.post("/simulations", { course_ids: checked }))
                      .data,
                  ),
                )
              }
            >
              Explore this path <Sparkles size={16} />
            </button>
          </section>
          <section className="card">
            <h3>Projected role readiness</h3>
            {simulation ? (
              <>
                <p>Current verified: {simulation.current}%</p>
                <div className="big-number">
                  {simulation.projected}
                  <small>% projected</small>
                </div>
                <p>{simulation.assumption}</p>
              </>
            ) : (
              <Empty text="Select courses to explore an illustrative learning scenario." />
            )}
          </section>
        </div>
      </>
    );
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
        <small>
          {c.hours} HOURS ·{" "}
          {c.source.startsWith("Synthetic") ? "SYNTHETIC DEMO" : "LOCAL COURSE"}
        </small>
        <h3>{c.title}</h3>
        <p>{c.explanation || c.description}</p>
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
          Authorized course materials only. Local retrieval returns excerpts,
          not fabricated AI answers.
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
            act(async () =>
              setAnswer(
                (
                  await api.post(`/courses/${cid}/doubt-assistant`, {
                    question: f.get("question"),
                  })
                ).data,
              ),
            );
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
        <h3>Cohort competency heatmap</h3>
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
      <Interventions />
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
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={qc}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>,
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
function Interventions() {
  const q = useData<{ student: string; reason: string; action: string }[]>(
    "interventions",
    "/trainer/interventions",
  );
  return (
    <section className="card">
      <h3>Early support signals</h3>
      <p>
        Rule-based signals, not psychological judgments or predictive claims.
      </p>
      {q.data?.length ? (
        q.data.map((x, i) => (
          <div className="lesson" key={i}>
            <b>{x.student}</b>
            <p>{x.reason}</p>
            <p>{x.action}</p>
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
