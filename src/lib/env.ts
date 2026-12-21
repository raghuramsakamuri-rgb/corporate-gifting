/** Central place to read configuration. Nothing here is exposed to the browser
 *  unless prefixed NEXT_PUBLIC_. */
export const env = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  supabaseServiceKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  aiProvider: (process.env.AI_PROVIDER ?? "anthropic").toLowerCase(),
  aiModel: process.env.AI_MODEL ?? "claude-opus-5-5",
  anthropicKey: process.env.ANTHROPIC_API_KEY ?? "",
  resendKey: process.env.RESEND_API_KEY ?? "",
  notifyFrom: process.env.NOTIFY_FROM_EMAIL ?? "",
  whatsappToken: process.env.WHATSAPP_ACCESS_TOKEN ?? "",
  whatsappPhoneId: process.env.WHATSAPP_PHONE_NUMBER_ID ?? "",
};

export const isSupabaseConfigured = () => Boolean(env.supabaseUrl && env.supabaseAnonKey);
export const isServiceRoleConfigured = () => Boolean(env.supabaseUrl && env.supabaseServiceKey);
export const isEmailConfigured = () => Boolean(env.resendKey && env.notifyFrom);
export const isWhatsAppConfigured = () => Boolean(env.whatsappToken && env.whatsappPhoneId);
