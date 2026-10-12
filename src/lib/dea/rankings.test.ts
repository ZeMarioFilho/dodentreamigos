import { describe, expect, it } from "vitest";
import { buildHistoryRanking, buildYearRanking, formatRankingValue, RANKINGS, type NightRow, type YearRow } from "./rankings.rules";

const id = (name: string) => ({ name, secondary: null, avatarUrl: null, since: null });
const y = (p: string, o: Partial<YearRow> = {}): YearRow => ({
  player_id: p, nickname: p, identity: id(p), period_score: 0, ranking_points: 0, captures: 0, capblocks: 0, kills: 0, deaths: 0,
  team_kills: 0, victory: 0, victory_bonus: 0, conquests: 0, ...o,
});
const n = (s: string, p: string, o: Partial<NightRow> = {}): NightRow => ({
  game_session_id: s, player_id: p, identity: id(p), kills: 0, deaths: 0, victory: 0, maps_played: 0, ranking_position: null, ...o,
});

describe("Rankings", () => {
  it("11 rankings com períodos do plano", () => {
    expect(RANKINGS).toHaveLength(11);
    expect(RANKINGS.filter((r) => r.scope === "history").map((r) => r.slug)).toEqual(["kd", "vitorias-por-mapa", "lider-da-noite"]);
  });
  it("Ranking Geral preserva a ordem do Por Ano com posições sequenciais", () => {
    const r = buildYearRanking("geral", [y("B", { period_score: 5 }), y("A", { period_score: 5 })]);
    expect(r.map((e) => [e.name, e.position])).toEqual([["B", 1], ["A", 2]]);
  });
  it("Ranking Geral exibe Pontos, não Pontuação, sem reordenar empates em Pontos", () => {
    const r = buildYearRanking("geral", [
      y("B", { period_score: 14857618, ranking_points: 145 }),
      y("A", { period_score: 14500100, ranking_points: 145 }),
      y("C", { period_score: 10166421, ranking_points: 99 }),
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
  it("Formatação: K/D 3 casas, média 2 casas", () => {
    expect(formatRankingValue(1.5, "kd")).toBe("1,500");
    expect(formatRankingValue(1.5, "avg")).toBe("1,50");
  });
});
