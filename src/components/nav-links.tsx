"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** Main menu links; the section you are in stays underlined. */
export function NavLinks({ links }: { links: { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <ul className="nav__links">
      {links.map((l) => (
        <li key={l.href}><Link href={l.href} aria-current={path === l.href || path.startsWith(`${l.href}/`) ? "page" : undefined}>{l.label}</Link></li>
      ))}
    </ul>
  );
}
