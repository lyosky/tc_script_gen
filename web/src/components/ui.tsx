import type { GenerationStatus } from "../types";

export function statusMeta(status: GenerationStatus): { label: string; badge: string; dot: string } {
  switch (status) {
    case "COMPLETED":
      return { label: "Completed", badge: "badge-success", dot: "success" };
    case "WARNING":
      return { label: "Warning", badge: "badge-warning", dot: "warning" };
    case "NEEDS_REVIEW":
      return { label: "Needs Review", badge: "badge-error", dot: "error" };
    case "FAILED":
      return { label: "Failed", badge: "badge-error", dot: "error" };
    case "WAITING_CONFIRMATION":
      return { label: "Waiting Confirmation", badge: "badge-warning", dot: "warning" };
    case "PENDING":
      return { label: "Pending", badge: "badge-neutral", dot: "pending" };
    default:
      return { label: status.replace(/_/g, " "), badge: "badge-info", dot: "running" };
  }
}

export function StatusBadge({ status }: { status: GenerationStatus }) {
  const meta = statusMeta(status);
  return (
    <span className={`badge ${meta.badge}`}>
      <span className={`status-dot ${meta.dot}`} />
      {meta.label}
    </span>
  );
}

export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} hr ago`;
  return `${Math.floor(hr / 24)} d ago`;
}
