import { formatDate } from "@/lib/format";
import type { Milestone, MilestoneDefinition } from "@/lib/types";

export interface JourneyStage {
  label: string;
  codes: string[];
  status: "done" | "current" | "pending";
  delayed: boolean;
  /** True once staff have actually started work on this stage. */
  started: boolean;
  completedAt: string | null;
  plannedDate: string | null;
  note: string | null;
}

/** Collapse the 10 internal milestones into the customer-facing journey. */
export function buildJourney(milestones: Milestone[], defs: MilestoneDefinition[]): JourneyStage[] {
  const sorted = [...milestones].sort((a, b) => a.position - b.position);
  const stages: JourneyStage[] = [];
  for (const m of sorted) {
    const label = defs.find((d) => d.code === m.code)?.customer_label ?? m.code;
    const last = stages[stages.length - 1];
    const done = m.status === "completed" || m.status === "skipped";
    if (last && last.label === label) {
      last.codes.push(m.code);
      last.delayed ||= m.is_delayed && !done;
      last.started ||= m.status === "in_progress" || done;
      if (!done) { last.status = "pending"; last.completedAt = null; } else if (last.status === "done") last.completedAt = m.completed_at;
      last.plannedDate = m.planned_date ?? last.plannedDate;
      last.note = m.customer_note ?? last.note;
    } else {
      stages.push({ label, codes: [m.code], status: done ? "done" : "pending", delayed: m.is_delayed && !done, started: m.status === "in_progress" || done, completedAt: done ? m.completed_at : null, plannedDate: m.planned_date, note: m.customer_note });
    }
  }
  const firstPending = stages.findIndex((s) => s.status !== "done");
  if (firstPending >= 0) stages[firstPending].status = "current";
  return stages;
}

export function Journey({ stages }: { stages: JourneyStage[] }) {
  const done = stages.filter((s) => s.status === "done").length;
  return (
    <div className="stack">
      <div className="progress" aria-label={`${done} of ${stages.length} stages complete`}><span style={{ width: `${(done / Math.max(1, stages.length)) * 100}%` }} /></div>
      <ol className="journey">
        {stages.map((s, i) => (
          <li key={s.label + i} className={`${s.status === "done" ? "is-done" : ""} ${s.status === "current" ? "is-current" : ""} ${s.delayed ? "is-delayed" : ""}`}>
            <span className="journey__dot">{s.status === "done" ? "✓" : i + 1}</span>
            <div>
              <h4>{s.label} {s.status === "current" && <span className="badge badge--info">{s.started ? "In progress" : "Up next"}</span>} {s.delayed && <span className="badge badge--warning">Running late</span>}</h4>
              <p>
                {s.status === "done" && s.completedAt ? `Completed ${formatDate(s.completedAt)}` : s.plannedDate ? `Expected by ${formatDate(s.plannedDate)}` : s.status === "pending" ? "Pending" : ""}
                {s.note ? ` · ${s.note}` : ""}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
