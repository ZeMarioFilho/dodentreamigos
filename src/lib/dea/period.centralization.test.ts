/** Regressões do agregador público, classificação e cache. Dados artificiais; nenhum banco. */
import { describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { fetchDynamicPeriodData, fetchPeriodData } from "./period.queries";
import { buildHumiliationMatrix, compareOfficialRanking, findAbsoluteTies } from "./period.rules";
import { periodDataInput, periodRefsInput, resolvePublicReadConfig } from "./period.functions";
import { invalidatePublicPeriodQueries, periodQueryKeys } from "./period.cache";

const noHumiliations = async () => buildHumiliationMatrix([], new Map());

/** Cliente falso: registra as tabelas consultadas e devolve linhas fixas (ou erros fixos). */
function fakeClient(tables: Record<string, any[]>, calls: string[] = [], errors: Record<string, { code: string; message: string }> = {}) {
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

function dailyTables(playerStats: any[]) {
  return {
    game_sessions: [{ id: "night", game_date: "2030-01-01" }],
    game_session_player_stats: playerStats,
  };
}

describe("1. paridade entre consulta pública e agregador diário por período", () => {
  it("mesma entrada produz a mesma classificação nos dois caminhos", async () => {
    const stats = [
      { id: "1", game_session_id: "night", player_id: "z", team: "total", ...base, victory: 1, players: { nickname: "Zulu" } },
      { id: "2", game_session_id: "night", player_id: "a", team: "total", ...base, players: { nickname: "Alfa" } },
      { id: "3", game_session_id: "night", player_id: "m", team: "total", ...base, ranking_points: 9, players: { nickname: "Mike" } },
    ];
    const publicPath = await fetchPeriodData("month", "2030-01", fakeClient(dailyTables(stats)) as any);
    const adminPath = await fetchDynamicPeriodData("month", "2030-01", fakeClient(dailyTables(stats)) as any, noHumiliations);
    expect(publicPath?.players.map((p) => p.player_id)).toEqual(adminPath?.players.map((p) => p.player_id));
    expect(publicPath?.players.map((p) => p.player_id)).toEqual(["m", "z", "a"]);
  });
});

describe("2. empates", () => {
  const row = { ranking_points: 5, victory: 3, victory_bonus: 1, captures: 2, capblocks: 1, kills: 10, kd: 2 };

  it("nome não desempata: cinco critérios iguais retornam zero", () => {
    expect(compareOfficialRanking({ ...row }, { ...row })).toBe(0);
  });

  it("findAbsoluteTies marca quem divide a posição", () => {
    const rows = [
      { ...row, player_id: "p1" },
      { ...row, player_id: "p2", kills: 9 },
      { ...row, player_id: "p3", ranking_points: 4 },
      { ...row, player_id: "p4", ranking_points: 4 },
    ];
    expect([...findAbsoluteTies(rows)].sort()).toEqual(["p3", "p4"]);
  });

  it("o montador devolve posições compartilhadas", async () => {
    const stats = [
      { id: "1", game_session_id: "night", player_id: "z", team: "total", ...base, players: { nickname: "Zulu" } },
      { id: "2", game_session_id: "night", player_id: "a", team: "total", ...base, players: { nickname: "Alfa" } },
      { id: "3", game_session_id: "night", player_id: "m", team: "total", ...base, ranking_points: 9, players: { nickname: "Mike" } },
    ];
    const data = await fetchPeriodData("month", "2030-01", fakeClient(dailyTables(stats)) as any);
    expect(data?.players.map((p) => [p.player_id, p.position])).toEqual([["m", 1], ["a", 2], ["z", 2]]);
    expect([...(data?.absoluteTiePlayerIds ?? [])].sort()).toEqual(["a", "z"]);
  });
});

describe("3. nicknames Unicode", () => {
  it("a classificação é determinística entre execuções com o mesmo estado", async () => {
    const stats = [
      { id: "1", game_session_id: "night", player_id: "e1", team: "total", ...base, players: { nickname: "Éder" } },
      { id: "2", game_session_id: "night", player_id: "e2", team: "total", ...base, players: { nickname: "Eder" } },
      { id: "3", game_session_id: "night", player_id: "e3", team: "total", ...base, players: { nickname: "Zöe" } },
    ];
    const first = await fetchDynamicPeriodData("month", "2030-01", fakeClient(dailyTables(stats)) as any, noHumiliations);
    const second = await fetchDynamicPeriodData("month", "2030-01", fakeClient(dailyTables(stats)) as any, noHumiliations);
    expect(first?.players.map((p) => p.player_id)).toEqual(second?.players.map((p) => p.player_id));
  });

  it("o comparador é consistente (antisimétrico) para pares Unicode", () => {
    const a = { ranking_points: 1, victory: 1, victory_bonus: 0, captures: 1, capblocks: 0, kills: 1, kd: 1 };
    const b = { ...a, kills: 2 };
    const ab = compareOfficialRanking(a, b);
    const ba = compareOfficialRanking(b, a);
    expect(Math.sign(ab)).toBe(-Math.sign(ba));
  });
});

describe("6. ano usa o mesmo motor centralizado (sempre dinâmico)", () => {
  it("nunca consulta o controle mensal e usa o montador", async () => {
    const stats = [{ id: "1", game_session_id: "night", player_id: "a", team: "total", ...base, players: { nickname: "Alfa" } }];
    const client = fakeClient(dailyTables(stats));
    const data = await fetchPeriodData("year", "2030", client as any);
    expect(client.calls).not.toContain("monthly_public_status");
    expect(client.calls).toContain("game_sessions");
    expect(data?.players.map((p) => p.player_id)).toEqual(["a"]);
  });
});

describe("7. invalidação de cache das consultas públicas", () => {
  it("invalida períodos, rankings, Visão Geral e chaves legadas", async () => {
    const qc = new QueryClient();
    const keys = [
      periodQueryKeys.refs("month"),
      periodQueryKeys.refs("year"),
      periodQueryKeys.data("month", "2030-01"),
      periodQueryKeys.data("year", "2030"),
      periodQueryKeys.rankingsYear("2030"),
      periodQueryKeys.rankingsHistory(),
      periodQueryKeys.rankingsHumiliations(),
      periodQueryKeys.rankingsMapKd(),
      periodQueryKeys.overview(),
      ["period-refs", "year"],
      ["period-data", "year", "2030"],
    ] as const;
    for (const key of keys) qc.setQueryData([...key], {});
    await invalidatePublicPeriodQueries(qc);
    for (const key of keys) {
      expect(qc.getQueryState([...key])?.isInvalidated, `chave ${JSON.stringify(key)}`).toBe(true);
    }
  });
});

describe("8. validação estrita dos parâmetros da função pública", () => {
  it("aceita mês e ano válidos", () => {
    expect(periodDataInput.parse({ kind: "month", key: "2030-01" })).toEqual({ kind: "month", key: "2030-01" });
    expect(periodDataInput.parse({ kind: "year", key: "2030" })).toEqual({ kind: "year", key: "2030" });
    expect(periodRefsInput.parse({ kind: "month" })).toEqual({ kind: "month" });
  });

  it.each([
    { kind: "month", key: "2030" }, // ano no lugar de mês
    { kind: "year", key: "2030-01" }, // mês no lugar de ano
    { kind: "day", key: "2030-01-01" }, // tipo inexistente
    { kind: "month", key: "2030-13" }, // mês inválido
    { kind: "month", key: "game_sessions" }, // nome de tabela
    { kind: "month", key: "2030-01; DROP TABLE" }, // injeção
    { kind: "month", key: "2030-01", table: "arbitrary_table" }, // campo arbitrário
  ])("rejeita entrada arbitrária %j", (input) => {
    expect(() => periodDataInput.parse(input)).toThrow();
  });
});

describe("9. função pública usa somente a chave publishable (RLS/anon)", () => {
  it("lê SUPABASE_URL e SUPABASE_PUBLISHABLE_KEY, nunca a chave de serviço", () => {
    const env = {
      SUPABASE_URL: "https://exemplo.supabase.co",
      SUPABASE_PUBLISHABLE_KEY: "sb_publishable_x",
      SUPABASE_SERVICE_ROLE_KEY: "sb_secret_nao_usar",
    };
    const config = resolvePublicReadConfig(env);
    expect(config).toEqual({ url: env.SUPABASE_URL, key: env.SUPABASE_PUBLISHABLE_KEY });
    expect(config.key).not.toBe(env.SUPABASE_SERVICE_ROLE_KEY);
  });

  it("falha fechado quando a configuração pública está ausente", () => {
    expect(() => resolvePublicReadConfig({})).toThrow();
    expect(() => resolvePublicReadConfig({ SUPABASE_URL: "https://x.supabase.co" })).toThrow();
  });
});
