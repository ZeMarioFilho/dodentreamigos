import { describe, expect, it } from "vitest";
import { monthlyIds, validMonthlyControl, validMonthlySets } from "../../../tests/fixtures/monthly";
import { monthlyRows, readMonthlyMapDetail, readMonthlySnapshot } from "./monthly.queries";

function fakeClient(overrides: Record<string, any> = {}, controls?: any[]) {
  const sets = validMonthlySets();
  const control = validMonthlyControl();
  const tables: Record<string, any> = {
    monthly_public_status: [{ period_month: "2030-09-01", status: control.status, current_version: control.currentVersion, closed_at: "2030-10-01T00:00:00Z" }],
    monthly_snapshots: [sets.header], monthly_snapshot_sessions: sets.sessions, monthly_snapshot_players: sets.players,
    monthly_snapshot_teams: sets.teams, monthly_snapshot_maps: sets.maps, monthly_snapshot_map_sessions: sets.occurrences,
    monthly_snapshot_map_players: sets.mapPlayers, monthly_snapshot_evolution: sets.evolution, monthly_snapshot_trend: sets.trend,
    monthly_snapshot_humiliations: sets.humiliations, monthly_snapshot_conquerors: sets.conquerors,
    ...overrides,
  };
  const calls: string[] = []; const projections: Record<string, string[]> = {};
  let controlRead = 0;
  return { calls, projections, from(table: string) {
    calls.push(table);
    const filters: [string, any][] = []; let columns = "";
    const q: any = {
      select(value: string) { columns = value; (projections[table] ??= []).push(value); return q; },
      eq(key: string, value: any) { filters.push([key, value]); return q; }, order() { return q; },
      range(from: number, to: number) {
        if (table === "monthly_public_status" && controls) controlRead++;
        const source = table === "monthly_public_status" && controls ? [controls[Math.min(controlRead - 1, controls.length - 1)]] : tables[table];
        const rows = Array.isArray(source) ? source.filter((row: any) => filters.every(([key, value]) => row[key] === value)) : [];
        return Promise.resolve({ data: rows.slice(from, to + 1), error: null });
      },
      maybeSingle() { return q.range(0, 1).then((result: any) => ({ data: result.data[0] ?? null, error: null })); },
    };
    return q;
  } };
}

function provisionalMapClient() {
  const calls: string[] = [];
  const stats = { rounds_played: 1, victory: 1, victory_bonus: 0, captures: 0, capblocks: 0, kills: 2, deaths: 1, team_kills: 0 };
  const tables: Record<string, any[]> = {
    monthly_public_status: [{ period_month: "2030-09-01", status: "open", current_version: 0 }],
    game_sessions: [{ id: "night", game_date: "2030-09-05" }],
    game_session_player_stats: [{ id: "day-player", game_session_id: "night", player_id: "p1", team: "total", ranking_points: 1, maps_played: 1, conquests: 0, score: 1000, ...stats, players: { nickname: "Alfa" } }],
    game_session_team_stats: [{ game_session_id: "night", team: "allies", rounds: 1, rounds_won: 1, rounds_lost: 0, rounds_draw: 0, kills: 2, deaths: 1, team_kills: 0, captures: 0, capblocks: 0, conquests: 0 }, { game_session_id: "night", team: "axis", rounds: 1, rounds_won: 0, rounds_lost: 1, rounds_draw: 0, kills: 1, deaths: 2, team_kills: 0, captures: 0, capblocks: 0, conquests: 0 }],
    map_sessions: [{ id: "ms", map_id: monthlyIds.m1, game_session_id: "night", maps: { name: "Caen", code: "caen" } }],
    map_session_team_stats: [{ map_session_id: "ms", team: "allies", rounds: 1, rounds_won: 1, rounds_draw: 0 }, { map_session_id: "ms", team: "axis", rounds: 1, rounds_won: 0, rounds_draw: 0 }],
    map_session_player_stats: [{ id: "map-player", map_session_id: "ms", player_id: "p1", team: "total", ...stats, players: { nickname: "Alfa" } }],
    rounds: [],
  };
  return { calls, from(table: string) {
    calls.push(table); const q: any = { select: () => q, eq: () => q, gte: () => q, lt: () => q, in: () => q, order: () => q,
      range: async () => ({ data: tables[table] ?? [], error: null }), maybeSingle: async () => ({ data: tables[table]?.[0] ?? null, error: null }), then: (resolve: any) => q.range().then(resolve) };
    return q;
  } };
}

describe("leitura pública mensal pela view e versão vigente", () => {
  it.each(["open", "reopened"])("retorna origem provisória para mês %s", async (status) => {
    const client = fakeClient({ monthly_public_status: [{ period_month: "2030-09-01", status, current_version: 0 }] });
    await expect(readMonthlySnapshot(client, "2030-09", "v6-required")).resolves.toEqual({ source: { type: "provisional", reason: status } });
  });
  it("lê fechado sem fontes dinâmicas e sem campos administrativos no DTO", async () => {
    const client = fakeClient(); const result = await readMonthlySnapshot(client, "2030-09", "v6-required");
    if (!("data" in result)) throw new Error("snapshot esperado");
    expect(result.source.version).toBe(1);
    expect(client.calls).toContain("monthly_public_status");
    expect(client.calls).not.toContain("monthly_closures");
    expect(client.calls).not.toContain("game_sessions");
    expect(JSON.stringify(result.data)).not.toMatch(/fingerprint|payload_hash|approval_id|generated_by|source_revision|snapshot_id/);
    expect(Object.values(client.projections).flat().join(",")).not.toContain("*");
  });
  it("controle ausente é erro, nunca mês aberto", async () => {
    await expect(readMonthlySnapshot(fakeClient({ monthly_public_status: [] }), "2030-09", "v6-required")).rejects.toThrow(/controle ausente/);
  });
  it("snapshot da versão vigente ausente é erro", async () => {
    await expect(readMonthlySnapshot(fakeClient({ monthly_snapshots: [] }), "2030-09", "v6-required")).rejects.toThrow(/sem o snapshot da versão vigente/);
  });
  it("snapshot incompatível é bloqueado", async () => {
    const sets = validMonthlySets(); sets.teams = [];
    await expect(readMonthlySnapshot(fakeClient({ monthly_snapshot_teams: [] }), "2030-09", "v6-required")).rejects.toThrow(/incompleto ou inconsistente/);
  });
  it("reabertura concorrente invalida a leitura oficial", async () => {
    const controls = [{ period_month: "2030-09-01", status: "closed", current_version: 1 }, { period_month: "2030-09-01", status: "reopened", current_version: 1 }];
    await expect(readMonthlySnapshot(fakeClient({}, controls), "2030-09", "v6-required")).rejects.toThrow(/mudou durante a leitura/);
  });
  it("detalhe oficial usa somente o snapshot e valida o mapa", async () => {
    const client = fakeClient(); const result = await readMonthlyMapDetail(client, "2030-09", monthlyIds.m1, "v6-required");
    expect(result.rows).toHaveLength(2); expect(client.calls).not.toContain("map_session_player_stats");
    await expect(readMonthlyMapDetail(fakeClient(), "2030-09", "missing", "v6-required")).rejects.toThrow(/Mapa inexistente/);
  });
  it("mês aberto mantém detalhe dinâmico explicitamente provisório", async () => {
    const client = provisionalMapClient();
    const result = await readMonthlyMapDetail(client, "2030-09", monthlyIds.m1, "v6-required");
    expect(result.source).toEqual({ type: "provisional", reason: "open" });
    expect(result.rows).toHaveLength(1); expect(client.calls).toContain("map_session_player_stats");
  });
  it("paginação lê mais de 1.000 registros sem omissão", async () => {
    const rows = Array.from({ length: 1001 }, (_, index) => ({ snapshot_id: monthlyIds.snapshot, map_session_id: `ms-${index}`, map_id: monthlyIds.m1, position: 1 }));
    const client = fakeClient({ monthly_snapshot_map_sessions: rows });
    await expect(monthlyRows(client, "monthly_snapshot_map_sessions", monthlyIds.snapshot)).resolves.toHaveLength(1001);
  });
});
