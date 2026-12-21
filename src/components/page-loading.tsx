/** Placeholder shown instantly while a page's data loads. */
export function PageLoading({ compact = false }: { compact?: boolean }) {
  return (
    <div className={compact ? "page-loading page-loading--compact" : "page-loading container"} role="status" aria-live="polite">
      <span className="sr-only">Loading…</span>
      <div className="skel skel--title" />
      <div className="skel skel--line" />
      <div className="skel skel--line skel--short" />
      <div className="skel-grid">
        <div className="skel skel--card" />
        <div className="skel skel--card" />
        <div className="skel skel--card" />
      </div>
    </div>
  );
}
