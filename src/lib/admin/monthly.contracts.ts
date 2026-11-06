import { z } from "zod";

export const monthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
export const monthInput = z.object({ month: monthSchema }).strict();
export const approvalInput = z.object({ month: monthSchema, fingerprint: z.string().regex(/^[a-f0-9]{64}$/), seenHash: z.string().regex(/^[a-f0-9]{64}$/) }).strict();
export const publicationInput = z.object({ approvalId: z.string().uuid() }).strict();
export const reopenInput = z.object({ month: monthSchema, reason: z.string().trim().min(3).max(2000) }).strict();
export const SNAPSHOT_SETS = ["round_player_stats", "round_team_stats", "map_session_player_stats", "map_session_team_stats", "game_session_player_stats", "game_session_team_stats"] as const;
export type MonthState = "not_provisioned" | "open" | "waiting" | "ready" | "closed" | "reopened";
export type MonthlyEnvironment = { environment?: string | undefined; enabled?: string | undefined; projectId?: string | undefined; stagingProjectId?: string | undefined; productionProjectId?: string | undefined; url?: string | undefined };

export type MonthlyDeploymentPolicy = { productionProjectId: string; authorizedStagingProjectIds: readonly string[] };
/** Runtime configuration cannot authorize a deployment identity by itself. */
export function allowsMonthlyWrites(e: MonthlyEnvironment, policy?: MonthlyDeploymentPolicy) {
  if (!policy?.productionProjectId || !policy.authorizedStagingProjectIds.length) return false;
  if (e.environment !== "staging" || e.enabled !== "true" || !e.projectId || !e.productionProjectId || !e.stagingProjectId) return false;
  if (e.productionProjectId !== policy.productionProjectId || !policy.authorizedStagingProjectIds.includes(e.stagingProjectId)) return false;
  if (e.projectId !== e.stagingProjectId || e.projectId === e.productionProjectId) return false;
  try {
    const url = new URL(e.url ?? "");
    return url.protocol === "https:" && url.hostname === `${e.stagingProjectId}.supabase.co` && !url.port && !url.username && !url.password && url.pathname === "/" && !url.search && !url.hash;
  } catch { return false; }
}

export function monthBounds(month: string) {
  monthSchema.parse(month);
  const [year, m] = month.split("-").map(Number);
  return { start: `${month}-01`, end: new Date(Date.UTC(year ?? 0, m ?? 1, 1)).toISOString().slice(0, 10) };
}

export function monthState(status: string | undefined, eligible: number, issues: string[]): MonthState {
  if (!status) return "not_provisioned";
  if (status === "closed") return "closed";
  if (issues.length) return "waiting";
  if (eligible > 0) return "ready";
  return status === "reopened" ? "reopened" : "open";
}

export function verifyApproval(a: { approved_by: string; period_month: string; expires_at: string; consumed_at: string | null; superseded_at: string | null }, actor: string, month: string, now = Date.now()) {
  if (a.approved_by !== actor || a.period_month !== `${month}-01`) throw new Error("Aprovação pertence a outro administrador ou mês.");
  if (a.consumed_at || a.superseded_at) throw new Error("Aprovação utilizada ou substituída.");
  if (!Number.isFinite(Date.parse(a.expires_at)) || Date.parse(a.expires_at) <= now) throw new Error("Aprovação expirada.");
}