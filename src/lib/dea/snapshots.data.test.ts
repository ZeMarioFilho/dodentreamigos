import { describe, expect, it, vi } from "vitest";
import { persistSnapshots, readSnapshotDiagnostics } from "./snapshots.data";
import { buildSnapshots } from "./snapshots";

const result = buildSnapshots({ gameSessions: [{ id: "g", game_date: "2026-11-01" }], mapSessions: [], rounds: [], participations: [], events: [], conquerors: [], players: [] });
function client(record: any = null, error: any = null) {
  return { from: vi.fn(() => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: record, error }) }) }) })), rpc: vi.fn(async () => ({ error: null })) };
}
describe("diagnostic persistence boundary (no network)", () => {
  it("absent pending schema never calls the writing RPC", async () => {
    const c = client(null, { code: "42P01" }); await expect(persistSnapshots(c, ["g"], result, { g: 1 }, "admin")).rejects.toThrow("Nenhum snapshot"); expect(c.rpc).not.toHaveBeenCalled();
  });
  it("schema-cache absence is unavailable, not complete", async () => expect(await readSnapshotDiagnostics(client(null, { code: "PGRST205" }), "g")).toEqual({ available: false, record: null }));
  it("permission/network errors fail closed", async () => await expect(readSnapshotDiagnostics(client(null, { code: "42501", message: "denied" }), "g")).rejects.toThrow("denied"));
  it("all six sets and diagnostics go to a single atomic RPC with revision and actor", async () => {
    const c = client(); await persistSnapshots(c, ["g"], result, { g: 7 }, "actor-from-session");
    expect(c.rpc).toHaveBeenCalledTimes(1); expect(c.rpc).toHaveBeenCalledWith("dea_replace_daily_snapshots", { p_sessions: ["g"], p_payload: result, p_revisions: { g: 7 }, p_actor: "actor-from-session" });
  });
  it("diagnostics read back from persistence after a fresh reader", async () => {
    const record = { diagnostics: result.diagnostics, source_revision: 7, stats_version: "DEA-STATS-1.0" };
    expect((await readSnapshotDiagnostics(client(record), "g")).record).toEqual(record);
    expect((await readSnapshotDiagnostics(client(JSON.parse(JSON.stringify(record))), "g")).record).toEqual(record);
  });
});