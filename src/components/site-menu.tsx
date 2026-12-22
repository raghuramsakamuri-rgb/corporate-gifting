"use client";
import Link from "next/link";
import { useRef } from "react";

export interface MenuLink { href: string; label: string }

/** Full-screen menu for phones and tablets. A native dialog gives focus trapping and Escape. */
export function SiteMenu({ links, account }: { links: MenuLink[]; account: MenuLink[] }) {
  const ref = useRef<HTMLDialogElement>(null);
  const close = () => ref.current?.close();
  return (
    <div className="site-menu">
      <button type="button" className="site-menu__btn" aria-haspopup="dialog" onClick={() => ref.current?.showModal()}>
        <span className="site-menu__icon" aria-hidden="true" />Menu
      </button>
      <dialog ref={ref} className="site-menu__panel" aria-label="Menu">
        <div className="site-menu__top">
          <span className="brand__name">ARV Gifting &amp; Co</span>
          <button type="button" className="round-btn" aria-label="Close menu" onClick={close}>✕</button>
        </div>
        <ul>
          {links.map((l, i) => (
            <li key={l.href} style={{ "--i": i } as React.CSSProperties}><Link href={l.href} onClick={close}>{l.label}</Link></li>
          ))}
        </ul>
        <div className="site-menu__foot">
          <Link href="/enquire" className="btn btn--gold" onClick={close}>Send an enquiry</Link>
          {account.map((l) => <Link key={l.href} href={l.href} className="btn btn--outline" onClick={close}>{l.label}</Link>)}
        </div>
      </dialog>
    </div>
  );
}
