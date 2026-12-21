import { humanise } from "@/lib/format";

const tone: Record<string, string> = {
  new: "info", in_review: "warning", quoted: "", won: "success", lost: "muted", closed: "muted",
  draft: "muted", sent: "info", accepted: "success", declined: "danger", expired: "muted", superseded: "muted",
  confirmed: "info", in_progress: "warning", dispatched: "info", delivered: "success", on_hold: "danger", cancelled: "muted",
  pending: "muted", completed: "success", skipped: "muted", approved: "success", needs_changes: "warning", rejected: "danger",
  active: "success", inactive: "muted", onboarding: "info", open: "danger", resolved: "success",
  pass: "success", fail: "danger", conditional: "warning", estimate: "muted", committed: "success", met: "success", missed: "danger",
  not_configured: "warning", queued: "info", failed: "danger", logged: "muted",
};

export function StatusBadge({ status }: { status: string | null | undefined }) {
  if (!status) return null;
  const t = tone[status];
  return <span className={`badge${t ? ` badge--${t}` : ""}`}>{humanise(status)}</span>;
}
