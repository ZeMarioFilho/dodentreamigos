/**
 * DEA — Leitura do snapshot mensal oficial (SQL v6) com política explícita de
 * implantação (correção da auditoria da Etapa 2.1, Frente A).
 *
 * Decisão de fonte (nunca inferida de erros de leitura):
 * - legacy-pre-v6: estrutura ausente/controle ilegível ⇒ provisório ("legacy").
 * - v6-required: qualquer falha do controle ⇒ erro explícito; controle ausente
 *   (no-control) ⇒ erro explícito (estado desconhecido); open/reopened ⇒
 *   provisório; closed exige ponteiro + header + conteúdo íntegro — qualquer
 *   falha bloqueia a leitura e NUNCA autoriza cálculo dinâmico.
 */
import type { PeriodData } from "./period.queries";
import type { MapDetailRow } from "./mapdetail.queries";
import { buildHumiliationMatrix, findAbsoluteTies } from "./period.rules";
import { orderMonthlyQuery } from "./monthly.pagination";
import { validateMonthlySnapshotIntegrity } from "./monthly.validation";
import type { MonthlyDeploymentMode } from "./monthly.deployment.server";

type Client = any;

export type MonthlyProvisionalReason = "legacy" | "open" | "reopened";

export type MonthlyRead =
  | { source: { type: "official"; snapshotId: string; version: number }; data: Omit<PeriodData, "source"> }
  | { source: { type: "provisional"; reason: MonthlyProvisionalReason } };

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

export async function readMonthlySnapshot(client: Client, key: string, mode: MonthlyDeploymentMode): Promise<MonthlyRead> {
  const provisional = (reason: MonthlyProvisionalReason): MonthlyRead => ({ source: { type: "provisional", reason } });

  const { data: control, error } = await client
    .from("monthly_closures")
    .select("status,current_snapshot_id")
    .eq("period_month", `${key}-01`)
    .maybeSingle();
  if (error) {
    const schemaMissing = error.code === "PGRST205" || String(error.message).includes("schema cache");
    // O erro de leitura NUNCA determina o modo de implantação: somente um
    // ambiente explicitamente configurado como legacy-pre-v6 pode tratar a
    // estrutura ausente como regime provisório.
    if (mode === "legacy-pre-v6" && schemaMissing) return provisional("legacy");
    throw new Error(`Falha ao ler o controle mensal de ${key}: ${error.message}`);
  }
  if (!control) {
    if (mode === "legacy-pre-v6") return provisional("legacy");
    // no-control: estado desconhecido. Erro explícito até que exista regra de
    // negócio formalmente aprovada; ausência de registro não é mês aberto.
    throw new Error(`Estado mensal desconhecido para ${key}: controle ausente em ambiente com SQL v6 obrigatória.`);
  }
  if (control.status === "open" || control.status === "reopened") return provisional(control.status);
  if (control.status !== "closed") throw new Error(`Estado mensal desconhecido para ${key}: ${String(control.status)}`);
  if (!control.current_snapshot_id)
    throw new Error(`Mês ${key} fechado sem ponteiro de snapshot: resultado oficial indisponível.`);

  const id = control.current_snapshot_id;
  const { data: header, error: headerError } = await client.from("monthly_snapshots").select("*").eq("id", id).single();
  if (headerError) throw new Error(headerError.message);

  const tables = ["players", "teams", "maps", "map_sessions", "evolution", "trend", "humiliations", "conquerors"];
  const [players = [], teams = [], maps = [], occurrences = [], evolution = [], trend = [], humiliations = [], conquerors = []] =
    await Promise.all(tables.map((t) => monthlyRows(client, `monthly_snapshot_${t}`, id)));

  // Mês fechado: qualquer falha de integridade bloqueia o resultado oficial.
  const failures = validateMonthlySnapshotIntegrity({ header, players, teams, maps, occurrences, evolution, trend, humiliations, conquerors });
  if (failures.length > 0)
    throw new Error(`Snapshot mensal ${id} (${key}) incompleto ou inconsistente: ${failures.join("; ")}`);

  const ordered = (rows: any[]) => rows.sort((a, b) => a.position - b.position);
  const playerRows = ordered(players ?? []).map((r) => ({ ...r, identity: identity(r) }));
  const nameById = new Map<string, string>();
  const pairRows: { player_id: string; target_player_id: string; quantity: number }[] = [];
  for (const r of humiliations ?? []) {
    nameById.set(r.attacker_name, r.attacker_name);
    nameById.set(r.victim_name, r.victim_name);
    pairRows.push({ player_id: r.attacker_name, target_player_id: r.victim_name, quantity: r.quantity });
  }
  const points = new Map<number, { label: string } & Record<string, number | string>>();
  for (const r of ordered(evolution ?? [])) {
    const row: { label: string } & Record<string, number | string> = points.get(r.position) ?? { label: String(r.label) };
    row[String(r.player_name)] = Number(r.points);
    points.set(r.position, row);
  }
  return {
    source: { type: "official", snapshotId: id, version: header.version },
    data: {
      kind: "month",
      period: { key, label: header.period_label, sessions: header.total_nights },
      players: playerRows,
      // Empates absolutos identificados no MESMO runtime que monta o ranking.
      absoluteTiePlayerIds: [...findAbsoluteTies(playerRows)],
      teams: ordered(teams ?? []),
      maps: ordered(maps ?? []).map((r) => ({
        ...r,
        map_session_ids: ordered((occurrences ?? []).filter((o) => o.map_id === r.map_id)).map((o) => o.map_session_id),
      })),
      trend: ordered(trend ?? []).map((r) => ({ ...r, key: r.period_key })),
      pointsSeries: [...points.values()],
      seriesPlayers: playerRows.map((r) => r.nickname),
      humiliations: buildHumiliationMatrix(pairRows, nameById),
      conquerors: ordered(conquerors ?? []).map((r) => ({ nickname: r.nickname, qty: r.quantity })),
      totals: Object.fromEntries(
        ["nights", "maps", "rounds", "players", "kills", "team_kills", "captures", "capblocks", "conquests"].map((k) => [
          k,
          header[`total_${k}`],
        ]),
      ) as PeriodData["totals"],
    },
  };
}

export async function readMonthlyMapDetail(client: Client, snapshotId: string, mapId: string): Promise<MapDetailRow[]> {
  return (await monthlyRows(client, "monthly_snapshot_map_players", snapshotId))
    .filter((r) => r.map_id === mapId)
    .sort((a, b) => a.position - b.position)
    .map((r) => ({ ...r, identity: identity(r) }));
}
