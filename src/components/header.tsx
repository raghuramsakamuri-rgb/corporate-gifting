import Link from "next/link";
import { BrandMark } from "./brand";
import { getSession, isStaffRole } from "@/lib/auth";

const links = [
  { href: "/catalogue", label: "Catalogue" },
  { href: "/stories-from-india", label: "Stories from India" },
  { href: "/beyond-the-ordinary", label: "Beyond the Ordinary" },
  { href: "/makers", label: "Makers" },
  { href: "/consultant", label: "AI Consultant" },
  { href: "/events", label: "Events" },
  { href: "/weddings", label: "Weddings" },
];

export async function Header() {
  const { user, profile } = await getSession();
  return (
    <header className="site-header">
      <div className="container nav">
        <Link href="/" className="brand" aria-label="ARV Gifting & Co home">
          <BrandMark />
          <span className="brand__name">ARV Gifting & Co<small>Gifting with a story</small></span>
        </Link>
        <details className="nav__menu">
          <summary>Menu</summary>
          <ul className="nav__links">
            {links.map((l) => (
              <li key={l.href}><Link href={l.href}>{l.label}</Link></li>
            ))}
          </ul>
        </details>
        <div className="nav__cta">
          <Link href="/gift-box" className="btn btn--outline btn--sm btn--hide-sm">Build a box</Link>
          {user ? (
            <>
              {isStaffRole(profile) && <Link href="/account" className="btn btn--outline btn--sm btn--hide-sm">My account</Link>}
              <Link href={isStaffRole(profile) ? "/admin" : "/account"} className="btn btn--sm">
                {isStaffRole(profile) ? "Admin" : "My account"}
              </Link>
            </>
          ) : (
            <Link href="/login" className="btn btn--sm">Sign in</Link>
          )}
        </div>
      </div>
    </header>
  );
}
