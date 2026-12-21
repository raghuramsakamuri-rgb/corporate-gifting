import { LoginForm } from "@/components/login-form";

export const metadata = { title: "Sign in" };
type SP = Promise<Record<string, string | undefined>>;

export default async function LoginPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const next = sp.next?.startsWith("/") && !sp.next.startsWith("//") ? sp.next : "/account";
  return (
    <section className="section">
      <div className="container" style={{ maxWidth: 520 }}>
        <p className="eyebrow">Your Tohfa account</p>
        <h1 style={{ fontSize: "2.4rem" }}>Sign in</h1>
        <p className="muted">Track orders, save gift boxes and AI concepts, and accept quotations.</p>
        {sp.error && <div className="notice notice--error mb-1">That sign-in link didn&apos;t work. Please try again.</div>}
        <LoginForm next={next} />
      </div>
    </section>
  );
}
