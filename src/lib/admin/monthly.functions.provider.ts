import { beforeEach, describe, expect, it, vi } from "vitest";
import { runWithStartContext } from "@tanstack/start-storage-context";
import { requestHandler } from "@tanstack/react-start/server";

const state = vi.hoisted(() => ({ role: true, actor: "admin-a", authError: false, allowed: false, calls: [] as string[], approval: null as any, fingerprint: "a".repeat(64), hash: "b".repeat(64) }));
// Supabase/Auth network boundary only. Real middleware and assertAdmin are not replaced.
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({
  auth: { getClaims: async () => ({ data: state.authError ? null : { claims: { sub: state.actor } }, error: state.authError ? new Error("bad token") : null }) },
  rpc: async (name: string, args: any) => { state.calls.push(`role:${args._user_id}`); return { data: name === "has_role" && state.role, error: null }; },
}) }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {
  from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: state.approval, error: null }) }) }) }),
} }));
// Explicit test policy double; the real authorized registry remains empty.
vi.mock("./monthly.environment.server", () => ({
  monthlyWritesEnabled: () => state.allowed && process.env["DEA_MONTHLY_ENVIRONMENT"] === "staging",
  requireMonthlyStaging: () => { if (!state.allowed || process.env["DEA_MONTHLY_ENVIRONMENT"] !== "staging") throw new Error("blocked environment"); },
}));
vi.mock("./monthly.server", () => ({
  MonthlyError: class MonthlyError extends Error {},
  consultMonth: async () => { state.calls.push("consult"); return { state: "ready", sources: {} }; },
  buildMonthlyPreview: async () => { state.calls.push("reconstruct"); return { fingerprint: state.fingerprint, hash: state.hash, header: { total_kills: 25 }, payload: { generated: true }, period: {}, details: [] }; },
  rpc: async (_client: any, name: string, args: any) => {
    state.calls.push(name);
    if (name === "dea_approve_month_preview") {
      state.approval = { id: ID, approved_by: args.p_actor, period_month: args.p_month, approved_at: new Date().toISOString(), expires_at: new Date(Date.now() + 1800000).toISOString(), consumed_at: null, superseded_at: null, source_fingerprint: args.p_fingerprint, payload_hash: args.p_seen_hash };
      return ID;
    }
    return "snapshot-test";
  },
}));
import * as monthly from "./monthly.functions";
const ID = "00000000-0000-4000-8000-000000000001";
// The compiler exports the actual provider symbols; no handler extraction by text matching.
async function invoke(name: string, data: unknown, token = "artificial.payload.signature") {
  const fn = (monthly as any)[`${name}_createServerFn_handler`];
  expect(fn).toBeTypeOf("function");
  const request = new Request("https://isolated.test/monthly", { method: "POST", headers: token ? { Authorization: `Bearer ${token}` } : {} });
  let output: any;
  await requestHandler(async () => {
    output = await runWithStartContext({ request, contextAfterGlobalMiddlewares: {} } as any, () => fn({ data, context: {}, method: "POST" }));
    return new Response("done");
  })(request, {});
  if (output?.error) throw output.error;
  return output?.result;
}
async function approve() { return invoke("approveMonthlyPreview", { month: "2026-09", fingerprint: state.fingerprint, seenHash: state.hash }); }
beforeEach(() => {
  state.role = true; state.actor = "admin-a"; state.authError = false; state.allowed = true; state.calls = []; state.approval = null; state.fingerprint = "a".repeat(64); state.hash = "b".repeat(64);
  vi.stubEnv("SUPABASE_URL", "https://isolated.supabase.co"); vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "artificial-public-key"); vi.stubEnv("DEA_MONTHLY_ENVIRONMENT", "staging");
});
describe("official compiler providers + real auth middleware and admin check (external boundaries simulated)", () => {
  for (const name of ["getMonthlySituation", "generateMonthlyPreview", "approveMonthlyPreview", "publishMonthlyClosure", "reopenMonthlyClosure", "provisionMonthlyControl"]) {
    const input = name === "publishMonthlyClosure" ? { approvalId: ID } : name === "approveMonthlyPreview" ? { month: "2026-09", fingerprint: state.fingerprint, seenHash: state.hash } : name === "reopenMonthlyClosure" ? { month: "2026-09", reason: "Correção autorizada" } : { month: "2026-09" };
    it(`${name}: no bearer is rejected before admin/data`, async () => { await expect(invoke(name, input, "")).rejects.toBeDefined(); expect(state.calls).toEqual([]); });
    it(`${name}: authenticated non-admin rejected`, async () => { state.role = false; await expect(invoke(name, input)).rejects.toThrow("Forbidden"); expect(state.calls).toEqual(["role:admin-a"]); });
  }
  it("invalid token is blocked", async () => { state.authError = true; await expect(invoke("getMonthlySituation", { month: "2026-09" })).rejects.toBeDefined(); expect(state.calls).toEqual([]); });
  it("admin consultation authorized", async () => { expect((await invoke("getMonthlySituation", { month: "2026-09" })).available).toBe(true); expect(state.calls).toEqual(["role:admin-a", "consult"]); });
  it("production blocks preview before reconstruction", async () => { vi.stubEnv("DEA_MONTHLY_ENVIRONMENT", "production"); await expect(invoke("generateMonthlyPreview", { month: "2026-09" })).rejects.toThrow("blocked environment"); expect(state.calls).toEqual(["role:admin-a"]); });
  it("unapproved staging blocked", async () => { state.allowed = false; await expect(approve()).rejects.toThrow("blocked environment"); expect(state.approval).toBeNull(); });
  it("preview does not create approval", async () => { await invoke("generateMonthlyPreview", { month: "2026-09" }); expect(state.calls).toEqual(["role:admin-a", "reconstruct"]); expect(state.approval).toBeNull(); });
  it("approval actor and month come from validated server context", async () => { const out = await approve(); expect(out.month).toBe("2026-09"); expect(state.approval.approved_by).toBe("admin-a"); expect(state.approval.period_month).toBe("2026-09-01"); });
  it("publication rebuilds before write RPC", async () => { await approve(); state.calls = []; expect((await invoke("publishMonthlyClosure", { approvalId: ID })).state).toBe("published"); expect(state.calls).toEqual(["role:admin-a", "reconstruct", "dea_publish_month"]); });
  it("changed sources after approval stop publication", async () => { await approve(); state.fingerprint = "c".repeat(64); state.calls = []; await expect(invoke("publishMonthlyClosure", { approvalId: ID })).rejects.toThrow("Fontes ou prévia alteradas"); expect(state.calls).not.toContain("dea_publish_month"); });
  it("changed payload after approval stops publication", async () => { await approve(); state.hash = "c".repeat(64); await expect(invoke("publishMonthlyClosure", { approvalId: ID })).rejects.toThrow("Fontes ou prévia alteradas"); expect(state.calls).not.toContain("dea_publish_month"); });
  it("missing approval blocks publication", async () => { await expect(invoke("publishMonthlyClosure", { approvalId: ID })).rejects.toThrow("Aprovação inexistente"); expect(state.calls).not.toContain("reconstruct"); });
  it("other admin cannot publish approval", async () => { await approve(); state.actor = "admin-b"; await expect(invoke("publishMonthlyClosure", { approvalId: ID })).rejects.toThrow("outro administrador"); expect(state.calls).not.toContain("dea_publish_month"); });
  it("expired approval cannot publish", async () => { await approve(); state.approval.expires_at = new Date(0).toISOString(); await expect(invoke("publishMonthlyClosure", { approvalId: ID })).rejects.toThrow("expirada"); });
  it("consumed approval cannot publish", async () => { await approve(); state.approval.consumed_at = new Date().toISOString(); await expect(invoke("publishMonthlyClosure", { approvalId: ID })).rejects.toThrow("utilizada"); });
  it("browser cannot inject actor or official result", async () => { await expect(invoke("approveMonthlyPreview", { month: "2026-09", fingerprint: state.fingerprint, seenHash: state.hash, actor: "admin-b", rows: [] })).rejects.toBeDefined(); expect(state.approval).toBeNull(); });
  it("reopening derives actor from the session and does not reopen nights", async () => {
    expect(await invoke("reopenMonthlyClosure", { month: "2026-09", reason: "Correção autorizada" })).toEqual({ month: "2026-09", state: "reopened", nightsReopened: false });
    expect(state.calls).toEqual(["role:admin-a", "dea_monthly_reopen_authenticated"]);
  });
  it("reopening rejects a forged browser actor and blank reason", async () => {
    await expect(invoke("reopenMonthlyClosure", { month: "2026-09", reason: "Correção autorizada", actor: "admin-b" })).rejects.toBeDefined();
    await expect(invoke("reopenMonthlyClosure", { month: "2026-09", reason: "   " })).rejects.toBeDefined();
    expect(state.calls).toEqual([]);
  });
  it("provisioning sends only the month and is staging-gated", async () => {
    expect((await invoke("provisionMonthlyControl", { month: "2026-09" })).month).toBe("2026-09");
    expect(state.calls).toEqual(["role:admin-a", "dea_provision_monthly_control"]);
    state.calls = []; state.allowed = false;
    await expect(invoke("provisionMonthlyControl", { month: "2026-09" })).rejects.toThrow("blocked environment");
    await expect(invoke("provisionMonthlyControl", { month: "2026-09", actor: "admin-b" })).rejects.toBeDefined();
  });
  it("reopening is blocked outside authorized staging", async () => {
    state.allowed = false;
    await expect(invoke("reopenMonthlyClosure", { month: "2026-09", reason: "Correção autorizada" })).rejects.toThrow("blocked environment");
    expect(state.calls).toEqual(["role:admin-a"]);
  });
});
