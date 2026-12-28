import { useState } from "react";
import { api } from "../api";
import { Empty } from "../components/ui/Empty";
import { useData } from "../hooks";
import type { Act } from "../hooks";

export function Interventions({ act }: { act: Act }) {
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
