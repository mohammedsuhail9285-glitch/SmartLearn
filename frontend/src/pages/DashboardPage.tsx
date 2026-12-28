import { useTranslation } from "react-i18next";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  ClipboardCheck,
  Hexagon,
  PlayCircle,
  Shield,
  Sparkles,
  Target,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { Stat } from "../components/ui/Stat";
import type { Course, JobRole, Twin, User } from "../types";

export function DashboardPage({
  u,
  tw,
  en,
  cs,
  recs,
  target,
  roleSelect,
  radarView,
  courseCard,
}: {
  u: User;
  tw: Twin;
  en: { course_id: string; completed: number[] }[];
  cs: Course[];
  recs: Course[];
  target?: JobRole;
  roleSelect: React.ReactNode;
  radarView: React.ReactNode;
  courseCard: (c: Course, i: number) => React.ReactNode;
}) {
  const { t } = useTranslation();
  const nav = useNavigate();

  return (
    <>
      <div className="page-heading">
        <span className="eyebrow">{t("overview_eyebrow")}</span>
        <h1>{`${t("overview_greeting")}, ${u.name.split(" ")[0]}.`}</h1>
        <p>{t("overview_sub")}</p>
      </div>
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
          {radarView}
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
        {(recs.length ? recs : cs).slice(0, 3).map((c, i) => courseCard(c, i))}
      </div>
    </>
  );
}
