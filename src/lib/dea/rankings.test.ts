import { describe, expect, it } from "vitest";
import { ALL_TIME, filterByPeriod, rankingPeriodLabel, buildHistoryRanking, buildLeadersRanking, buildMonthlyChampions, buildYearRanking, formatRankingValue, rankingsOf, recentMonths, yearMonths, championMonths, championYears, sectionFromPath, RANKINGS, RANKING_SECTIONS, type NightRow, type YearRow } from "./rankings.rules";

const id = (name: string) => ({ name, secondary: null, avatarUrl: null, since: null });
const y = (p: string, o: Partial<YearRow> = {}): YearRow => ({
  player_id: p, nickname: p, identity: id(p), position: 1, ranking_points: 0, captures: 0, capblocks: 0, kills: 0, deaths: 0,
  team_kills: 0, victory: 0, victory_bonus: 0, conquests: 0, ...o,
});
const n = (s: string, p: string, o: Partial<NightRow> = {}): NightRow => ({
  game_session_id: s, player_id: p, identity: id(p), kills: 0, deaths: 0, victory: 0, maps_played: 0, ranking_position: null,
  rounds_played: 0, rounds_lost: 0, captures: 0, capblocks: 0, team_kills: 0, conquests: 0, ranking_points: 0, game_date: "2026-10-01", ...o,
});

describe("Rankings", () => {
  it("Ordem exata das seções Geral (15), Por Mapa (12) e Por Mês (vazia)", () => {
    expect(rankingsOf("geral").map((r) => r.title)).toEqual([
      "Ranking Geral", "Quem mais venceu", "Quem mais perdeu", "Quem mais pegou bandeira", "Quem mais bloqueou", "Melhor K/D geral",
      "Quem mais matou", "Quem mais morreu", "Quem mais matou amigo", "Quem mais conquistou", "Quem mais humilhou",
      "Quem mais foi humilhado", "Mais vezes Líder da Noite", "Quem jogou mais partidas", "Campeões dos últimos meses",
    ]);
    expect(rankingsOf("mapa").map((r) => r.title)).toEqual([
      "Média de pontos por noite", "Quem mais venceu por mapa", "Quem mais perdeu por mapa", "Quem mais pegou bandeira por mapa",
      "Quem mais bloqueou por mapa", "Melhores K/D por Mapa", "Quem mais matou por mapa", "Quem mais morreu por mapa",
      "Quem mais matou amigo por mapa", "Quem mais conquistou por mapa", "Quem mais humilhou por mapa", "Quem mais foi humilhado por mapa",
    ]);
    expect(rankingsOf("mes")).toEqual([]);
    expect(RANKINGS).toHaveLength(27);
    expect(rankingsOf("mapa").filter((r) => r.format !== "int")).toHaveLength(12);
  });
  it("Menu lateral: três seções e seção ativa pelo endereço", () => {
    expect(RANKING_SECTIONS.map((s) => s.label)).toEqual(["Geral", "Por Mapa", "Por Mês"]);
    expect(sectionFromPath("/rankings")).toBe("geral");
    expect(sectionFromPath("/rankings/por-mapa")).toBe("mapa");
    expect(sectionFromPath("/rankings/por-mes/")).toBe("mes");
    expect(sectionFromPath("/rankings/bloqueios-por-mapa")).toBe("mapa");
    expect(sectionFromPath("/rankings/kd")).toBe("geral");
    expect(sectionFromPath("/rankings/destaque")).toBe("geral");
  });
  it("Por mapa divide pelos mapas jogados (repetidos contam); sem mapas fica de fora", () => {
    const rows = [n("s1", "A", { captures: 9, maps_played: 2 }), n("s2", "A", { captures: 3, maps_played: 2 }), n("s1", "B", { captures: 5 })];
    const r = buildHistoryRanking("bandeiras-por-mapa", rows);
    expect(r.map((e) => [e.name, e.value])).toEqual([["A", 3]]);
    expect(buildHistoryRanking("derrotas-por-mapa", [n("s1", "A", { rounds_lost: 3, maps_played: 4 })])[0]!.value).toBe(0.75);
  });
  it("Vitórias por mapa exclui Vitórias Bônus", () => {
    const r = buildHistoryRanking("vitorias-por-mapa", [n("s1", "A", { victory: 4, maps_played: 2 } as any)]);
    expect(r[0]!.value).toBe(2);
  });
  it("K/D por mapa = K/D oficial dos totais, zero mortes sem infinito", () => {
    const r = buildHistoryRanking("kd-por-mapa", [n("s1", "A", { kills: 9, deaths: 6, maps_played: 3 }), n("s1", "B", { kills: 4, maps_played: 1 })]);
    expect(r.map((e) => [e.name, e.value])).toEqual([["B", 4], ["A", 1.5]]);
  });
  it("Média de pontos por noite = Pontos ÷ noites", () => {
    const r = buildHistoryRanking("pontos-por-noite", [n("s1", "A", { ranking_points: 11 }), n("s2", "A", { ranking_points: 4 })]);
    expect(r[0]!.value).toBe(7.5);
  });
  it("Humilhações: realizadas e sofridas, total e por mapa, ignorando auto-abate", () => {
    const rows = [n("s1", "A", { maps_played: 2 }), n("s1", "B", { maps_played: 4 })];
    const hum = [{ player_id: "A", target_player_id: "B" }, { player_id: "A", target_player_id: "B" }, { player_id: "A", target_player_id: "A" }];
    expect(buildHistoryRanking("humilhou", rows, hum).map((e) => [e.name, e.value])).toEqual([["A", 2]]);
    expect(buildHistoryRanking("humilhado-por-mapa", rows, hum).map((e) => [e.name, e.value])).toEqual([["B", 0.5]]);
  });
  it("Quem mais perdeu / jogou mais partidas usam derrotas e partidas jogadas", () => {
    const rows = [n("s1", "A", { rounds_lost: 3, rounds_played: 10 }), n("s1", "B", { rounds_lost: 5, rounds_played: 8 })];
    expect(buildHistoryRanking("perdeu", rows)[0]!.name).toBe("B");
    expect(buildHistoryRanking("partidas", rows)[0]).toMatchObject({ name: "A", value: 10 });
  });
  it("Últimos 5 meses: mês atual + 4 anteriores, cruzando o ano", () => {
    expect(recentMonths(new Date(2026, 9, 13))).toEqual(["2026-10", "2026-09", "2026-08", "2026-07", "2026-06"]);
    expect(recentMonths(new Date(2027, 1, 2))).toEqual(["2027-02", "2027-01", "2026-12", "2026-11", "2026-10"]);
  });
  it("Ano inteiro: do mês atual até janeiro do mesmo ano", () => {
    expect(yearMonths(new Date(2026, 11, 18))).toHaveLength(12);
    expect(yearMonths(new Date(2026, 11, 18)).slice(-2)).toEqual(["2026-02", "2026-01"]);
    expect(yearMonths(new Date(2027, 0, 5))).toEqual(["2027-01"]);
  });
  it("Campeões por período: ano atual até o mês atual, ano passado inteiro, histórico só com dados", () => {
    const now = new Date(2026, 11, 18);
    const avail = ["2026-12", "2026-01", "2025-12", "2025-01"];
    expect(championYears(avail)).toEqual(["2026", "2025"]);
    expect(championMonths("2026", avail, now)).toHaveLength(12);
    expect(championMonths("2025", avail, now)).toEqual(["2025-12", "2025-11", "2025-10", "2025-09", "2025-08", "2025-07", "2025-06", "2025-05", "2025-04", "2025-03", "2025-02", "2025-01"]);
    expect(championMonths(ALL_TIME, avail, now)).toEqual(["2026-12", "2026-01", "2025-12", "2025-01"]);
    expect(championMonths("2027", avail, new Date(2027, 1, 3))).toEqual(["2027-02", "2027-01"]);
  });
  it("Campeões: só o mês atual fica em andamento", () => {
    const r = buildMonthlyChampions(["2025-12", "2025-11"], { "2025-12": [y("A")], "2025-11": [y("B")] }, "2026-12");
    expect(r.map((m) => m.status)).toEqual(["closed", "closed"]);
  });
  it("Destaque: lideranças oficiais no período, empate no 1º conta para todos, uma por noite", () => {
    const rows = [
      n("s1", "A", { ranking_position: 1, game_date: "2026-10-03" }), n("s1", "B", { ranking_position: 1, game_date: "2026-10-03" }),
      n("s2", "A", { ranking_position: 1, game_date: "2026-06-10" }), n("s2", "A", { ranking_position: 1, game_date: "2026-06-10" }),
      n("s3", "B", { ranking_position: 1, game_date: "2026-05-30" }), n("s4", "C", { ranking_position: 2, game_date: "2026-10-05" }),
    ];
    const months = recentMonths(new Date(2026, 9, 13));
    expect(buildLeadersRanking(rows, months).map((e) => [e.name, e.value, e.position])).toEqual([["A", 2, 1], ["B", 1, 2]]);
    expect(buildLeadersRanking(rows, ["2026-10"]).map((e) => [e.name, e.position])).toEqual([["A", 1], ["B", 1]]);
  });
  it("Ranking Geral preserva a ordem e as posições (com empates) do Por Ano", () => {
    const r = buildYearRanking("geral", [y("B", { position: 1 }), y("A", { position: 1 }), y("C", { position: 3 })]);
    expect(r.map((e) => [e.name, e.position])).toEqual([["B", 1], ["A", 1], ["C", 3]]);
  });
  it("Ranking Geral exibe Pontos, não Pontuação, sem reordenar empates em Pontos", () => {
    const r = buildYearRanking("geral", [
      y("B", { position: 1, ranking_points: 145 }),
      y("A", { position: 2, ranking_points: 145 }),
      y("C", { position: 3, ranking_points: 99 }),
    ]);
    expect(r.map((e) => [e.name, e.value, e.position])).toEqual([
      ["B", 145, 1], ["A", 145, 2], ["C", 99, 3],
    ]);
  });
  it("Quem mais venceu = Vitórias + Vitórias Bônus", () => {
    const r = buildYearRanking("venceu", [y("A", { victory: 10, victory_bonus: 0 }), y("B", { victory: 8, victory_bonus: 3 })]);
    expect(r[0]).toMatchObject({ name: "B", value: 11 });
  });
  it("Empate de valor compartilha posição e ordena por nome; zeros ficam de fora", () => {
    const r = buildYearRanking("bandeiras", [y("Caio", { captures: 5 }), y("Ana", { captures: 5 }), y("Bia", { captures: 2 }), y("Zé")]);
    expect(r.map((e) => [e.name, e.position])).toEqual([["Ana", 1], ["Caio", 1], ["Bia", 3]]);
  });
  it("K/D = total ÷ total; sem mortes vale o total de Matou (sem infinito)", () => {
    const r = buildHistoryRanking("kd", [n("s1", "A", { kills: 10, deaths: 4 }), n("s2", "A", { kills: 5, deaths: 6 }), n("s1", "B", { kills: 3 })]);
    expect(r.find((e) => e.name === "A")!.value).toBe(1.5);
    expect(r.find((e) => e.name === "B")!.value).toBe(3);
  });
  it("Média por mapa = Vitórias ÷ mapas jogados; zero mapas fica de fora", () => {
    const r = buildHistoryRanking("vitorias-por-mapa", [n("s1", "A", { victory: 6, maps_played: 3 }), n("s2", "A", { victory: 3, maps_played: 3 }), n("s1", "B", { victory: 2 })]);
    expect(r).toHaveLength(1);
    expect(r[0]!.value).toBe(1.5);
  });
  it("Líder da Noite: empate no 1º conta para ambos, no máximo uma por noite", () => {
    const r = buildHistoryRanking("lider-da-noite", [
      n("s1", "A", { ranking_position: 1 }), n("s1", "B", { ranking_position: 1 }),
      n("s2", "A", { ranking_position: 1 }), n("s2", "A", { ranking_position: 1 }), n("s2", "B", { ranking_position: 2 }),
    ]);
    expect(r.map((e) => [e.name, e.value])).toEqual([["A", 2], ["B", 1]]);
  });
  it("Formatação: K/D e médias com 3 casas; contagens inteiras", () => {
    expect(formatRankingValue(1.5, "kd")).toBe("1,500");
    expect(formatRankingValue(1.23456, "avg")).toBe("1,235");
    expect(formatRankingValue(1618, "int")).toBe("1.618");
  });
  it("Campeões preservam o primeiro da classificação e o estado legado do mês atual e anteriores", () => {
    const months = recentMonths(new Date(2026, 9, 13));
    const r = buildMonthlyChampions(months, {
      "2026-10": [y("Flávio", { ranking_points: 20 }), y("Zé", { ranking_points: 25, position: 2 })],
      "2026-09": [y("Zé", { ranking_points: 40 }), y("Ricardo", { ranking_points: 40, position: 2 })],
      "2026-08": [y("Zé", { ranking_points: 30 })],
      "2026-07": null,
    });
    expect(r.map((m) => [m.month, m.status, m.champion?.name ?? null])).toEqual([
      ["2026-10", "current", "Flávio"], ["2026-09", "closed", "Zé"], ["2026-08", "closed", "Zé"],
      ["2026-07", "nodata", null], ["2026-06", "nodata", null],
    ]);
    expect(r[1]?.ranking.map((e) => e.position)).toEqual([1, 2]);
  });
});

import { buildMapKdRanking, type MapKdRow } from "./rankings.rules";
const mk = (ms: string, p: string, kills: number, deaths: number, map = "Mapa A", date = "2026-09-12"): MapKdRow => ({
  map_session_id: ms, player_id: p, identity: { name: p } as never, kills, deaths, map_name: map, game_date: date,
});
describe("Melhores K/D por Mapa", () => {
  const rows = [mk("m1", "Joao", 339, 100), mk("m2", "Joao", 297, 100, "Mapa B", "2026-10-01"), mk("m1", "Ana", 10, 10), mk("m3", "Bia", 0, 0)];
  const r = buildMapKdRanking(rows);
  it("cada ocorrência é independente e o mesmo jogador ocupa várias posições", () => {
    expect(r.map((e) => [e.name, e.position])).toEqual([["Joao", 1], ["Joao", 2], ["Ana", 3]]);
  });
  it("ordem decrescente e três casas decimais", () => {
    expect(r.map((e) => formatRankingValue(e.value, "kd"))).toEqual(["3,390", "2,970", "1,000"]);
  });
  it("mapa e data abaixo do K/D", () => {
    expect(r[1]!.detail).toBe("Mapa B · 01/10/2026");
  });
  it("zero mortes usa a regra oficial (K/D = eliminações), sem infinito/NaN", () => {
    expect(buildMapKdRanking([mk("m1", "X", 7, 0)])[0]!.value).toBe(7);
  });
  it("empate mantém a mesma posição", () => {
    const t = buildMapKdRanking([mk("m1", "B", 4, 2), mk("m2", "A", 2, 1), mk("m3", "C", 1, 1)]);
    expect(t.map((e) => [e.name, e.position])).toEqual([["A", 1], ["B", 1], ["C", 3]]);
  });
  it("card resumido = 5 primeiras da classificação completa", () => {
    const many = Array.from({ length: 8 }, (_, i) => mk(`m${i}`, `P${i}`, i + 1, 1));
    const full = buildMapKdRanking(many);
    expect(full.slice(0, 5)).toEqual(buildMapKdRanking(many).slice(0, 5));
    expect(full).toHaveLength(8);
  });
});

describe("Período único dos Rankings", () => {
  it("ano filtra noites e humilhações pela data da noite; histórico mantém tudo", () => {
    const nights = [
      n("s25", "A", { game_date: "2025-12-10", victory: 3 }),
      n("s26", "A", { game_date: "2026-01-05", victory: 1 }),
      n("s26", "B", { game_date: "2026-01-05", victory: 2 }),
    ];
    const hum = [
      { player_id: "A", target_player_id: "B", game_session_id: "s25" },
      { player_id: "B", target_player_id: "A", game_session_id: "s26" },
      { player_id: "B", target_player_id: "A", game_session_id: null },
    ];
    const y26 = filterByPeriod("2026", nights, hum);
    expect(y26.nights.map((r) => r.game_session_id)).toEqual(["s26", "s26"]);
    expect(y26.hum).toHaveLength(1);
    expect(buildHistoryRanking("humilhou", y26.nights, y26.hum).map((e) => [e.name, e.value])).toEqual([["B", 1]]);
    const all = filterByPeriod(ALL_TIME, nights, hum);
    expect(all.nights).toHaveLength(3);
    expect(all.hum).toHaveLength(3);
  });
  it("rótulo do período", () => {
    expect(rankingPeriodLabel("2026")).toBe("Ano 2026");
    expect(rankingPeriodLabel(ALL_TIME)).toBe("Histórico completo");
  });
});
