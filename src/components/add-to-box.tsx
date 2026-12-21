"use client";
import Link from "next/link";
import { useState } from "react";
import { addLine, useBox, type BoxLine } from "./box-store";

export function AddToBox({ product }: { product: Omit<BoxLine, "qtyPerBox" | "storyCard" | "personalisation"> }) {
  const { box } = useBox();
  const [added, setAdded] = useState(false);
  const inBox = box.lines.some((l) => l.productId === product.productId);
  return (
    <div className="row">
      <button type="button" className="btn" onClick={() => { addLine(product); setAdded(true); }}>
        {inBox ? "Add another to the box" : "Add to gift box"}
      </button>
      {(added || inBox) && <Link href="/gift-box" className="link-arrow">Open your box ({box.lines.length})</Link>}
    </div>
  );
}
