import { describe, it, expect } from "vitest";
import {
  aggregateEvents,
  aggregateParticipation,
  buildPlayerIndex,
  comparePlayerStats,
  computeKD,
  computeScore,
  countConquerors,
  rankPlayers,
  rankingPoints,
  resolveRoundScope,
  type PlayerStats,
  type StatsEventRow,
  type StatsPlayerRow,
} from "./stats";

const players: StatsPlayerRow[] = [
  { id: "pa", nickname: "A", steam_id: "[U:1:1]" },
  { id: "pb", nickname: "B", steam_id: "[U:1:2]" },
  { id: "pc", nickname: "C", steam_id: "[U:1:3]" },
];
const index = buildPlayerIndex(players);

const scope = resolveRoundScope(
  [{ id: "gs", game_date: "2026-09-08" }],
  [{ id: "ms", game_session_id: "gs", map_id: "map1" }],
  [{ id: "r1", map_session_id: "ms", round_number: 1, winner_team: "allies" }],
);

const roundTeams = new Map([
  [
    "r1",
    new Map<string, string>([
      ["pa", "allies"],
      ["pb", "axis"],
      ["pc", "allies"],
    ]),
  ],
]);

function capture(id: number, nicks: string[]): StatsEventRow {
  return {
    id,
    round_id: "r1",
    event_type: "Capture",
    player_id: null,
    target_player_id: null,
    team: "allies",
    metadata: { capture_players: nicks.map((n) => ({ nickname: n, steam_id: null })) },
  };
}

describe("capturas", () => {
  it("A: capture único credita todos os capture_players", () => {
    const agg = aggregateEvents([capture(1, ["A", "B"])], scope, roundTeams, index);
    expect(agg.get("pa")?.captures).toBe(1);
    expect(agg.get("pb")?.captures).toBe(1);
  });

  it("B: dois captures somam por jogador", () => {
    const agg = aggregateEvents(
      [capture(1, ["A", "B"]), capture(2, ["B", "C"])],
      scope,
      roundTeams,
      index,
    );
    expect(agg.get("pa")?.captures).toBe(1);
    expect(agg.get("pb")?.captures).toBe(2);
    expect(agg.get("pc")?.captures).toBe(1);
  });

  it("C: conquistador vem de map_round_conquerors (último capture)", () => {
    const agg = aggregateEvents([capture(1, ["A"]), capture(2, ["B", "C"])], scope, roundTeams, index);
    const conq = countConquerors(
      [
        { round_id: "r1", player_id: "pb" },
        { round_id: "r1", player_id: "pc" },
      ],
      scope,
    );
    expect(agg.get("pa")?.captures).toBe(1);
    expect(conq.get("pa")).toBeUndefined();
    expect(conq.get("pb")).toBe(1);
    expect(conq.get("pc")).toBe(1);
  });
});

describe("kills", () => {
  const kill = (killer: string, victim: string, team: string): StatsEventRow => ({
    id: 10,
    round_id: "r1",
    event_type: "Kill",
    player_id: killer,
    target_player_id: victim,
    team,
    metadata: { weapon: "garand" },
  });

  it("D: kill adversário", () => {
    const agg = aggregateEvents([kill("pa", "pb", "allies")], scope, roundTeams, index);
    expect(agg.get("pa")?.kills).toBe(1);
    expect(agg.get("pa")?.teamKills).toBe(0);
    expect(agg.get("pb")?.deaths).toBe(1);
  });

  it("E: team kill não conta como kill normal", () => {
    const agg = aggregateEvents([kill("pa", "pc", "allies")], scope, roundTeams, index);
    expect(agg.get("pa")?.teamKills).toBe(1);
    expect(agg.get("pa")?.kills).toBe(0);
    expect(agg.get("pc")?.deaths).toBe(1);
  });

  it("F: suicide não gera estatística", () => {
    const agg = aggregateEvents(
      [
        {
          id: 20,
          round_id: "r1",
          event_type: "Suicide",
          player_id: null,
          target_player_id: "pa",
          team: "allies",
          metadata: { weapon: "grenade", killer: null },
        },
      ],
      scope,
      roundTeams,
      index,
    );
    expect(agg.size).toBe(0);
  });
});

describe("fórmulas", () => {
  it("G: K/D", () => {
    expect(computeKD(10, 5)).toBe(2);
    expect(computeKD(12, 0)).toBe(12);
  });

  it("H: score", () => {
    expect(computeScore({ victories: 3, victoryBonus: 1, captures: 10, capblocks: 4 })).toBe(4014);
  });

  it("I: ranking points", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9].map(rankingPoints)).toEqual([11, 9, 7, 5, 4, 3, 2, 1, 1]);
  });
});

function stub(id: string, score: number, captures: number, kd: number): PlayerStats {
  return {
    player_id: id,
    nickname: id,
    steam_id: null,
    victories: 0,
    victory_bonus: 0,
    captures,
    capblocks: 0,
    conquerors: 0,
    kills: 0,
    deaths: 0,
    team_kills: 0,
    kd,
    maps_played: 0,
    round_participations: 0,
    score,
  };
}

describe("J: desempate", () => {
  it("score, depois capturas, depois K/D", () => {
    expect(comparePlayerStats(stub("a", 2000, 1, 1), stub("b", 1000, 9, 9))).toBeLessThan(0);
    expect(comparePlayerStats(stub("a", 1000, 5, 1), stub("b", 1000, 4, 9))).toBeLessThan(0);
    expect(comparePlayerStats(stub("a", 1000, 4, 2), stub("b", 1000, 4, 1))).toBeLessThan(0);
    expect(comparePlayerStats(stub("a", 1000, 4, 2), stub("b", 1000, 4, 2))).toBe(0);
  });

  it("empate absoluto compartilha posição e pontos", () => {
    const result = rankPlayers([stub("a", 1000, 4, 2), stub("b", 1000, 4, 2), stub("c", 500, 0, 0)]);
    expect(result.entries.map((e) => e.position)).toEqual([1, 1, 3]);
    expect(result.entries.map((e) => e.ranking_points)).toEqual([11, 11, 7]);
    expect(result.unresolvedTies).toEqual([["a", "b"]]);
  });
});

describe("participação", () => {
  it("mapas jogados não duplicam o mesmo mapa", () => {
    const wide = resolveRoundScope(
      [{ id: "gs", game_date: "2026-09-08" }],
      [{ id: "ms", game_session_id: "gs", map_id: "map1" }],
      [
        { id: "r1", map_session_id: "ms", round_number: 1, winner_team: "allies" },
        { id: "r2", map_session_id: "ms", round_number: 2, winner_team: "axis" },
      ],
    );
    const { byPlayer } = aggregateParticipation(
      [
        { round_id: "r1", player_id: "pa", team: "allies", victory: true, victory_bonus: true },
        { round_id: "r2", player_id: "pa", team: "axis", victory: false, victory_bonus: false },
      ],
      wide,
    );
    expect(byPlayer.get("pa")?.participations).toBe(2);
    expect(byPlayer.get("pa")?.mapIds.size).toBe(1);
    expect(byPlayer.get("pa")?.victories).toBe(1);
    expect(byPlayer.get("pa")?.victoryBonus).toBe(1);
  });
});
