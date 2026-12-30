/**
 * DEA — Regras do Hall da História (puras, sem leitura de banco).
 *
 * Os títulos e os donos dos recordes vêm prontos de public.dea_hall_da_historia.
 * Aqui ficam os textos, os grupos de recordes, a contagem e a sequência de títulos.
 */
import { formatDayBR, formatMonthKey } from "@/lib/dea/temporal";

export interface HallYearRow {
  year: number;
  position: number;
  player_id: string;
  points: number;
}

export interface HallMonthRow {
  /** "2026-05" */
  month: string;
  player_id: string;
  points: number;
}

export interface HallMap {
  code: string;
  name: string | null;
  dea_name: string | null;
}

export interface HallRecordRow {
  id: string;
  value: number;
  /** Nulo nos recordes do grupo inteiro. */
  player_id: string | null;
  date: string;
  /** Só nas noites seguidas: última noite da sequência. */
  until: string | null;
  map: HallMap | null;
}

export interface HallData {
  first_night: string | null;
  last_night: string | null;
  /** Três primeiros de cada ano encerrado. */
  years: HallYearRow[];
  /** Campeões dos meses encerrados (mais de um só em empate total). */
  months: HallMonthRow[];
  records: HallRecordRow[];
}

export interface RecordDef {
  id: string;
  title: string;
  unit: string;
  note?: string;
  /** Casas decimais; padrão 0. */
  decimals?: number;
}

export interface RecordGroup {
  title: string;
  subtitle: string;
  records: RecordDef[];
}

/** Título próprio, calculado aqui a partir dos campeões do mês. */
export const TITLE_STREAK = "titulos_seguidos";

export const RECORD_GROUPS: RecordGroup[] = [
  {
    title: "Combate",
    subtitle: "Quem mais fez estrago.",
    records: [
      { id: "noite_kills", title: "Mais kills numa noite", unit: "kills" },
      { id: "mapa_kills", title: "Mais kills num mapa", unit: "kills" },
      { id: "partida_kills", title: "Mais kills numa partida", unit: "kills" },
      { id: "vida", title: "Mais kills sem morrer", unit: "kills" },
      { id: "noite_kd", title: "Melhor K/D numa noite", unit: "K/D", note: "Mínimo de 50 kills na noite.", decimals: 2 },
      { id: "noite_dominacoes", title: "Mais dominações numa noite", unit: "dominações" },
    ],
  },
  {
    title: "Bandeiras e constância",
    subtitle: "Quem carregou o time e quem nunca faltou.",
    records: [
      { id: "noite_bandeiras", title: "Mais bandeiras numa noite", unit: "bandeiras" },
      { id: "noite_bloqueios", title: "Mais bloqueios numa noite", unit: "bloqueios" },
      { id: "mes_pontos", title: "Mais pontos num mês", unit: "pontos" },
      { id: TITLE_STREAK, title: "Mais títulos do mês seguidos", unit: "títulos" },
      { id: "seguidas", title: "Mais noites seguidas", unit: "noites", note: "Sem faltar a nenhuma noite do DEA." },
    ],
  },
  {
    title: "As noites do grupo",
    subtitle: "Recordes de todo mundo junto.",
    records: [
      { id: "grupo_kills", title: "Noite com mais kills", unit: "kills" },
      { id: "grupo_bandeiras", title: "Noite com mais bandeiras", unit: "bandeiras" },
    ],
  },
  {
    title: "Recordes que ninguém queria",
    subtitle: "Também é história.",
    records: [
      { id: "noite_mortes", title: "Mais mortes numa noite", unit: "mortes" },
      { id: "noite_humilhado", title: "Mais humilhado numa noite", unit: "humilhações", note: "Morto no soco, na pá ou na faca." },
      { id: "noite_team_kills", title: "Mais amigos mortos numa noite", unit: "team kills" },
    ],
  },
];

/** Campeões do ano, do ano mais recente para o mais antigo. */
export function yearPodiums(rows: HallYearRow[]): { year: number; rows: HallYearRow[] }[] {
  const years = [...new Set(rows.map((r) => r.year))].sort((a, b) => b - a);
  return years.map((year) => ({
    year,
    rows: rows.filter((r) => r.year === year).sort((a, b) => a.position - b.position),
  }));
}

/** Meses com campeão agrupados por ano (ano mais recente primeiro; meses em ordem). */
export function monthsByYear(rows: HallMonthRow[]): { year: string; months: { month: string; champions: HallMonthRow[] }[] }[] {
  const years = [...new Set(rows.map((r) => r.month.slice(0, 4)))].sort().reverse();
  return years.map((year) => {
    const own = rows.filter((r) => r.month.startsWith(year));
    const months = [...new Set(own.map((r) => r.month))].sort();
    return { year, months: months.map((month) => ({ month, champions: own.filter((r) => r.month === month) })) };
  });
}

/** Quantos títulos do mês cada um tem, do maior para o menor. */
export function titleCount(rows: HallMonthRow[]): { player_id: string; titles: number }[] {
  const count = new Map<string, number>();
  for (const r of rows) count.set(r.player_id, (count.get(r.player_id) ?? 0) + 1);
  return [...count].map(([player_id, titles]) => ({ player_id, titles })).sort((a, b) => b.titles - a.titles);
}

const nextMonth = (key: string) => {
  const [y, m] = key.split("-").map(Number) as [number, number];
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
};

/** Maior sequência de títulos em meses seguidos do calendário; empate traz todas. Só a partir de 2. */
export function titleStreaks(rows: HallMonthRow[]): HallRecordRow[] {
  const runs: HallRecordRow[] = [];
  for (const player_id of new Set(rows.map((r) => r.player_id))) {
    let run: HallRecordRow | null = null;
    for (const month of rows.filter((r) => r.player_id === player_id).map((r) => r.month).sort()) {
      if (run && nextMonth(run.until!) === month) {
        run.until = month;
        run.value += 1;
      } else {
        run = { id: TITLE_STREAK, value: 1, player_id, date: month, until: month, map: null };
        runs.push(run);
      }
    }
  }
  const best = Math.max(0, ...runs.map((r) => r.value));
  return best < 2 ? [] : runs.filter((r) => r.value === best).sort((a, b) => a.date.localeCompare(b.date));
}

/** Linhas do recorde agrupadas por dono, na ordem em que cada um o alcançou. */
export function recordHolders(rows: HallRecordRow[]): { player_id: string | null; rows: HallRecordRow[] }[] {
  const sorted = [...rows].sort((a, b) => a.date.localeCompare(b.date));
  return [...new Set(sorted.map((r) => r.player_id))].map((player_id) => ({
    player_id,
    rows: sorted.filter((r) => r.player_id === player_id),
  }));
}

/** Quando o recorde aconteceu: noite, mês ou intervalo. */
export function recordWhen(r: HallRecordRow): string {
  if (r.id === TITLE_STREAK) return `${formatMonthKey(r.date)} a ${formatMonthKey(r.until!)}`;
  if (r.id === "mes_pontos") return formatMonthKey(r.date.slice(0, 7));
  return r.until ? `${formatDayBR(r.date)} a ${formatDayBR(r.until)}` : formatDayBR(r.date);
}

/** O recorde é de uma noite só, então leva à página do Dia. */
export const isSingleNight = (r: HallRecordRow) => r.until === null && r.id !== "mes_pontos";
