export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <svg className="brand__mark" width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <rect x="1" y="1" width="38" height="38" rx="10" fill="#5a1a2d" />
      <path d="M20 7l13 13-13 13L7 20z" fill="none" stroke="#e6c88a" strokeWidth="1.6" />
      <circle cx="20" cy="20" r="4.5" fill="#c8963e" />
    </svg>
  );
}

export function Arrow() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

/** A visibly marked placeholder for a business detail that hasn't been filled in. */
export function Placeholder({ children }: { children: React.ReactNode }) {
  return <span className="ph">[{children}]</span>;
}
