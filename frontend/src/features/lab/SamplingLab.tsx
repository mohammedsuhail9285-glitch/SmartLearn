import { useState } from "react";
import { useTranslation } from "react-i18next";
import { api } from "../../api";
import { Empty } from "../../components/ui/Empty";
import type { Act } from "../../hooks";
export function SamplingLab({ act }: { act: Act }) {
  const { t } = useTranslation();
  const [result, setResult] = useState<{
    population_mean: number;
    observed_mean: number;
    observed_standard_error: number;
    theoretical_standard_error: number;
    notice: string;
  } | null>(null);
  return (
    <>
      <div className="page-heading">
        <span className="eyebrow">{t("lab_eyebrow")}</span>
        <h1>{t("lab_title")}</h1>
        <p>{t("lab_sub")}</p>
      </div>
      <div className="two-col">
        <form
          className="card"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            act(async () =>
              setResult(
                (
                  await api.post("/labs/sampling", {
                    sample_size: Number(f.get("sample_size")),
                    trials: Number(f.get("trials")),
                  })
                ).data,
              ),
            );
          }}
        >
          <label>
            {t("lab_sample_size")}
            <input
              type="number"
              name="sample_size"
              min={2}
              max={500}
              defaultValue={30}
              required
            />
          </label>
          <label>
            {t("lab_trials")}
            <input
              type="number"
              name="trials"
              min={10}
              max={1000}
              defaultValue={200}
              required
            />
          </label>
          <button>{t("lab_run_btn")}</button>
        </form>
        <section className="card">
          <h3>{t("lab_results_title")}</h3>
          {result ? (
            <>
              <p>Population mean: {result.population_mean}</p>
              <p>Average sample mean: {result.observed_mean}</p>
              <p>Observed standard error: {result.observed_standard_error}</p>
              <p>
                Theoretical standard error: {result.theoretical_standard_error}
              </p>
              <small>{result.notice}</small>
            </>
          ) : (
            <Empty text={t("lab_empty")} />
          )}
        </section>
      </div>
    </>
  );
}
