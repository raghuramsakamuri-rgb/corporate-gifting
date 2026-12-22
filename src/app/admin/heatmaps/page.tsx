import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/server";
import { ClickMap } from "@/components/admin/click-map";
import { StateGrid, TimeGrid } from "@/components/admin/heat-cells";
import { STATES, tallyPlaces } from "@/lib/places";

export const metadata = { title: "Heat maps" };
type SP = Promise<Record<string, string | undefined>>;
type PageRow = { path: string; device: "phone" | "laptop"; views: number; clicks: number; reached: number[] };

const VIEWS = [["clicks", "Where visitors click"], ["times", "Busy days and times"], ["places", "Where gifts go"]] as const;
const SCROLL: [number, string][] = [[3, "A quarter of the way"], [5, "Half way"], [8, "Three quarters"], [10, "The end"]];

export default async function Heatmaps({ searchParams }: { searchParams: SP }) {
  await requireStaff();
  const sp = await searchParams;
  const view = VIEWS.find(([v]) => v === sp.view)?.[0] ?? "clicks";
  const ranges = view === "clicks" ? [7, 30, 90] : [7, 30, 90, 365];
  const days = ranges.includes(Number(sp.days)) ? Number(sp.days) : 30;
  const what = view === "times" ? (sp.what === "enquiries" ? "enquiries" : "visits") : sp.what === "orders" ? "orders" : "enquiries";
  const db = createServiceClient();
  const link = (o: Record<string, string | number>) => `/admin/heatmaps?${new URLSearchParams(Object.entries({ view, days, ...o }).map(([k, v]) => [k, String(v)]))}`;
  const chips = (items: { on: boolean; href: string; label: string }[], label: string) => (
    <nav className="chips" aria-label={label}>{items.map((i) => <Link key={i.href} href={i.href} className="chip" aria-current={i.on ? "true" : undefined} scroll={false}>{i.label}</Link>)}</nav>
  );
  const unavailable = <div className="notice notice--error" role="alert">This heat map couldn&apos;t be loaded. Please refresh the page.</div>;

  let body: React.ReactNode;
  let extra: React.ReactNode = null;
  if (view === "clicks") {
    const { data, error } = await db.rpc("heat_page_totals", { p_days: days });
    const rows = (data ?? []) as PageRow[];
    const total = (d: string) => rows.filter((r) => r.device === d).reduce((a, r) => a + r.views, 0);
    const device = sp.device === "laptop" || sp.device === "phone" ? sp.device : total("laptop") > total("phone") ? "laptop" : "phone";
    const pages = rows.filter((r) => r.device === device);
    const page = pages.find((r) => r.path === sp.page) ?? pages[0];
    const points = page ? await db.rpc("heat_click_points", { p_path: page.path, p_device: device, p_days: days }) : null;
    extra = chips((["phone", "laptop"] as const).map((d) => ({ on: d === device, label: `${d === "phone" ? "Phones" : "Laptops & tablets"} (${total(d)})`, href: link({ device: d, ...(sp.page ? { page: sp.page } : {}) }) })), "Device");
    body = error || points?.error ? unavailable : !page ? (
      <div className="card"><p className="mb-0">No {device === "phone" ? "phone" : "laptop"} visits recorded in this period yet. Counting started on 22 December 2026, and this fills up as people visit. Your team&apos;s own visits aren&apos;t counted.</p></div>
    ) : (
      <>
        <form className="row" action="/admin/heatmaps">
          <input type="hidden" name="view" value="clicks" /><input type="hidden" name="days" value={days} /><input type="hidden" name="device" value={device} />
          <div className="field" style={{ flex: "1 1 16rem" }}><label htmlFor="heat-page">Page</label>
            <select id="heat-page" name="page" defaultValue={page.path} key={`${device}${page.path}`}>{pages.map((p) => <option key={p.path} value={p.path}>{p.path === "/" ? "Home page" : p.path} ({p.views} {p.views === 1 ? "visit" : "visits"}, {p.clicks} {p.clicks === 1 ? "click" : "clicks"})</option>)}</select>
          </div>
          <button className="btn btn--sm" style={{ alignSelf: "end" }}>Show</button>
        </form>
        <ClickMap key={`${page.path}-${device}-${days}`} path={page.path} device={device} points={points?.data ?? []} />
        <div className="card stack" style={{ "--gap": "0.6rem" } as React.CSSProperties}>
          <p className="card__title mb-0">How far down people get</p>
          {SCROLL.map(([tenth, label]) => {
            const pct = page.views ? Math.min(100, Math.round((100 * page.reached[tenth - 1]) / page.views)) : 0;
            return <div key={tenth} className="row small" style={{ flexWrap: "nowrap" }}><span style={{ width: 160 }}>{label}</span><span className="progress" style={{ flex: 1 }}><span style={{ width: `${pct}%` }} /></span><span className="num" style={{ width: 44 }}>{pct}%</span></div>;
          })}
        </div>
      </>
    );
  } else if (view === "times") {
    const { data, error } = await db.rpc("heat_times", { p_what: what, p_days: days });
    extra = chips([["visits", "Website visits"], ["enquiries", "Enquiries"]].map(([w, label]) => ({ on: w === what, label, href: link({ what: w }) })), "What to count");
    body = error ? unavailable : (
      <>
        <TimeGrid key={`${what}${days}`} cells={data ?? []} unit={what === "visits" ? ["page visit", "page visits"] : ["enquiry", "enquiries"]} />
        <p className="tiny muted mb-0">Indian time. {what === "visits" ? "Visit counts go back 90 days at most and leave out your team." : "Includes corporate, event and wedding enquiries, and yearly plans."}</p>
      </>
    );
  } else {
    const { data, error } = await db.rpc("heat_places", { p_what: what, p_days: days });
    const t = tallyPlaces((data ?? []) as string[]);
    const unit: [string, string] = what === "orders" ? ["order", "orders"] : ["enquiry", "enquiries"];
    extra = chips([["enquiries", "Enquiries"], ["orders", "Orders"]].map(([w, label]) => ({ on: w === what, label, href: link({ what: w }) })), "What to count");
    body = error ? unavailable : (
      <>
        <div className="two-col">
          <StateGrid key={`${what}${days}`} states={STATES.map(([code, name, col, row]) => ({ code, name, col, row, n: t.states[code] ?? 0 }))} unit={unit} />
          <div className="card">
            <p className="card__title">Top cities</p>
            {t.cities.length ? <table className="table"><tbody>{t.cities.slice(0, 12).map(([c, n]) => <tr key={c}><td>{c}</td><td className="num">{n}</td></tr>)}</tbody></table> : <p className="small muted mb-0">No cities yet.</p>}
          </div>
        </div>
        <p className="tiny muted mb-0">Based on the delivery places people give. One going to several places counts once in each.{t.blank ? ` ${t.blank} gave no place.` : ""}{t.unknown ? ` ${t.unknown} gave a place we couldn't match to a state.` : ""}</p>
      </>
    );
  }

  return (
    <div className="stack" style={{ maxWidth: 1100, "--gap": "1.25rem" } as React.CSSProperties}>
      <h1 className="mb-0">Heat maps</h1>
      {chips(VIEWS.map(([v, label]) => ({ on: v === view, label, href: `/admin/heatmaps?view=${v}&days=${days}` })), "Heat map")}
      <div className="row row--between">
        {extra}
        {chips(ranges.map((d) => ({ on: d === days, label: d === 365 ? "Last year" : `${d} days`, href: link({ days: d, ...(sp.what ? { what } : {}), ...(sp.device ? { device: sp.device } : {}), ...(sp.page ? { page: sp.page } : {}) }) })), "Period")}
      </div>
      {body}
    </div>
  );
}
