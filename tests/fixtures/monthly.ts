import type { MonthlySnapshotControl, MonthlySnapshotSets } from "@/lib/dea/monthly.validation";

const SNAPSHOT = "00000000-0000-4000-8000-0000000000s1".replace("s", "a");
const P1 = "00000000-0000-4000-8000-0000000000p1".replace("p", "b");
const P2 = "00000000-0000-4000-8000-0000000000p2".replace("p", "c");
const M1 = "00000000-0000-4000-8000-0000000000m1".replace("m", "d");
const M2 = "00000000-0000-4000-8000-0000000000m2".replace("m", "e");
export const monthlyIds = { snapshot: SNAPSHOT, p1: P1, p2: P2, m1: M1, m2: M2 };
const scoped = <T extends object>(row: T) => ({ snapshot_id: SNAPSHOT, ...row });
const player = (player_id: string, position: number, nickname: string, ranking_points: number, kills: number, captures: number, capblocks: number, conquests: number, team_kills: number, victory: number) => scoped({
  player_id, position, nickname, name: `${nickname} Nome`, secondary: null, avatar_url: null, since_label: null,
  ranking_points, nights: 2, maps_played: 2, rounds_played: 4, victory, victory_bonus: 0, captures, capblocks, conquests,
  kills, deaths: 10, team_kills, kd: kills / 10, score: victory * 1000 + captures + capblocks,
  period_score: ranking_points * 100000 + victory * 1000 + captures + capblocks, points_avg: ranking_points / 2,
});
const detail = (map_id: string, player_id: string, position: number, name: string, kills: number, deaths: number, captures: number, capblocks: number, team_kills: number, victory: number) => scoped({
  map_id, player_id, position, name: `${name} Nome`, secondary: null, avatar_url: null, since_label: null,
  rounds_played: 2, victory, victory_bonus: 0, captures, capblocks, kills, deaths, team_kills, kd: kills / deaths,
});

const base: MonthlySnapshotSets = {
  header: {
    id: SNAPSHOT, period_month: "2030-09-01", version: 1, stats_version: "DEA-STATS-1.0", period_label: "SETEMBRO 2030",
    total_nights: 2, total_maps: 2, total_rounds: 4, total_players: 2, total_kills: 30,
    total_team_kills: 1, total_captures: 3, total_capblocks: 2, total_conquests: 1,
  },
  sessions: [
    scoped({ game_session_id: "night-a", game_date: "2030-09-05", source_revision: 1, position: 1 }),
    scoped({ game_session_id: "night-b", game_date: "2030-09-12", source_revision: 2, position: 2 }),
  ],
  players: [player(P1, 1, "Alfa", 20, 20, 2, 1, 1, 1, 2), player(P2, 2, "Bravo", 10, 10, 1, 1, 0, 0, 1)],
  teams: [
    scoped({ team: "allies", position: 1, rounds: 4, rounds_won: 3, rounds_lost: 1, rounds_draw: 0, kills: 18, deaths: 12, team_kills: 1, captures: 2, capblocks: 1, conquests: 1 }),
    scoped({ team: "axis", position: 2, rounds: 4, rounds_won: 1, rounds_lost: 3, rounds_draw: 0, kills: 12, deaths: 18, team_kills: 0, captures: 1, capblocks: 1, conquests: 0 }),
  ],
  maps: [
    scoped({ map_id: M1, position: 1, name: "Caen", technical_name: "dod_caen", code: "caen", image_url: null, sessions: 1, rounds: 2, allies_wins: 1, axis_wins: 1, draws: 0 }),
    scoped({ map_id: M2, position: 2, name: "Avalanche", technical_name: "dod_avalanche", code: "avalanche", image_url: null, sessions: 1, rounds: 2, allies_wins: 2, axis_wins: 0, draws: 0 }),
  ],
  occurrences: [scoped({ map_id: M1, map_session_id: "map-night-a", position: 1 }), scoped({ map_id: M2, map_session_id: "map-night-b", position: 1 })],
  mapPlayers: [
    detail(M1, P1, 1, "Alfa", 12, 6, 1, 1, 1, 1), detail(M1, P2, 2, "Bravo", 6, 4, 0, 1, 0, 1),
    detail(M2, P1, 1, "Alfa", 8, 4, 1, 0, 0, 1), detail(M2, P2, 2, "Bravo", 4, 6, 1, 0, 0, 0),
  ],
  evolution: [
    scoped({ position: 1, label: "05/09", player_id: P1, player_name: "Alfa", points: 10 }),
    scoped({ position: 1, label: "05/09", player_id: P2, player_name: "Bravo", points: 5 }),
    scoped({ position: 2, label: "12/09", player_id: P1, player_name: "Alfa", points: 20 }),
    scoped({ position: 2, label: "12/09", player_id: P2, player_name: "Bravo", points: 10 }),
  ],
  trend: [
    scoped({ position: 1, period_key: "2030-09-05", label: "05", sessions: 1, rounds: 2, kills: 18, captures: 1 }),
    scoped({ position: 2, period_key: "2030-09-12", label: "12", sessions: 1, rounds: 2, kills: 12, captures: 2 }),
  ],
  humiliations: [scoped({ victim_player_id: P2, attacker_player_id: P1, victim_name: "Bravo", attacker_name: "Alfa", quantity: 1 })],
  conquerors: [scoped({ position: 1, player_id: P1, nickname: "Alfa", quantity: 1 })],
};

export const validMonthlySets = (): MonthlySnapshotSets => structuredClone(base);
export const validMonthlyControl = (): MonthlySnapshotControl => ({ periodMonth: "2030-09", status: "closed", currentVersion: 1 });
