import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Check, Copy, Printer } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { Link } from "react-router-dom";
import { api } from "../api";

export function VerifyPassport({
  hash,
  logo,
}: {
  hash: string;
  logo: React.ReactNode;
}) {
  const [copied, setCopied] = useState(false);
  const isValidHash = /^[a-f0-9]{64}$/i.test((hash || "").trim());
  const verifyUrl =
    typeof window !== "undefined" ? window.location.href : `/verify/${hash}`;
  const q = useQuery({
    queryKey: ["verify-passport", hash],
    enabled: isValidHash,
    queryFn: async () => (await api.get(`/passport/verify/${hash}`)).data,
  });

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(verifyUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  }

  return (
    <div className="public-page" style={{ margin: "32px auto" }}>
      <header className="public-top no-print">
        {logo}
        <Link to="/welcome">
          Back to platform <ArrowRight size={14} />
        </Link>
      </header>
      <section className="card">
        <span className="eyebrow">PUBLIC SKILL PASSPORT VERIFICATION</span>
        {!isValidHash ? (
          <div style={{ marginTop: 10 }}>
            <h2 style={{ margin: "0 0 6px" }}>404 — Invalid Passport Link</h2>
            <p role="alert" className="error">
              The verification hash in this URL is missing or malformed.
            </p>
            <Link to="/" className="text-button" style={{ marginTop: 8 }}>
              Go to Sign in <ArrowRight size={14} />
            </Link>
          </div>
        ) : q.isLoading ? (
          <div className="grid gap-2 mt-3" role="status" aria-label="Loading receipt">
            <div className="h-6 w-48 rounded bg-slate-200 animate-pulse" />
            <div className="h-4 w-72 rounded bg-slate-100 animate-pulse" />
            <div className="h-24 w-full rounded bg-slate-100 animate-pulse mt-2" />
          </div>
        ) : q.isError || !q.data ? (
          <div style={{ marginTop: 10 }}>
            <h2 style={{ margin: "0 0 6px" }}>404 — Receipt Not Found</h2>
            <p role="alert" className="error">
              No verified Skill Passport receipt matched this SHA-256 hash.
            </p>
            <Link to="/" className="text-button" style={{ marginTop: 8 }}>
              Go to Sign in <ArrowRight size={14} />
            </Link>
          </div>
        ) : (
          <>
            <div className="between" style={{ marginTop: 8, flexWrap: "wrap", gap: 14 }}>
              <div>
                <h1 style={{ margin: 0 }}>{q.data.learner_name}</h1>
                <p style={{ margin: "4px 0 0" }}>
                  Target role: <strong>{q.data.target_role}</strong> ·{" "}
                  <strong>{q.data.readiness}%</strong> readiness
                </p>
                <span className="badge" style={{ marginTop: 8, display: "inline-block" }}>
                  Verified SHA-256 Receipt
                </span>
              </div>
              <div className="flex flex-col items-center gap-1 rounded-xl border border-slate-200 bg-white p-2.5">
                <QRCodeSVG value={verifyUrl} size={88} />
                <span className="text-[10px] text-slate-500">Scan to verify</span>
              </div>
            </div>

            <div className="no-print flex flex-wrap gap-2 mt-4">
              <button
                type="button"
                className="secondary py-1.5 px-3 text-xs"
                onClick={handleCopyLink}
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? "Copied!" : "Copy Verification Link"}
              </button>
              <button
                type="button"
                className="py-1.5 px-3 text-xs"
                onClick={() => window.print()}
              >
                <Printer size={14} /> Download / Print PDF
              </button>
            </div>

            <p
              className="font-mono"
              style={{ fontSize: 11, marginTop: 12, wordBreak: "break-all" }}
            >
              SHA-256: {q.data.hash} · Issued{" "}
              {new Date(q.data.generated_at).toLocaleString()}
            </p>
            <div className="overflow-x-auto">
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
                    (c: {
                      skill: string;
                      score: number;
                      target: number;
                      status: string;
                    }) => (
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
            </div>
          </>
        )}
      </section>
    </div>
  );
}
