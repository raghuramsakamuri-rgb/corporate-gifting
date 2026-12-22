import Link from "next/link";
import { BrandMark } from "./brand";
import { SiteMenu } from "./site-menu";
import { BoxCount } from "./bottom-bar";
import { emptySections } from "@/lib/nav-sections";
import { getSession, isStaffRole } from "@/lib/auth";

const links = [
  { href: "/catalogue", label: "Catalogue" },
  { href: "/stories-from-india", label: "Stories" },
  { href: "/beyond-the-ordinary", label: "Experiences" },
  { href: "/makers", label: "Makers" },
  { href: "/consultant", label: "AI Consultant" },
  { href: "/yearly-plan", label: "Yearly plan" },
  { href: "/events", label: "Events" },
  { href: "/weddings", label: "Weddings" },
  { href: "/enquire", label: "Get a quote" },
];

const menuLinks = [
  { href: "/", label: "Home" },
  { href: "/catalogue", label: "Catalogue" },
  { href: "/enquire", label: "Get a free quote" },
  { href: "/gift-box", label: "Build a gift box" },
  { href: "/consultant", label: "AI Consultant" },
  { href: "/yearly-plan", label: "Yearly festival plan" },
  { href: "/occasions", label: "Upcoming occasions" },
  { href: "/stories-from-india", label: "Stories from India" },
  { href: "/beyond-the-ordinary", label: "Beyond the Ordinary" },
  { href: "/makers", label: "Makers" },
  { href: "/events", label: "Events" },
  { href: "/weddings", label: "Weddings" },
  { href: "/contact", label: "Contact" },
];

export async function Header() {
  const [{ user, profile }, hidden] = await Promise.all([getSession(), emptySections()]);
  const shown = (l: { href: string }) => !hidden.includes(l.href);
  const staff = isStaffRole(profile);
  const account = user
    ? [...(staff ? [{ href: "/admin", label: "Admin" }] : []), { href: "/account", label: "My account" }]
    : [{ href: "/login", label: "Sign in" }];
  return (
    <header className="site-header">
      <div className="container nav">
        <Link href="/" className="brand" aria-label="ARV Gifting & Co home">
          <BrandMark />
          <span className="brand__name">ARV Gifting & Co<small>Gifting with a story</small></span>
        </Link>
        <nav className="nav__menu" aria-label="Main">
          <ul className="nav__links">
            {links.filter(shown).map((l) => (
              <li key={l.href}><Link href={l.href}>{l.label}</Link></li>
            ))}
          </ul>
        </nav>
        <div className="nav__cta">
          <Link href="/gift-box" className="btn btn--outline btn--sm btn--box" data-box-target="">Build a box<BoxCount /></Link>
          {user ? (
            <Link href={staff ? "/admin" : "/account"} className="btn btn--sm">{staff ? "Admin" : "My account"}</Link>
          ) : (
            <Link href="/login" className="btn btn--sm">Sign in</Link>
          )}
        </div>
        <SiteMenu links={menuLinks.filter(shown)} account={account} />
      </div>
    </header>
  );
}
