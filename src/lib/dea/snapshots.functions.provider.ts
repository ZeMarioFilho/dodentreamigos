import { beforeEach, describe, expect, it, vi } from "vitest";
import { runWithStartContext } from "@tanstack/start-storage-context";
import { requestHandler } from "@tanstack/react-start/server";

const state = vi.hoisted(() => ({ admin: true, calls: [] as string[] }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({
  auth: { getClaims: async () => ({ data: { claims: { sub: "session-admin" } }, error: null }) },
  rpc: async () => { state.calls.push("role"); return { data: state.admin, error: null }; },
}) }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {} }));
vi.mock("./integrity.server", () => ({ assertNightMutable: async () => { state.calls.push("guard"); }, sourceRevision: async () => ({ [ID]: 7 }) }));
vi.mock("./snapshots.data", () => ({
  assertRecalculable: async () => {},
  findGameSessionIdsByDate: async () => [ID],
  loadSnapshotInput: async () => ({ input: { gameSessions: [{ id: ID, game_date: "2026-11-01" }], mapSessions: [{ id: "map", game_session_id: ID, map_id: "caen" }], rounds: [], participations: [], events: [], conquerors: [], players: [] }, counts: { rounds: 0 } }),
  persistSnapshots: async (_c: any, _ids: string[], result: any, revisions: any, actor: string) => { state.calls.push("publish"); expect(actor).toBe("session-admin"); expect(revisions[ID]).toBe(7); expect(result.gameTeam).toEqual([]); return { game_session_team_stats: 0 }; },
  readSnapshotDiagnostics: async () => ({ available: true, record: null }),
}));
import * as functions from "./snapshots.functions";
const ID = "00000000-0000-4000-8000-000000000001";
async function invoke(token = "artificial.payload.signature") {
  const fn = (functions as any).rebuildSessionSnapshots_createServerFn_handler;
  expect(fn).toBeTypeOf("function");
  const request = new Request("https://isolated.test/snapshots", { method: "POST", headers: token ? { Authorization: `Bearer ${token}` } : {} });
  let output: any;
  await requestHandler(async () => {
    output = await runWithStartContext({ request, contextAfterGlobalMiddlewares: {} } as any, () => fn({ data: { gameSessionId: ID }, context: {}, method: "POST" }));
    return new Response("done");
  })(request, {});
  if (output?.error) throw output.error;
  return output?.result;
}
beforeEach(() => { state.admin = true; state.calls = []; vi.stubEnv("SUPABASE_URL", "https://isolated.test"); vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "artificial-key"); });
describe("compiled admin snapshot handler with real authentication middleware", () => {
  it("signed-out rejected without data access", async () => { await expect(invoke("")).rejects.toBeDefined(); expect(state.calls).toEqual([]); });
  it("non-admin cannot publish", async () => { state.admin = false; await expect(invoke()).rejects.toThrow("Forbidden"); expect(state.calls).toEqual(["role"]); });
  it("admin receives inconclusive session and map without artificial rows", async () => {
    const out = await invoke(); expect(state.calls).toEqual(["role", "guard", "publish"]);
    expect(out.diagnostics.map((d: any) => [d.scope, d.status])).toEqual([["map", "inconclusive"], ["game", "inconclusive"]]);
    expect(out.totals.game_team_rows).toBe(0);
  });
});