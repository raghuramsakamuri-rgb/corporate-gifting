import { aiReady } from "@/lib/nav-sections";
import Link from "next/link";
import { ShellNav } from "@/components/shell-nav";
import { Header } from "@/components/header";
import { requireUser, isStaffRole } from "@/lib/auth";

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireUser();
  return (
    <>
      <Header />
      <div className="shell">
        <ShellNav label="Account">
          <h4>My account</h4>
          <Link href="/account">Overview</Link>
          <Link href="/account/orders">Orders & tracking</Link>
          <Link href="/account/concepts">Saved AI concepts</Link>
          <Link href="/account/settings">Profile & notifications</Link>
          <Link href="/account/settings#password">Password</Link>
          <h4>Gifting</h4>
          {aiReady() && <Link href="/consultant">AI consultant</Link>}
          <Link href="/gift-box">Gift-box builder</Link>
          <Link href="/enquire">New enquiry</Link>
          {isStaffRole(profile) && (<><h4>Team</h4><Link href="/admin">Admin dashboard</Link></>)}
          <form action="/auth/signout" method="post" style={{ marginTop: "1.5rem" }}><button className="btn btn--ghost-light btn--sm">Sign out</button></form>
        </ShellNav>
        <main id="main" className="shell__main">{children}</main>
      </div>
    </>
  );
}
