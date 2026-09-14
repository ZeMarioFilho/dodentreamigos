import { describe, expect, it } from "vitest";
import {
  STATS_VERSION,
  aggregateGamePlayerStats,
  aggregateMapPlayerStats,
  applyDailyRanking,
  buildSnapshots,
  summarizeSnapshots,
  type SnapshotInput,
} from "./snapshots";

// ---------------------------------------------------------------------------
// Cenário base: 1 day session, 1 mapa, 2 rounds, 3 jogadores.
// ---------------------------------------------------------------------------

const P1 = "11111111-1111-1111-1111-111111111111";
const P2 = "22222222-2222-2222-2222-222222222222";
const P3 = "33333333-3333-3333-3333-333333333333";

function baseInput(): SnapshotInput {
  return {
    gameSessions: [{ id: "gs1", game_date: "2026-01-01" }],
    mapSessions: [{ id: "ms1", game_session_id: "gs1", map_id: "map1" }],
    rounds: [
      {
        id: "r1",
        map_session_id: "ms1",
        round_number: 1,
        winner_team: "allies",
        allies_tickpoints: 30,
        axis_tickpoints: 10,
      },
      {
        id: "r2",
        map_session_id: "ms1",
        round_number: 2,
        winner_team: null, // encerrado por tempo → draw
        allies_tickpoints: 5,
        axis_tickpoints: 7,
      },
    ],
    participations: [
      { round_id: "r1", player_id: P1, team: "allies", team_at_end: "allies", participated: true },
      { round_id: "r1", player_id: P2, team: "axis", team_at_end: "axis", participated: true },
      { round_id: "r1", player_id: P3, team: "axis", team_at_end: "axis", participated: true },
      { round_id: "r2", player_id: P1, team: "allies", team_at_end: "allies", participated: true },
      { round_id: "r2", player_id: P2, team: "axis", team_at_end: "axis", participated: true },
      { round_id: "r2", player_id: P3, team: "axis", team_at_end: "axis", participated: false },
    ],
    events: [
      // r1: P1 mata P2 (adversário); P2 mata P3 (mesmo Army → team kill)
      { id: 1, round_id: "r1", event_type: "Kill", player_id: P1, target_player_id: P2, team: "allies", metadata: { weapon: "thompson" } },
      { id: 2, round_id: "r1", event_type: "Kill", player_id: P2, target_player_id: P3, team: "axis", metadata: { weapon: "k98" } },
      // Suicide não credita nada
      { id: 3, round_id: "r1", event_type: "Suicide", player_id: P3, target_player_id: null, team: "axis", metadata: {} },
      // Capture com dois jogadores
      {
        id: 4,
        round_id: "r1",
        event_type: "Capture",
        player_id: null,
        target_player_id: null,
        team: null,
        metadata: { capture_players: [{ nickname: "um", steam_id: "S1" }, { nickname: "dois", steam_id: "S2" }] },
      },
      { id: 5, round_id: "r1", event_type: "Capblock", player_id: P2, target_player_id: null, team: "axis", metadata: {} },
      // r2
      { id: 6, round_id: "r2", event_type: "Kill", player_id: P1, target_player_id: P2, team: "allies", metadata: {} },
    ],
    conquerors: [{ round_id: "r1", player_id: P1 }],
    players: [
      { id: P1, nickname: "um", steam_id: "S1" },
      { id: P2, nickname: "dois", steam_id: "S2" },
      { id: P3, nickname: "tres", steam_id: "S3" },
    ],
  };
}

describe("snapshot engine — nível ROUND", () => {
  it("A) cria linha apenas para quem participou", () => {
    const s = buildSnapshots(baseInput());
    expect(s.roundPlayer.filter((r) => r.round_id === "r1")).toHaveLength(3);
    expect(s.roundPlayer.filter((r) => r.round_id === "r2")).toHaveLength(2);
    expect(s.roundPlayer.some((r) => r.round_id === "r2" && r.player_id === P3)).toBe(false);
  });

  it("B) resultado win/loss pelo round_win e draw por tempo", () => {
    const s = buildSnapshots(baseInput());
    const r1p1 = s.roundPlayer.find((r) => r.round_id === "r1" && r.player_id === P1)!;
    const r1p2 = s.roundPlayer.find((r) => r.round_id === "r1" && r.player_id === P2)!;
    const r2p1 = s.roundPlayer.find((r) => r.round_id === "r2" && r.player_id === P1)!;
    expect(r1p1.result).toBe("win");
    expect(r1p2.result).toBe("loss");
    expect(r2p1.result).toBe("draw");
    expect(r2p1.victory).toBe(0);
    expect(r2p1.victory_bonus).toBe(0);
  });

  it("C) vitória bônus quando vencedores < perdedores", () => {
    const s = buildSnapshots(baseInput());
    const r1p1 = s.roundPlayer.find((r) => r.round_id === "r1" && r.player_id === P1)!;
    expect(r1p1.victory).toBe(1);
    expect(r1p1.victory_bonus).toBe(1); // 1 vencedor x 2 perdedores
  });

  it("C2) sem bônus quando vencedores >= perdedores", () => {
    const input = baseInput();
    input.participations = input.participations.map((p) =>
      p.round_id === "r1" && p.player_id === P3 ? { ...p, team: "allies", team_at_end: "allies" } : p,
    );
    const s = buildSnapshots(input);
    const r1p1 = s.roundPlayer.find((r) => r.round_id === "r1" && r.player_id === P1)!;
    expect(r1p1.victory).toBe(1);
    expect(r1p1.victory_bonus).toBe(0);
  });

  it("D) team kill não vira kill, mas conta morte da vítima", () => {
    const s = buildSnapshots(baseInput());
    const p2 = s.roundPlayer.find((r) => r.round_id === "r1" && r.player_id === P2)!;
    const p3 = s.roundPlayer.find((r) => r.round_id === "r1" && r.player_id === P3)!;
    expect(p2.team_kills).toBe(1);
    expect(p2.kills).toBe(0);
    expect(p3.deaths).toBe(1);
  });

  it("E) suicide não altera nada", () => {
    const s = buildSnapshots(baseInput());
    const p3 = s.roundPlayer.find((r) => r.round_id === "r1" && r.player_id === P3)!;
    expect(p3.kills).toBe(0);
    expect(p3.team_kills).toBe(0);
    expect(p3.deaths).toBe(1); // apenas o team kill sofrido
  });

  it("F) capture credita todos os capture_players; capblock e conquest", () => {
    const s = buildSnapshots(baseInput());
    const p1 = s.roundPlayer.find((r) => r.round_id === "r1" && r.player_id === P1)!;
    const p2 = s.roundPlayer.find((r) => r.round_id === "r1" && r.player_id === P2)!;
    expect(p1.captures).toBe(1);
    expect(p2.captures).toBe(1);
    expect(p2.capblocks).toBe(1);
    expect(p1.conquests).toBe(1);
    expect(p2.conquests).toBe(0);
  });

  it("G) tick score integral do Army, sem divisão", () => {
    const s = buildSnapshots(baseInput());
    const p2 = s.roundPlayer.find((r) => r.round_id === "r1" && r.player_id === P2)!;
    const p3 = s.roundPlayer.find((r) => r.round_id === "r1" && r.player_id === P3)!;
    expect(p2.tick_score).toBe(10);
    expect(p3.tick_score).toBe(10);
    const teams = s.roundTeam.filter((t) => t.round_id === "r1");
    expect(teams.find((t) => t.team === "allies")!.tick_score).toBe(30);
    expect(teams.find((t) => t.team === "allies")!.result).toBe("win");
    expect(teams.find((t) => t.team === "axis")!.result).toBe("loss");
  });

  it("H) score = (vitória + bônus) * 1000 + capturas + bloqueios", () => {
    const s = buildSnapshots(baseInput());
    const p1 = s.roundPlayer.find((r) => r.round_id === "r1" && r.player_id === P1)!;
    expect(p1.score).toBe(2001);
    const p2 = s.roundPlayer.find((r) => r.round_id === "r1" && r.player_id === P2)!;
    expect(p2.score).toBe(2);
  });
});

describe("snapshot engine — agregações", () => {
  it("I) K/D do mapa é recalculado por totais, nunca média", () => {
    const s = buildSnapshots(baseInput());
    const total = s.mapPlayer.find((m) => m.player_id === P1 && m.team === "total")!;
    expect(total.kills).toBe(2);
    expect(total.deaths).toBe(0);
    expect(total.kd).toBe(2); // deaths = 0 → kills
    const p2total = s.mapPlayer.find((m) => m.player_id === P2 && m.team === "total")!;
    expect(p2total.kills).toBe(0);
    expect(p2total.deaths).toBe(2);
    expect(p2total.kd).toBe(0);
  });

  it("J) linhas por Army e total no mapa e na day session", () => {
    const s = buildSnapshots(baseInput());
    const p1Scopes = s.mapPlayer.filter((m) => m.player_id === P1).map((m) => m.team).sort();
    expect(p1Scopes).toEqual(["allies", "total"]);
    const gsP1 = s.gamePlayer.find((g) => g.player_id === P1 && g.team === "total")!;
    expect(gsP1.rounds_played).toBe(2);
    expect(gsP1.rounds_won).toBe(1);
    expect(gsP1.rounds_draw).toBe(1);
    expect(gsP1.maps_played).toBe(1);
  });

  it("K) ranking diário com pontos oficiais e empate real compartilhado", () => {
    const s = buildSnapshots(baseInput());
    const totals = s.gamePlayer.filter((g) => g.team === "total");
    const p1 = totals.find((g) => g.player_id === P1)!;
    expect(p1.ranking_position).toBe(1);
    expect(p1.ranking_points).toBe(11);

    const tie = applyDailyRanking([
      { ...p1, player_id: "a", score: 10, captures: 1, kd: 1 },
      { ...p1, player_id: "b", score: 10, captures: 1, kd: 1 },
      { ...p1, player_id: "c", score: 5, captures: 0, kd: 0 },
    ]);
    expect(tie.find((t) => t.player_id === "a")!.ranking_points).toBe(11);
    expect(tie.find((t) => t.player_id === "b")!.ranking_points).toBe(11);
    expect(tie.find((t) => t.player_id === "c")!.ranking_position).toBe(3);
    expect(tie.find((t) => t.player_id === "c")!.ranking_points).toBe(7);
  });

  it("L) day session team stats consolidam os mapas", () => {
    const s = buildSnapshots(baseInput());
    const allies = s.gameTeam.find((t) => t.team === "allies")!;
    const axis = s.gameTeam.find((t) => t.team === "axis")!;
    expect(allies.rounds).toBe(2);
    expect(allies.rounds_won).toBe(1);
    expect(allies.rounds_draw).toBe(1);
    expect(allies.tick_score).toBe(35);
    expect(axis.tick_score).toBe(17);
    expect(axis.team_kills).toBe(1);
  });

  it("M) idempotência: duas execuções produzem o mesmo resultado", () => {
    const a = buildSnapshots(baseInput());
    const b = buildSnapshots(baseInput());
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(summarizeSnapshots(a)).toEqual(summarizeSnapshots(b));
  });

  it("N) versão centralizada aplicada em todas as linhas", () => {
    const s = buildSnapshots(baseInput());
    const all = [...s.roundPlayer, ...s.roundTeam, ...s.mapPlayer, ...s.mapTeam, ...s.gamePlayer, ...s.gameTeam];
    expect(all.every((r) => r.stats_version === STATS_VERSION)).toBe(true);
  });

  it("O) agregações auxiliares batem com o motor completo", () => {
    const s = buildSnapshots(baseInput());
    expect(aggregateMapPlayerStats(s.roundPlayer)).toEqual(s.mapPlayer);
    const game = applyDailyRanking(aggregateGamePlayerStats(s.roundPlayer));
    expect(game).toEqual(s.gamePlayer);
  });
});
