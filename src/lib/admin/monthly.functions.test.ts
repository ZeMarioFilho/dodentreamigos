import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ authorize: vi.fn(), build: vi.fn(), rpc: vi.fn(), from: vi.fn(), consult: vi.fn() }));
// Unit-only handler harness; hosted token validation and RLS are NOT simulated security evidence.
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  let validator = (x: unknown) => x;
  const chain: any = { middleware: () => chain, inputValidator: (v: typeof validator) => { validator = v; return chain; }, handler: (h: any) => (args: any) => h({ data: validator(args.data), context: args.context }) };
  return chain;
} }));
vi.mock("@tanstack/react-start/server", () => ({ setResponseHeader: vi.fn() }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("./auth.functions", () => ({ assertAdmin: mocks.authorize }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: mocks.from } }));
vi.mock("./monthly.server", () => ({ buildMonthlyPreview: mocks.build, rpc: mocks.rpc, consultMonth: mocks.consult, MonthlyError: class extends Error {} }));
import { approveMonthlyPreview, generateMonthlyPreview, getMonthlySituation, publishMonthlyClosure } from "./monthly.functions";

const call = (fn: any, data: unknown) => fn({ data, context: { userId: "session-admin" } });
function enableStaging() {
  for (const [name, value] of Object.entries({ DEA_MONTHLY_ENVIRONMENT: "staging", DEA_MONTHLY_PUBLICATION_ENABLED: "true", SUPABASE_PROJECT_ID: "test-staging", DEA_MONTHLY_STAGING_PROJECT_ID: "test-staging", DEA_MONTHLY_PRODUCTION_PROJECT_ID: "real-production", SUPABASE_URL: "https://test-staging.supabase.co" })) vi.stubEnv(name, value);
}
const preview = { header: { total_kills: 25 }, payload: { monthly_snapshot_players: [] }, fingerprint: "a".repeat(64), hash: "b".repeat(64), period: {}, details: [] };
const approval = { id: "00000000-0000-4000-8000-000000000001", approved_by: "session-admin", period_month: "2026-09-01", approved_at: new Date().toISOString(), expires_at: new Date(Date.now() + 30 * 60000).toISOString(), consumed_at: null, superseded_at: null, source_fingerprint: preview.fingerprint, payload_hash: preview.hash };
beforeEach(() => {
  vi.clearAllMocks(); vi.unstubAllEnvs();
  mocks.authorize.mockResolvedValue("session-admin"); mocks.build.mockResolvedValue(preview); mocks.rpc.mockResolvedValue(approval.id);
  mocks.from.mockReturnValue({ select: () => ({ eq: () => ({ single: async () => ({ data: approval, error: null }) }) }) });
});
describe("monthly server handler orchestration (unit substitutes, not hosted auth)", () => {
  it("authorization failure stops all privileged work", async () => { mocks.authorize.mockRejectedValue(new Error("Forbidden")); await expect(call(getMonthlySituation, { month: "2026-09" })).rejects.toThrow("Forbidden"); expect(mocks.consult).not.toHaveBeenCalled(); });
  it("missing authenticated actor stops publication", async () => { mocks.authorize.mockRejectedValue(new Error("Unauthorized")); await expect(call(publishMonthlyClosure, { approvalId: approval.id })).rejects.toThrow("Unauthorized"); expect(mocks.from).not.toHaveBeenCalled(); });
  it("production blocks publication before reading approval", async () => { vi.stubEnv("DEA_MONTHLY_ENVIRONMENT", "production"); await expect(call(publishMonthlyClosure, { approvalId: approval.id })).rejects.toThrow("bloqueadas"); expect(mocks.from).not.toHaveBeenCalled(); expect(mocks.rpc).not.toHaveBeenCalled(); });
  it("preview does not approve or publish", async () => { enableStaging(); await call(generateMonthlyPreview, { month: "2026-09" }); expect(mocks.build).toHaveBeenCalledOnce(); expect(mocks.rpc).not.toHaveBeenCalled(); });
  it("approval actor and results come from the server", async () => { enableStaging(); await call(approveMonthlyPreview, { month: "2026-09", fingerprint: preview.fingerprint, seenHash: preview.hash }); expect(mocks.rpc).toHaveBeenCalledWith(expect.anything(), "dea_approve_month_preview", expect.objectContaining({ p_actor: "session-admin", p_header: preview.header, p_rows: preview.payload })); });
  it("divergent shown hash cannot approve", async () => { enableStaging(); await expect(call(approveMonthlyPreview, { month: "2026-09", fingerprint: preview.fingerprint, seenHash: "c".repeat(64) })).rejects.toThrow("desatualizada"); expect(mocks.rpc).not.toHaveBeenCalled(); });
  it("divergent fingerprint cannot approve", async () => { enableStaging(); await expect(call(approveMonthlyPreview, { month: "2026-09", fingerprint: "c".repeat(64), seenHash: preview.hash })).rejects.toThrow("desatualizada"); expect(mocks.rpc).not.toHaveBeenCalled(); });
  it("publication rebuilds payload and obtains month from approval", async () => { enableStaging(); await call(publishMonthlyClosure, { approvalId: approval.id }); expect(mocks.build).toHaveBeenCalledWith(expect.anything(), "2026-09"); expect(mocks.rpc).toHaveBeenCalledWith(expect.anything(), "dea_publish_month", { p_month: "2026-09-01", p_actor: "session-admin", p_approval: approval.id, p_header: preview.header, p_rows: preview.payload }); });
  it("source change after approval stops SQL publication", async () => { enableStaging(); mocks.build.mockResolvedValue({ ...preview, fingerprint: "changed" }); await expect(call(publishMonthlyClosure, { approvalId: approval.id })).rejects.toThrow("alteradas"); expect(mocks.rpc).not.toHaveBeenCalled(); });
  it("forged browser results are rejected before handler", async () => { enableStaging(); await expect(call(publishMonthlyClosure, { approvalId: approval.id, p_actor: "attacker", header: preview.header })).rejects.toThrow(); expect(mocks.authorize).not.toHaveBeenCalled(); });
});