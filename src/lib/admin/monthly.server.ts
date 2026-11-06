import { fetchDynamicPeriodData, type PeriodData } from "@/lib/dea/period.queries";
import { fetchMapDetail } from "@/lib/dea/mapdetail.queries";
import { buildHumiliationMatrix } from "@/lib/dea/period.rules";
import { STATS_VERSION } from "@/lib/dea/snapshots";
import { monthBounds, monthState, SNAPSHOT_SETS } from "./monthly.contracts";
import { orderMonthlyQuery } from "@/lib/dea/monthly.pagination";

type Client = any;
// Explicit fields keep the reviewed (not yet generated) schema local to this adapter.
type Row = { id?: any; game_date?: any; source_revision?: any; snapshot_source_revision?: any; map_session_id?: any; game_session_id?: any; map_id?: any; status?: any; stats_version?: any; team?: any; player_id?: any; target_player_id?: any; quantity?: any; version?: any; total_nights?: any; created_at?: any; operation?: any; reason?: any; snapshot_id?: any };
export class MonthlyError extends Error {}
export async function rpc(client: Client, name: string, args: Record<string, unknown>) {
  const { data, error } = await client.rpc(name, args);
  if (error) { console.error("[monthly]", name, error.code); throw new MonthlyError("Operação mensal recusada. Confira fontes, aprovação e disponibilidade da SQL v6."); }
  return data;
}
async function rows(query: () => any): Promise<Row[]> {
  const out: Row[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await query().range(from, from + 999);
    if (error) { console.error("[monthly] read", error.code); throw new MonthlyError("Estrutura mensal ou fonte indisponível. A SQL v6 e as fontes precisam estar disponíveis em homologação."); }
    out.push(...(data ?? []));
    if ((data ?? []).length < 1000) return out;
  }
}
export async function scopedRows(client: Client, table: string, column: string, ids: string[]) {
  const out: Row[] = [];
  const uniqueIds = [...new Set(ids)];
  for (let i = 0; i < uniqueIds.length; i += 100) out.push(...await rows(() => orderMonthlyQuery(client.from(table).select("*").in(column, uniqueIds.slice(i, i + 100)), table, column)));
  return out;
}
export async function consultMonth(client: Client, month: string) {
  const { start, end } = monthBounds(month);
  const sessions = await rows(() => client.from("game_sessions").select("id,game_date,source_revision,snapshot_source_revision").gte("game_date", start).lt("game_date", end).order("game_date").order("id"));
  const ids = sessions.map(s => String(s.id));
  const maps = await scopedRows(client, "map_sessions", "game_session_id", ids);
  const rounds = await scopedRows(client, "rounds", "map_session_id", maps.map(m => String(m.id)));
  const activeMapIds = new Set(rounds.map(r => r.map_session_id));
  const eligibleIds = new Set(maps.filter(m => activeMapIds.has(m.id)).map(m => m.game_session_id));
  const [closures, operations, manifests, pairs, controls, versions, history, ...snapshots] = await Promise.all([
    scopedRows(client, "game_session_closures", "game_session_id", ids),
    scopedRows(client, "dea_night_operations", "game_session_id", ids),
    scopedRows(client, "daily_humiliation_manifests", "game_session_id", ids),
    scopedRows(client, "daily_humiliation_pairs", "game_session_id", ids),
    rows(() => client.from("monthly_closures").select("*").eq("period_month", start).order("id")),
    rows(() => client.from("monthly_snapshots").select("id,version,stats_version,approved_at,total_nights").eq("period_month", start).order("version").order("id")),
    rows(() => client.from("monthly_closure_history").select("operation,created_at,reason,snapshot_id").eq("period_month", start).order("created_at").order("id")),
    ...SNAPSHOT_SETS.map(t => scopedRows(client, t, "game_session_id", ids)),
  ]);
  const issues: string[] = [];
  const coverage = ids.length ? await rpc(client, "dea_daily_snapshot_coverage", { p_sessions: [...eligibleIds] }) : [];
  for (const c of coverage ?? []) issues.push(`${c.dataset}: ${c.issue}`);
  for (const o of operations) if (["running", "failed", "pending"].includes(o.status)) issues.push(`Noite ${o.game_session_id}: operação ${o.status}.`);
  const nights = sessions.map(s => {
    const eligible = eligibleIds.has(s.id);
    const c = closures.find(c => c.game_session_id === s.id);
    const own: string[] = [];
    if (eligible) {
      if (c?.status !== "closed") own.push("Noite não fechada e aprovada.");
      if (c?.stats_version !== STATS_VERSION) own.push("Versão do fechamento incompatível.");
      if (s.source_revision == null || s.snapshot_source_revision == null || String(s.source_revision) !== String(s.snapshot_source_revision)) own.push("Revisão desatualizada ou ausente.");
      SNAPSHOT_SETS.forEach((t, i) => {
        const set = (snapshots[i] ?? []).filter(r => r.game_session_id === s.id);
        if (!set.length) own.push(`${t}: ausente.`);
        if (set.some(r => r.stats_version !== STATS_VERSION)) own.push(`${t}: versão incompatível.`);
      });
      const manifest = manifests.find(m => m.game_session_id === s.id);
      if (!manifest || manifest.stats_version !== STATS_VERSION || String(manifest.source_revision) !== String(s.source_revision)) own.push("Fatos auxiliares ausentes ou desatualizados.");
      const playerIds = new Set((snapshots[4] ?? []).filter(r => r.game_session_id === s.id && r.team === "total").map(r => r.player_id));
      if (pairs.filter(p => p.game_session_id === s.id).some(p => !Number.isInteger(p.quantity) || p.quantity <= 0 || !playerIds.has(p.player_id) || !playerIds.has(p.target_player_id) || p.player_id === p.target_player_id)) own.push("Pares de humilhações inconsistentes.");
    }
    issues.push(...own.map(i => `${s.game_date}: ${i}`));
    return { id: String(s.id), date: String(s.game_date), eligible, closed: c?.status === "closed", issues: own };
  });
  const control = controls[0];
  const eligible = nights.filter(n => n.eligible).length;
  return { month, state: monthState(control?.status, eligible, issues), controlStatus: control?.status ?? "not_provisioned", eligible, withoutMatches: nights.length - eligible, closed: nights.filter(n => n.eligible && n.closed).length, running: operations.filter(o => o.status === "running").length, failed: operations.filter(o => o.status === "failed").length, pending: operations.filter(o => o.status === "pending").length, statsVersion: STATS_VERSION, issues, nights, versions, history, sources: { sessions, maps, activeMapIds: [...activeMapIds], pairs } };
}

const presentation = (identity: any) => ({ name: identity.name, secondary: identity.secondary ?? null, avatar_url: identity.avatarUrl ?? null, since_label: identity.since ?? null });
export async function buildMonthlyPreview(client: Client, month: string) {
  const before = await rpc(client, "dea_month_fingerprint", { p_month: `${month}-01` });
  const status = await consultMonth(client, month);
  if (status.state !== "ready") throw new MonthlyError(status.issues[0] ?? "Mês sem partidas ou já fechado.");
  const pairs = status.sources.pairs.filter(p => status.nights.some(n => n.eligible && n.id === p.game_session_id));
  const period = await fetchDynamicPeriodData("month", month, client, async (ids, names) => buildHumiliationMatrix(pairs.filter(p => ids.includes(p.game_session_id)).map(p => ({ player_id: p.player_id, target_player_id: p.target_player_id, quantity: p.quantity })), names));
  if (!period) throw new MonthlyError("Montador não retornou um período.");
  const sessions = status.sources.sessions.filter(s => status.nights.some(n => n.eligible && n.id === s.id));
  const activeMaps = status.sources.maps.filter(m => status.sources.activeMapIds.includes(m.id));
  const assembledIds = period.maps.flatMap(m => m.map_session_ids).sort();
  if (period.period.sessions !== sessions.length || JSON.stringify(assembledIds) !== JSON.stringify(activeMaps.map(m => m.id).sort())) throw new MonthlyError("Montador e contrato v6 divergem na elegibilidade das noites ou mapas. Revisão autorizada necessária.");
  const names = new Map<string, string>();
  for (const p of period.players) {
    if (names.has(p.nickname)) throw new MonthlyError("Nomes ambíguos no montador. Não é seguro vincular a evolução aos jogadores.");
    names.set(p.nickname, p.player_id);
  }
  const idFor = (name: string) => { const id = names.get(name); if (!id) throw new MonthlyError("Jogador da prévia não encontrado no ranking."); return id; };
  const detailRows = await Promise.all(period.maps.map(async m => ({ mapId: m.map_id, rows: await fetchMapDetail(m.map_session_ids, client) })));
  const months = ["JANEIRO", "FEVEREIRO", "MARÇO", "ABRIL", "MAIO", "JUNHO", "JULHO", "AGOSTO", "SETEMBRO", "OUTUBRO", "NOVEMBRO", "DEZEMBRO"];
  const header: Record<string, string | number> = { period_label: `${months[Number(month.slice(5)) - 1]} ${month.slice(0, 4)}`, ...Object.fromEntries(Object.entries(period.totals).map(([k, v]) => [`total_${k}`, v])) };
  const payload = {
    monthly_snapshot_sessions: sessions.map((s, i) => ({ game_session_id: s.id, game_date: s.game_date, source_revision: s.source_revision, position: i + 1 })),
    monthly_snapshot_players: period.players.map(({ identity, avatar_url, ...p }, i) => ({ ...p, ...presentation(identity), position: i + 1 })),
    monthly_snapshot_teams: period.teams.map((t, i) => ({ ...t, position: i + 1 })),
    monthly_snapshot_maps: period.maps.map(({ map_session_ids, ...m }, i) => ({ ...m, position: i + 1 })),
    monthly_snapshot_map_sessions: period.maps.flatMap(m => m.map_session_ids.map((id, i) => ({ map_id: m.map_id, map_session_id: id, position: i + 1 }))),
    monthly_snapshot_map_players: detailRows.flatMap(m => m.rows.map(({ identity, ...p }, i) => ({ ...p, ...presentation(identity), map_id: m.mapId, position: i + 1 }))),
    monthly_snapshot_trend: period.trend.map(({ key, ...p }, i) => ({ ...p, period_key: key, position: i + 1 })),
    monthly_snapshot_evolution: period.pointsSeries.flatMap((point, i) => period.players.map(p => ({ position: i + 1, label: point.label, player_id: p.player_id, player_name: p.nickname, points: point[p.nickname] }))),
    monthly_snapshot_humiliations: period.humiliations.victims.flatMap(v => period.humiliations.attackers.filter(a => (period.humiliations.matrix[v]?.[a] ?? 0) > 0).map(a => ({ victim_player_id: idFor(v), attacker_player_id: idFor(a), victim_name: v, attacker_name: a, quantity: period.humiliations.matrix[v]?.[a] }))),
    monthly_snapshot_conquerors: period.conquerors.map((p, i) => ({ position: i + 1, player_id: idFor(p.nickname), nickname: p.nickname, quantity: p.qty })),
  };
  const hash = await rpc(client, "dea_month_payload_hash", { p_header: header, p_rows: payload });
  const after = await rpc(client, "dea_month_fingerprint", { p_month: `${month}-01` });
  if (typeof before !== "string" || before !== after || typeof hash !== "string") throw new MonthlyError("Fontes alteradas durante a prévia. Gere novamente.");
  return { period: period as PeriodData, details: detailRows, header, payload, fingerprint: after, hash };
}