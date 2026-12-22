"use client";
import { useCallback, useSyncExternalStore } from "react";

/** The gift box being built. Kept in localStorage until it is saved or submitted. */
export interface BoxLine {
  productId: string;
  slug: string;
  name: string;
  priceInr: number | null;
  imageUrl: string | null;
  qtyPerBox: number;
  storyCard: boolean;
  storyCardAvailable: boolean;
  storyCardPriceInr: number | null;
  personalisation: { optionId: string; name: string; value: string }[];
}
export interface BoxState {
  name: string;
  quantity: number;
  packagingOptionId: string | null;
  brandColours: string[];
  packaging: { optionId: string; name: string; value: string }[];
  greetingMessage: string;
  lines: BoxLine[];
  aiRecommendationId: string | null;
}

const KEY = "arv.giftbox.v1";
const empty: BoxState = { name: "My gift box", quantity: 50, packagingOptionId: null, brandColours: [], packaging: [], greetingMessage: "", lines: [], aiRecommendationId: null };
const listeners = new Set<() => void>();
let cache: BoxState | null = null;

function read(): BoxState {
  if (cache) return cache;
  if (typeof window === "undefined") return empty;
  try {
    // Boxes started under an earlier storage name are carried over once.
    const old = Object.keys(localStorage).find((k) => k !== KEY && k.endsWith(".giftbox.v1"));
    if (old) {
      if (!localStorage.getItem(KEY)) localStorage.setItem(KEY, localStorage.getItem(old)!);
      localStorage.removeItem(old);
    }
    cache = { ...empty, ...(JSON.parse(localStorage.getItem(KEY) ?? "null") ?? {}) };
  } catch {
    cache = empty;
  }
  return cache!;
}
export function writeBox(next: BoxState) {
  cache = next;
  localStorage.setItem(KEY, JSON.stringify(next));
  listeners.forEach((l) => l());
}
export function clearBox() {
  writeBox(empty);
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => { if (e.key === KEY) { cache = null; l(); } };
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(l); window.removeEventListener("storage", onStorage); };
};

export function useBox() {
  const box = useSyncExternalStore(subscribe, read, () => empty);
  const update = useCallback((fn: (b: BoxState) => BoxState) => writeBox(fn(read())), []);
  return { box, update };
}

export function addLine(line: Omit<BoxLine, "qtyPerBox" | "storyCard" | "personalisation"> & Partial<BoxLine>) {
  const b = read();
  const existing = b.lines.find((l) => l.productId === line.productId);
  const lines = existing
    ? b.lines.map((l) => (l.productId === line.productId ? { ...l, qtyPerBox: Math.min(20, l.qtyPerBox + 1) } : l))
    : [...b.lines, { qtyPerBox: 1, storyCard: line.storyCardAvailable, personalisation: [], ...line }];
  writeBox({ ...b, lines });
}
