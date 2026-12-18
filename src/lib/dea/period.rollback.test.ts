import { describe, expect, it, vi } from "vitest";

const historicalClient = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: historicalClient }));

import { fetchPeriodData, fetchPeriodRefs } from "./period.queries";
import { fetchPeriodData as historicalPeriodData } from "../../../tests/fixtures/pre-monthly-period";
import { fetchMapDetail } from "./mapdetail.queries";

const stats = (night: string, player: string, points: number, kills: number) => ({
  id: `${night}-${player}`, game_session_id: night, player_id: player, team: "total",
  ranking_points: points, maps_played: 1, rounds_played: 2, victory: 1, victory_bonus: 0,
  captures: 3, capblocks: 1, conquests: 0, kills, deaths: 5, team_kills: 0, score: 20,
  players: { nickname: player },
});

function clientFor(errorTable?: string) {
  const calls: string[] = [];
  const rows: Record<string, Record<string, unknown>[]> = {
    game_sessions: [
      { id: "n1", game_date: "2026-10-01" },
      { id: "n2", game_date: "2026-10-02" },
      { id: "pending", game_date: "2026-10-03" },
    ],
    game_session_player_stats: [stats("n1", "Alfa", 5, 10), stats("n2", "Alfa", 9, 20), stats("n1", "Bravo", 8, 5)],
    game_session_team_stats: [],
    map_sessions: [{ id: "map-night", map_id: "map", game_session_id: "n1", maps: { name: "Vire", code: "dod_vire" } }],
    map_session_team_stats: [],
    map_session_player_stats: [{ ...stats("n1", "Alfa", 5, 10), map_session_id: "map-night" }],
    rounds: [],
  };
  return {
    calls,
    from(table: string) {
      calls.push(table);
      if (!(table in rows)) throw new Error(`Unexpected table: ${table}`);
      let selected = [...(rows[table] ?? [])];
      const result = () => ({ data: errorTable === table ? null : selected, error: errorTable === table ? { message: "daily read failed" } : null });
      const q: any = {
        select: (_columns: string) => q,
        order: (_column: string, _options?: unknown) => q,
        eq: (column: string, value: unknown) => { selected = selected.filter(row => row[column] === value); return q; },
        in: (column: string, values: unknown[]) => { selected = selected.filter(row => values.includes(row[column])); return q; },
        gte: (column: string, value: string) => { selected = selected.filter(row => String(row[column]) >= value); return q; },
        lt: (column: string, value: string) => { selected = selected.filter(row => String(row[column]) < value); return q; },
        range: async (start: number, end: number) => ({ ...result(), data: errorTable === table ? null : selected.slice(start, end + 1) }),
        then: (resolve: (value: ReturnType<typeof result>) => unknown) => Promise.resolve(result()).then(resolve),
      };
      return q;
    },
  };
}

describe("rollback mensal: comportamento comprovado da base 326321e", () => {
  it.each(["month", "year"] as const)("%s reproduz integralmente a agregação histórica, sem consultar estruturas mensais", async kind => {
    const key = kind === "month" ? "2026-10" : "2026";
    const current = clientFor();
    historicalClient.from.mockImplementation(clientFor().from);
    const historical = await historicalPeriodData(kind, key);
    const restored = await fetchPeriodData(kind, key, current);
    expect(restored).not.toBeNull();
    if (!restored) throw new Error("Expected a consolidated period");
    const { absoluteTiePlayerIds, ...comparable } = restored;
    // Única diferença intencional: period_score (soma ponderada) deu lugar à posição oficial.
    const strip = <T extends { players: object[] }>(d: T, field: string) => ({ ...d, players: d.players.map(p => Object.fromEntries(Object.entries(p).filter(([k]) => k !== field))) });
    expect(strip(comparable, "position")).toEqual(strip(historical!, "period_score"));
    expect(restored.players.map(player => player.position)).toEqual([1, 2]);
    expect(absoluteTiePlayerIds).toEqual([]);
    expect(restored.players.map(player => [player.player_id, player.ranking_points])).toEqual([["Alfa", 14], ["Bravo", 8]]);
    expect(restored.totals).toMatchObject({ nights: 2, players: 2, kills: 35, captures: 9 });
    expect(current.calls).toEqual(expect.arrayContaining(["game_sessions", "game_session_player_stats"]));
    expect(current.calls.some(table => table.startsWith("monthly_"))).toBe(false);
  });

  it("preserva a lista de períodos e ignora noites sem consolidação", async () => {
    expect(await fetchPeriodRefs("month", clientFor())).toEqual([{ key: "2026-10", label: "Outubro de 2026", sessions: 2 }]);
  });

  it("propaga erros dos snapshots diários, sem apresentar dados inventados", async () => {
    await expect(fetchPeriodData("month", "2026-10", clientFor("game_session_player_stats"))).rejects.toThrow("daily read failed");
  });

  it("preserva o detalhe do mapa sobre snapshots diários e não duplica escopos repetidos", async () => {
    const client = clientFor();
    const rows = await fetchMapDetail(["map-night", "map-night"], client);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ player_id: "Alfa", kills: 10, deaths: 5, kd: 2, rounds_played: 2 });
    expect(client.calls).toEqual(["map_session_player_stats"]);
  });
});