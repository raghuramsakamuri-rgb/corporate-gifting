"use client";
import { useEffect, useRef } from "react";
import { GiftAnim } from "./gift-anim";

/** Success message after a form is sent. The long form collapses, so bring this into view. */
export function SentNotice({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ block: "center" });
  }, []);
  return (
    <div ref={ref} className="sent">
      <GiftAnim play />
      <div className="notice notice--success" role="status">{children}</div>
    </div>
  );
}
