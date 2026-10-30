/** Unique keys from the reviewed v6 schema. Unknown tables fail closed. */
const KEYS: Record<string, readonly string[]> = {
  daily_humiliation_manifests: ["game_session_id"],
  daily_humiliation_pairs: ["game_session_id", "player_id", "target_player_id"],
  monthly_snapshot_sessions: ["game_session_id"],
  monthly_snapshot_players: ["player_id"],
  monthly_snapshot_teams: ["team"],
  monthly_snapshot_maps: ["map_id"],
  monthly_snapshot_map_sessions: ["map_session_id"],
  monthly_snapshot_map_players: ["map_id", "player_id"],
  monthly_snapshot_evolution: ["position", "player_id"],
  monthly_snapshot_trend: ["position"],
  monthly_snapshot_humiliations: ["victim_player_id", "attacker_player_id"],
  monthly_snapshot_conquerors: ["position"],
};
const ID_TABLES = new Set(["map_sessions", "rounds", "game_session_closures", "dea_night_operations", "round_player_stats", "round_team_stats", "map_session_player_stats", "map_session_team_stats", "game_session_player_stats", "game_session_team_stats"]);

export function monthlyOrderKeys(table: string, scope?: string): string[] {
  const keys = KEYS[table] ?? (ID_TABLES.has(table) ? ["id"] : undefined);
  if (!keys) throw new Error(`Missing reviewed pagination key: ${table}`);
  return [...new Set([...(scope ? [scope] : []), ...keys])];
}

export function orderMonthlyQuery<T extends { order(column: string): T }>(query: T, table: string, scope?: string): T {
  return monthlyOrderKeys(table, scope).reduce((q, key) => q.order(key), query);
}