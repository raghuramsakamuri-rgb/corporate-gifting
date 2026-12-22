"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useBox } from "./box-store";

export function BoxCount() {
  const { box } = useBox();
  const n = box.lines.length;
  if (!n) return null;
  return <span key={n} className="box-count"><span className="visually-hidden">, </span>{n}<span className="visually-hidden"> in your box</span></span>;
}

const icon = {
  home: "M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z",
  grid: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  gift: "M4 12h16v8H4zM3 8h18v4H3zM12 8v12M12 8C9 8 7 7 7 5.3 7 3.5 11 3 12 8zM12 8c3 0 5-1 5-2.7C17 3.5 13 3 12 8z",
};
const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);

/** Thumb-reach navigation on phones and tablets. */
export function BottomBar({ whatsapp }: { whatsapp: React.ReactNode }) {
  const path = usePathname();
  const items = [
    { href: "/", label: "Home", d: icon.home, on: path === "/" },
    { href: "/catalogue", label: "Catalogue", d: icon.grid, on: path.startsWith("/catalogue") || path.startsWith("/products") },
    { href: "/gift-box", label: "Gift box", d: icon.gift, on: path.startsWith("/gift-box") },
  ];
  return (
    <nav className="bottom-bar" aria-label="Quick links">
      {items.map((i) => (
        <Link key={i.href} href={i.href} aria-current={i.on ? "page" : undefined} data-box-target={i.href === "/gift-box" ? "" : undefined}>
          <Icon d={i.d} /><span>{i.label}</span>{i.href === "/gift-box" && <BoxCount />}
        </Link>
      ))}
      {whatsapp}
    </nav>
  );
}
