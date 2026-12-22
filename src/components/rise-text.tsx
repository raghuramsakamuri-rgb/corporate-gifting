import { Children, cloneElement, isValidElement } from "react";

/** Splits a headline into words that rise one after another (CSS only). */
export function RiseText({ children }: { children: React.ReactNode }) {
  let n = 0;
  const walk = (node: React.ReactNode): React.ReactNode =>
    Children.toArray(node).map((c, k) => {
      if (typeof c === "string" || typeof c === "number") {
        return String(c).split(/(\s+)/).map((w, j) =>
          !w ? null : /^\s+$/.test(w) ? " " : (
            <span key={`${k}-${j}`} className="rise" style={{ "--i": n++ } as React.CSSProperties}>{w}</span>
          ));
      }
      if (isValidElement<{ children?: React.ReactNode }>(c) && c.props.children !== undefined) return cloneElement(c, { key: k }, walk(c.props.children));
      return c;
    });
  return <>{walk(children)}</>;
}
