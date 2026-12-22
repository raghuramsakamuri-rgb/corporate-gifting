"use client";
import { useState } from "react";
import { heatLevel } from "@/lib/places";

const Key = () => <div className="heat-key tiny muted" aria-hidden="true"><span>Fewer</span>{[0, 1, 2, 3, 4, 5].map((l) => <i key={l} data-heat={l} />)}<span>More</span></div>;
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const hour = (h: number) => `${h % 12 || 12} ${h < 12 ? "am" : "pm"}`;

/** Seven days by 24 hours. Point at, tap or tab to a square to read it. */
export function TimeGrid({ cells, unit }: { cells: { dow: number; hour: number; n: number }[]; unit: [one: string, many: string] }) {
  const n = new Map(cells.map((c) => [`${c.dow}-${c.hour}`, c.n]));
  const max = Math.max(0, ...cells.map((c) => c.n));
  const best = max ? cells.find((c) => c.n === max)! : null;
  const say = (d: number, h: number) => { const v = n.get(`${d + 1}-${h}`) ?? 0; return `${DAYS[d]}, ${hour(h)} to ${hour((h + 1) % 24)}: ${v} ${v === 1 ? unit[0] : unit[1]}`; };
  const [read, setRead] = useState(best ? `Busiest: ${say(best.dow - 1, best.hour)}` : `No ${unit[1]} in this period yet.`);
  return (
    <div className="card stack">
      <p className="mb-0" aria-live="polite"><strong>{read}</strong></p>
      <div className="time-grid__wrap">
        <table className="time-grid">
          <thead><tr><td />{Array.from({ length: 24 }, (_, h) => <th key={h} scope="col">{h % 3 === 0 ? hour(h) : <span className="sr-only">{hour(h)}</span>}</th>)}</tr></thead>
          <tbody>{DAYS.map((d, i) => (
            <tr key={d}><th scope="row">{d.slice(0, 3)}</th>
              {Array.from({ length: 24 }, (_, h) => <td key={h}><button type="button" data-heat={heatLevel(n.get(`${i + 1}-${h}`) ?? 0, max)} aria-label={say(i, h)} onMouseEnter={() => setRead(say(i, h))} onFocus={() => setRead(say(i, h))} onClick={() => setRead(say(i, h))} /></td>)}
            </tr>
          ))}</tbody>
        </table>
      </div>
      <Key />
    </div>
  );
}

/** One square per state, laid out roughly like the map of India. */
export function StateGrid({ states, unit }: { states: { code: string; name: string; col: number; row: number; n: number }[]; unit: [one: string, many: string] }) {
  const max = Math.max(0, ...states.map((s) => s.n));
  const say = (s: { name: string; n: number }) => `${s.name}: ${s.n} ${s.n === 1 ? unit[0] : unit[1]}`;
  const best = max ? states.find((s) => s.n === max)! : null;
  const [read, setRead] = useState(best ? `Most: ${say(best)}` : `No ${unit[1]} with a place in this period yet.`);
  return (
    <div className="card stack">
      <p className="mb-0" aria-live="polite"><strong>{read}</strong></p>
      <div className="state-grid">
        {states.map((s) => (
          <button key={s.code} type="button" data-heat={heatLevel(s.n, max)} style={{ gridColumn: s.col, gridRow: s.row }} aria-label={say(s)} onMouseEnter={() => setRead(say(s))} onFocus={() => setRead(say(s))} onClick={() => setRead(say(s))}>
            <span>{s.code}</span>{s.n > 0 && <strong>{s.n}</strong>}
          </button>
        ))}
      </div>
      <Key />
    </div>
  );
}
