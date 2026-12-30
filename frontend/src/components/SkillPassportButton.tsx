import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ShieldCheck, Printer, X, Copy, Check, Link2 } from "lucide-react";
import { api } from "../api";
import type { Gap } from "../types";

interface SkillPassportButtonProps {
  learnerName: string;
  learnerEmail?: string;
  targetRole?: string;
  readiness: number;
  competencies: Gap[];
}

interface AttestationReceipt {
  hash: string;
  generatedAt: string;
  canonicalJson: string;
}

async function computeSha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await window.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function getStatus(score: number): "Verified" | "In Progress" | "No Evidence" {
  if (score >= 70) return "Verified";
  if (score > 0) return "In Progress";
  return "No Evidence";
}

export function SkillPassportButton({
  learnerName,
  learnerEmail,
  targetRole,
  readiness,
  competencies,
}: SkillPassportButtonProps) {
  const { t } = useTranslation();
  const [receipt, setReceipt] = useState<AttestationReceipt | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [verifyJson, setVerifyJson] = useState("");
  const [verifyHash, setVerifyHash] = useState("");
  const [verifyStatus, setVerifyStatus] = useState<
    "idle" | "match" | "mismatch" | "error"
  >("idle");
  const [verifyMessage, setVerifyMessage] = useState("");

  async function handleOpenPassport() {
    setBusy(true);
    try {
      const generatedAt = new Date().toISOString();
      const canonicalPayload = JSON.stringify({
        issuer: "STATSKILL AI (SIH26101)",
        learner: { name: learnerName, email: learnerEmail || "" },
        target_role: targetRole || "Unassigned",
        readiness_percent: readiness,
        competencies: competencies.map((c) => {
          const score = Math.max(0, Math.round(c.current));
          return {
            skill: c.skill,
            score,
            target: c.target,
            gap: Math.max(0, Math.round(c.gap)),
            status: getStatus(score),
          };
        }),
        generated_at: generatedAt,
      });
      const hash = await computeSha256Hex(canonicalPayload);
      try {
        await api.post("/passport/attest", {
          hash,
          learner_name: learnerName,
          target_role: targetRole || "Unassigned",
          readiness,
          competencies: competencies.map((c) => {
            const score = Math.max(0, Math.round(c.current));
            return {
              skill: c.skill,
              score,
              target: c.target,
              gap: Math.max(0, Math.round(c.gap)),
              status: getStatus(score),
            };
          }),
          generated_at: generatedAt,
        });
      } catch {
        // Offline / unauthenticated preview still works with client SHA-256
      }
      setReceipt({ hash, generatedAt, canonicalJson: canonicalPayload });
      setCopied(false);
      setVerifyStatus("idle");
      setVerifyMessage("");
    } finally {
      setBusy(false);
    }
  }

  async function handleCopyCanonical() {
    if (!receipt) return;
    try {
      await navigator.clipboard.writeText(receipt.canonicalJson);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setVerifyJson(receipt.canonicalJson);
    }
  }

  async function handleVerifyReceipt() {
    const rawJson = verifyJson.trim();
    const expected = verifyHash.trim().toLowerCase();
    if (!rawJson) {
      setVerifyStatus("error");
      setVerifyMessage("Paste a canonical JSON payload to verify.");
      return;
    }
    try {
      JSON.parse(rawJson);
    } catch {
      setVerifyStatus("error");
      setVerifyMessage("Invalid JSON payload — check formatting and try again.");
      return;
    }
    if (!expected) {
      setVerifyStatus("error");
      setVerifyMessage("Paste the expected SHA-256 hex digest.");
      return;
    }
    const computed = await computeSha256Hex(rawJson);
    if (computed.toLowerCase() === expected) {
      setVerifyStatus("match");
      setVerifyMessage("Match — Untampered");
    } else {
      setVerifyStatus("mismatch");
      setVerifyMessage("Mismatch — Payload Altered");
    }
  }

  return (
    <>
      <button
        type="button"
        className="secondary no-print"
        disabled={busy}
        onClick={handleOpenPassport}
      >
        <ShieldCheck size={16} />
        {busy ? t("passport_generating") : t("passport_export_btn")}
      </button>

      {receipt && (
        <div
          className="passport-modal-backdrop fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-slate-900/50 p-4 sm:p-6 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Verified Skill Passport"
        >
          <div className="passport-modal-shell my-auto flex max-h-[90vh] w-full max-w-3xl flex-col rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
            <div className="no-print shrink-0 flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                Print Preview · Tamper-Evident Receipt
              </span>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  className="py-1.5 px-3 text-xs"
                  onClick={() => window.print()}
                >
                  <Printer size={14} /> {t("passport_print_btn")}
                </button>
                <button
                  type="button"
                  className="secondary py-1.5 px-2.5 text-xs"
                  aria-label="Close passport preview"
                  onClick={() => setReceipt(null)}
                >
                  <X size={14} /> {t("passport_close_btn")}
                </button>
              </div>
            </div>

            <div className="skill-passport-sheet overflow-y-auto p-6 md:p-8 text-slate-900">
              <header className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 border-b border-slate-200 pb-5">
                <div className="min-w-0">
                  <p className="m-0 text-[11px] font-bold uppercase tracking-widest text-indigo-600">
                    STATSKILL AI — Verified Skill Passport (SIH26101)
                  </p>
                  <h2 className="m-0 mt-1 text-xl font-bold text-slate-900 break-words">
                    {learnerName}
                  </h2>
                  {learnerEmail && (
                    <p className="m-0 mt-0.5 text-xs text-slate-500 break-all">
                      {learnerEmail}
                    </p>
                  )}
                </div>
                <div className="shrink-0 sm:text-right">
                  <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Target Role Readiness
                  </span>
                  <strong className="mt-0.5 block text-2xl font-extrabold leading-tight text-indigo-700">
                    {readiness}%
                  </strong>
                  <span className="mt-0.5 block text-xs text-slate-600">
                    {targetRole || "Target role not selected"}
                  </span>
                </div>
              </header>

              <div className="mt-6 overflow-x-auto sm:overflow-x-visible">
                <table className="w-full sm:table-fixed border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                      <th className="py-2.5 pr-3 sm:w-[34%]">Competency</th>
                      <th className="py-2.5 px-2 sm:w-[13%]">Score</th>
                      <th className="py-2.5 px-2 sm:w-[13%]">Target</th>
                      <th className="py-2.5 px-2 sm:w-[16%]">Gap</th>
                      <th className="py-2.5 pl-2 sm:w-[24%]">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {competencies.length ? (
                      competencies.map((c) => {
                        const score = Math.max(0, Math.round(c.current));
                        const gap = Math.max(0, Math.round(c.gap));
                        const status = getStatus(score);
                        const statusClass =
                          status === "Verified"
                            ? "bg-emerald-100 text-emerald-800"
                            : status === "In Progress"
                              ? "bg-blue-100 text-blue-800"
                              : "bg-slate-100 text-slate-700";
                        return (
                          <tr key={c.skill} className="border-b border-slate-100">
                            <td className="py-2.5 pr-3 font-semibold text-slate-900 break-words">
                              {c.skill}
                            </td>
                            <td className="py-2.5 px-2 font-mono">{score}%</td>
                            <td className="py-2.5 px-2 font-mono">{c.target}%</td>
                            <td className="py-2.5 px-2 font-mono">
                              {gap > 0 ? `+${gap} pts` : "0"}
                            </td>
                            <td className="py-2.5 pl-2">
                              <span
                                className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${statusClass}`}
                              >
                                {status}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={5} className="py-4 text-center text-slate-500">
                          No competencies mapped yet (0% / No Evidence).
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <footer className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 text-[11px] text-slate-600">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200">
                  <strong className="text-xs text-slate-800">
                    SHA-256 Attestation Receipt
                  </strong>
                  <button
                    type="button"
                    className="secondary no-print print:hidden py-1 px-2.5 text-[11px]"
                    onClick={handleCopyCanonical}
                  >
                    {copied ? <Check size={12} /> : <Copy size={12} />}
                    {copied ? "Copied!" : t("passport_copy_json")}
                  </button>
                </div>
                <dl className="m-0 mt-3 grid grid-cols-1 gap-2">
                  <div className="grid grid-cols-1 sm:grid-cols-[120px_1fr] gap-0.5 sm:gap-2">
                    <dt className="font-semibold text-slate-700">Generated</dt>
                    <dd className="m-0 text-slate-600">
                      {new Date(receipt.generatedAt).toLocaleString()}
                    </dd>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-[120px_1fr] gap-0.5 sm:gap-2">
                    <dt className="font-semibold text-slate-700">Short digest</dt>
                    <dd className="m-0 font-mono text-slate-700">
                      {receipt.hash.slice(0, 16)}…{receipt.hash.slice(-12)}
                    </dd>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-[120px_1fr] gap-0.5 sm:gap-2">
                    <dt className="font-semibold text-slate-700">Full SHA-256</dt>
                    <dd className="m-0 font-mono text-[10px] break-all text-slate-600">
                      {receipt.hash}
                    </dd>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-[120px_1fr] gap-0.5 sm:gap-2">
                    <dt className="font-semibold text-slate-700">Public verify link</dt>
                    <dd className="m-0 break-all">
                      <a
                        href={`/verify/${receipt.hash}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-indigo-700 underline break-all"
                      >
                        <Link2 size={12} className="shrink-0" />
                        /verify/{receipt.hash}
                      </a>
                    </dd>
                  </div>
                </dl>
              </footer>

              <details className="no-print print:hidden mt-4 rounded-xl border border-slate-200 bg-white p-4 text-xs">
                <summary className="font-semibold text-slate-800 cursor-pointer">
                  {t("passport_verify_title")}
                </summary>
                <div className="mt-3 grid gap-3">
                  <label className="text-slate-700 font-medium">
                    Canonical JSON payload
                    <textarea
                      rows={3}
                      value={verifyJson}
                      onChange={(e) => setVerifyJson(e.target.value)}
                      placeholder='Paste canonical JSON payload here…'
                      className="mt-1 w-full rounded-lg border border-slate-300 p-2 font-mono text-[11px]"
                    />
                  </label>
                  <label className="text-slate-700 font-medium">
                    Expected SHA-256 hex digest
                    <input
                      type="text"
                      value={verifyHash}
                      onChange={(e) => setVerifyHash(e.target.value)}
                      placeholder="64-character SHA-256 hex hash…"
                      className="mt-1 w-full rounded-lg border border-slate-300 p-2 font-mono text-[11px]"
                    />
                  </label>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      className="py-1.5 px-3 text-xs"
                      onClick={handleVerifyReceipt}
                    >
                      {t("passport_verify_btn")}
                    </button>
                    {verifyStatus === "match" && (
                      <span className="inline-block rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
                        {verifyMessage}
                      </span>
                    )}
                    {verifyStatus === "mismatch" && (
                      <span className="inline-block rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-800">
                        {verifyMessage}
                      </span>
                    )}
                    {verifyStatus === "error" && (
                      <span role="alert" className="text-xs font-medium text-rose-600">
                        {verifyMessage}
                      </span>
                    )}
                  </div>
                </div>
              </details>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
