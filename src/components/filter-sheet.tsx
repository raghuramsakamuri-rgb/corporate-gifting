"use client";
import { useEffect, useRef } from "react";

/** Filters sit beside the products on wide screens and slide up from the bottom on phones. */
export function FilterSheet({ active, children }: { active: number; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const wide = matchMedia("(min-width: 901px)");
    const onChange = () => wide.matches && ref.current?.close();
    wide.addEventListener("change", onChange);
    return () => wide.removeEventListener("change", onChange);
  }, []);
  return (
    <div className="filter-col">
      <button type="button" className="btn btn--outline btn--sm filter-col__btn" aria-haspopup="dialog" onClick={() => ref.current?.showModal()}>
        Search and filter{active > 0 ? ` (${active})` : ""}
      </button>
      <dialog ref={ref} className="filter-sheet" aria-label="Filters" onClick={(e) => e.target === ref.current && ref.current?.close()}>
        <div className="filter-sheet__top">
          <strong>Filters</strong>
          <button type="button" className="round-btn" aria-label="Close filters" onClick={() => ref.current?.close()}>✕</button>
        </div>
        {children}
      </dialog>
    </div>
  );
}
