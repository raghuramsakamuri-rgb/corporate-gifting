/** A gift box whose lid lifts off. Drawn open; it plays when it scrolls into view,
 *  or straight away with `play`. Purely decorative. */
export function GiftAnim({ play = false, className = "" }: { play?: boolean; className?: string }) {
  return (
    <svg className={`gift-anim ${className}`} viewBox="0 0 160 150" aria-hidden="true" data-in={play ? "" : undefined}>
      <g className="gift-anim__glow">
        <circle cx="80" cy="62" r="34" fill="var(--gold-100)" />
      </g>
      <g className="gift-anim__inside">
        <path d="M80 34c9 11 13 18 13 25a13 13 0 0 1-26 0c0-7 4-14 13-25Z" fill="var(--gold-500)" />
        <path d="M80 48c4 5 6 9 6 12a6 6 0 0 1-12 0c0-3 2-7 6-12Z" fill="var(--gold-100)" />
        <path d="M54 72c6 14 46 14 52 0Z" fill="var(--maroon-600)" />
      </g>
      <g fill="var(--gold-500)">
        {[[40, 44, 3], [54, 24, 4], [106, 22, 3], [120, 42, 4], [30, 66, 2.5], [130, 64, 2.5]].map(([x, y, r], i) => (
          <circle key={i} className="gift-anim__spark" style={{ "--n": i } as React.CSSProperties} cx={x} cy={y} r={r} />
        ))}
      </g>
      <rect x="34" y="78" width="92" height="62" rx="5" fill="var(--maroon-700)" />
      <rect x="72" y="78" width="16" height="62" fill="var(--gold-500)" />
      <g className="gift-anim__lid">
        <rect x="28" y="62" width="104" height="20" rx="4" fill="var(--maroon-800)" />
        <rect x="71" y="62" width="18" height="20" fill="var(--gold-300)" />
        <path d="M80 62c-6-16-26-18-26-8 0 7 14 9 26 8Zm0 0c6-16 26-18 26-8 0 7-14 9-26 8Z" fill="none" stroke="var(--gold-500)" strokeWidth="5" strokeLinejoin="round" />
      </g>
    </svg>
  );
}
