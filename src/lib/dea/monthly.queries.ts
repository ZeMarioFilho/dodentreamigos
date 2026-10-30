import type { PeriodData } from "./period.queries";
import type { MapDetailRow } from "./mapdetail.queries";
import { buildHumiliationMatrix } from "./period.rules";
import { orderMonthlyQuery } from "./monthly.pagination";

type Client = any;
export async function monthlyRows(client: Client, table: string, snapshotId: string) {
  const rows: any[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await orderMonthlyQuery(client.from(table).select("*").eq("snapshot_id", snapshotId), table).range(from, from + 999);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if ((data ?? []).length < 1000) return rows;
  }
}
const identity = (r: any) => ({ name: r.name, secondary: r.secondary, avatarUrl: r.avatar_url, since: r.since_label });
export async function readMonthlySnapshot(client: Client, key: string): Promise<PeriodData | null> {
  const { data: control, error } = await client.from("monthly_closures").select("status,current_snapshot_id").eq("period_month", `${key}-01`).maybeSingle();
  if (error) {
    // Estrutura mensal (SQL v6) ainda não aplicada neste ambiente: o período
    // segue no regime dinâmico até a migration ser autorizada e aplicada.
    if (error.code === "PGRST205" || String(error.message).includes("schema cache")) return null;
    throw new Error(error.message);
  }
  if (control?.status !== "closed" || !control.current_snapshot_id) return null;
  const id = control.current_snapshot_id;
  const { data: header, error: headerError } = await client.from("monthly_snapshots").select("*").eq("id", id).single();
  if (headerError) throw new Error(headerError.message);
  const tables = ["players", "teams", "maps", "map_sessions", "evolution", "trend", "humiliations", "conquerors"];
  const [players, teams, maps, occurrences, evolution, trend, humiliations, conquerors] = await Promise.all(tables.map((t) => monthlyRows(client, `monthly_snapshot_${t}`, id)));
  const ordered = (rows: any[]) => rows.sort((a, b) => a.position - b.position);
  const playerRows = ordered(players ?? []).map((r) => ({ ...r, identity: identity(r) }));
  const nameById = new Map<string, string>();
  const pairRows: { player_id: string; target_player_id: string; quantity: number }[] = [];
  for (const r of humiliations ?? []) {
    nameById.set(r.attacker_name, r.attacker_name); nameById.set(r.victim_name, r.victim_name);
    pairRows.push({ player_id: r.attacker_name, target_player_id: r.victim_name, quantity: r.quantity });
  }
  const points = new Map<number, { label: string } & Record<string, number | string>>();
  for (const r of ordered(evolution ?? [])) {
    const row: { label: string } & Record<string, number | string> = points.get(r.position) ?? { label: String(r.label) };
    row[String(r.player_name)] = Number(r.points); points.set(r.position, row);
  }
  return {
    kind: "month", period: { key, label: header.period_label, sessions: header.total_nights },
    officialSnapshotId: id, officialVersion: header.version,
    players: playerRows, teams: ordered(teams ?? []),
    maps: ordered(maps ?? []).map((r) => ({ ...r, map_session_ids: ordered((occurrences ?? []).filter((o) => o.map_id === r.map_id)).map((o) => o.map_session_id) })),
    trend: ordered(trend ?? []).map((r) => ({ ...r, key: r.period_key })),
    pointsSeries: [...points.values()], seriesPlayers: playerRows.map((r) => r.nickname),
    humiliations: buildHumiliationMatrix(pairRows, nameById),
    conquerors: ordered(conquerors ?? []).map((r) => ({ nickname: r.nickname, qty: r.quantity })),
    totals: Object.fromEntries(["nights", "maps", "rounds", "players", "kills", "team_kills", "captures", "capblocks", "conquests"].map((k) => [k, header[`total_${k}`]])) as PeriodData["totals"],
  };
}

export async function readMonthlyMapDetail(client: Client, snapshotId: string, mapId: string): Promise<MapDetailRow[]> {
  return (await monthlyRows(client, "monthly_snapshot_map_players", snapshotId)).filter((r) => r.map_id === mapId).sort((a, b) => a.position - b.position).map((r) => ({ ...r, identity: identity(r) }));
}