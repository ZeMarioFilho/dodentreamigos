/**
 * DEA — Resenha da Noite (camada narrativa).
 *
 * Núcleo PURO: apenas organiza os dados já consolidados/oficiais da noite em
 * "fatos" e monta o prompt do gerador de texto.
 *
 * Aqui NÃO existe nenhuma regra estatística nova:
 * - números vêm dos snapshots oficiais (game_session_* / round_player_stats);
 * - humilhações usam a definição já existente no sistema (eventos Kill corpo a corpo);
 * - dominações usam EXCLUSIVAMENTE os eventos `Domination` registrados pelo parser.
 *   Nenhuma dominação é inferida a partir de K/D, kills, pontos ou vitórias.
 */

export const RECAP_VERSION = 1;

export interface RecapPlayer {
  nickname: string;
  ranking_position: number | null;
  ranking_points: number | null;
  score: number;
  victory: number;
  victory_bonus: number;
  captures: number;
  capblocks: number;
  conquests: number;
  kills: number;
  deaths: number;
  team_kills: number;
  kd: number;
  rounds_played: number;
  maps_played: number;
}

export interface RecapTeam {
  team: "allies" | "axis";
  rounds: number;
  rounds_won: number;
  rounds_lost: number;
  rounds_draw: number;
}

export interface RecapMap {
  name: string;
  sequence: number;
  rounds: number;
  allies_wins: number;
  axis_wins: number;
  draws: number;
}

/** Humilhação: uma ocorrência real registrada nos eventos da noite. */
export interface RecapHumiliation {
  attacker: string;
  victim: string;
  weapon: string;
  map: string | null;
}

/** Dominação oficialmente registrada pelo sistema (evento `Domination`). */
export interface RecapDomination {
  attacker: string;
  victim: string;
  count: number;
  maps: string[];
}

export interface RecapInput {
  game_date: string;
  players: RecapPlayer[];
  teams: RecapTeam[];
  maps: RecapMap[];
  humiliations: RecapHumiliation[];
  dominations: RecapDomination[];
}

export interface RecapHighlight {
  category: string;
  nickname: string;
  value: number;
}

export interface RecapFacts {
  game_date: string;
  totals: {
    maps: number;
    rounds: number;
    players: number;
    kills: number;
    deaths: number;
    team_kills: number;
    captures: number;
    capblocks: number;
    conquests: number;
  };
  teams: RecapTeam[];
  maps: RecapMap[];
  /** Ranking oficial, na ordem já calculada pelo sistema. */
  ranking: RecapPlayer[];
  highlights: RecapHighlight[];
  humiliations: RecapHumiliation[];
  dominations: RecapDomination[];
  hasHumiliations: boolean;
  hasDominations: boolean;
}

function topBy(
  players: RecapPlayer[],
  category: string,
  pick: (p: RecapPlayer) => number,
): RecapHighlight | null {
  let best: RecapHighlight | null = null;
  for (const p of players) {
    const value = pick(p);
    if (value <= 0) continue;
    if (!best || value > best.value) best = { category, nickname: p.nickname, value };
  }
  return best;
}

/** Organiza os dados oficiais da noite. Função pura — não inventa nada. */
export function buildRecapFacts(input: RecapInput): RecapFacts {
  const players = [...(input.players ?? [])];
  const teams = input.teams ?? [];
  const maps = [...(input.maps ?? [])].sort((a, b) => a.sequence - b.sequence);
  const humiliations = input.humiliations ?? [];
  const dominations = (input.dominations ?? []).filter((d) => d.count > 0);

  const ranking = players.sort((a, b) => {
    const pa = a.ranking_position ?? Number.MAX_SAFE_INTEGER;
    const pb = b.ranking_position ?? Number.MAX_SAFE_INTEGER;
    if (pa !== pb) return pa - pb;
    return b.score - a.score;
  });

  const sum = (pick: (p: RecapPlayer) => number) => players.reduce((s, p) => s + pick(p), 0);

  const highlights = [
    topBy(players, "pontuacao", (p) => p.score),
    topBy(players, "vitorias", (p) => p.victory),
    topBy(players, "kd", (p) => p.kd),
    topBy(players, "bandeiras", (p) => p.captures),
    topBy(players, "bloqueios", (p) => p.capblocks),
    topBy(players, "conquistas", (p) => p.conquests),
    topBy(players, "kills", (p) => p.kills),
    topBy(players, "mortes", (p) => p.deaths),
    topBy(players, "team_kills", (p) => p.team_kills),
  ].filter((h): h is RecapHighlight => h !== null);

  return {
    game_date: input.game_date,
    totals: {
      maps: maps.length,
      rounds: maps.reduce((s, m) => s + m.rounds, 0),
      players: players.length,
      kills: sum((p) => p.kills),
      deaths: sum((p) => p.deaths),
      team_kills: sum((p) => p.team_kills),
      captures: sum((p) => p.captures),
      capblocks: sum((p) => p.capblocks),
      conquests: sum((p) => p.conquests),
    },
    teams,
    maps,
    ranking,
    highlights,
    humiliations,
    dominations,
    hasHumiliations: humiliations.length > 0,
    hasDominations: dominations.length > 0,
  };
}

const TEAM_LABEL: Record<string, string> = { allies: "Americanos", axis: "Alemães" };

/** Monta o prompt enviado ao gerador de texto. Somente fatos reais. */
export function buildRecapPrompt(facts: RecapFacts): string {
  const lines: string[] = [];
  lines.push(`DATA DA NOITE: ${facts.game_date}`);
  lines.push(
    `TOTAIS: ${facts.totals.maps} mapas, ${facts.totals.rounds} partidas, ${facts.totals.players} jogadores, ` +
      `${facts.totals.kills} kills, ${facts.totals.deaths} mortes, ${facts.totals.team_kills} team kills, ` +
      `${facts.totals.captures} bandeiras, ${facts.totals.capblocks} bloqueios, ${facts.totals.conquests} conquistas.`,
  );

  lines.push("EQUIPES:");
  for (const t of facts.teams) {
    lines.push(
      `- ${TEAM_LABEL[t.team] ?? t.team}: ${t.rounds_won} vitórias, ${t.rounds_lost} derrotas, ${t.rounds_draw} empates em ${t.rounds} partidas.`,
    );
  }

  lines.push("MAPAS (ordem cronológica):");
  for (const m of facts.maps) {
    lines.push(
      `- ${m.sequence}. ${m.name}: ${m.rounds} partidas (Americanos ${m.allies_wins} x ${m.axis_wins} Alemães, ${m.draws} empates).`,
    );
  }

  lines.push("RANKING OFICIAL:");
  for (const p of facts.ranking) {
    lines.push(
      `- ${p.ranking_position ?? "-"}º ${p.nickname}: ${p.score} pontos de score, ${p.ranking_points ?? 0} pontos de ranking, ` +
        `${p.victory} vitórias (${p.victory_bonus} com bônus), ${p.captures} bandeiras, ${p.capblocks} bloqueios, ` +
        `${p.conquests} conquistas, ${p.kills} kills, ${p.deaths} mortes, ${p.team_kills} TK, K/D ${p.kd}.`,
    );
  }

  if (facts.hasDominations) {
    lines.push("DOMINAÇÕES OFICIALMENTE REGISTRADAS:");
    for (const d of facts.dominations) {
      lines.push(
        `- ${d.attacker} dominou ${d.victim} ${d.count}x${d.maps.length ? ` (mapas: ${d.maps.join(", ")})` : ""}.`,
      );
    }
  } else {
    lines.push("DOMINAÇÕES OFICIALMENTE REGISTRADAS: nenhuma.");
  }

  if (facts.hasHumiliations) {
    lines.push("HUMILHAÇÕES REGISTRADAS:");
    for (const h of facts.humiliations) {
      lines.push(
        `- ${h.attacker} matou ${h.victim} com ${h.weapon}${h.map ? ` no mapa ${h.map}` : ""}.`,
      );
    }
  } else {
    lines.push("HUMILHAÇÕES REGISTRADAS: nenhuma.");
  }

  return lines.join("\n");
}

export const RECAP_SYSTEM_PROMPT = `Você escreve a "Resenha da Noite" do DEA — DOD Entre Amigos, um grupo de amigos que joga Day of Defeat desde 2006.

Escreva em português do Brasil, em tom descontraído, irreverente, provocativo, com zoação de amigo — como uma resenha depois da partida.

REGRAS ABSOLUTAS:
- Use SOMENTE os dados fornecidos. Não invente acontecimentos, armas, confrontos, diálogos, intenções ou situações.
- Não recalcule nem contradiga números; repita os números exatamente como recebidos.
- Não crie dominações. Só existem as dominações listadas como oficialmente registradas.
- Se não houver dominações, não escreva a seção de dominações.
- Se não houver humilhações, não escreva a seção de humilhações.
- Não transforme a resenha em tabela. É texto corrido, com humor.
- Não use a posição do ranking como único critério do "Dono da Noite", mas não contrarie o ranking oficial.

ESTRUTURA (markdown, use apenas as seções que tiverem dados):
### A NOITE EM POUCAS PALAVRAS
### 🏆 O DONO DA NOITE
### 🔥 AS DOMINAÇÕES
### 🚩 OS TRABALHADORES DAS BANDEIRAS
### 🧱 OS DONOS DOS BLOQUEIOS
### 💀 O MUSEU DAS HUMILHAÇÕES
### ⚔️ OS NÚMEROS DA GUERRA
### 🗺️ OS MAPAS DA NOITE
### 🎬 E ASSIM TERMINOU A NOITE

Selecione apenas os fatos que ajudam a contar a história da noite.`;

/** Nome público da arma: "Nome DEA" do cadastro ativo; senão, o nome técnico do log. */
export function resolveWeaponName(
  technical: string,
  weapons: { dod_name: string; dea_name: string | null; is_active: boolean }[],
): string {
  const key = technical.trim().toLowerCase();
  const w = weapons.find((x) => x.is_active && x.dod_name.trim().toLowerCase() === key);
  return w?.dea_name?.trim() || technical;
}
