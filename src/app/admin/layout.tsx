import Link from "next/link";
import { ShellNav } from "@/components/shell-nav";
import { Header } from "@/components/header";
import { requireStaff } from "@/lib/auth";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireStaff();
  const owner = profile?.role === "admin";
  return (
    <>
      <Header />
      <div className="shell">
        <ShellNav label="Admin">
          <Link href="/admin">Dashboard</Link>
          <Link href="/admin/heatmaps">Heat maps</Link>
          <h4>Sales</h4>
          <Link href="/admin/enquiries">Corporate enquiries</Link>
          <Link href="/admin/enquiries?type=events">Events & weddings</Link>
          <Link href="/admin/yearly-plans">Yearly plans</Link>
          <Link href="/admin/quotations">Quotations</Link>
          <Link href="/admin/ai-concepts">AI concepts review</Link>
          <Link href="/admin/ai-access">AI consultant access</Link>
          <h4>Operations</h4>
          <Link href="/admin/orders">Orders & fulfilment</Link>
          <Link href="/admin/orders?filter=delayed">Delayed orders</Link>
          <Link href="/admin/manage/transit_lanes">Transit lanes</Link>
          <h4>Sourcing</h4>
          <Link href="/admin/vendors">Vendors & scorecards</Link>
          <Link href="/admin/sourcing">Sourcing comparison</Link>
          <h4>Catalogue</h4>
          <Link href="/admin/products">Products & stories</Link>
          <Link href="/admin/manage/makers">Makers & artisans</Link>
          <Link href="/admin/manage/maker_stories">Maker stories</Link>
          <Link href="/admin/manage/collections">Collections</Link>
          <Link href="/admin/manage/gift_sets">Gift sets</Link>
          <Link href="/admin/manage/categories">Categories</Link>
          <Link href="/admin/manage/personalisation_options">Personalisation</Link>
          <Link href="/admin/manage/packaging_options">Packaging</Link>
          {owner && <h4>System</h4>}
          {owner && <Link href="/admin/team">Team</Link>}
          {owner && <Link href="/admin/settings">Settings & integrations</Link>}
          <h4>You</h4>
          <Link href={owner ? "/admin/settings#password" : "/account/settings#password"}>Change password</Link>
          <Link href="/account">My account</Link>
          <form action="/auth/signout" method="post" style={{ padding: "0.4rem 0.6rem" }}><button className="btn btn--ghost-light btn--sm">Sign out</button></form>
          <span className="tiny" style={{ display: "block", padding: "1rem 0.6rem 0", opacity: 0.6 }}>Signed in as {owner ? "owner" : "staff"}</span>
        </ShellNav>
        <main id="main" className="shell__main">{children}</main>
      </div>
    </>
  );
}
