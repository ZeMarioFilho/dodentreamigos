/**
 * DEA — Etapa 2.1 (Frente D): paridade e empates NO RUNTIME WORKERD real.
 * Este arquivo só executa com tests/period-workerd.vitest.config.ts.
 *
 * Diferente dos testes Node, aqui não se afirma igualdade com a ordenação do
 * Node: workerd é o runtime de produção e a referência. O que se comprova:
 * - determinismo dentro do workerd;
 * - paridade entre o caminho público e o núcleo da prévia administrativa;
 * - empates absolutos (inclusive Unicode) com todos os IDs no contrato;
 * - seleção de fonte oficial × provisória com a política de implantação.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { fetchDynamicPeriodData, fetchPeriodData } from "./period.queries";
import { buildHumiliationMatrix, compareOfficialRanking } from "./period.rules";

const noHumiliations = async () => buildHumiliationMatrix([], new Map());

function fakeClient(tables: Record<string, any[]>, errors: Record<string, { code: string; message: string }> = {}) {
  const calls: string[] = [];
  return {
    calls,
    from(table: string) {
      calls.push(table);
      const err = errors[table] ?? null;
      const q: any = {
        select: () => q,
        gte: () => q,
        lt: () => q,
        eq: () => q,
        in: () => q,
        order: () => q,
        range: async () => ({ data: err ? null : (tables[table] ?? []), error: err }),
        maybeSingle: async () => ({ data: err ? null : ((tables[table] ?? [])[0] ?? null), error: err }),
        single: async () => ({ data: err ? null : ((tables[table] ?? [])[0] ?? null), error: err }),
        then: (resolve: any) => q.range().then(resolve),
      };
      return q;
    },
  };
}

const base = {
  ranking_points: 5, maps_played: 1, rounds_played: 1, victory: 0, victory_bonus: 0,
  captures: 0, capblocks: 0, conquests: 0, kills: 10, deaths: 5, team_kills: 0, score: 20,
};

const UNICODE_TIE_NAMES = ["ẹ́", "ẹ́", "ẹ́"] as const;

function tablesFor(stats: any[]) {
  return {
    monthly_closures: [{ status: "open", current_snapshot_id: null }],
    game_sessions: [{ id: "night", game_date: "2030-01-01" }],
    game_session_player_stats: stats,
  };
}

const corpus = [
  { id: "1", game_session_id: "night", player_id: "z", team: "total", ...base, victory: 1, players: { nickname: "Zulu" } },
  { id: "2", game_session_id: "night", player_id: "a", team: "total", ...base, players: { nickname: "Alfa" } },
  { id: "3", game_session_id: "night", player_id: "m", team: "total", ...base, ranking_points: 9, players: { nickname: "Mike" } },
  { id: "4", game_session_id: "night", player_id: "e1", team: "total", ...base, players: { nickname: "Éder" } },
  { id: "5", game_session_id: "night", player_id: "e2", team: "total", ...base, players: { nickname: "Eder" } },
];

describe("workerd: paridade público × núcleo administrativo", () => {
  it("mesma entrada produz a mesma classificação nos dois caminhos, no runtime de produção", async () => {
    const publicPath = await fetchPeriodData("month", "2030-01", fakeClient(tablesFor(corpus)) as any);
    const adminPath = await fetchDynamicPeriodData("month", "2030-01", fakeClient(tablesFor(corpus)) as any, noHumiliations);
    expect(publicPath?.players.map((p) => p.player_id)).toEqual(adminPath?.players.map((p) => p.player_id));
    expect(publicPath?.players).toEqual(adminPath?.players);
    expect(publicPath?.absoluteTiePlayerIds).toEqual(adminPath?.absoluteTiePlayerIds);
    expect(publicPath?.source).toEqual({ type: "provisional", reason: "open" });
  });

  it("a classificação é determinística entre execuções no workerd", async () => {
    const first = await fetchDynamicPeriodData("month", "2030-01", fakeClient(tablesFor(corpus)) as any, noHumiliations);
    const second = await fetchDynamicPeriodData("month", "2030-01", fakeClient(tablesFor(corpus)) as any, noHumiliations);
    expect(first?.players.map((p) => p.player_id)).toEqual(second?.players.map((p) => p.player_id));
  });
});

describe("workerd: empates absolutos Unicode no contrato", () => {
  it("três nomes Unicode distintos com comparação zero têm todos os IDs marcados", async () => {
    const row = { period_score: 1, ranking_points: 1, score: 1, captures: 1, kd: 1 };
    expect(compareOfficialRanking({ ...row, nickname: UNICODE_TIE_NAMES[0] }, { ...row, nickname: UNICODE_TIE_NAMES[1] })).toBe(0);

    const stats = UNICODE_TIE_NAMES.map((nickname, i) => ({
      id: `t${i}`, game_session_id: "night", player_id: `t${i}`, team: "total", ...base, players: { nickname },
    }));
    const data = await fetchDynamicPeriodData("month", "2030-01", fakeClient(tablesFor(stats)) as any, noHumiliations);
    expect([...data!.absoluteTiePlayerIds].sort()).toEqual(["t0", "t1", "t2"]);
  });
});

describe("workerd: política de implantação no runtime de produção", () => {
  it("schema cache em v6-required é erro explícito; em legacy-pre-v6 é provisório", async () => {
    const errors = { monthly_closures: { code: "PGRST205", message: "schema cache" } };
    await expect(fetchPeriodData("month", "2030-01", fakeClient(tablesFor(corpus), errors) as any)).rejects.toThrow(/controle mensal/);
    const legacy = await fetchPeriodData("month", "2030-01", fakeClient(tablesFor(corpus), errors) as any, "legacy-pre-v6");
    expect(legacy?.source).toEqual({ type: "provisional", reason: "legacy" });
  });
});
