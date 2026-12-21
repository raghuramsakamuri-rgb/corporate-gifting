"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

/** Side menu for account and admin. On small screens it folds behind a button,
 *  so the page itself is visible first instead of a long list of links. */
export function ShellNav({ label, children }: { label: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const [lastPath, setLastPath] = useState(path);
  if (path !== lastPath) {
    // Close the menu after navigating.
    setLastPath(path);
    setOpen(false);
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <nav className="shell__nav" aria-label={label} data-open={open || undefined}>
      <button type="button" className="shell__toggle" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span>{label} menu</span><span aria-hidden="true">{open ? "▴" : "▾"}</span>
      </button>
      <div className="shell__links">{children}</div>
    </nav>
  );
}
