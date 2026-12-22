"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { addLine, useBox, type BoxLine } from "./box-store";

/** Sends a small copy of the product photo into the gift box icon or button. */
function flyToBox(from: HTMLElement) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const target = [...document.querySelectorAll<HTMLElement>("[data-box-target]")].find((t) => t.offsetParent !== null || t.getClientRects().length > 0);
  if (!target) return;
  const photo = document.querySelector<HTMLImageElement>(".pdp__gallery img");
  const a = from.getBoundingClientRect();
  const b = target.getBoundingClientRect();
  const size = 72;
  const x = a.left + a.width / 2 - size / 2;
  const y = a.top + a.height / 2 - size / 2;
  const dx = b.left + b.width / 2 - size / 2 - x;
  const dy = b.top + b.height / 2 - size / 2 - y;
  const el = document.createElement("div");
  el.className = "fly";
  el.setAttribute("aria-hidden", "true");
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  if (photo) el.style.backgroundImage = `url("${photo.currentSrc || photo.src}")`;
  document.body.append(el);
  const lift = Math.min(0, dy) - 90;
  el.animate(
    [
      { transform: "scale(0.6)", opacity: 0 },
      { transform: "translateY(-28px) scale(1)", opacity: 1, offset: 0.2 },
      { transform: `translate(${dx * 0.55}px, ${lift}px) scale(0.85) rotate(8deg)`, opacity: 1, offset: 0.6 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.2) rotate(18deg)`, opacity: 0.4 },
    ],
    { duration: 850, easing: "ease-in-out", fill: "forwards" },
  ).finished.then(() => {
    target.animate([{ transform: "none" }, { transform: "scale(1.14)" }, { transform: "none" }], { duration: 320, easing: "ease-out" });
  }).catch(() => {}).finally(() => el.remove());
}

export function AddToBox({ product, price }: { product: Omit<BoxLine, "qtyPerBox" | "storyCard" | "personalisation">; price: string }) {
  const { box } = useBox();
  const [added, setAdded] = useState(0);
  const [stick, setStick] = useState(false);
  const main = useRef<HTMLButtonElement>(null);
  const inBox = box.lines.some((l) => l.productId === product.productId);
  const label = inBox ? "Add another" : "Add to gift box";

  // On phones a bar takes over once the main button has scrolled out of view.
  useEffect(() => {
    if (!main.current) return;
    const io = new IntersectionObserver(([e]) => setStick(!e.isIntersecting), { rootMargin: "-68px 0px -72px 0px" });
    io.observe(main.current);
    return () => io.disconnect();
  }, []);

  const add = (e: React.MouseEvent<HTMLButtonElement>) => {
    addLine(product);
    setAdded((n) => n + 1);
    flyToBox(e.currentTarget);
  };
  return (
    <>
      <div className="row">
        <button ref={main} type="button" className="btn btn--shine" onClick={add}>{inBox ? "Add another to the box" : label}</button>
        {(added > 0 || inBox) && <Link href="/gift-box" className="link-arrow">Open your box ({box.lines.length})</Link>}
      </div>
      <span className="visually-hidden" role="status">{added > 0 ? `${product.name} added to your gift box${added > 1 ? `, ${added} times` : ""}.` : ""}</span>
      <div className="add-bar" data-show={stick || undefined}>
        <div><strong>{product.name}</strong><span>{price}</span></div>
        <button type="button" className="btn btn--sm" onClick={add}>{label}</button>
      </div>
    </>
  );
}
