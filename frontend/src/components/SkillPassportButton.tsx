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
          className="passport-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Verified Skill Passport"
        >
          <div className="passport-modal-shell">
            <div className="passport-modal-bar no-print">
              <span className="passport-modal-bar-title">
                Print Preview · Tamper-Evident Receipt
              </span>
              <div className="passport-modal-bar-actions">
                <button
                  type="button"
                  className="passport-btn-sm"
                  onClick={() => window.print()}
                >
                  <Printer size={14} /> {t("passport_print_btn")}
                </button>
                <button
                  type="button"
                  className="secondary passport-btn-sm"
                  aria-label="Close passport preview"
                  onClick={() => setReceipt(null)}
                >
                  <X size={14} /> {t("passport_close_btn")}
                </button>
              </div>
            </div>

            <div className="skill-passport-sheet">
              <div className="passport-header">
                <div className="passport-header-top">
                  <p className="passport-brand">
                    STATSKILL AI — Verified Skill Passport (SIH26101)
                  </p>
                  <div className="passport-student">
                    <h2 className="passport-student-name">{learnerName}</h2>
                    {learnerEmail && (
                      <p className="passport-student-email">{learnerEmail}</p>
                    )}
                  </div>
                </div>
                <div className="passport-header-readiness">
                  <span className="passport-readiness-label">
                    Target Role Readiness
                  </span>
                  <div className="passport-readiness-value">
                    <strong>{readiness}%</strong>
                    <span>{targetRole || "Target role not selected"}</span>
                  </div>
                </div>
              </div>

              <div className="passport-table-wrap">
                <table className="passport-table">
                  <thead>
                    <tr>
                      <th>Competency</th>
                      <th>Score</th>
                      <th>Target</th>
                      <th>Gap</th>
                      <th>Status</th>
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
                            ? "passport-status passport-status-verified"
                            : status === "In Progress"
                              ? "passport-status passport-status-progress"
                              : "passport-status passport-status-none";
                        return (
                          <tr key={c.skill}>
                            <td className="passport-cell-skill">{c.skill}</td>
                            <td className="passport-cell-mono">{score}%</td>
                            <td className="passport-cell-mono">{c.target}%</td>
                            <td className="passport-cell-mono">
                              {gap > 0 ? `+${gap} pts` : "0"}
                            </td>
                            <td>
                              <span className={statusClass}>{status}</span>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={5} className="passport-empty-cell">
                          No competencies mapped yet (0% / No Evidence).
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="passport-receipt">
                <div className="passport-receipt-head">
                  <strong>SHA-256 Attestation Receipt</strong>
                  <button
                    type="button"
                    className="secondary no-print passport-btn-xs"
                    onClick={handleCopyCanonical}
                  >
                    {copied ? <Check size={12} /> : <Copy size={12} />}
                    {copied ? "Copied!" : t("passport_copy_json")}
                  </button>
                </div>
                <dl className="passport-receipt-grid">
                  <div className="passport-receipt-row">
                    <dt>Generated</dt>
                    <dd>{new Date(receipt.generatedAt).toLocaleString()}</dd>
                  </div>
                  <div className="passport-receipt-row">
                    <dt>Short digest</dt>
                    <dd className="passport-mono">
                      {receipt.hash.slice(0, 16)}…{receipt.hash.slice(-12)}
                    </dd>
                  </div>
                  <div className="passport-receipt-row">
                    <dt>Full SHA-256</dt>
                    <dd className="passport-mono passport-anywhere">
                      {receipt.hash}
                    </dd>
                  </div>
                  <div className="passport-receipt-row">
                    <dt>Public verify link</dt>
                    <dd className="passport-anywhere">
                      <a
                        href={`/verify/${receipt.hash}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="passport-verify-link"
                      >
                        <Link2 size={12} />
                        /verify/{receipt.hash}
                      </a>
                    </dd>
                  </div>
                </dl>
              </div>

              <details className="passport-verify no-print">
                <summary>{t("passport_verify_title")}</summary>
                <div className="passport-verify-body">
                  <label>
                    Canonical JSON payload
                    <textarea
                      rows={3}
                      value={verifyJson}
                      onChange={(e) => setVerifyJson(e.target.value)}
                      placeholder="Paste canonical JSON payload here…"
                    />
                  </label>
                  <label>
                    Expected SHA-256 hex digest
                    <input
                      type="text"
                      value={verifyHash}
                      onChange={(e) => setVerifyHash(e.target.value)}
                      placeholder="64-character SHA-256 hex hash…"
                    />
                  </label>
                  <div className="passport-verify-actions">
                    <button
                      type="button"
                      className="passport-btn-sm"
                      onClick={handleVerifyReceipt}
                    >
                      {t("passport_verify_btn")}
                    </button>
                    {verifyStatus === "match" && (
                      <span className="passport-status passport-status-verified">
                        {verifyMessage}
                      </span>
                    )}
                    {verifyStatus === "mismatch" && (
                      <span className="passport-status passport-status-mismatch">
                        {verifyMessage}
                      </span>
                    )}
                    {verifyStatus === "error" && (
                      <span role="alert" className="passport-verify-error">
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
