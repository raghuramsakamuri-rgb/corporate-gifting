"use client";
import { useCallback, useEffect, useRef, useState } from "react";

type Point = { t: string; x: number; y: number; n: number };
type Top = { label: string; n: number };
const SIZE = { phone: { w: 390, h: 780 }, laptop: { w: 1280, h: 820 } };
/** Light to dark, so stronger always reads as darker. */
const RAMP: [number, number, number][] = [[255, 226, 120], [253, 174, 72], [240, 105, 40], [200, 35, 30], [120, 5, 30]];

function colourAt(v: number) {
  const p = Math.min(0.9999, v) * (RAMP.length - 1), i = Math.floor(p), f = p - i;
  return RAMP[i].map((c, k) => c + (RAMP[i + 1][k] - c) * f);
}

function paint(canvas: HTMLCanvasElement, spots: { x: number; y: number; n: number }[], w: number, h: number, max: number) {
  const k = 0.5; // half resolution is plenty for soft spots, and light on memory
  canvas.width = Math.ceil(w * k);
  canvas.height = Math.ceil(h * k);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  const c = canvas.getContext("2d", { willReadFrequently: true });
  if (!c || !spots.length) return;
  const r = 26 * k;
  for (const s of spots) {
    const g = c.createRadialGradient(s.x * k, s.y * k, 0, s.x * k, s.y * k, r);
    const a = 0.25 + 0.65 * (s.n / max);
    g.addColorStop(0, `rgba(0,0,0,${a})`);
    g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g;
    c.fillRect(s.x * k - r, s.y * k - r, 2 * r, 2 * r);
  }
  const img = c.getImageData(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < img.data.length; i += 4) {
    const a = img.data[i + 3];
    if (!a) continue;
    const [R, G, B] = colourAt(a / 255);
    img.data[i] = R; img.data[i + 1] = G; img.data[i + 2] = B;
    img.data[i + 3] = Math.min(225, a * 1.6);
  }
  c.putImageData(img, 0, 0);
}

const labelOf = (el: Element) => {
  const text = (el.getAttribute("aria-label") || (el as HTMLElement).innerText || el.querySelector("img")?.alt || (el as HTMLImageElement).alt || "").replace(/\s+/g, " ").trim();
  const short = text.length > 60 ? `${text.slice(0, 57)}…` : text;
  // Clicks on a whole block, not on anything in it.
  if (text && /^(SECTION|DIV|MAIN|HEADER|FOOTER|UL|OL|LI|ARTICLE|FORM)$/.test(el.tagName) && el.childElementCount > 0) return `Space around “${short}”`;
  if (text) return short;
  const id = el.id && el.ownerDocument.querySelector(`label[for="${el.id}"]`)?.textContent?.trim();
  return id || (el.tagName === "IMG" ? "A picture" : "Blank space");
};

/** The real page in a frame, with clicks drawn on top of the parts that were clicked. */
export function ClickMap({ path, device, points }: { path: string; device: "phone" | "laptop"; points: Point[] }) {
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const tidy = useRef<() => void>(undefined);
  const [scale, setScale] = useState(1);
  const [ready, setReady] = useState(false);
  const [top, setTop] = useState<Top[]>([]);
  const [lost, setLost] = useState(0);
  const { w, h } = SIZE[device];

  useEffect(() => {
    const el = box.current!;
    const ro = new ResizeObserver(() => setScale(Math.min(1, el.clientWidth / w)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [w]);

  const start = useCallback(() => {
    tidy.current?.();
    const win = frame.current?.contentWindow, doc = frame.current?.contentDocument;
    if (!win || !doc?.body) return;
    const stop = (e: Event) => { e.preventDefault(); e.stopPropagation(); };
    for (const t of ["click", "submit"]) doc.addEventListener(t, stop, true);

    const style = doc.createElement("style");
    style.textContent = "[data-wait]{opacity:1!important;transform:none!important}.heat-layer{pointer-events:none;top:0;left:0;z-index:2147483000}.heat-tip{position:fixed;z-index:2147483001;pointer-events:none;background:#12262a;color:#fff;font:600 13px/1.35 system-ui;padding:6px 10px;border-radius:8px;max-width:260px;display:none}";
    doc.head.append(style);
    const make = (position: string) => { const c = doc.createElement("canvas"); c.className = "heat-layer"; c.style.position = position; doc.body.append(c); return c; };
    const page = make("absolute"), pinned = make("fixed");
    const tip = doc.createElement("div");
    tip.className = "heat-tip";
    doc.body.append(tip);
    let counts = new Map<Element, number>();

    const draw = () => {
      const onPage: { x: number; y: number; n: number }[] = [], onPinned: typeof onPage = [];
      counts = new Map();
      let missing = 0;
      const max = Math.max(1, ...points.map((p) => p.n));
      for (const p of points) {
        const el = doc.querySelector(p.t);
        const r = el?.getBoundingClientRect();
        if (!el || !r?.width || !r.height) { missing += p.n; continue; }
        counts.set(el, (counts.get(el) ?? 0) + p.n);
        let fixed = false;
        for (let a: Element | null = el; a && a !== doc.body; a = a.parentElement) if (a.matches(".site-header") || win.getComputedStyle(a).position === "fixed") { fixed = true; break; }
        const x = r.left + ((p.x + 0.5) / 20) * r.width, y = r.top + ((p.y + 0.5) / 20) * r.height;
        if (fixed) onPinned.push({ x, y, n: p.n });
        else onPage.push({ x: x + win.scrollX, y: y + win.scrollY, n: p.n });
      }
      const total = Math.max(...[...doc.body.children].filter((c) => !c.matches(".heat-layer")).map((c) => c.getBoundingClientRect().bottom + win.scrollY), win.innerHeight);
      paint(page, onPage, doc.documentElement.clientWidth, total, max);
      paint(pinned, onPinned, doc.documentElement.clientWidth, win.innerHeight, max);
      setLost(missing);
      setTop([...counts].map(([el, n]) => ({ label: labelOf(el), n })).sort((a, b) => b.n - a.n).slice(0, 10));
      setReady(true);
    };
    const move = (e: MouseEvent) => {
      let el = e.target as Element | null;
      while (el && !counts.has(el)) el = el.parentElement;
      tip.style.display = el ? "block" : "none";
      if (!el) return;
      const n = counts.get(el)!;
      tip.textContent = `${n} ${n === 1 ? "click" : "clicks"} · ${labelOf(el)}`;
      tip.style.left = `${Math.min(e.clientX + 14, win.innerWidth - 270)}px`;
      tip.style.top = `${e.clientY + 16}px`;
    };
    doc.addEventListener("mousemove", move);
    let timer = win.setTimeout(draw, 700);
    // Redraw when late photos or fonts move things.
    const ro = new ResizeObserver(() => { win.clearTimeout(timer); timer = win.setTimeout(draw, 250); });
    const main = doc.getElementById("main");
    if (main) ro.observe(main);
    tidy.current = () => { ro.disconnect(); win.clearTimeout(timer); page.remove(); pinned.remove(); tip.remove(); style.remove(); doc.removeEventListener("mousemove", move); for (const t of ["click", "submit"]) doc.removeEventListener(t, stop, true); };
  }, [points]);

  useEffect(() => {
    // The frame may have finished loading before this script was ready.
    const doc = frame.current?.contentDocument;
    if (doc?.readyState === "complete" && doc.URL !== "about:blank") start();
    return () => tidy.current?.();
  }, [start]);

  return (
    <div className="click-map">
      <div>
        <div ref={box} className="click-map__box" style={{ height: h * scale, maxWidth: w }}>
          <iframe ref={frame} src={path} title={`Clicks on ${path}`} onLoad={start} style={{ width: w, height: h, transform: `scale(${scale})` }} />
          {!ready && <span className="click-map__wait small muted">Loading the page…</span>}
        </div>
        <div className="heat-key tiny muted" aria-hidden="true"><span>Fewer clicks</span><i className="heat-key__ramp" /><span>More</span></div>
        <p className="tiny muted mb-0">Scroll inside the page to see all of it. Links don&apos;t work here.</p>
      </div>
      <div className="card">
        <p className="card__title">Most clicked</p>
        {top.length ? <table className="table"><tbody>{top.map((t, i) => <tr key={i}><td>{t.label}</td><td className="num">{t.n}</td></tr>)}</tbody></table> : <p className="small muted mb-0">{ready ? "No clicks on this page yet." : "Loading…"}</p>}
        {lost > 0 && <p className="tiny muted mt-1 mb-0">{lost} {lost === 1 ? "click was" : "clicks were"} on parts that have changed or aren&apos;t showing now, such as an open menu.</p>}
      </div>
    </div>
  );
}
