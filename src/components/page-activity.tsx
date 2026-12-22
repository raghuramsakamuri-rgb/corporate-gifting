"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import type { Activity } from "@/lib/activity";

const PRIVATE = /^\/(join|login)(\/|$)/;

/** A short address for a part of the page: the nearest named ancestor, then the steps down from it. */
function addressOf(el: Element): string | null {
  const steps: string[] = [];
  for (let n: Element | null = el; n; n = n.parentElement) {
    if (n === document.body) { steps.unshift("body"); break; }
    if (/^[A-Za-z][\w-]*$/.test(n.id)) { steps.unshift(`#${n.id}`); break; }
    const tag = n.tagName.toLowerCase();
    let i = 1;
    for (let s = n.previousElementSibling; s; s = s.previousElementSibling) if (s.tagName === n.tagName) i++;
    steps.unshift(`${tag}:nth-of-type(${i})`);
  }
  const address = steps.join(">");
  return address && address.length <= 400 ? address : null;
}

/**
 * Counts where people click and how far they scroll, for the team's heat maps.
 * No cookies, no visitor id, nothing typed. Off when the browser asks not to
 * be tracked, and inside the admin's own page preview.
 */
export function PageActivity() {
  const path = usePathname();
  useEffect(() => {
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
    if (window.top !== window.self || nav.globalPrivacyControl || nav.doNotTrack === "1" || PRIVATE.test(path)) return;
    const device = window.innerWidth < 768 ? "phone" : "laptop";
    let view = true;
    let sent = 0; // deepest tenth already reported
    let deepest = 0;
    let clicks: Activity["clicks"] = [];

    const measure = () => {
      const tenth = Math.floor((10 * (window.scrollY + window.innerHeight) + 40) / Math.max(1, document.documentElement.scrollHeight));
      deepest = Math.min(10, Math.max(deepest, tenth));
    };
    const flush = () => {
      if (!view && !clicks.length && deepest <= sent) return;
      const body: Activity = { path, device, view, reached: Array.from({ length: deepest - sent }, (_, i) => sent + i + 1), clicks };
      navigator.sendBeacon?.("/api/activity", JSON.stringify(body));
      view = false;
      sent = deepest;
      clicks = [];
    };
    const onClick = (e: MouseEvent) => {
      if (!e.isTrusted || !(e.target instanceof Element)) return;
      const el = e.target.closest("a, button, input, select, textarea, summary, label") ?? e.target;
      const t = addressOf(el);
      const r = el.getBoundingClientRect();
      if (!t || !r.width || !r.height) return;
      const cell = (v: number) => Math.min(19, Math.max(0, Math.floor(20 * v)));
      const byKey = e.detail === 0; // pressed with the keyboard: no position
      clicks.push({ t, x: byKey ? 10 : cell((e.clientX - r.left) / r.width), y: byKey ? 10 : cell((e.clientY - r.top) / r.height) });
      if (clicks.length >= 50) flush();
    };
    const onHide = () => document.visibilityState === "hidden" && flush();

    const first = window.setTimeout(measure, 1000);
    window.addEventListener("scroll", measure, { passive: true });
    document.addEventListener("click", onClick, true);
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flush);
    return () => {
      window.clearTimeout(first);
      window.removeEventListener("scroll", measure);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [path]);
  return null;
}
