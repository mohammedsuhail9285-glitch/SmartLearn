import { Activity } from "lucide-react";
export function Empty({
  text = "No records yet. Your verified progress will appear here.",
}: {
  text?: string;
}) {
  return (
    <div className="empty">
      <Activity size={26} />
      <p>{text}</p>
    </div>
  );
}
