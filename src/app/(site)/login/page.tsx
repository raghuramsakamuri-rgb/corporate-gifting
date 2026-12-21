import { LoginForm } from "@/components/login-form";

export const metadata = { title: "Sign in" };
type SP = Promise<Record<string, string | undefined>>;

export default async function LoginPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const next = sp.next?.startsWith("/") && !sp.next.startsWith("//") ? sp.next : "/account";
  return (
    <section className="section">
      <div className="container" style={{ maxWidth: 520 }}>
        <p className="eyebrow">Your ARV Gifting & Co account</p>
        <h1 style={{ fontSize: "2.4rem" }}>Sign in</h1>
        <p className="muted">Track orders, save gift boxes and AI concepts, and accept quotations.</p>
        {sp.error && (
          <div className="notice notice--error mb-1" role="alert">
            {sp.error === "expired"
              ? "That sign-in link has expired or was already used. If you asked for more than one, Gmail may group them into one conversation — open the newest email (at the bottom). Or request a new link below."
              : sp.error === "other_browser"
                ? "That sign-in link was opened in a different browser from the one that requested it. Request a new link below, then open it in this same browser."
                : "That sign-in link didn’t work. Please request a new one below."}
          </div>
        )}
        <LoginForm next={next} />
      </div>
    </section>
  );
}
