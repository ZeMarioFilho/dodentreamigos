/**
 * DEA — Conquistas, insígnias, patentes e cartas (regras puras, sem leitura).
 *
 * Os números de cada jogador vêm prontos de public.dea_conquistas (agregados).
 * Aqui ficam, num lugar só, as 30 conquistas e as 5 insígnias com níveis (35 cartas,
 * 175 níveis), as patentes do Colecionador e as contas de nível, progresso e raridade.
 * Níveis definidos pelo Zé Mário em 19 e 20/12/2026.
 */

export type MetricKey =
  | "class_rifleman"
  | "class_assault"
  | "class_support"
  | "class_sniper"
  | "class_mg"
  | "class_rocket"
  | "melee"
  | "grenades"
  | "grenade_double"
  | "versatile"
  | "specialist"
  | "kills"
  | "captures"
  | "capblocks"
  | "nights"
  | "rounds"
  | "rounds_won"
  | "points"
  | "dominations"
  | "nights_first"
  | "night_kills"
  | "night_captures"
  | "night_kd"
  | "map_kd"
  | "podiums"
  | "night_dominations"
  | "map_dominations"
  | "untouchable"
  | "untouched_maps"
  | "map_owner"
  | "month_champion"
  | "month_podium"
  | "full_months"
  | "night_streak"
  /** Anos completos de DEA. Não vem do banco: preenchido por withTenure. */
  | "tenure";

export type Metrics = Record<MetricKey, number>;

export type GroupId = "armas" | "carreira" | "noite" | "dominacao" | "mapas" | "insignias";

export const GROUPS: { id: GroupId; title: string; subtitle: string }[] = [
  { id: "armas", title: "Armas e classes", subtitle: "Kills por classe, corpo a corpo, granadas e sequências." },
  { id: "carreira", title: "Marcos de carreira", subtitle: "Tudo o que foi somado desde 05/01/2025." },
  { id: "noite", title: "Feitos numa noite", subtitle: "O melhor que você já fez numa noite ou num mapa." },
  { id: "dominacao", title: "Dominação", subtitle: "Dominar e, principalmente, não ser dominado." },
  { id: "mapas", title: "Mapas", subtitle: "Terminar em 1º num mapa, em qualquer mapa." },
];

/** Ícone de cada conquista: nomes de ícones lucide, resolvidos na página. */
export type IconName =
  | "crosshair"
  | "zap"
  | "shield"
  | "scope"
  | "flame"
  | "rocket"
  | "hand"
  | "bomb"
  | "copy"
  | "shuffle"
  | "activity"
  | "skull"
  | "flag"
  | "shield-x"
  | "moon"
  | "repeat"
  | "trophy"
  | "star"
  | "crown"
  | "droplet"
  | "flag-triangle"
  | "heart-pulse"
  | "swords"
  | "medal"
  | "ghost"
  | "eye"
  | "shield-check"
  | "lock"
  | "map"
  | "target";

export interface Achievement {
  id: string;
  /** Número da carta (1 a 35). */
  card: number;
  group: GroupId;
  name: string;
  /** Texto curto que aparece na carta. */
  flavor: string;
  icon: IconName;
  metric: MetricKey;
  levels: [number, number, number, number, number];
  /** Descrição de um nível ("Faça 1.000 kills com o Sniper"). */
  describe: (n: string) => string;
  /** Unidade mostrada ao lado do valor atual. */
  unit: string;
  /** Valor com 2 casas (K/D). */
  decimal?: boolean;
}

const CLASS = [1000, 2500, 5000, 10000, 25000] as [number, number, number, number, number];

export const ACHIEVEMENTS: Achievement[] = [
  // Armas e classes
  { id: "rifleman", card: 1, group: "armas", name: "Fuzileiro", flavor: "Um tiro, um inimigo. Sem pressa.", icon: "crosshair", metric: "class_rifleman", levels: CLASS, describe: (n) => `Faça ${n} kills com o Rifleman`, unit: "kills" },
  { id: "assault", card: 2, group: "armas", name: "Linha de Frente", flavor: "Primeiro a entrar, último a sair.", icon: "zap", metric: "class_assault", levels: CLASS, describe: (n) => `Faça ${n} kills com o Assault`, unit: "kills" },
  { id: "support", card: 3, group: "armas", name: "Apoio de Fogo", flavor: "Quando ele chega, o time avança.", icon: "shield", metric: "class_support", levels: CLASS, describe: (n) => `Faça ${n} kills com o Support`, unit: "kills" },
  { id: "sniper", card: 4, group: "armas", name: "Olho de Águia", flavor: "Você não ouviu. Você não viu.", icon: "scope", metric: "class_sniper", levels: CLASS, describe: (n) => `Faça ${n} kills com o Sniper`, unit: "kills" },
  { id: "mg", card: 5, group: "armas", name: "Ninho de Aço", flavor: "Deitado, apoiado e sem parar de atirar.", icon: "flame", metric: "class_mg", levels: CLASS, describe: (n) => `Faça ${n} kills com o Machine Gunner`, unit: "kills" },
  { id: "rocket", card: 6, group: "armas", name: "Caça-Blindados", flavor: "Feito para tanques. Usado em gente.", icon: "rocket", metric: "class_rocket", levels: CLASS, describe: (n) => `Faça ${n} kills com o Rocket`, unit: "kills" },
  { id: "melee", card: 7, group: "armas", name: "Humilhação", flavor: "Soco, faca ou pá. A vítima nunca esquece.", icon: "hand", metric: "melee", levels: [10, 50, 100, 500, 1000], describe: (n) => `Faça ${n} kills no corpo a corpo (soco, faca ou pá)`, unit: "kills" },
  { id: "grenades", card: 8, group: "armas", name: "Granadeiro", flavor: "Puxa o pino, conta até três.", icon: "bomb", metric: "grenades", levels: [100, 250, 500, 1000, 2500], describe: (n) => `Faça ${n} kills com granadas`, unit: "kills" },
  { id: "grenade_double", card: 9, group: "armas", name: "Dois Coelhos", flavor: "Uma granada, dois a menos.", icon: "copy", metric: "grenade_double", levels: [10, 25, 50, 100, 250], describe: (n) => `Mate 2 ou mais com uma granada só, ${n} vezes`, unit: "granadas" },
  { id: "versatile", card: 10, group: "armas", name: "Canivete Suíço", flavor: "Qualquer classe, qualquer mapa.", icon: "shuffle", metric: "versatile", levels: [5, 10, 25, 50, 100], describe: (n) => `Faça kills com as 6 classes na mesma noite, em ${n} noites`, unit: "noites" },
  { id: "specialist", card: 11, group: "armas", name: "Imparável", flavor: "Ninguém conseguiu parar essa vida.", icon: "activity", metric: "specialist", levels: [5, 10, 15, 20, 25], describe: (n) => `Faça ${n} kills numa vida só, sem morrer`, unit: "kills numa vida" },
  // Marcos de carreira
  { id: "kills", card: 12, group: "carreira", name: "Ceifador", flavor: "A conta não para de subir.", icon: "skull", metric: "kills", levels: [5000, 10000, 25000, 50000, 75000], describe: (n) => `Some ${n} kills`, unit: "kills" },
  { id: "captures", card: 13, group: "carreira", name: "Porta-Bandeira", flavor: "Bandeira no mastro, ponto no placar.", icon: "flag", metric: "captures", levels: [2500, 5000, 10000, 25000, 50000], describe: (n) => `Capture ${n} bandeiras`, unit: "bandeiras" },
  { id: "capblocks", card: 14, group: "carreira", name: "Muralha", flavor: "Daqui ninguém passa.", icon: "shield-x", metric: "capblocks", levels: [250, 500, 1000, 2500, 5000], describe: (n) => `Bloqueie ${n} capturas de bandeira`, unit: "bloqueios" },
  { id: "nights", card: 15, group: "carreira", name: "Veterano", flavor: "Domingo e quinta, sempre presente.", icon: "moon", metric: "nights", levels: [50, 100, 250, 500, 750], describe: (n) => `Jogue ${n} noites`, unit: "noites" },
  { id: "rounds", card: 16, group: "carreira", name: "Rodado", flavor: "Já viu de tudo nesse servidor.", icon: "repeat", metric: "rounds", levels: [1000, 2500, 5000, 10000, 25000], describe: (n) => `Jogue ${n} rounds`, unit: "rounds" },
  { id: "rounds_won", card: 17, group: "carreira", name: "Vencedor Nato", flavor: "Ganhar virou costume.", icon: "trophy", metric: "rounds_won", levels: [500, 1000, 2500, 5000, 10000], describe: (n) => `Vença ${n} rounds`, unit: "rounds" },
  { id: "points", card: 18, group: "carreira", name: "Pontuador", flavor: "Ponto a ponto se faz uma lenda.", icon: "star", metric: "points", levels: [250, 500, 1000, 2500, 5000], describe: (n) => `Some ${n} pontos de ranking`, unit: "pontos" },
  { id: "dominations", card: 19, group: "carreira", name: "Dominador", flavor: "Tem gente que já sabe quem vem aí.", icon: "swords", metric: "dominations", levels: [250, 500, 1000, 2500, 5000], describe: (n) => `Some ${n} dominações`, unit: "dominações" },
  { id: "nights_first", card: 20, group: "carreira", name: "Rei da Noite", flavor: "A noite termina e o nome dele está no topo.", icon: "crown", metric: "nights_first", levels: [5, 10, 25, 50, 100], describe: (n) => `Termine ${n} noites em 1º lugar`, unit: "noites" },
  // Feitos numa noite
  { id: "night_kills", card: 21, group: "noite", name: "Noite Sangrenta", flavor: "Teve noite que ninguém conseguiu respirar.", icon: "droplet", metric: "night_kills", levels: [150, 200, 250, 300, 350], describe: (n) => `Faça ${n} kills numa noite`, unit: "kills (recorde)" },
  { id: "night_captures", card: 22, group: "noite", name: "Bandeirante", flavor: "Uma noite inteira correndo atrás de bandeira.", icon: "flag-triangle", metric: "night_captures", levels: [100, 125, 150, 175, 200], describe: (n) => `Capture ${n} bandeiras numa noite`, unit: "bandeiras (recorde)" },
  { id: "night_kd", card: 23, group: "noite", name: "Sobrevivente", flavor: "Matou muito e morreu pouco a noite toda.", icon: "heart-pulse", metric: "night_kd", levels: [1.75, 2, 2.25, 2.5, 2.75], describe: (n) => `Termine uma noite com K/D ${n} ou mais (mínimo 50 kills)`, unit: "K/D (recorde)", decimal: true },
  { id: "map_kd", card: 24, group: "noite", name: "Massacre", flavor: "Um mapa em que só um lado atirou.", icon: "eye", metric: "map_kd", levels: [5, 10, 15, 20, 25], describe: (n) => `Termine um mapa com K/D ${n} ou mais (mínimo 10 kills)`, unit: "K/D (recorde)", decimal: true },
  { id: "podiums", card: 25, group: "noite", name: "Sempre no Pódio", flavor: "Top 3 virou endereço fixo.", icon: "medal", metric: "podiums", levels: [25, 50, 100, 250, 500], describe: (n) => `Termine ${n} noites no top 3`, unit: "pódios" },
  // Dominação
  { id: "night_dominations", card: 26, group: "dominacao", name: "Tirano", flavor: "Uma noite inteira mandando no servidor.", icon: "ghost", metric: "night_dominations", levels: [10, 15, 20, 25, 30], describe: (n) => `Faça ${n} dominações numa noite`, unit: "dominações (recorde)" },
  { id: "map_dominations", card: 27, group: "dominacao", name: "Pesadelo", flavor: "Num mapa só, virou o pesadelo de todos.", icon: "target", metric: "map_dominations", levels: [2, 4, 6, 8, 10], describe: (n) => `Faça ${n} dominações num mapa`, unit: "dominações (recorde)" },
  { id: "untouchable", card: 28, group: "dominacao", name: "Intocável", flavor: "A noite toda e ninguém conseguiu.", icon: "shield-check", metric: "untouchable", levels: [5, 10, 15, 20, 25], describe: (n) => `Passe ${n} noites sem ser dominado (mínimo 20 rounds na noite)`, unit: "noites" },
  { id: "untouched_maps", card: 29, group: "dominacao", name: "Blindado", flavor: "Mapa após mapa, sem dono.", icon: "lock", metric: "untouched_maps", levels: [100, 250, 500, 1000, 2000], describe: (n) => `Termine ${n} mapas sem ser dominado (mínimo 3 rounds no mapa)`, unit: "mapas" },
  // Mapas
  { id: "map_owner", card: 30, group: "mapas", name: "Dono do Mapa", flavor: "Qualquer mapa, o mesmo nome no topo.", icon: "map", metric: "map_owner", levels: [50, 100, 250, 500, 1000], describe: (n) => `Termine ${n} mapas em 1º lugar`, unit: "mapas" },
];

export const MAX_LEVEL = 5;

/** Nível alcançado (0 a 5) para um valor. */
export function levelOf(levels: readonly number[], value: number): number {
  let lvl = 0;
  for (const t of levels) if (value + 1e-9 >= t) lvl++;
  return lvl;
}

/** Progresso até o próximo nível (0 a 1); 1 quando já está no nível máximo. */
export function progressToNext(levels: readonly number[], value: number): { level: number; next: number | null; ratio: number } {
  const level = levelOf(levels, value);
  if (level >= levels.length) return { level, next: null, ratio: 1 };
  const from = level === 0 ? 0 : levels[level - 1]!;
  const to = levels[level]!;
  return { level, next: to, ratio: Math.max(0, Math.min(1, (value - from) / (to - from))) };
}

// Patentes -------------------------------------------------------------------------------------

export const RANKS = [
  { name: "Soldado", min: 0 },
  { name: "Cabo", min: 10 },
  { name: "Sargento", min: 25 },
  { name: "Tenente", min: 50 },
  { name: "Capitão", min: 90 },
  { name: "Major", min: 125 },
  { name: "General", min: 160 },
] as const;

export function rankOf(totalLevels: number): { index: number; name: string; next: { name: string; min: number } | null } {
  let index = 0;
  RANKS.forEach((r, i) => {
    if (totalLevels >= r.min) index = i;
  });
  const next = RANKS[index + 1] ?? null;
  return { index, name: RANKS[index]!.name, next: next ? { name: next.name, min: next.min } : null };
}

// Insígnias ------------------------------------------------------------------------------------

export const INSIGNIA_GROUP = {
  id: "insignias" as const,
  title: "Insígnias",
  subtitle: "Tempo de casa, títulos do mês e presença. Meses só contam depois de encerrados.",
};

/** As 5 insígnias com níveis: contam para a patente e cada uma tem carta (31 a 35). */
export const INSIGNIAS: Achievement[] = [
  { id: "tenure", card: 31, group: "insignias", name: "Tempo de Casa", flavor: "Tem gente que já faz parte da mobília.", icon: "star", metric: "tenure", levels: [1, 5, 10, 15, 20], describe: (n) => `Complete ${n} ${n === "1" ? "ano" : "anos"} de DEA`, unit: "anos" },
  { id: "month_champion", card: 32, group: "insignias", name: "Campeão do Mês", flavor: "Um mês inteiro e ninguém passou na frente.", icon: "crown", metric: "month_champion", levels: [1, 5, 10, 25, 50], describe: (n) => `Seja campeão do mês ${n} ${n === "1" ? "vez" : "vezes"}`, unit: "títulos" },
  { id: "month_podium", card: 33, group: "insignias", name: "Pódio do Mês", flavor: "Mês vai, mês vem, e ele lá em cima.", icon: "medal", metric: "month_podium", levels: [1, 5, 10, 25, 50], describe: (n) => `Termine ${n} ${n === "1" ? "mês" : "meses"} no top 3`, unit: "pódios" },
  { id: "full_months", card: 34, group: "insignias", name: "Mês Completo", flavor: "Nenhuma noite do mês ficou sem ele.", icon: "moon", metric: "full_months", levels: [1, 5, 10, 25, 50], describe: (n) => `Jogue todas as noites de ${n} ${n === "1" ? "mês" : "meses"}`, unit: "meses" },
  { id: "night_streak", card: 35, group: "insignias", name: "Noites Seguidas", flavor: "Falta? Não conhece a palavra.", icon: "repeat", metric: "night_streak", levels: [10, 25, 50, 100, 125], describe: (n) => `Jogue ${n} noites seguidas sem faltar`, unit: "noites seguidas" },
];

/** Tudo o que tem níveis e carta: 30 conquistas + 5 insígnias. */
export const COLLECTION: Achievement[] = [...ACHIEVEMENTS, ...INSIGNIAS];
export const TOTAL_CARDS = COLLECTION.length;
export const TOTAL_LEVELS = TOTAL_CARDS * MAX_LEVEL;

export const FOUNDER_YEAR = 2006;

export interface YearMedal {
  year: number;
  position: number;
}

export interface PlayerAchievements {
  player_id: string;
  start_year: number | null;
  first_night: string | null;
  metrics: Metrics;
  year_medals: YearMedal[];
}

/** Anos completos de DEA (pela virada do ano). Sem ano no cadastro, usa a 1ª noite. */
export function tenureYears(p: Pick<PlayerAchievements, "start_year" | "first_night">, currentYear: number): number {
  const start = p.start_year ?? (p.first_night ? Number(p.first_night.slice(0, 4)) : null);
  return start == null ? 0 : Math.max(0, currentYear - start);
}

/** Completa as métricas com o tempo de casa, que depende do ano atual. */
export function withTenure<T extends PlayerAchievements>(p: T, currentYear: number): T {
  return { ...p, metrics: { ...p.metrics, tenure: tenureYears(p, currentYear) } };
}

// Resumo por jogador ---------------------------------------------------------------------------

export interface AchievementState {
  achievement: Achievement;
  value: number;
  level: number;
  next: number | null;
  ratio: number;
}

export function achievementStates(m: Metrics): AchievementState[] {
  return COLLECTION.map((a) => {
    const value = m[a.metric] ?? 0;
    const { level, next, ratio } = progressToNext(a.levels, value);
    return { achievement: a, value, level, next, ratio };
  });
}

export interface PlayerSummary {
  totalLevels: number;
  cards: number;
  rank: ReturnType<typeof rankOf>;
}

export function summarize(m: Metrics): PlayerSummary {
  const states = achievementStates(m);
  const totalLevels = states.reduce((s, x) => s + x.level, 0);
  const cards = states.filter((x) => x.level === MAX_LEVEL).length;
  return { totalLevels, cards, rank: rankOf(totalLevels) };
}

/** % dos jogadores que já chegaram a cada nível de cada conquista (raridade, como na Steam). */
export function rarity(players: Pick<PlayerAchievements, "metrics">[]): Map<string, number[]> {
  const out = new Map<string, number[]>();
  const n = players.length || 1;
  for (const a of COLLECTION) {
    out.set(
      a.id,
      a.levels.map((_, i) => players.filter((p) => levelOf(a.levels, p.metrics[a.metric] ?? 0) > i).length / n),
    );
  }
  return out;
}

/** Ordem do quadro de colecionadores: níveis, depois cartas. */
export function compareCollectors(a: PlayerSummary, b: PlayerSummary): number {
  return b.totalLevels - a.totalLevels || b.cards - a.cards;
}

export function formatThreshold(a: Pick<Achievement, "decimal">, v: number): string {
  return a.decimal
    ? v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : v.toLocaleString("pt-BR");
}

export const ROMAN = ["I", "II", "III", "IV", "V"] as const;
