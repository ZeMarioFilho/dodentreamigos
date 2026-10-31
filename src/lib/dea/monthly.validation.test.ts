/**
 * DEA — Etapa 2.1 (correção da auditoria, Frente A): testes de ACEITAÇÃO da
 * validação de integridade dos conjuntos relacionais do snapshot mensal.
 *
 * Regras aprovadas: jogadores e equipes são obrigatórios; humilhações e
 * conquistadores podem estar legitimamente vazios; qualquer falha em mês
 * fechado bloqueia o resultado oficial (sem fallback dinâmico).
 */
import { describe, expect, it } from "vitest";
import { validateMonthlySnapshotIntegrity, type MonthlySnapshotSets } from "./monthly.validation";

const header = {
  period_label: "SETEMBRO 2030",
  version: 1,
  total_nights: 2,
  total_maps: 2,
  total_rounds: 4,
  total_players: 2,
  total_kills: 30,
  total_team_kills: 1,
  total_captures: 3,
  total_capblocks: 2,
  total_conquests: 1,
};

const players = [
  { player_id: "p1", position: 1, nickname: "Alfa", kills: 20 },
  { player_id: "p2", position: 2, nickname: "Bravo", kills: 10 },
];

const teams = [
  { team: "allies", position: 1, rounds: 4, rounds_won: 3, rounds_lost: 1, rounds_draw: 0 },
  { team: "axis", position: 2, rounds: 4, rounds_won: 1, rounds_lost: 3, rounds_draw: 0 },
];

const maps = [
  { map_id: "m1", name: "Caen", sessions: 1, rounds: 2, allies_wins: 1, axis_wins: 1, draws: 0 },
  { map_id: "m2", name: "Avalanche", sessions: 1, rounds: 2, allies_wins: 2, axis_wins: 0, draws: 0 },
];

const occurrences = [
  { map_id: "m1", map_session_id: "ms1", position: 1 },
  { map_id: "m2", map_session_id: "ms2", position: 1 },
];

const evolution = [{ position: 1, label: "05/09", player_name: "Alfa", points: 5 }];
const trend = [{ period_key: "2030-09-05", sessions: 1, rounds: 2, kills: 15, captures: 2, position: 1 }];

function validSets(): MonthlySnapshotSets {
  return {
    header: { ...header },
    players: players.map((p) => ({ ...p })),
    teams: teams.map((t) => ({ ...t })),
    maps: maps.map((m) => ({ ...m })),
    occurrences: occurrences.map((o) => ({ ...o })),
    evolution: evolution.map((e) => ({ ...e })),
    trend: trend.map((t) => ({ ...t })),
    humiliations: [],
    conquerors: [],
  };
}

describe("validação de integridade do snapshot mensal", () => {
  it("snapshot íntegro não tem falhas (humilhações e conquistadores vazios são legítimos)", () => {
    expect(validateMonthlySnapshotIntegrity(validSets())).toEqual([]);
  });

  it("jogadores vazios são falha (conjunto obrigatório)", () => {
    const sets = { ...validSets(), players: [] };
    expect(validateMonthlySnapshotIntegrity(sets).join("; ")).toMatch(/jogadores vazio/);
  });

  it("quantidade de jogadores divergente do header é falha", () => {
    const sets = validSets();
    sets.header["total_players"] = 3;
    expect(validateMonthlySnapshotIntegrity(sets).join("; ")).toMatch(/divergem de header/);
  });

  it("posições de jogadores fora da sequência 1..N são falha", () => {
    const sets = validSets();
    sets.players[1]!.position = 7;
    expect(validateMonthlySnapshotIntegrity(sets).join("; ")).toMatch(/posições de jogadores/);
  });

  it("equipes ausentes ou incompletas são falha (conjunto obrigatório)", () => {
    const sets = { ...validSets(), teams: [teams[0]!] };
    expect(validateMonthlySnapshotIntegrity(sets).join("; ")).toMatch(/exatamente allies e axis/);
  });

  it("rounds da equipe inconsistentes com vitórias+derrotas+empates são falha", () => {
    const sets = validSets();
    sets.teams[0]!.rounds = 99;
    expect(validateMonthlySnapshotIntegrity(sets).join("; ")).toMatch(/não batem/);
  });

  it("ocorrência vinculada a mapa inexistente é falha (integridade referencial)", () => {
    const sets = validSets();
    sets.occurrences[0]!.map_id = "mapa-fantasma";
    expect(validateMonthlySnapshotIntegrity(sets).join("; ")).toMatch(/mapa inexistente/);
  });

  it("ocorrências divergentes de header.total_maps são falha", () => {
    const sets = validSets();
    sets.header["total_maps"] = 5;
    expect(validateMonthlySnapshotIntegrity(sets).join("; ")).toMatch(/total_maps/);
  });

  it("evolução vinculada a jogador inexistente é falha", () => {
    const sets = validSets();
    sets.evolution[0]!.player_name = "Fantasma";
    expect(validateMonthlySnapshotIntegrity(sets).join("; ")).toMatch(/jogador inexistente/);
  });

  it("soma de kills dos jogadores divergente do header é falha", () => {
    const sets = validSets();
    sets.header["total_kills"] = 999;
    expect(validateMonthlySnapshotIntegrity(sets).join("; ")).toMatch(/total_kills/);
  });

  it("humilhações presentes com vínculos inválidos são falha", () => {
    const sets = { ...validSets(), humiliations: [{ attacker_name: "Alfa", victim_name: "Alfa", quantity: 1 }] };
    expect(validateMonthlySnapshotIntegrity(sets).join("; ")).toMatch(/autor igual à vítima/);
  });

  it("conquistador inexistente no snapshot é falha", () => {
    const sets = { ...validSets(), conquerors: [{ nickname: "Fantasma", quantity: 2, position: 1 }] };
    expect(validateMonthlySnapshotIntegrity(sets).join("; ")).toMatch(/conquistador inexistente/);
  });

  it("conquistadores e humilhações válidos não geram falhas", () => {
    const sets = {
      ...validSets(),
      humiliations: [{ attacker_name: "Alfa", victim_name: "Bravo", quantity: 2 }],
      conquerors: [{ nickname: "Alfa", quantity: 1, position: 1 }],
    };
    expect(validateMonthlySnapshotIntegrity(sets)).toEqual([]);
  });
});
