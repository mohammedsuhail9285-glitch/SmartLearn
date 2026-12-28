import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { api } from "../api";

export function VerifyPassport({
  hash,
  logo,
}: {
  hash: string;
  logo: React.ReactNode;
}) {
  const q = useQuery({
    queryKey: ["verify-passport", hash],
    queryFn: async () => (await api.get(`/passport/verify/${hash}`)).data,
  });
  return (
    <div className="public-page" style={{ margin: "32px auto" }}>
      <header className="public-top">
        {logo}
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
            <p
              className="font-mono"
              style={{ fontSize: 11, marginTop: 12, wordBreak: "break-all" }}
            >
              SHA-256: {q.data.hash} · Issued{" "}
              {new Date(q.data.generated_at).toLocaleString()}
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
          </>
        )}
      </section>
    </div>
  );
}
