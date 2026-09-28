import { describe, expect, it } from "vitest";
import { buildMapMatches, type MapMatch, type RawRound, type RawRoundPlayer } from "./mapmatches";
import { outcomeLabel } from "@/components/stats/MapMatches";
import { readFileSync } from "node:fs";

const id = (n: string) => ({ name: n, secondary: null, avatarUrl: null, since: null }) as any;
const R = (id: string, n: number, w: string | null, status = "completed"): RawRound => ({
  id, round_number: n, started_at: null, ended_at: null, status, winner_team: w,
});
const P = (round_id: string, player_id: string, o: Partial<RawRoundPlayer>): RawRoundPlayer => ({ round_id, player_id, identity: id(player_id), ...o });

describe("Partidas do mapa", () => {
  it("1. ordem física por round_number", () => {
    const m = buildMapMatches([R("c", 3, "axis"), R("a", 1, "allies"), R("b", 2, "axis")], []);
    expect(m.map((x) => x.round_id)).toEqual(["a", "b", "c"]);
    expect(m.map((x) => x.number)).toEqual([1, 2, 3]);
  });
  it("2. composição pela equipe histórica", () => {
    const [m] = buildMapMatches([R("r", 1, "allies")], [
      P("r", "elton", { team_at_win: "allies" }), P("r", "ramb", { team_at_win: "axis" }),
    ]) as [MapMatch];
    expect(m.allies.map((p) => p.player_id)).toEqual(["elton"]);
    expect(m.axis.map((p) => p.player_id)).toEqual(["ramb"]);
  });
  it("3. spectator no round_win não aparece (caso GhostMX)", () => {
    const [m] = buildMapMatches([R("r", 1, "allies")], [P("r", "ghost", { team_at_win: "spectator", team_at_end: null })]) as [MapMatch, MapMatch];
    expect(m.allies).toHaveLength(0);
    expect(m.axis).toHaveLength(0);
  });
  it("4. troca após round_win não altera composição (team_at_win prevalece)", () => {
    const [m] = buildMapMatches([R("r", 1, "axis")], [P("r", "x", { team_at_win: "axis", team_at_end: "allies" })]) as [MapMatch, MapMatch];
    expect(m.axis.map((p) => p.player_id)).toEqual(["x"]);
    expect(m.allies).toHaveLength(0);
  });
  it("5. no máximo um vencedor", () => {
    const [m] = buildMapMatches([R("r", 1, "allies")], []) as [MapMatch, MapMatch];
    expect(m.outcome).toEqual({ kind: "win", team: "allies", bonus: false });
  });
  it("6. Vitória Bônus só com victory_bonus histórico", () => {
    const players = [P("r", "a", { team_at_win: "allies", victory_bonus: 1 }), P("s", "b", { team_at_win: "allies", victory_bonus: 0 })];
    const [a, b] = buildMapMatches([R("r", 1, "allies"), R("s", 2, "allies")], players) as [MapMatch, MapMatch];
    expect(outcomeLabel(a)).toBe("🏆 Vitória Bônus — Aliados");
    expect(outcomeLabel(b)).toBe("★ Vitória — Aliados");
  });
  it("7. nenhum placar exibido", () => {
    const src = readFileSync("src/components/stats/MapMatches.tsx", "utf8");
    expect(src).not.toMatch(/kills|×|\d+\s*x\s*\d+/i);
  });
  it("8. tempo esgotado sem vencedor", () => {
    const [m] = buildMapMatches([R("r", 1, null, "time_limit")], []) as [MapMatch, MapMatch];
    expect(outcomeLabel(m)).toBe("⏱ Tempo esgotado");
  });
  it("9. limitado à sessão de mapa selecionada (rounds de outra sessão não entram)", () => {
    const [m] = buildMapMatches([R("r", 1, "axis")], [P("outro", "z", { team_at_win: "axis" })]) as [MapMatch, MapMatch];
    expect(m.axis).toHaveLength(0);
  });
  it("10. tabela do mapa inalterada (mesma consulta de snapshots)", () => {
    const src = readFileSync("src/components/stats/MapDetailPanel.tsx", "utf8");
    expect(src).toContain("fetchMapDetail(mapSessionIds)");
  });
});
