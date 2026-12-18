import { describe, expect, it } from "vitest";
import {
  buildHumiliationMatrix,
  cumulativePoints,
  dailyScore,
  heatIntensity,
  periodKd,
  compareOfficialRanking,
  rankOfficial,
  pointsPerNight,
  yearAxis,
} from "./period.rules";

describe("Sprint 2 — regras de apresentação", () => {
  it("Pontuação diária = ((V + VB) × 1000) + Bandeiras + Bloqueios", () => {
    expect(dailyScore({ victory: 26, victory_bonus: 3, captures: 111, capblocks: 11 })).toBe(29122);
  });
  it("Mês/Ano compara critério a critério: muitas vitórias nunca superam 1 Ponto", () => {
    const zero = { victory: 0, victory_bonus: 0, captures: 0, capblocks: 0, kills: 0, kd: 0 };
    const a = { ...zero, nickname: "A", ranking_points: 100, victory: 100 };
    const b = { ...zero, nickname: "B", ranking_points: 99, victory: 250, captures: 5000 };
    expect(rankOfficial([b, a]).map((r) => r.nickname)).toEqual(["A", "B"]);
  });
  it("Desempate: Pontos → V+VB → Bandeiras+Bloqueios → Matou → K/D", () => {
    const base = { ranking_points: 10, victory: 5, victory_bonus: 1, captures: 3, capblocks: 2, kills: 20, kd: 1.5 };
    expect(compareOfficialRanking(base, { ...base, victory: 4, victory_bonus: 2 })).toBe(0);
    expect(compareOfficialRanking(base, { ...base, victory_bonus: 0 })).toBeLessThan(0);
    expect(compareOfficialRanking(base, { ...base, captures: 1, capblocks: 3 })).toBeLessThan(0);
    expect(compareOfficialRanking(base, { ...base, kills: 19 })).toBeLessThan(0);
    expect(compareOfficialRanking(base, { ...base, kd: 1.4 })).toBeLessThan(0);
  });
  it("Empate nos cinco critérios divide a posição (1, 1, 3), sem desempate por nome", () => {
    const row = { ranking_points: 10, victory: 5, victory_bonus: 1, captures: 3, capblocks: 2, kills: 20, kd: 1.5 };
    const ranked = rankOfficial([
      { ...row, nickname: "Zulu" },
      { ...row, nickname: "Alfa" },
      { ...row, nickname: "Mike", ranking_points: 9 },
    ]);
    expect(ranked.map((r) => [r.nickname, r.position])).toEqual([["Alfa", 1], ["Zulu", 1], ["Mike", 3]]);
  });
  it("K/D do período é total/total, não média", () => {
    expect(periodKd(300, 200)).toBe(1.5);
    expect(periodKd(10, 0)).toBe(10);
  });
  it("Média de Pontos por Noite", () => {
    expect(pointsPerNight(22, 4)).toBe(5.5);
    expect(pointsPerNight(0, 0)).toBe(0);
  });
  it("Evolução anual tem JAN..DEZ e não cresce em meses sem noites", () => {
    const axis = yearAxis("2026");
    expect(axis.map((a) => a.label)).toEqual(["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"]);
    const s = cumulativePoints(axis, [
      { key: "2026-02", player: "A", points: 11 },
      { key: "2026-05", player: "A", points: 9 },
      { key: "2026-05", player: "B", points: 7 },
    ], ["A", "B"]);
    expect(s[0]).toMatchObject({ A: 0, B: 0 });
    expect(s[2]).toMatchObject({ A: 11, B: 0 });
    expect(s[4]).toMatchObject({ A: 20, B: 7 });
    expect(s[11]).toMatchObject({ A: 20, B: 7 });
  });
  it("Matriz de humilhações: linhas = vítima, colunas = autor, totais", () => {
    const names = new Map([["1", "Ana"], ["2", "Bia"], ["3", "Caio"]]);
    const m = buildHumiliationMatrix([
      { player_id: "1", target_player_id: "2" },
      { player_id: "1", target_player_id: "2" },
      { player_id: "3", target_player_id: "1" },
      { player_id: "2", target_player_id: "2" },
      { player_id: null, target_player_id: "1" },
    ], names);
    expect(m.matrix["Bia"]!["Ana"]).toBe(2);
    expect(m.victims).toEqual(["Bia", "Ana"]);
    expect(m.attackers).toEqual(["Ana", "Caio"]);
    expect(m.totalsByVictim["Bia"]).toBe(2);
    expect(m.total).toBe(3);
  });
  it("Heatmap: intensidade relativa à coluna; zero fica neutro", () => {
    expect(heatIntensity([0, 5, 10], 10)).toBe(1);
    expect(heatIntensity([0, 5, 10], 5)).toBe(0.5);
    expect(heatIntensity([0, 5, 10], 0)).toBeNull();
    expect(heatIntensity([3, 3], 3)).toBe(0.6);
  });
});
