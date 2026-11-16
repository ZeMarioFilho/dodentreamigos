import { describe, expect, it } from "vitest";
import { buildSnapshots, summarizeSnapshots, validateTeamSnapshots, type SnapshotInput } from "./snapshots";

function input(teams: string[] = [], winner: "allies" | "axis" | null = null): SnapshotInput {
  return {
    gameSessions: [{ id: "g", game_date: "2026-11-01" }],
    mapSessions: [{ id: "m", game_session_id: "g", map_id: "caen" }],
    rounds: [{ id: "r", map_session_id: "m", round_number: 1, winner_team: winner, allies_tickpoints: 10, axis_tickpoints: 5 }],
    participations: teams.map((team, i) => ({ round_id: "r", player_id: `p${i}`, team: "axis", team_at_end: team })),
    events: [], conquerors: [], players: [],
  };
}

describe("approved team consolidation rules", () => {
  it("R01: normal round keeps both identified teams", () => expect(buildSnapshots(input(["allies", "axis"], "allies")).roundTeam.map((r) => r.team)).toEqual(["allies", "axis"]));
  it("R02: disputed draw keeps two draw rows", () => expect(buildSnapshots(input(["allies", "axis"])).roundTeam.map((r) => r.result)).toEqual(["draw", "draw"]));
  it("R03: only Allies never invents Axis", () => expect(buildSnapshots(input(["allies"])).roundTeam.map((r) => r.team)).toEqual(["allies"]));
  it("R04: only Axis never invents Allies", () => expect(buildSnapshots(input(["axis"])).roundTeam.map((r) => r.team)).toEqual(["axis"]));
  it("R05: empty round without winner is valid and inconclusive", () => {
    const s = buildSnapshots(input()); expect(s.roundPlayer).toEqual([]); expect(s.roundTeam).toEqual([]);
    expect(s.diagnostics.find((d) => d.scope === "round")?.status).toBe("inconclusive");
  });
  for (const team of ["allies", "axis"] as const) it(`R06/R07: ${team} winner without players keeps exactly one zero-player win`, () => {
    const s = buildSnapshots(input([], team)); expect(s.roundTeam.map((r) => ({ team: r.team, players: r.players, result: r.result }))).toEqual([{ team, players: 0, result: "win" }]);
    expect(s.diagnostics.find((d) => d.scope === "map")?.status).toBe("partial");
  });
  it("R08: spectator never falls back to initial Axis", () => {
    const s = buildSnapshots(input(["spectator"])); expect(s.roundPlayer[0]?.team_at_end).toBeNull(); expect(s.roundTeam).toEqual([]);
  });
  it("R09: invalid team does not create a team row", () => expect(buildSnapshots(input(["invalid"])).roundTeam).toEqual([]));
  it("R10: no identifiable team means no map or game teams", () => {
    const s = buildSnapshots(input(["unknown"])); expect(s.mapTeam).toEqual([]); expect(s.gameTeam).toEqual([]);
  });
  it("priority remains team_at_win, then final team, then legacy team", () => {
    const i = input(["axis"]); const p = i.participations[0]; if (!p) throw new Error("fixture");
    p.team_at_win = "allies"; expect(buildSnapshots(i).roundTeam.map((r) => r.team)).toEqual(["allies"]);
    p.team_at_win = null; p.team_at_end = null; expect(buildSnapshots(i).roundTeam.map((r) => r.team)).toEqual(["axis"]);
  });
  it("M01: maps combine rounds with different compositions", () => {
    const i = input(["allies"]); const r = i.rounds[0]; if (!r) throw new Error("fixture");
    i.rounds.push({ ...r, id: "r2", round_number: 2 }); i.participations.push({ round_id: "r2", player_id: "p2", team: "axis", team_at_end: "axis" });
    expect(buildSnapshots(i).mapTeam.map((r) => [r.team, r.rounds])).toEqual([["allies", 1], ["axis", 1]]);
  });
  for (const team of ["allies", "axis"]) it(`M02/M03: all ${team} rounds consolidate only that team`, () => expect(buildSnapshots(input([team])).mapTeam.map((r) => r.team)).toEqual([team]));
  it("M04: valid round plus empty round makes the map partial", () => {
    const i = input(["allies"]); const r = i.rounds[0]; if (!r) throw new Error("fixture"); i.rounds.push({ ...r, id: "empty" });
    const s = buildSnapshots(i); expect(s.mapTeam[0]?.rounds).toBe(1); expect(s.diagnostics.find((d) => d.scope === "map")?.status).toBe("partial");
    expect(summarizeSnapshots(s).consolidation["map"]).toEqual({ complete: 0, partial: 1, inconclusive: 0 });
  });
  it("M05: map without identifiable team is inconclusive", () => expect(buildSnapshots(input()).diagnostics.find((d) => d.scope === "map")?.status).toBe("inconclusive"));
  it("M06: inconsistent player/team count is rejected", () => {
    const s = buildSnapshots(input(["allies"])); const row = s.roundTeam[0]; if (!row) throw new Error("fixture"); row.players = 0;
    expect(() => validateTeamSnapshots(s)).toThrow("incoerentes");
  });
  it("M06b: player contribution missing its team row is rejected", () => {
    const s = buildSnapshots(input(["allies"])); s.roundTeam = []; expect(() => validateTeamSnapshots(s)).toThrow("correspondente");
  });
  it("G01: complete maps produce a complete session", () => expect(buildSnapshots(input(["allies"])).diagnostics.find((d) => d.scope === "game")?.status).toBe("complete"));
  it("G02: inconclusive map preserves valid map totals and makes session partial", () => {
    const i = input(["allies"]); i.mapSessions.push({ id: "empty-map", game_session_id: "g", map_id: "anzio" });
    const s = buildSnapshots(i); expect(s.gameTeam.map((r) => [r.team, r.rounds, r.tick_score])).toEqual([["allies", 1, 10]]);
    expect(s.diagnostics.find((d) => d.scope === "game")?.status).toBe("partial");
    expect(s.diagnostics.find((d) => d.scopeId === "empty-map")?.status).toBe("inconclusive");
  });
  it("G03: session without identifiable teams is inconclusive", () => expect(buildSnapshots(input()).diagnostics.find((d) => d.scope === "game")?.status).toBe("inconclusive"));
  it("G04: forged game totals are rejected", () => {
    const s = buildSnapshots(input(["allies"])); const row = s.gameTeam[0]; if (!row) throw new Error("fixture"); row.tick_score = 999;
    expect(() => validateTeamSnapshots(s)).toThrow("incoerente");
  });
  it("scope mismatches fail rather than silently dropping a round", () => {
    const i = input(); const row = i.rounds[0]; if (!row) throw new Error("fixture"); row.map_session_id = "outside"; expect(() => buildSnapshots(i)).toThrow("escopo");
  });
});