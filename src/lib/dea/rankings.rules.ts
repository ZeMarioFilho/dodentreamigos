/**
 * DEA — Rankings públicos. Regras puras de APRESENTAÇÃO sobre snapshots oficiais.
 * Nenhuma regra oficial é recalculada: Ranking Geral usa a ordem de fetchPeriodData("year").
 */
import { periodKd } from "./period.rules";
import type { PlayerIdentityView } from "@/lib/admin/cadastros";

export type RankingScope = "year" | "history";
export type RankingFormat = "int" | "kd" | "avg";

export interface RankingDef {
  slug: string;
  title: string;
  scope: RankingScope;
  unit: string;
  format: RankingFormat;
}

export const RANKINGS: RankingDef[] = [
  { slug: "geral", title: "Ranking Geral", scope: "year", unit: "Pontos", format: "int" },
  { slug: "bandeiras", title: "Quem mais pegou bandeira", scope: "year", unit: "Bandeiras", format: "int" },
  { slug: "bloqueios", title: "Quem mais bloqueou", scope: "year", unit: "Bloqueios", format: "int" },
  { slug: "matou", title: "Quem mais matou", scope: "year", unit: "Matou", format: "int" },
  { slug: "morreu", title: "Quem mais morreu", scope: "year", unit: "Morreu", format: "int" },
  { slug: "matou-amigo", title: "Quem mais matou amigo", scope: "year", unit: "Matou Amigo", format: "int" },
  { slug: "kd", title: "Melhor K/D geral", scope: "history", unit: "K/D", format: "kd" },
  { slug: "vitorias-por-mapa", title: "Melhor média de vitórias por mapa", scope: "history", unit: "Vitórias/mapa", format: "avg" },
  { slug: "lider-da-noite", title: "Mais vezes Líder da Noite", scope: "history", unit: "Noites", format: "int" },
  { slug: "venceu", title: "Quem mais venceu", scope: "year", unit: "Vitórias", format: "int" },
  { slug: "conquistou", title: "Quem mais conquistou", scope: "year", unit: "Conquistas", format: "int" },
];

export const rankingBySlug = (slug: string) => RANKINGS.find((r) => r.slug === slug);

export interface RankingEntry {
  player_id: string;
  name: string;
  identity: PlayerIdentityView;
  value: number;
  position: number;
}

/** Linha anual (subconjunto de PeriodPlayerRow, já na ordem oficial do Por Ano). */
export interface YearRow {
  player_id: string;
  nickname: string;
  identity: PlayerIdentityView;
  period_score: number;
  ranking_points: number;
  captures: number;
  capblocks: number;
  kills: number;
  deaths: number;
  team_kills: number;
  victory: number;
  victory_bonus: number;
  conquests: number;
}

/** Linha de uma noite (snapshot team='total'). */
export interface NightRow {
  game_session_id: string;
  player_id: string;
  identity: PlayerIdentityView;
  kills: number;
  deaths: number;
  victory: number;
  maps_played: number;
  ranking_position: number | null;
}

/** Mesma posição para mesmo valor; ordem entre empatados pelo nome. Remove valores <= 0. */
export function rankByValue(items: Omit<RankingEntry, "position">[]): RankingEntry[] {
  const sorted = items.filter((i) => i.value > 0).sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
  let pos = 0;
  return sorted.map((it, i) => {
    if (i === 0 || it.value !== sorted[i - 1]!.value) pos = i + 1;
    return { ...it, position: pos };
  });
}

const YEAR_VALUE: Record<string, (r: YearRow) => number> = {
  bandeiras: (r) => r.captures,
  bloqueios: (r) => r.capblocks,
  matou: (r) => r.kills,
  morreu: (r) => r.deaths,
  "matou-amigo": (r) => r.team_kills,
  venceu: (r) => r.victory + r.victory_bonus,
  conquistou: (r) => r.conquests,
};

export function buildYearRanking(slug: string, rows: YearRow[]): RankingEntry[] {
  if (slug === "geral") {
    // Mesma ordem e posições sequenciais da tela Por Ano.
    return rows.map((r, i) => ({ player_id: r.player_id, name: r.nickname, identity: r.identity, value: r.ranking_points, position: i + 1 }));
  }
  const get = YEAR_VALUE[slug];
  if (!get) return [];
  return rankByValue(rows.map((r) => ({ player_id: r.player_id, name: r.nickname, identity: r.identity, value: get(r) })));
}

export function buildHistoryRanking(slug: string, rows: NightRow[]): RankingEntry[] {
  const acc = new Map<string, { identity: PlayerIdentityView; kills: number; deaths: number; victory: number; maps: number; leads: Set<string> }>();
  for (const r of rows) {
    const a = acc.get(r.player_id) ?? { identity: r.identity, kills: 0, deaths: 0, victory: 0, maps: 0, leads: new Set<string>() };
    a.kills += r.kills;
    a.deaths += r.deaths;
    a.victory += r.victory;
    a.maps += r.maps_played;
    if (r.ranking_position === 1) a.leads.add(r.game_session_id);
    acc.set(r.player_id, a);
  }
  const list = [...acc].map(([player_id, a]) => {
    let value = 0;
    if (slug === "kd") value = a.kills + a.deaths > 0 ? periodKd(a.kills, a.deaths) : 0;
    else if (slug === "vitorias-por-mapa") value = a.maps > 0 ? a.victory / a.maps : 0;
    else if (slug === "lider-da-noite") value = a.leads.size;
    return { player_id, name: a.identity.name, identity: a.identity, value };
  });
  return rankByValue(list);
}

export function formatRankingValue(v: number, f: RankingFormat): string {
  const digits = f === "kd" ? 3 : f === "avg" ? 2 : 0;
  return v.toLocaleString("pt-BR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
