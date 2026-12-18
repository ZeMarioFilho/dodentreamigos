/**
 * DEA — Etapa 2.1 (correção da auditoria, Frente C): empates absolutos
 * identificados no SERVIDOR, no mesmo runtime que monta o ranking.
 *
 * Aceitação:
 * - Três ou mais jogadores em empate absoluto, inclusive nicknames Unicode
 *   distintos com comparação zero, têm TODOS os IDs enviados no contrato.
 * - A identificação acompanha a ordem oficial produzida pelo montador.
 *
 * Caracterização (comportamento atual preservado, sem nova regra):
 * - Empatados nos cinco critérios dividem a posição. Entre eles, o nickname
 *   ordena só a exibição; com localeCompare zero, a ordem de entrada decide;
 *   os IDs das linhas estatísticas afetam apenas essa entrada, nunca o
 *   comparador.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { fetchDynamicPeriodData } from "./period.queries";
import { buildHumiliationMatrix, compareOfficialRanking } from "./period.rules";

const noHumiliations = async () => buildHumiliationMatrix([], new Map());

function fakeClient(tables: Record<string, any[]>) {
  return {
    from(table: string) {
      const q: any = {
        select: () => q,
        gte: () => q,
        lt: () => q,
        eq: () => q,
        in: () => q,
        order: () => q,
        range: async () => ({ data: tables[table] ?? [], error: null }),
        maybeSingle: async () => ({ data: (tables[table] ?? [])[0] ?? null, error: null }),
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

/** Três sequências Unicode DISTINTAS cujo localeCompare retorna zero neste runtime. */
const UNICODE_TIE_NAMES = ["ẹ́", "ẹ́", "ẹ́"] as const;

function tiedStats(ids: string[], names: readonly string[]) {
  return ids.map((id, i) => ({
    id, game_session_id: "night", player_id: id, team: "total", ...base,
    players: { nickname: names[i] },
  }));
}

function tablesFor(stats: any[]) {
  return {
    game_sessions: [{ id: "night", game_date: "2030-01-01" }],
    game_session_player_stats: stats,
  };
}

describe("empates absolutos identificados no servidor (aceitação)", () => {
  it("três jogadores Unicode distintos com comparação zero têm todos os IDs no contrato", async () => {
    // Confirma que os três nomes empatam de fato neste runtime.
    const row = { ranking_points: 1, victory: 1, victory_bonus: 0, captures: 1, capblocks: 0, kills: 1, kd: 1 };
    expect(compareOfficialRanking(row, { ...row })).toBe(0);

    const stats = [
      ...tiedStats(["p1", "p2", "p3"], UNICODE_TIE_NAMES),
      { id: "p9", game_session_id: "night", player_id: "p9", team: "total", ...base, ranking_points: 1, players: { nickname: "Fora" } },
    ];
    const data = await fetchDynamicPeriodData("month", "2030-01", fakeClient(tablesFor(stats)) as any, noHumiliations);
    expect(data).not.toBeNull();
    // Os três empatados absolutos lideram (mais pontos) e todos são marcados.
    expect(data!.players.slice(0, 3).map((p) => p.player_id)).toEqual(["p1", "p2", "p3"]);
    // Empatados dividem a 1ª posição; o próximo fica em 4º.
    expect(data!.players.map((p) => p.position)).toEqual([1, 1, 1, 4]);
    expect([...data!.absoluteTiePlayerIds].sort()).toEqual(["p1", "p2", "p3"]);
    // O quarto jogador, fora do empate, não é marcado.
    expect(data!.absoluteTiePlayerIds).not.toContain("p9");
  });

  it("sem empate absoluto, a lista vem vazia", async () => {
    const stats = [
      { id: "1", game_session_id: "night", player_id: "a", team: "total", ...base, players: { nickname: "Alfa" } },
      { id: "2", game_session_id: "night", player_id: "b", team: "total", ...base, ranking_points: 9, players: { nickname: "Beta" } },
    ];
    const data = await fetchDynamicPeriodData("month", "2030-01", fakeClient(tablesFor(stats)) as any, noHumiliations);
    expect(data!.absoluteTiePlayerIds).toEqual([]);
  });
});

describe("ordem de entrada e IDs das linhas (caracterização)", () => {
  it("inverter a entrada inverte a sequência estável dos empatados, sem mudar o comparador", async () => {
    const forward = await fetchDynamicPeriodData(
      "month", "2030-01",
      fakeClient(tablesFor(tiedStats(["p1", "p2", "p3"], UNICODE_TIE_NAMES))) as any,
      noHumiliations,
    );
    const reversed = await fetchDynamicPeriodData(
      "month", "2030-01",
      fakeClient(tablesFor(tiedStats(["p3", "p2", "p1"], [...UNICODE_TIE_NAMES].reverse()))) as any,
      noHumiliations,
    );
    expect(forward!.players.map((p) => p.player_id)).toEqual(["p1", "p2", "p3"]);
    expect(reversed!.players.map((p) => p.player_id)).toEqual(["p3", "p2", "p1"]);
    // A marcação dos empatados é a mesma nos dois caminhos.
    expect([...forward!.absoluteTiePlayerIds].sort()).toEqual([...reversed!.absoluteTiePlayerIds].sort());
  });
});
