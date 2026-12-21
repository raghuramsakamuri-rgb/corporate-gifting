import type { EstimateResult } from "@/lib/fulfilment/estimate";
import { formatDate } from "@/lib/format";

export function EstimateView({ result }: { result: EstimateResult }) {
  return (
    <div className="stack" style={{ "--gap": "0.6rem" } as React.CSSProperties}>
      {result.status === "estimable" && (
        <div className="notice notice--info">
          Estimated delivery <strong>{formatDate(result.earliestDelivery)}{result.latestDelivery !== result.earliestDelivery ? ` – ${formatDate(result.latestDelivery)}` : ""}</strong>
          {result.meetsRequiredBy === false && <> · <strong>may not meet your date</strong></>}
          {result.meetsRequiredBy === true && <> · fits your date</>}
        </div>
      )}
      {result.status === "insufficient_data" && (
        <div className="notice">We can&apos;t estimate this yet — missing: {result.missing.join("; ")}. Our team will confirm timelines with you.</div>
      )}
      {result.status === "infeasible" && <div className="notice notice--error">{result.blockers.join("; ")}</div>}
      {result.status === "estimable" && (
        <details className="small">
          <summary>How we estimated this</summary>
          <ul>{result.stages.map((s) => <li key={s.code}>{s.label}: {s.workingDays} working day{s.workingDays === 1 ? "" : "s"}{s.note ? ` (${s.note})` : ""}</li>)}</ul>
        </details>
      )}
      <p className="tiny muted mb-0">{result.disclaimer}</p>
    </div>
  );
}
