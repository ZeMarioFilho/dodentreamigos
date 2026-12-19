import { describe, it, expect, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import {
  buildMapLeaders,
  buildMapNights,
  buildNightRecords,
  sortMapImages,
  KD_MIN_ROUNDS,
} from "./mapprofile.queries";
import { aggregateMapDetail } from "./mapdetail.queries";

const ms = (date: string, seq = 1) => ({
  sequence_number: seq,
  game_sessions: { game_date: date },
});
const pl = (nick: string) => ({ nickname: nick });

describe("página do mapa", () => {
  it("galeria: só ativas, principal primeiro e depois pela ordem", () => {
    const imgs = sortMapImages([
      { id: "a", image_url: "u/a", sort_order: 2, is_primary: false, is_active: true },
      { id: "b", image_url: "u/b", sort_order: 5, is_primary: true, is_active: true },
      { id: "c", image_url: "u/c", sort_order: 1, is_primary: false, is_active: false },
      { id: "d", image_url: "u/d", sort_order: 1, is_primary: false, is_active: true },
    ]);
    expect(imgs.map((i) => i.id)).toEqual(["b", "d", "a"]);
  });

  it("noites: placar por equipe, mais recente primeiro", () => {
    const n = buildMapNights([
      {
        map_session_id: "s1",
        team: "allies",
        rounds: 4,
        rounds_won: 3,
        map_sessions: ms("2026-01-10"),
      },
      {
        map_session_id: "s1",
        team: "axis",
        rounds: 4,
        rounds_won: 1,
        map_sessions: ms("2026-01-10"),
      },
      {
        map_session_id: "s2",
        team: "axis",
        rounds: 2,
        rounds_won: 2,
        map_sessions: ms("2026-03-01"),
      },
    ]);
    expect(n).toEqual([
      {
        map_session_id: "s2",
        date: "2026-03-01",
        sequence: 1,
        rounds: 2,
        allies_wins: 0,
        axis_wins: 2,
      },
      {
        map_session_id: "s1",
        date: "2026-01-10",
        sequence: 1,
        rounds: 4,
        allies_wins: 3,
        axis_wins: 1,
      },
    ]);
  });

  const row = (s: string, p: string, team: string, kills: number, captures = 0, rounds = 1) => ({
    map_session_id: s,
    player_id: p,
    team,
    kills,
    captures,
    capblocks: 0,
    rounds_played: rounds,
    victory: 0,
    victory_bonus: 0,
    deaths: 1,
    team_kills: 0,
    players: pl(p),
  });

  it("recorde de uma noite usa a linha total e não soma noites diferentes", () => {
    const raw = [
      row("s1", "ana", "total", 30, 2),
      row("s1", "ana", "allies", 30, 2), // ignorada: existe total
      row("s2", "ana", "allies", 20),
      row("s2", "ana", "axis", 15), // sem total: soma as equipes = 35
      row("s2", "bia", "total", 10, 5),
    ];
    const rec = buildNightRecords(
      raw,
      new Map([
        ["s1", "2026-01-10"],
        ["s2", "2026-03-01"],
      ]),
    );
    expect(rec.find((r) => r.key === "kills")).toMatchObject({
      value: 35,
      date: "2026-03-01",
      identity: { name: "ana" },
    });
    expect(rec.find((r) => r.key === "captures")).toMatchObject({
      value: 5,
      identity: { name: "bia" },
    });
    expect(rec.find((r) => r.key === "capblocks")).toBeUndefined();
  });

  it("melhor K/D exige o mínimo de partidas", () => {
    const players = aggregateMapDetail([
      row("s1", "ana", "total", 50, 0, 2),
      row("s1", "bia", "total", 10, 0, KD_MIN_ROUNDS),
    ]);
    const kd = buildMapLeaders(players).find((r) => r.key === "kd");
    expect(kd?.identity.name).toBe("bia");
  });
});
