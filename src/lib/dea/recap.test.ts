import { describe, expect, it } from "vitest";
import { buildRecapFacts, buildRecapPrompt, type RecapInput, type RecapPlayer } from "./recap";

function player(nickname: string, over: Partial<RecapPlayer> = {}): RecapPlayer {
  return {
    nickname,
    ranking_position: null,
    ranking_points: null,
    score: 0,
    victory: 0,
    victory_bonus: 0,
    captures: 0,
    capblocks: 0,
    conquests: 0,
    kills: 0,
    deaths: 0,
    team_kills: 0,
    kd: 0,
    rounds_played: 0,
    maps_played: 0,
    ...over,
  };
}

function input(over: Partial<RecapInput> = {}): RecapInput {
  return {
    game_date: "2026-09-08",
    players: [
      player("DELTA", { ranking_position: 1, score: 7022, kills: 41, deaths: 38, kd: 1.08, captures: 17, capblocks: 5, victory: 6, conquests: 3 }),
      player("Rambroba", { ranking_position: 2, score: 5010, kills: 30, deaths: 42, kd: 0.71, captures: 10, capblocks: 1, victory: 4 }),
    ],
    teams: [
      { team: "allies", rounds: 12, rounds_won: 6, rounds_lost: 5, rounds_draw: 1 },
      { team: "axis", rounds: 12, rounds_won: 5, rounds_lost: 6, rounds_draw: 1 },
    ],
    maps: [
      { name: "Obacht", sequence: 1, rounds: 3, allies_wins: 2, axis_wins: 1, draws: 0 },
      { name: "Crash Se", sequence: 2, rounds: 4, allies_wins: 2, axis_wins: 2, draws: 0 },
    ],
    humiliations: [],
    dominations: [],
    ...over,
  };
}

describe("resenha — fatos da noite", () => {
  it("usa o ranking oficial na ordem calculada pelo sistema", () => {
    const facts = buildRecapFacts(input());
    expect(facts.ranking.map((p) => p.nickname)).toEqual(["DELTA", "Rambroba"]);
    expect(facts.totals.players).toBe(2);
    expect(facts.totals.rounds).toBe(7);
    expect(facts.totals.kills).toBe(71);
  });

  it("não cria dominação a partir de K/D, kills ou pontuação", () => {
    const facts = buildRecapFacts(input());
    expect(facts.dominations).toEqual([]);
    expect(facts.hasDominations).toBe(false);
    expect(buildRecapPrompt(facts)).toContain("DOMINAÇÕES OFICIALMENTE REGISTRADAS: nenhuma.");
  });

  it("usa somente as dominações oficialmente registradas", () => {
    const facts = buildRecapFacts(
      input({ dominations: [{ attacker: "DELTA", victim: "Rambroba", count: 3, maps: ["Obacht"] }] }),
    );
    expect(facts.hasDominations).toBe(true);
    expect(facts.dominations).toHaveLength(1);
    expect(buildRecapPrompt(facts)).toContain("DELTA dominou Rambroba 3x");
  });

  it("descarta dominações sem ocorrência", () => {
    const facts = buildRecapFacts(
      input({ dominations: [{ attacker: "DELTA", victim: "Rambroba", count: 0, maps: [] }] }),
    );
    expect(facts.hasDominations).toBe(false);
  });

  it("noite sem humilhações não gera seção de humilhações", () => {
    const facts = buildRecapFacts(input());
    expect(facts.hasHumiliations).toBe(false);
    expect(buildRecapPrompt(facts)).toContain("HUMILHAÇÕES REGISTRADAS: nenhuma.");
  });

  it("noite com uma humilhação mantém arma e mapa reais", () => {
    const facts = buildRecapFacts(
      input({ humiliations: [{ attacker: "DELTA", victim: "Rambroba", weapon: "shovel", map: "Obacht" }] }),
    );
    expect(facts.humiliations).toHaveLength(1);
    expect(buildRecapPrompt(facts)).toContain("DELTA matou Rambroba com shovel no mapa Obacht");
  });

  it("noite com várias humilhações lista cada ocorrência", () => {
    const facts = buildRecapFacts(
      input({
        humiliations: [
          { attacker: "DELTA", victim: "Rambroba", weapon: "knife", map: "Obacht" },
          { attacker: "Rambroba", victim: "DELTA", weapon: "punch", map: null },
        ],
      }),
    );
    expect(facts.humiliations).toHaveLength(2);
    const prompt = buildRecapPrompt(facts);
    expect(prompt).toContain("Rambroba matou DELTA com punch");
    expect(prompt).not.toContain("no mapa null");
  });

  it("destaques usam apenas números existentes e ignoram zeros", () => {
    const facts = buildRecapFacts(input());
    const categories = facts.highlights.map((h) => h.category);
    expect(categories).toContain("pontuacao");
    expect(categories).not.toContain("team_kills");
    expect(facts.highlights.find((h) => h.category === "bandeiras")).toMatchObject({
      nickname: "DELTA",
      value: 17,
    });
  });

  it("ausência de dados não causa erro", () => {
    const facts = buildRecapFacts({
      game_date: "2026-01-01",
      players: [],
      teams: [],
      maps: [],
      humiliations: [],
      dominations: [],
    });
    expect(facts.totals.rounds).toBe(0);
    expect(facts.highlights).toEqual([]);
    expect(() => buildRecapPrompt(facts)).not.toThrow();
  });

  it("não inventa estatísticas: o prompt repete os números recebidos", () => {
    const prompt = buildRecapPrompt(buildRecapFacts(input()));
    expect(prompt).toContain("7022 pontos de score");
    expect(prompt).toContain("2 mapas, 7 partidas");
  });
});

import { resolveWeaponName } from "./recap";
describe("resolveWeaponName", () => {
  it("usa Nome DEA da arma ativa", () => {
    expect(resolveWeaponName("punch", [{ dod_name: "punch", dea_name: "Soquinho", is_active: true }])).toBe("Soquinho");
  });
  it("mantém nome técnico sem cadastro", () => {
    expect(resolveWeaponName("punch", [])).toBe("punch");
  });
  it("mantém nome técnico se inativa", () => {
    expect(resolveWeaponName("punch", [{ dod_name: "punch", dea_name: "Soquinho", is_active: false }])).toBe("punch");
  });
});
