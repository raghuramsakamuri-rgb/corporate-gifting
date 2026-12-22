import Link from "next/link";
import { RiseText } from "./rise-text";

export function PageHero({ eyebrow, title, lead, crumbs, compact, children }: {
  eyebrow?: string;
  title: React.ReactNode;
  lead?: React.ReactNode;
  crumbs?: { href: string; label: string }[];
  /** Shorter on phones, so the content below is reached sooner. */
  compact?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <section className={`page-hero ${compact ? "page-hero--compact" : ""}`}>
      <div className="container">
        {crumbs && (
          <ol className="breadcrumb">
            <li><Link href="/">Home</Link></li>
            {crumbs.map((c) => (
              <li key={c.href}><Link href={c.href}>{c.label}</Link></li>
            ))}
          </ol>
        )}
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1><RiseText>{title}</RiseText></h1>
        {lead && <p className="lead">{lead}</p>}
        {children}
      </div>
    </section>
  );
}
