import { useMemo, type ReactNode } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import { z } from "zod";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Award, Crown, Layers, Medal, Moon, Repeat, Star, Target, Trophy } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { PlayerIdentity } from "@/components/stats/PlayerIdentity";
import {
  AchievementBadge,
  AchievementCard,
  GOLD,
  GROUP_COLOR,
  LEVEL_COLOR,
  LevelPips,
  ProgressBar,
  RankEmblem,
} from "@/components/conquistas/ConquistasUI";
import { PlayerPicker, type PickerItem } from "@/components/conquistas/PlayerPicker";
import { fetchPublicPlayers, type PublicPlayer } from "@/lib/dea/players.queries";
import { fetchConquistas } from "@/lib/dea/conquistas.queries";
import {
  ACHIEVEMENTS,
  FOUNDER_YEAR,
  GROUPS,
  COLLECTION,
  INSIGNIA_GROUP,
  TOTAL_CARDS,
  MAX_LEVEL,
  RANKS,
  ROMAN,
  TOTAL_LEVELS,
  achievementStates,
  compareCollectors,
  formatThreshold,
  levelOf,
  rarity,
  summarize,
  type Achievement,
  type AchievementState,
  type PlayerAchievements,
  type PlayerSummary,
} from "@/lib/dea/conquistas.rules";

const TITLE = "Conquistas | DEA — DOD Entre Amigos";
const DESC = "Conquistas, insígnias, patentes e cartas dos jogadores do DEA, calculadas com os números reais das noites.";

export const Route = createFileRoute("/conquistas/")({
  validateSearch: zodValidator(z.object({ jogador: fallback(z.string(), "").default("") })),
  component: Conquistas,
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const fmt = (n: number) => n.toLocaleString("pt-BR");
const pctTxt = (r: number) => `${(r * 100).toLocaleString("pt-BR", { maximumFractionDigits: 0 })}%`;

interface Row {
  data: PlayerAchievements;
  player: PublicPlayer | undefined;
  summary: PlayerSummary;
}

function Conquistas() {
  const { jogador } = Route.useSearch();
  const navigate = useNavigate({ from: "/conquistas/" });
  const players = useQuery({ queryKey: ["public-players"], queryFn: fetchPublicPlayers });
  const data = useQuery({ queryKey: ["conquistas"], queryFn: fetchConquistas, staleTime: 300_000 });

  const rows = useMemo<Row[]>(() => {
    const byId = new Map((players.data ?? []).map((p) => [p.id, p]));
    return (data.data ?? [])
      .map((d) => ({ data: d, player: byId.get(d.player_id), summary: summarize(d.metrics) }))
      .filter((r) => r.player)
      .sort((a, b) => compareCollectors(a.summary, b.summary) || (a.player!.identity.name).localeCompare(b.player!.identity.name, "pt-BR"));
  }, [players.data, data.data]);
  const rare = useMemo(() => rarity(rows.map((r) => r.data)), [rows]);
  const pickerItems = useMemo<PickerItem[]>(
    () =>
      rows.map((r) => ({
        id: r.data.player_id,
        name: r.player!.identity.name,
        rankIndex: r.summary.rank.index,
        rankName: r.summary.rank.name,
        levels: r.summary.totalLevels,
        cards: r.summary.cards,
      })),
    [rows],
  );
  const selected = rows.find((r) => r.data.player_id === jogador);
  const pick = (id: string) => navigate({ search: { jogador: id }, replace: true });

  return (
    <div className="min-h-screen bg-coal flex flex-col">
      <Navbar />
      <main className="flex-grow pt-28 pb-24 px-4">
        <div className="max-w-7xl mx-auto">
          <header className="mb-6 grid gap-6 border-b border-border pb-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
            <div>
            <div className="flex items-center gap-2 mb-2">
              <Award className="w-4 h-4 text-heat-bad" />
              <span className="text-xs font-mono text-heat-bad uppercase tracking-widest">Sala de troféus</span>
            </div>
            <h1 className="text-5xl md:text-6xl mb-3">Conquistas</h1>
            <p className="text-sand text-base max-w-3xl">
              Cada noite conta para a sua coleção. Evolua suas conquistas, suba de patente e desbloqueie cartas ao alcançar o nível V.
            </p>
            <p className="mt-3 font-mono text-[11px] text-muted-foreground">Estatísticas reais do DEA · desde 05/01/2025</p>
            </div>
            <div className="grid grid-cols-3 gap-3 sm:gap-6">
              {[{ value: ACHIEVEMENTS.length, label: "Conquistas", icon: Medal }, { value: TOTAL_LEVELS, label: "Níveis", icon: Layers }, { value: RANKS.length, label: "Patentes", icon: Trophy }].map(({ value, label, icon: Icon }) => (
                <div key={label} className="rounded-sm border border-border bg-stats-panel px-4 py-3">
                  <Icon className="mb-2 h-4 w-4 text-heat-gold" aria-hidden />
                  <span className="block font-display text-3xl text-off-white">{value}</span>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-sand">{label}</span>
                </div>
              ))}
            </div>
          </header>

          <div className="mb-6 rounded-sm border border-border bg-stats-panel p-3 sm:p-4">
            <p className="mb-3 text-xs text-sand">Explore a coleção de um jogador ou compare todos na visão geral.</p>
            <PlayerPicker items={pickerItems} selected={jogador} onPick={pick} />
          </div>
          <nav aria-label="Seções de conquistas" className="mb-8 flex flex-wrap gap-2">
            {[...(selected ? [{ id: "proximas", label: "Próximos objetivos" }, { id: "insignias", label: "Insígnias" }] : [{ id: "colecionadores", label: "Colecionadores" }]), { id: "cartas", label: "Cartas" }, ...(selected ? GROUPS : [...GROUPS, INSIGNIA_GROUP]).map((g) => ({ id: g.id, label: g.title }))].map((item) => (
              <a key={item.id} href={`#${item.id}`} className="rounded-sm border border-border px-3 py-2 text-xs text-sand transition-colors hover:border-heat-gold/50 hover:bg-stats-panel hover:text-off-white focus-visible:outline-2 focus-visible:outline-heat-gold">{item.label}</a>
            ))}
          </nav>

          {data.isLoading || players.isLoading ? (
            <p className="mt-10 text-muted-foreground font-mono text-sm">Carregando conquistas…</p>
          ) : data.error ? (
            <p className="mt-10 text-heat-bad font-mono text-sm">Não foi possível carregar as conquistas.</p>
          ) : selected ? (
            <PlayerView row={selected} rare={rare} />
          ) : (
            <Overview rows={rows} rare={rare} onPick={pick} />
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}

function Section({ icon: Icon, title, subtitle, children, right, id }: { id?: string; icon: any; title: string; subtitle?: string; children: ReactNode; right?: ReactNode }) {
  return (
    <section id={id} className="mb-6 scroll-mt-24 bg-stats-panel border border-border/80 rounded-sm p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
        <div className="flex items-start gap-3 min-w-0">
          <Icon className="w-7 h-7 shrink-0 text-heat-gold mt-0.5" />
          <div className="min-w-0">
            <h2 className="text-2xl leading-none text-off-white">{title}</h2>
            {subtitle && <p className="mt-1.5 text-xs sm:text-sm text-muted-foreground">{subtitle}</p>}
          </div>
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

// Visão geral ------------------------------------------------------------------------------------

function Overview({ rows, rare, onPick }: { rows: Row[]; rare: Map<string, number[]>; onPick: (id: string) => void }) {
  const holders = (a: Achievement) =>
    rows
      .filter((r) => levelOf(a.levels, r.data.metrics[a.metric] ?? 0) >= MAX_LEVEL)
      .map((r) => ({ id: r.data.player_id, name: r.player!.identity.name }));
  const leader = (a: Achievement) => {
    const best = [...rows].sort((x, y) => (y.data.metrics[a.metric] ?? 0) - (x.data.metrics[a.metric] ?? 0))[0];
    return best ? { name: best.player!.identity.name, value: best.data.metrics[a.metric] ?? 0 } : null;
  };
  const cardsOut = COLLECTION.filter((a) => holders(a).length > 0).length;

  return (
    <>
      <Section id="colecionadores" icon={Trophy} title="Quadro de colecionadores" subtitle={`Níveis somados nas 30 conquistas e 5 insígnias (máximo ${TOTAL_LEVELS}) e cartas ganhas. Clique para ver as conquistas de cada um.`}>
        <div className="grid gap-2 md:hidden">
          {rows.map((r, i) => (
            <button key={r.data.player_id} type="button" onClick={() => onPick(r.data.player_id)} aria-label={`Ver conquistas de ${r.player!.identity.name}`} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-sm border border-border bg-coal/40 p-3 text-left transition-colors hover:border-heat-gold/50 focus-visible:outline-2 focus-visible:outline-heat-gold">
              <span className={`w-6 font-mono text-sm ${i < 3 ? "text-heat-gold" : "text-muted-foreground"}`}>{i + 1}</span>
              <div className="min-w-0"><PlayerIdentity identity={r.player!.identity} /><div className="mt-2 flex flex-wrap gap-x-3 text-[11px] text-sand"><span>{r.summary.rank.name}</span><span>{r.summary.totalLevels}/{TOTAL_LEVELS} níveis</span><span>{r.summary.cards}/{TOTAL_CARDS} cartas</span></div></div>
              <ArrowUpRight className="h-4 w-4 text-sand" aria-hidden />
            </button>
          ))}
        </div>
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground text-left">
                <th className="py-2 pr-3 w-10">#</th>
                <th className="py-2 pr-3">Jogador</th>
                <th className="py-2 pr-3">Patente</th>
                <th className="py-2 pr-3 min-w-48">Níveis</th>
                <th className="py-2 text-right">Cartas</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.data.player_id} className="border-t border-border/60 transition-colors hover:bg-coal/40">
                  <td className="py-3 pr-3 font-mono text-sand">{i + 1}</td>
                  <td className="py-2.5 pr-3">
                    <button type="button" aria-label={`Ver conquistas de ${r.player!.identity.name}`} onClick={() => onPick(r.data.player_id)} className="rounded-sm text-left focus-visible:outline-2 focus-visible:outline-heat-gold"><PlayerIdentity identity={r.player!.identity} /></button>
                  </td>
                  <td className="py-2.5 pr-3">
                    <span className="inline-flex items-center gap-2">
                      <RankEmblem index={r.summary.rank.index} size={32} />
                      <span className="text-off-white">{r.summary.rank.name}</span>
                    </span>
                  </td>
                  <td className="py-2.5 pr-3">
                    <div className="flex items-center gap-3">
                      <ProgressBar ratio={r.summary.totalLevels / TOTAL_LEVELS} />
                      <span className="w-16 shrink-0 text-right font-mono text-xs text-sand whitespace-nowrap">
                        {r.summary.totalLevels}/{TOTAL_LEVELS}
                      </span>
                    </div>
                  </td>
                  <td className="py-2.5 text-right font-mono" style={{ color: r.summary.cards ? GOLD : undefined }}>
                    {r.summary.cards}/{TOTAL_CARDS}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <RankLegend />
      </Section>

      <Section id="cartas" icon={Layers} title="Galeria de cartas" subtitle={`Uma carta para cada conquista ou insígnia no nível V. ${cardsOut} de ${TOTAL_CARDS} cartas já têm dono.`}>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
          {COLLECTION.map((a) => {
            const h = holders(a);
            return <AchievementCard key={a.id} a={a} owned={h.length > 0} holders={h} />;
          })}
        </div>
      </Section>

      {[...GROUPS, INSIGNIA_GROUP].map((g) => (
        <Section key={g.id} id={g.id} icon={g.id === "insignias" ? Award : Medal} title={g.title} subtitle={`${g.subtitle} Em cada nível, o % de jogadores que já chegou lá.`}>
          <div className="grid gap-3 lg:grid-cols-2">
            {COLLECTION.filter((a) => a.group === g.id).map((a) => {
              const lead = leader(a);
              const r = rare.get(a.id) ?? [];
              return (
                <div key={a.id} className="flex gap-4 rounded-sm border border-border/70 bg-coal/40 p-3">
                  <AchievementBadge a={a} level={0} size={52} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-col gap-1 xl:flex-row xl:items-baseline xl:justify-between xl:gap-2">
                      <h3 className="text-lg leading-tight text-off-white">{a.name}</h3>
                      {lead && (
                        <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                          Recorde: {lead.name} · {formatThreshold(a, lead.value)}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">{a.describe("…")}</p>
                    <div className="mt-2 grid grid-cols-5 gap-1.5">
                      {a.levels.map((t, i) => (
                        <div key={i} className="rounded-sm border border-border/60 px-1.5 py-1 text-center">
                          <div className="font-mono text-[10px]" style={{ color: LEVEL_COLOR[i + 1] }}>
                            {ROMAN[i]} · {formatThreshold(a, t)}
                          </div>
                          <div className="font-mono text-[11px] text-off-white">{pctTxt(r[i] ?? 0)}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </Section>
      ))}
    </>
  );
}

function RankLegend() {
  return (
    <details className="mt-5 border-t border-border/60 pt-4"><summary className="cursor-pointer text-xs text-sand focus-visible:outline-2 focus-visible:outline-heat-gold">Como evoluir de patente</summary><div className="mt-4 flex flex-wrap gap-4">
      {RANKS.map((r, i) => (
        <span key={r.name} className="inline-flex items-center gap-2 text-xs text-muted-foreground">
          <RankEmblem index={i} size={26} />
          <span>
            <span className="text-off-white">{r.name}</span> · {r.min} níveis
          </span>
        </span>
      ))}
    </div></details>
  );
}

// Jogador ----------------------------------------------------------------------------------------

function PlayerView({ row, rare }: { row: Row; rare: Map<string, number[]> }) {
  const states = achievementStates(row.data.metrics);
  const { summary } = row;
  const nextRank = summary.rank.next;
  const fromMin = RANKS[summary.rank.index]!.min;
  const upcoming = states.filter((s) => s.next != null).sort((a, b) => b.ratio - a.ratio || a.achievement.card - b.achievement.card).slice(0, 3);
  const reached = states.filter((s) => s.level > 0).sort((a, b) => b.level - a.level || a.achievement.card - b.achievement.card);

  return (
    <>
      <section className="mb-6 grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="bg-stats-panel border border-border/80 rounded-sm p-5 sm:p-6">
          <PlayerIdentity identity={row.player!.identity} size="lg" showSince />
          <div className="mt-6 flex flex-wrap items-baseline justify-between gap-3">
            <span className="text-lg text-off-white">
              {summary.totalLevels}/{TOTAL_LEVELS} níveis alcançados{" "}
              <span className="text-muted-foreground">({pctTxt(summary.totalLevels / TOTAL_LEVELS)})</span>
            </span>
            <span className="font-mono text-sm" style={{ color: GOLD }}>
              {summary.cards}/{TOTAL_CARDS} cartas
            </span>
          </div>
          <ProgressBar ratio={summary.totalLevels / TOTAL_LEVELS} className="h-3 mt-2" color={GOLD} />
          <p className="mt-3 text-xs text-sand">Cada conquista ou insígnia no nível V desbloqueia uma carta. <a href="#cartas" className="underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-heat-gold">Ver coleção</a></p>
          <details className="mt-4">
            <summary className="cursor-pointer text-sm text-sand focus-visible:outline-2 focus-visible:outline-heat-gold">Conquistas com níveis alcançados ({reached.length})</summary>
          <div className="mt-3 flex flex-wrap gap-2">
            {reached.map((s) => (
              <span key={s.achievement.id} title={`${s.achievement.name} · nível ${ROMAN[s.level - 1]}`}>
                <AchievementBadge a={s.achievement} level={s.level} size={46} />
              </span>
            ))}

          </div></details>
        </div>
        <div className="bg-stats-panel border border-border/80 rounded-sm p-5 sm:p-6 flex flex-col items-center text-center">
          <span className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">Patente</span>
          <RankEmblem index={summary.rank.index} size={104} />
          <span className="mt-2 text-3xl font-display text-off-white">{summary.rank.name}</span>
          {nextRank ? (
            <div className="mt-4 w-full">
              <ProgressBar ratio={(summary.totalLevels - fromMin) / (nextRank.min - fromMin)} color={GOLD} />
              <p className="mt-2 text-xs text-muted-foreground">
                Faltam {nextRank.min - summary.totalLevels} níveis para {nextRank.name}
              </p>
            </div>
          ) : (
            <p className="mt-4 text-xs text-sand">Patente máxima do DEA.</p>
          )}
        </div>
      </section>

      {upcoming.length > 0 && (
        <Section id="proximas" icon={Target} title="Mais perto de conquistar" subtitle="Objetivos com maior avanço dentro do nível atual. Os valores acumulados continuam preservados.">
          <div className="grid gap-3 md:grid-cols-3">
            {upcoming.map((s) => (
              <a key={s.achievement.id} href={`#${s.achievement.group}`} className="group rounded-sm border border-border bg-coal/40 p-4 transition-colors hover:border-heat-gold/60 focus-visible:outline-2 focus-visible:outline-heat-gold">
                <div className="flex items-center justify-between gap-3"><span className="text-xs text-sand">Próximo nível: {ROMAN[s.level]}</span><ArrowUpRight className="h-4 w-4 text-heat-gold" aria-hidden /></div>
                <h3 className="mt-2 text-xl text-off-white">{s.achievement.name}</h3>
                <p className="mt-1 text-sm text-sand">Faltam {formatThreshold(s.achievement, Math.max(0, s.next! - s.value))} {s.achievement.unit}</p>
                <ProgressBar ratio={s.ratio} color={GROUP_COLOR[s.achievement.group]} className="mt-3 h-2" />
                <p className="mt-2 text-xs text-muted-foreground">{pctTxt(s.ratio)} do caminho entre os níveis</p>
              </a>
            ))}
          </div>
        </Section>
      )}
      <Insignias row={row} states={states} />

      {GROUPS.map((g) => (
        <Section key={g.id} id={g.id} icon={Medal} title={g.title} subtitle={`${g.subtitle} A barra mede o avanço entre o nível alcançado e o próximo, não o total acumulado.`}>
          <div className="divide-y divide-border/60">
            {states
              .filter((s) => s.achievement.group === g.id)
              .map((s) => {
                const a = s.achievement;
                const r = rare.get(a.id) ?? [];
                return (
                  <div key={a.id} className="grid gap-3 py-4 lg:grid-cols-[minmax(0,1fr)_minmax(15rem,0.8fr)] lg:items-center lg:gap-6">
                    <div className="flex items-center gap-3 min-w-0">
                      <AchievementBadge a={a} level={s.level} size={56} />
                      <div className="min-w-0">
                        <h3 className={`text-lg leading-tight ${s.level ? "text-off-white" : "text-muted-foreground"}`}>
                          {a.name} {s.level > 0 && <span className="font-mono text-sm" style={{ color: LEVEL_COLOR[s.level] }}>{ROMAN[s.level - 1]}</span>}
                        </h3>
                        <p className="text-sm text-muted-foreground">
                          {s.next != null ? a.describe(formatThreshold(a, s.next)) : `${a.describe(formatThreshold(a, a.levels[4]))}. Concluída!`}
                        </p>
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center justify-between font-mono text-[11px] text-muted-foreground">
                        <span className="inline-flex items-center gap-2"><LevelPips level={s.level} /><span>Nível {ROMAN[s.level - 1] ?? "0"} de V</span></span>
                        <span>
                          <span className="text-off-white">{formatThreshold(a, s.value)}</span>
                          {` ${a.unit}` }
                        </span>
                      </div>
                      <p className="mt-2 flex flex-wrap justify-between gap-1 text-xs text-sand"><span>{s.next != null ? `Próxima meta: ${formatThreshold(a, s.next)} ${a.unit}` : "Todos os níveis alcançados"}</span><span>{pctTxt(s.ratio)} entre níveis</span></p>
                      <ProgressBar ratio={s.ratio} className="h-1.5 mt-1.5" color={s.level >= MAX_LEVEL ? GOLD : GROUP_COLOR[a.group]} />
                    <div className="mt-2 text-xs text-muted-foreground">
                      {s.level > 0 ? (
                        <span>Alcançado por <span className="text-sand">{pctTxt(r[s.level - 1] ?? 0)}</span> dos jogadores · nível {ROMAN[s.level - 1]}</span>
                      ) : (
                        <span>Nenhum nível alcançado ainda</span>
                      )}
                    </div>
                    </div>
                  </div>
                );
              })}
          </div>
        </Section>
      ))}

      <Section id="cartas" icon={Layers} title="Cartas" subtitle={`Uma carta para cada conquista ou insígnia levada ao nível V. ${summary.cards} de ${TOTAL_CARDS} na coleção.`}>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
          {[...states]
            .sort((a, b) => Number(b.level >= MAX_LEVEL) - Number(a.level >= MAX_LEVEL) || a.achievement.card - b.achievement.card)
            .map((s) => (
              <AchievementCard
                key={s.achievement.id}
                a={s.achievement}
                owned={s.level >= MAX_LEVEL}
                level={s.level}
                {...(s.level >= MAX_LEVEL ? { record: formatThreshold(s.achievement, s.value) } : {})}
              />
            ))}
        </div>
      </Section>
    </>
  );
}

const INSIGNIA_ICON: Record<string, any> = { tenure: Star, month_champion: Crown, month_podium: Medal, full_months: Moon, night_streak: Repeat };
const MEDAL_COLOR = ["oklch(0.83 0.12 88)", "oklch(0.8 0.02 250)", "oklch(0.62 0.09 55)"];

function Insignias({ row, states }: { row: Row; states: AchievementState[] }) {
  const founder = (row.data.start_year ?? 9999) <= FOUNDER_YEAR;
  return (
    <Section id="insignias" icon={Award} title="Insígnias" subtitle="Tempo de casa, títulos do mês e presença contam para a patente e dão carta no nível V. Meses e anos só contam depois de encerrados.">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {founder && (
          <div className="flex items-center gap-4 rounded-sm border p-3" style={{ borderColor: GOLD, background: "color-mix(in oklab, var(--color-heat-gold) 8%, var(--color-coal))" }}>
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full border-2" style={{ borderColor: GOLD, color: GOLD }}>
              <Crown className="h-7 w-7" />
            </span>
            <div>
              <h3 className="text-lg leading-tight text-off-white">Fundador</h3>
              <p className="text-sm text-muted-foreground">No DEA desde {row.data.start_year}, o primeiro ano do grupo.</p>
            </div>
          </div>
        )}
        {states.filter((s) => s.achievement.group === "insignias").map(({ achievement: ins, value, level, next, ratio }) => {
          const Icon = INSIGNIA_ICON[ins.id] ?? Star;
          const color = (level >= MAX_LEVEL ? GOLD : level ? LEVEL_COLOR[level] : undefined) ?? "var(--color-muted-foreground)";
          return (
            <div key={ins.id} className="flex items-center gap-4 rounded-sm border border-border/70 bg-coal/40 p-3">
              <span className="relative grid h-14 w-14 shrink-0 place-items-center rounded-full border-2" style={{ borderColor: color, color, opacity: level ? 1 : 0.55 }}>
                <Icon className="h-7 w-7" />
                {level > 0 && (
                  <span className="absolute -bottom-1 rounded-sm px-1 font-mono text-[10px] font-bold text-coal" style={{ background: LEVEL_COLOR[level] }}>
                    {ROMAN[level - 1]}
                  </span>
                )}
              </span>
              <div className="min-w-0 flex-1">
                <h3 className={`text-lg leading-tight ${level ? "text-off-white" : "text-muted-foreground"}`}>{ins.name}</h3>
                <p className="text-xs text-muted-foreground">{next != null ? ins.describe(fmt(next)) : "Nível máximo."}</p>
                <p className="mt-1 text-[11px] text-sand">Nível {ROMAN[level - 1] ?? "0"} de V{next != null ? ` · ${pctTxt(ratio)} entre níveis` : " · Concluída"}</p>
                <div className="mt-1.5 flex items-center gap-2">
                  <ProgressBar ratio={ratio} className="h-1.5" color={color} />
                  <span className="whitespace-nowrap font-mono text-[11px] text-off-white">
                    {fmt(value)}
                    {next != null && <span className="text-muted-foreground"> / {fmt(next)}</span>}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
        <div className="flex items-center gap-4 rounded-sm border border-border/70 bg-coal/40 p-3">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full border-2 border-border text-muted-foreground">
            <Trophy className="h-7 w-7" />
          </span>
          <div className="min-w-0">
            <h3 className="text-lg leading-tight text-off-white">Campeão do ano</h3>
            {row.data.year_medals.length ? (
              <div className="mt-1 flex flex-wrap gap-2">
                {row.data.year_medals.map((m) => (
                  <span key={m.year} className="inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 font-mono text-xs" style={{ borderColor: MEDAL_COLOR[m.position - 1], color: MEDAL_COLOR[m.position - 1] }}>
                    <Medal className="h-3.5 w-3.5" /> {m.year} · {m.position}º
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">Medalha de ouro, prata ou bronze para o top 3 de cada ano encerrado.</p>
            )}
          </div>
        </div>
      </div>
    </Section>
  );
}
