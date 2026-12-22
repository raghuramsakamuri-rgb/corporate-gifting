import { createHash, randomBytes } from "node:crypto";

export const INVITE_DAYS = 7;
export type TeamRole = "staff" | "admin";
export const isTeamRole = (r: string): r is TeamRole => r === "staff" || r === "admin";
/** The database calls owners "admin". */
export const roleLabel = (r: string) => (r === "admin" ? "Owner" : r === "staff" ? "Staff" : "Customer");

export const newInviteToken = () => randomBytes(32).toString("base64url");
export const hashInviteToken = (token: string) => createHash("sha256").update(token).digest("hex");
export const inviteExpiry = (now = new Date()) => new Date(now.getTime() + INVITE_DAYS * 86_400_000).toISOString();

export function inviteState(i: { accepted_at: string | null; expires_at: string }, now = new Date()): "accepted" | "expired" | "open" {
  if (i.accepted_at) return "accepted";
  return new Date(i.expires_at) <= now ? "expired" : "open";
}
