export function SetupRequired() {
  return (
    <main className="setup">
      <p className="eyebrow">Setup</p>
      <h1>Connect the platform to Supabase</h1>
      <p className="lead">
        The storefront, catalogue, dashboards and AI consultant read live business data, so the app needs a database before any page can show
        anything real.
      </p>
      <ol className="stack">
        <li>Create a Supabase project and run the SQL in <code>supabase/migrations</code> followed by <code>supabase/seed.sql</code>.</li>
        <li>Copy <code>.env.example</code> to <code>.env.local</code> and fill in <code>NEXT_PUBLIC_SUPABASE_URL</code>, <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> and <code>SUPABASE_SERVICE_ROLE_KEY</code>.</li>
        <li>Restart the app, sign up, then promote your account to admin (see README).</li>
      </ol>
    </main>
  );
}
