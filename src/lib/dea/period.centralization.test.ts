/**
 * DEA — Etapa 2.1: centralização do ranking oficial mensal no servidor.
 *
 * Comprova, com dados artificiais e cliente falso (sem banco):
 *  1. Paridade: a consulta pública (fetchPeriodData) e o núcleo da prévia
 *     administrativa (fetchDynamicPeriodData) produzem a MESMA classificação.
 *  2. Empates numéricos e absolutos mantêm a sequência esperada.
 *  3. Nicknames Unicode não geram divergência entre execuções.
 *  4. Mês fechado é lido EXCLUSIVAMENTE do snapshot mensal oficial.
 *  5. Mês aberto/reaberto usa o cálculo dinâmico (mesmo motor do servidor).
 *  6. Ano usa o mesmo motor centralizado (sempre dinâmico).
 *  7. Invalidação de cache atinge todas as chaves públicas de período.
 *  8. A função pública valida entradas e rejeita consultas arbitrárias.
 *  9. A função pública usa SOMENTE a chave publishable (RLS/anon), nunca a
 *     chave de serviço.
 */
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

function openMonthTables(playerStats: any[]) {
  return {
    monthly_closures: [{ status: "open", current_snapshot_id: null }], // mês aberto: controle presente, sem snapshot
    game_sessions: [{ id: "night", game_date: "2030-01-01" }],
    game_session_player_stats: playerStats,
  };
}

describe("1. paridade entre consulta pública e núcleo da prévia administrativa", () => {
  it("mesma entrada produz a mesma classificação nos dois caminhos", async () => {
    const stats = [
      { id: "1", game_session_id: "night", player_id: "z", team: "total", ...base, victory: 1, players: { nickname: "Zulu" } },
      { id: "2", game_session_id: "night", player_id: "a", team: "total", ...base, players: { nickname: "Alfa" } },
      { id: "3", game_session_id: "night", player_id: "m", team: "total", ...base, ranking_points: 9, players: { nickname: "Mike" } },
    ];
    const publicPath = await fetchPeriodData("month", "2030-01", fakeClient(openMonthTables(stats)) as any);
    const adminPath = await fetchDynamicPeriodData("month", "2030-01", fakeClient(openMonthTables(stats)) as any, noHumiliations);
    expect(publicPath?.players.map((p) => p.player_id)).toEqual(adminPath?.players.map((p) => p.player_id));
    expect(publicPath?.players.map((p) => p.player_id)).toEqual(["m", "z", "a"]);
  });
});

describe("2. empates numéricos e absolutos", () => {
  it("empate numérico é decidido pelo nickname (localeCompare)", () => {
    const a = { period_score: 100, ranking_points: 5, score: 20, captures: 1, kd: 2, nickname: "Alfa" };
    const b = { ...a, nickname: "Zulu" };
    expect(compareOfficialRanking(a, b)).toBeLessThan(0);
    expect(compareOfficialRanking(b, a)).toBeGreaterThan(0);
  });

  it("empate absoluto retorna zero e o sort estável preserva a ordem de entrada", () => {
    const a = { period_score: 100, ranking_points: 5, score: 20, captures: 1, kd: 2, nickname: "Mesmo" };
    const b = { ...a };
    expect(compareOfficialRanking(a, b)).toBe(0);
    const input = [
      { ...a, player_id: "primeiro" },
      { ...b, player_id: "segundo" },
      { ...a, player_id: "terceiro", period_score: 50 },
    ];
    const sorted = [...input].sort(compareOfficialRanking);
    expect(sorted.map((r) => r.player_id)).toEqual(["primeiro", "segundo", "terceiro"]);
  });

  it("findAbsoluteTies marca apenas empates absolutos, não empates numéricos", () => {
    const rows = [
      { player_id: "p1", period_score: 100, ranking_points: 5, score: 20, captures: 1, kd: 2, nickname: "Alfa" },
      { player_id: "p2", period_score: 100, ranking_points: 5, score: 20, captures: 1, kd: 2, nickname: "Bravo" },
      { player_id: "p3", period_score: 90, ranking_points: 4, score: 10, captures: 0, kd: 1, nickname: "Igual" },
      { player_id: "p4", period_score: 90, ranking_points: 4, score: 10, captures: 0, kd: 1, nickname: "Igual" },
    ];
    const ties = findAbsoluteTies(rows);
    expect([...ties].sort()).toEqual(["p3", "p4"]);
  });
});

describe("3. nicknames Unicode", () => {
  it("a classificação é determinística entre execuções com o mesmo estado", async () => {
    const stats = [
      { id: "1", game_session_id: "night", player_id: "e1", team: "total", ...base, players: { nickname: "Éder" } },
      { id: "2", game_session_id: "night", player_id: "e2", team: "total", ...base, players: { nickname: "Eder" } },
      { id: "3", game_session_id: "night", player_id: "e3", team: "total", ...base, players: { nickname: "Zöe" } },
    ];
    const first = await fetchDynamicPeriodData("month", "2030-01", fakeClient(openMonthTables(stats)) as any, noHumiliations);
    const second = await fetchDynamicPeriodData("month", "2030-01", fakeClient(openMonthTables(stats)) as any, noHumiliations);
    expect(first?.players.map((p) => p.player_id)).toEqual(second?.players.map((p) => p.player_id));
  });

  it("o comparador é consistente (antisimétrico) para pares Unicode", () => {
    const a = { period_score: 1, ranking_points: 1, score: 1, captures: 1, kd: 1, nickname: "Éder" };
    const b = { ...a, nickname: "Eder" };
    const ab = compareOfficialRanking(a, b);
    const ba = compareOfficialRanking(b, a);
    expect(Math.sign(ab)).toBe(-Math.sign(ba));
  });
});

describe("4. mês fechado é lido exclusivamente do snapshot oficial", () => {
  const closedTables = {
    monthly_closures: [{ status: "closed", current_snapshot_id: "s1" }],
    monthly_snapshots: [{
      id: "s1", period_label: "JANEIRO 2030", total_nights: 1, version: 1,
      total_maps: 0, total_rounds: 0, total_players: 1,
      total_kills: 10, total_team_kills: 0, total_captures: 0, total_capblocks: 0, total_conquests: 0,
    }],
    monthly_snapshot_players: [{
      player_id: "p1", position: 1, nickname: "Alfa", name: "Alfa", secondary: null, avatar_url: null, since_label: null,
      ranking_points: 5, nights: 1, maps_played: 1, rounds_played: 1, victory: 1, victory_bonus: 0,
      captures: 0, capblocks: 0, conquests: 0, kills: 10, deaths: 5, team_kills: 0, kd: 2, score: 20,
      period_score: 500000, points_avg: 5,
    }],
    monthly_snapshot_teams: [
      { team: "allies", position: 1, rounds: 0, rounds_won: 0, rounds_lost: 0, rounds_draw: 0, kills: 0, deaths: 0, team_kills: 0, captures: 0, capblocks: 0, conquests: 0 },
      { team: "axis", position: 2, rounds: 0, rounds_won: 0, rounds_lost: 0, rounds_draw: 0, kills: 0, deaths: 0, team_kills: 0, captures: 0, capblocks: 0, conquests: 0 },
    ],
  };

  it("não consulta as fontes dinâmicas quando existe snapshot publicado", async () => {
    const client = fakeClient(closedTables);
    const data = await fetchPeriodData("month", "2030-01", client as any);
    expect(data?.source).toEqual({ type: "official", snapshotId: "s1", version: 1 });
    expect(data?.players.map((p) => p.player_id)).toEqual(["p1"]);
    // Nenhuma fonte dinâmica foi consultada.
    expect(client.calls).not.toContain("game_sessions");
    expect(client.calls).not.toContain("game_session_player_stats");
  });

  it("mês fechado com ponteiro nulo bloqueia a leitura (nunca dinâmico)", async () => {
    const client = fakeClient({ ...closedTables, monthly_closures: [{ status: "closed", current_snapshot_id: null }] });
    await expect(fetchPeriodData("month", "2030-01", client as any)).rejects.toThrow(/fechado sem ponteiro/);
    expect(client.calls).not.toContain("game_sessions");
  });

  it("mês fechado com snapshot incompleto bloqueia a leitura (nunca dinâmico)", async () => {
    const client = fakeClient({ ...closedTables, monthly_snapshot_teams: [] });
    await expect(fetchPeriodData("month", "2030-01", client as any)).rejects.toThrow(/incompleto ou inconsistente/);
    expect(client.calls).not.toContain("game_sessions");
  });
});

describe("5a. política explícita de implantação (legacy-pre-v6 × v6-required)", () => {
  const schemaCacheError = {
    monthly_closures: { code: "PGRST205", message: "Could not find the table 'public.monthly_closures' in the schema cache" },
  };
  const stats = () => [{ id: "1", game_session_id: "night", player_id: "a", team: "total", ...base, players: { nickname: "Alfa" } }];

  it("estrutura ausente em ambiente legacy-pre-v6 ⇒ dinâmico provisório", async () => {
    const client = fakeClient(openMonthTables(stats()), [], schemaCacheError);
    const data = await fetchPeriodData("month", "2030-01", client as any, "legacy-pre-v6");
    expect(data?.source).toEqual({ type: "provisional", reason: "legacy" });
    expect(client.calls).toContain("game_sessions");
    expect(data?.players.map((p) => p.player_id)).toEqual(["a"]);
  });

  it("erro de schema cache em ambiente v6-required ⇒ erro explícito, sem dinâmico", async () => {
    const client = fakeClient(openMonthTables(stats()), [], schemaCacheError);
    await expect(fetchPeriodData("month", "2030-01", client as any)).rejects.toThrow(/controle mensal/);
    expect(client.calls).not.toContain("game_sessions");
  });

  it("outros erros de leitura continuam sendo propagados em qualquer modo", async () => {
    const client = fakeClient(openMonthTables(stats()), [], {
      monthly_closures: { code: "XX000", message: "erro interno qualquer" },
    });
    await expect(fetchPeriodData("month", "2030-01", client as any)).rejects.toThrow("erro interno qualquer");
    await expect(fetchPeriodData("month", "2030-01", client as any, "legacy-pre-v6")).rejects.toThrow("erro interno qualquer");
  });
});

describe("5. mês aberto/reaberto usa o cálculo dinâmico provisório", () => {
  it.each<any[]>([[{ status: "open", current_snapshot_id: null }], [{ status: "reopened", current_snapshot_id: null }]])(
    "controle mensal %j cai no montador dinâmico com motivo explícito",
    async (control: any[]) => {
      const stats = [{ id: "1", game_session_id: "night", player_id: "a", team: "total", ...base, players: { nickname: "Alfa" } }];
      const client = fakeClient({ ...openMonthTables(stats), monthly_closures: control });
      const data = await fetchPeriodData("month", "2030-01", client as any);
      expect(data?.source).toEqual({ type: "provisional", reason: control[0].status });
      expect(client.calls).toContain("game_sessions");
      expect(data?.players.map((p) => p.player_id)).toEqual(["a"]);
    },
  );

  it("no-control em v6-required: estado desconhecido ⇒ erro explícito, sem dinâmico", async () => {
    const stats = [{ id: "1", game_session_id: "night", player_id: "a", team: "total", ...base, players: { nickname: "Alfa" } }];
    const client = fakeClient({ ...openMonthTables(stats), monthly_closures: [] });
    await expect(fetchPeriodData("month", "2030-01", client as any)).rejects.toThrow(/Estado mensal desconhecido/);
    expect(client.calls).not.toContain("game_sessions");
  });

  it("no-control em legacy-pre-v6 ⇒ dinâmico provisório", async () => {
    const stats = [{ id: "1", game_session_id: "night", player_id: "a", team: "total", ...base, players: { nickname: "Alfa" } }];
    const client = fakeClient({ ...openMonthTables(stats), monthly_closures: [] });
    const data = await fetchPeriodData("month", "2030-01", client as any, "legacy-pre-v6");
    expect(data?.source).toEqual({ type: "provisional", reason: "legacy" });
    expect(data?.players.map((p) => p.player_id)).toEqual(["a"]);
  });
});

describe("6. ano usa o mesmo motor centralizado (sempre dinâmico)", () => {
  it("nunca consulta o controle mensal e usa o montador", async () => {
    const stats = [{ id: "1", game_session_id: "night", player_id: "a", team: "total", ...base, players: { nickname: "Alfa" } }];
    const client = fakeClient(openMonthTables(stats));
    const data = await fetchPeriodData("year", "2030", client as any);
    expect(client.calls).not.toContain("monthly_closures");
    expect(client.calls).toContain("game_sessions");
    expect(data?.source).toEqual({ type: "provisional", reason: "dynamic-year" });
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
    { kind: "month", key: "2030-01", table: "monthly_closures" }, // campo arbitrário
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
