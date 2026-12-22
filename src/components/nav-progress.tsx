"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";

/** A thin line along the top from the moment a link is clicked until its page arrives,
 *  so every click is answered at once. Pages opened this way fade in (see globals.css). */
export function NavProgress() {
  const bar = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  const path = usePathname();
  const query = useSearchParams().toString();

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented && !(e.target as Element).closest?.("a")) return;
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element).closest?.("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download") || a.origin !== location.origin) return;
      if (a.pathname === location.pathname && a.search === location.search) return;
      document.documentElement.dataset.nav = "";
      if (bar.current) bar.current.dataset.state = "busy";
      clearTimeout(timer.current);
      timer.current = window.setTimeout(() => { if (bar.current) bar.current.dataset.state = ""; }, 10_000);
    };
    document.addEventListener("click", onClick);
    return () => { document.removeEventListener("click", onClick); clearTimeout(timer.current); };
  }, []);

  useEffect(() => {
    clearTimeout(timer.current);
    if (bar.current?.dataset.state === "busy") bar.current.dataset.state = "done";
  }, [path, query]);

  return <div ref={bar} className="nav-progress" aria-hidden="true" />;
}
