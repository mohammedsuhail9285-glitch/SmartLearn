import React from "react";
import { useTranslation } from "react-i18next";

export interface SkillUnlockNode {
  skill: string;
  current: number;
  target?: number;
  courseId?: string;
}

interface SkillUnlockMapProps {
  competencies: SkillUnlockNode[];
  targetRole?: string;
  readiness?: number;
  onOpenModule?: (courseId: string) => void;
}

export function SkillUnlockMap({
  competencies,
  targetRole,
  readiness,
  onOpenModule,
}: SkillUnlockMapProps) {
  const { t } = useTranslation();
  if (!competencies.length) return null;

  const verifiedCount = competencies.filter((c) => c.current >= 70).length;
  const avgReadiness =
    typeof readiness === "number"
      ? Math.round(readiness)
      : Math.round(
          competencies.reduce((sum, c) => sum + Math.min(100, Math.max(0, c.current)), 0) /
            competencies.length,
        );

  return (
    <section className="card" aria-label="Skill Unlock Map">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="m-0 text-base font-semibold text-slate-900">
            {t("unlock_map_title")}{targetRole ? ` · ${targetRole}` : ""}
          </h3>
          <p className="m-0 mt-1 text-xs text-slate-500">
            <strong>{verifiedCount}/{competencies.length}</strong> competencies verified ·{" "}
            <strong>{avgReadiness}%</strong> average readiness
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" aria-hidden="true" />
            {t("unlock_verified_legend")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-blue-500" aria-hidden="true" />
            {t("unlock_progress_legend")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-400" aria-hidden="true" />
            {t("unlock_locked_legend")}
          </span>
        </div>
      </div>

      <div className="flex flex-col md:flex-row md:items-stretch gap-2 overflow-x-auto pb-1">
        {competencies.map((item, idx) => {
          const score = Math.max(0, Math.min(100, Math.round(item.current)));
          const isVerified = score >= 70;
          const isInProgress = score > 0 && score < 70;
          const ptsNeeded = Math.max(0, 70 - score);

          const cardStyle = isVerified
            ? "border-emerald-200 bg-emerald-50/70"
            : isInProgress
              ? "border-blue-200 bg-blue-50/70"
              : "border-slate-200 bg-slate-50/90";

          const barColor = isVerified
            ? "bg-emerald-500"
            : isInProgress
              ? "bg-blue-500"
              : "bg-slate-300";

          const statusBadge = isVerified
            ? "bg-emerald-100 text-emerald-800"
            : isInProgress
              ? "bg-blue-100 text-blue-800"
              : "bg-slate-200 text-slate-700";

          const statusLabel = isVerified
            ? "Unlocked & verified"
            : isInProgress
              ? `Needs +${ptsNeeded} pts to unlock`
              : "Unassessed · +70 pts needed";

          return (
            <React.Fragment key={item.skill}>
              <div
                className={`flex-1 min-w-[185px] rounded-xl border p-3.5 flex flex-col justify-between gap-2.5 ${cardStyle}`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900 leading-tight">
                      {item.skill}
                    </span>
                    <span className="text-xs font-bold text-slate-700 shrink-0">
                      {score}%
                    </span>
                  </div>
                  <div
                    className="mt-2 h-1.5 w-full rounded-full bg-white/90 overflow-hidden border border-slate-200/60"
                    role="progressbar"
                    aria-valuenow={score}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`${item.skill} readiness ${score}%`}
                  >
                    <div
                      className={`h-full rounded-full transition-all ${barColor}`}
                      style={{ width: `${score}%` }}
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <span
                    className={`inline-block self-start rounded-full px-2 py-0.5 text-[11px] font-semibold ${statusBadge}`}
                  >
                    {isVerified
                      ? t("unlock_unlocked")
                      : isInProgress
                        ? statusLabel
                        : t("unlock_locked_badge")}
                  </span>
                  {!isVerified && !isInProgress && (
                    <span className="text-[11px] text-slate-500">
                      {statusLabel}
                    </span>
                  )}
                  {!isVerified && item.courseId && onOpenModule && (
                    <button
                      type="button"
                      className="secondary text-xs py-1 px-2.5 self-start"
                      onClick={() => onOpenModule(item.courseId!)}
                    >
                      {t("unlock_open_module")}
                    </button>
                  )}
                </div>
              </div>

              {idx < competencies.length - 1 && (
                <div
                  className="hidden md:flex items-center justify-center text-slate-400 font-bold px-0.5 select-none"
                  aria-hidden="true"
                >
                  →
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>
    </section>
  );
}
