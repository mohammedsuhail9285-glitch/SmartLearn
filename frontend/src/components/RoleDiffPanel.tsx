import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Download, Target } from "lucide-react";
import type { Gap, JobRole, Skill } from "../types";

interface RoleDiffPanelProps {
  roles: JobRole[];
  skills: Skill[];
  gaps?: Gap[];
  activeTargetId?: string | null;
  onSelectTargetRole?: (roleId: string) => void;
  onExportPdf?: () => void;
}

function calcRoleReadiness(
  role: JobRole,
  scoreMap: Record<string, number>,
): number {
  const totalWeight = role.requirements.reduce((sum, r) => sum + r.weight, 0);
  if (!totalWeight) return 0;
  const weighted = role.requirements.reduce((sum, r) => {
    const score = scoreMap[r.skill] ?? 0;
    return sum + Math.min(score / r.target, 1) * r.weight;
  }, 0);
  return Math.round((1000 * weighted) / totalWeight) / 10;
}

export function RoleDiffPanel({
  roles,
  skills,
  gaps = [],
  activeTargetId,
  onSelectTargetRole,
  onExportPdf,
}: RoleDiffPanelProps) {
  const { t } = useTranslation();
  const [roleAId, setRoleAId] = useState(() => roles[0]?.id || "");
  const [roleBId, setRoleBId] = useState(() => roles[1]?.id || "");

  if (!roles || roles.length < 2) return null;

  const roleA = roles.find((r) => r.id === roleAId) || roles[0];
  const roleB = roles.find((r) => r.id === roleBId) || roles[1];

  const scoreMap: Record<string, number> = {};
  for (const g of gaps) scoreMap[g.skill] = g.current;
  for (const s of skills) scoreMap[s.skill] = s.score;

  const reqA = new Map(roleA.requirements.map((r) => [r.skill, r]));
  const reqB = new Map(roleB.requirements.map((r) => [r.skill, r]));
  const allSkills = Array.from(new Set([...reqA.keys(), ...reqB.keys()]));

  const readinessA = calcRoleReadiness(roleA, scoreMap);
  const readinessB = calcRoleReadiness(roleB, scoreMap);
  const closerLabel =
    readinessA === readinessB
      ? `Equal readiness (${readinessA}%)`
      : readinessA > readinessB
        ? `${roleA.title} is closer (${readinessA}% vs ${readinessB}%)`
        : `${roleB.title} is closer (${readinessB}% vs ${readinessA}%)`;

  return (
    <section className="card mt-4" aria-label="Side-by-Side Role Diff">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="m-0 text-base font-semibold text-slate-900">
            {t("role_diff_title")}
          </h3>
          <p className="m-0 mt-1 text-xs text-slate-500">
            {t("role_diff_sub")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-block rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 border border-indigo-200">
            {closerLabel}
          </span>
          {onExportPdf && (
            <button
              type="button"
              className="secondary py-1 px-2.5 text-xs"
              onClick={onExportPdf}
            >
              <Download size={13} /> {t("role_diff_export_pdf")}
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
        <div className="grid gap-1.5">
          <label className="text-xs font-semibold text-slate-700">
            Role A ({readinessA}% ready)
            <select
              value={roleA.id}
              onChange={(e) => setRoleAId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
            >
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title}
                </option>
              ))}
            </select>
          </label>
          {onSelectTargetRole && (
            <button
              type="button"
              className="secondary py-1 px-2.5 text-xs self-start"
              disabled={activeTargetId === roleA.id}
              onClick={() => onSelectTargetRole(roleA.id)}
            >
              <Target size={13} />
              {activeTargetId === roleA.id
                ? t("role_diff_active_target")
                : t("role_diff_set_target")}
            </button>
          )}
        </div>
        <div className="grid gap-1.5">
          <label className="text-xs font-semibold text-slate-700">
            Role B ({readinessB}% ready)
            <select
              value={roleB.id}
              onChange={(e) => setRoleBId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
            >
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title}
                </option>
              ))}
            </select>
          </label>
          {onSelectTargetRole && (
            <button
              type="button"
              className="secondary py-1 px-2.5 text-xs self-start"
              disabled={activeTargetId === roleB.id}
              onClick={() => onSelectTargetRole(roleB.id)}
            >
              <Target size={13} />
              {activeTargetId === roleB.id
                ? t("role_diff_active_target")
                : t("role_diff_set_target")}
            </button>
          )}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-0 border-collapse text-left text-xs" style={{ minWidth: 0 }}>
          <thead>
            <tr className="border-b border-slate-200 text-slate-500 uppercase text-[11px]">
              <th className="py-2 pr-3">Competency</th>
              <th className="py-2 px-3">Your Score</th>
              <th className="py-2 px-3">{roleA.title} Gap</th>
              <th className="py-2 pl-3">{roleB.title} Gap</th>
            </tr>
          </thead>
          <tbody>
            {allSkills.map((skill) => {
              const current = Math.max(0, Math.round(scoreMap[skill] ?? 0));
              const rA = reqA.get(skill);
              const rB = reqB.get(skill);
              const scopeLabel =
                rA && rB ? "Shared" : rA ? "Role A only" : "Role B only";

              const renderGap = (req?: { target: number }) => {
                if (!req) {
                  return <span className="text-slate-400">Not required</span>;
                }
                const gap = Math.max(0, req.target - current);
                if (gap === 0) {
                  return (
                    <span className="inline-block rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                      On target ({req.target}%)
                    </span>
                  );
                }
                return (
                  <span className="inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                    +{gap} pts (target {req.target}%)
                  </span>
                );
              };

              return (
                <tr key={skill} className="border-b border-slate-100">
                  <td className="py-2.5 pr-3">
                    <span className="font-semibold text-slate-900">{skill}</span>
                    <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
                      {scopeLabel}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 font-mono">
                    {current > 0 ? (
                      `${current}%`
                    ) : (
                      <span className="text-slate-500">0% · No Evidence</span>
                    )}
                  </td>
                  <td className="py-2.5 px-3">{renderGap(rA)}</td>
                  <td className="py-2.5 pl-3">{renderGap(rB)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
