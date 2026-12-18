import type { ReactNode } from "react";
export function Stat({
  label,
  value,
  note,
  icon,
}: {
  label: string;
  value: string | number;
  note: string;
  icon: ReactNode;
}) {
  return (
    <section className="stat" aria-label={label}>
      <div>
        <span>{label}</span>
        <div className="stat-icon" aria-hidden="true">
          {icon}
        </div>
      </div>
      <strong>{value}</strong>
      <small>{note}</small>
    </section>
  );
}
