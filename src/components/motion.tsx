"use client";
import { useEffect } from "react";

/** Everything that arrives as it scrolls into view. Pages render fully visible;
 *  only items still below the screen are hidden and then animated, so nothing
 *  depends on JavaScript to be readable. */
const CARDS = [
  ".product-grid > *", ".grid > *", ".occasion-tiles > *", ".coming-up > *", ".testimonials > *",
  ".contact-cards > *", ".process-steps > *", ".about-stats > *", ".section-head", ".split > *", ".cta-band", ".plan-dates > *",
].join(",");
const SCENES = ".gift-anim";

export function ScrollMotion() {
  useEffect(() => {
    const main = document.getElementById("main");
    if (!main || !("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const seen = new WeakSet<Element>();
    // A sideways row is watched as a whole: its off-screen cards never "enter" on their own.
    const rows = new Map<Element, HTMLElement[]>();

    const show = (el: HTMLElement, i: number) => {
      el.style.setProperty("--i", String(Math.min(i, 6)));
      delete el.dataset.wait;
      el.dataset.in = "";
    };
    const io = new IntersectionObserver((entries) => {
      const perParent = new Map<Element | null, number>();
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        io.unobserve(target);
        const row = rows.get(target);
        if (row) { row.forEach(show); rows.delete(target); continue; }
        const n = perParent.get(target.parentElement) ?? 0;
        perParent.set(target.parentElement, n + 1);
        show(target as HTMLElement, n);
      }
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.05 });

    const scan = () => {
      const fold = window.innerHeight;
      main.querySelectorAll<HTMLElement>(`${CARDS}, ${SCENES}`).forEach((el) => {
        if (seen.has(el)) return;
        seen.add(el);
        const scene = el.matches(SCENES);
        if (!scene && el.getBoundingClientRect().top < fold) return;
        if (el.dataset.in !== undefined) return;
        el.dataset.wait = "";
        const parent = el.parentElement!;
        if (!scene && parent.scrollWidth > parent.clientWidth + 4) {
          if (!rows.has(parent)) { rows.set(parent, []); io.observe(parent); }
          rows.get(parent)!.push(el);
        } else io.observe(el);
      });
    };
    // Wait for a quiet moment, so React has finished taking over the server HTML first.
    // (Safari has no requestIdleCallback.)
    const idle = window.requestIdleCallback ? (f: () => void) => window.requestIdleCallback(f, { timeout: 1500 }) : (f: () => void) => window.setTimeout(f, 250);
    const cancelIdle = window.cancelIdleCallback ?? window.clearTimeout;
    let queued = idle(scan);
    const mo = new MutationObserver(() => {
      cancelIdle(queued);
      queued = idle(scan);
    });
    mo.observe(main, { childList: true, subtree: true });
    return () => {
      cancelIdle(queued);
      mo.disconnect();
      io.disconnect();
      main.querySelectorAll<HTMLElement>("[data-wait]").forEach((el) => delete el.dataset.wait);
    };
  }, []);
  return null;
}
