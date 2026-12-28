import { describe, expect, it, vi } from "vitest";
import { assertRecalculable, loadSnapshotPlayers, persistSnapshots, readSnapshotDiagnostics } from "./snapshots.data";
import { buildSnapshots } from "./snapshots";
import { buildPlayerIndex } from "./stats";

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

describe("recálculo de noites sem origem", () => {
  const counts = (byTable: Record<string, number>) => ({ from: (table: string) => ({ select: () => ({ eq: async () => ({ count: byTable[table] ?? 0, error: null }) }) }) });
  it("recusa noite só com números importados", async () => await expect(assertRecalculable(counts({ round_player_stats: 240 }), ["g"])).rejects.toThrow("nada foi alterado"));
  it("aceita noite com participações e noite vazia", async () => {
    await assertRecalculable(counts({ round_player_participation: 240, round_player_stats: 240 }), ["g"]);
    await assertRecalculable(counts({}), ["g"]);
  });
});

describe("players pagination without network", () => {
  const makeRows = (count: number) => Array.from({ length: count }, (_, i) => ({ id: String(i + 1).padStart(8, '0'), nickname: `player${i}`, steam_id: `steam${i}` }));
  function paged(rows: ReturnType<typeof makeRows>, cap = 1000, failAt = -1) {
    let calls = 0;
    const requests: { cursor: string | undefined; range: number[] }[] = [];
    return { requests, from: vi.fn((table: string) => {
      expect(table).toBe('players'); let cursor: string | undefined;
      const query = {
        select(columns: string) { expect(columns).toBe('id, nickname, steam_id'); return query; },
        order(column: string, options: unknown) { expect(column).toBe('id'); expect(options).toEqual({ ascending: true }); return query; },
        gt(column: string, value: string) { expect(column).toBe('id'); cursor = value; return query; },
        async range(start: number, end: number) {
          requests.push({ cursor, range: [start, end] });
          if (calls++ === failAt) return { data: null, error: { message: 'intermediate failure' } };
          return { data: rows.filter(row => cursor === undefined || row.id > cursor).slice(0, Math.min(cap, end - start + 1)), error: null };
        },
      }; return query;
    }) };
  }
  it('reads 2501 players, partial last page and terminal empty page', async () => {
    const rows = makeRows(2501), c = paged(rows); const loaded = await loadSnapshotPlayers(c);
    expect(loaded).toEqual(rows); expect(c.requests).toHaveLength(4);
    expect(c.requests[3]?.cursor).toBe('00002501');
    expect(buildPlayerIndex(loaded).get('steam:steam2500')).toBe('00002501');
  });
  it('continues when API returns fewer than the requested 1000 rows', async () => {
    const rows = makeRows(1201), c = paged(rows, 400);
    expect(await loadSnapshotPlayers(c)).toEqual(rows); expect(c.requests).toHaveLength(5);
  });
  it('rejects an intermediate error instead of returning the first page', async () => {
    const c = paged(makeRows(2001), 1000, 1);
    await expect(loadSnapshotPlayers(c)).rejects.toThrow('intermediate failure'); expect(c.requests).toHaveLength(2);
  });
  it('returns no players for an empty registry', async () => {
    const c = paged([]); expect(await loadSnapshotPlayers(c)).toEqual([]); expect(c.requests).toHaveLength(1);
  });
  it('deduplicates repeated IDs in a page', async () => {
    const rows = makeRows(2); const [first, second] = rows;
    if (!first || !second) throw new Error('fixture missing');
    const c = paged([first, first, second]);
    expect(await loadSnapshotPlayers(c)).toEqual(rows);
  });
  it('rejects out-of-order pages', async () => {
    await expect(loadSnapshotPlayers(paged(makeRows(2).reverse()))).rejects.toThrow('ordenação estável');
  });
  it('rejects a server ignoring the cursor instead of looping forever', async () => {
    const row = makeRows(1)[0]; const q = { select: () => q, order: () => q, gt: () => q, range: async () => ({ data: [row], error: null }) };
    await expect(loadSnapshotPlayers({ from: () => q })).rejects.toThrow('sem avanço');
  });
});