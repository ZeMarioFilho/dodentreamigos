import { useMemo, useState, type ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  CalendarDays,
  CalendarRange,
  Crosshair,
  Flag,
  Flame,
  Handshake,
  Info,
  Map as MapIcon,
  Medal,
  Shield,
  Skull,
  Swords,
  Trophy,
  User,
  Users,
} from "lucide-react";
import { fmtDate } from "@/components/stats/MapStats";
import { Panel, StatsPageHeader, fmtDec, fmtInt } from "@/components/stats/StatsBlocks";
import { resolveMapIdentity } from "@/lib/admin/cadastros";
import { fetchWeaponCatalog, weaponLabel, type WeaponInfo } from "@/lib/dea/confronto.queries";
import { fetchDuos, type DuosData } from "@/lib/dea/duplas.queries";
import {
  duoChemistry,
  overallRows,
  rankDuos,
  sideRows,
  topPerRound,
  type DuoChemistry,
  type DuoOrder,
  type DuoTotals,
  type RankedDuo,
} from "@/lib/dea/duplas.rules";
import { monthLabel } from "@/lib/dea/jogador.queries";
import { periodKd } from "@/lib/dea/period.rules";
import { fetchPublicPlayers, type PublicPlayer } from "@/lib/dea/players.queries";

const TITLE = "Duplas | DEA — DOD Entre Amigos";
const DESCRIPTION = "As melhores duplas do DEA: no geral, por ano, por mês, por mapa e com a mesma arma.";

export const Route = createFileRoute("/estatisticas/duplas")({
  component: Duplas,
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

const GOOD = "var(--color-heat-good)";
const BAD = "var(--color-heat-bad)";
const GOLD = "var(--color-heat-gold)";

/** Uma casa decimal: as primeiras duplas costumam ficar a menos de 1% uma da outra. */
const pctTxt = (v: number) => `${(v * 100).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;

/** Tudo o que os blocos precisam para transformar o número da dupla em nomes e totais. */
interface Ctx {
  data: DuosData;
  pairs: Map<number, DuoTotals>;
  players: Map<string, PublicPlayer>;
  chemistry: Map<number, DuoChemistry>;
}

function Duplas() {
  const players = useQuery({ queryKey: ["public-players"], queryFn: fetchPublicPlayers });
  const weapons = useQuery({ queryKey: ["weapon-catalog"], queryFn: fetchWeaponCatalog, staleTime: 3600_000 });
  const duos = useQuery({ queryKey: ["duos"], queryFn: fetchDuos, staleTime: 300_000 });

  const ctx = useMemo<Ctx | null>(() => {
    if (!duos.data || !players.data) return null;
    const totals = new Map(duos.data.players.map((p) => [p.player_id, p]));
    const chemistry = new Map<number, DuoChemistry>();
    for (const p of duos.data.pairs) {
      const c = duoChemistry(p, totals);
      if (c) chemistry.set(p.id, c);
    }
    return {
      data: duos.data,
      pairs: new Map(duos.data.pairs.map((p) => [p.id, p])),
      players: new Map(players.data.map((p) => [p.id, p])),
      chemistry,
    };
  }, [duos.data, players.data]);

  const failed = duos.isError || players.isError;

  return (
    <div className="min-w-0">
      <StatsPageHeader
        eyebrow="Parcerias"
        title="Duplas"
        subtitle="Quem rende mais quando joga no mesmo time: no geral, por ano, por mês, por mapa e com a mesma arma."
        icon={Handshake}
      />
      {failed && <p className="text-sm text-heat-bad font-mono">Não foi possível carregar as duplas agora. Tente de novo em instantes.</p>}
      {!failed && !ctx && <p className="text-sm text-muted-foreground font-mono">Formando as duplas...</p>}
      {ctx && ctx.data.pairs.length === 0 && (
        <div className="border border-dashed border-border rounded-sm p-10 text-center text-muted-foreground">
          Ainda não há duplas com rounds suficientes no mesmo time.
        </div>
      )}
      {ctx && ctx.data.pairs.length > 0 && <DuosView ctx={ctx} catalog={weapons.data} />}
    </div>
  );
}

function DuosView({ ctx, catalog }: { ctx: Ctx; catalog: Map<string, WeaponInfo> | undefined }) {
  const { data } = ctx;
  const overall = useMemo(() => rankDuos(overallRows(data.pairs)), [data]);
  const eligible = overall.rows.map((r) => ctx.pairs.get(r.id)!);
  return (
    <div className="space-y-8">
      <Champions ctx={ctx} rows={overall.rows} />
      <Highlights ctx={ctx} eligible={eligible} />
      <OverallTable ctx={ctx} rows={overall.rows} min={overall.min} />
      <Years ctx={ctx} />
      <Months ctx={ctx} />
      <Maps ctx={ctx} />
      <Weapons ctx={ctx} catalog={catalog} />
      <Sides ctx={ctx} />
      <Chemistry ctx={ctx} eligible={eligible} />
      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="w-4 h-4 shrink-0 mt-0.5" />
        <span>
          Uma dupla são dois jogadores no mesmo time, no mesmo round. A melhor é a que vence a maior parte dos rounds que joga junta; no
          empate, vale quem jogou mais rounds. Para entrar em cada ranking, a dupla precisa ter pelo menos 1/4 dos rounds da dupla que mais
          jogou naquele ano, mês, mapa ou arma, e nunca menos de 10. São {fmtInt(data.total_rounds)} rounds, de {fmtDate(data.first_night)} a{" "}
          {fmtDate(data.last_night)}.
        </span>
      </p>
    </div>
  );
}

/* ---------------------------------------------------------------- Identidade da dupla */

function duoPlayers(id: number, ctx: Ctx): { id: string; name: string; avatarUrl: string | null }[] {
  const pair = ctx.pairs.get(id);
  if (!pair) return [];
  return [pair.x, pair.y]
    .map((pid) => {
      const ident = ctx.players.get(pid)?.identity;
      return { id: pid, name: ident?.name ?? "Ex-jogador", avatarUrl: ident?.avatarUrl ?? null };
    })
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

const duoName = (id: number, ctx: Ctx) =>
  duoPlayers(id, ctx)
    .map((p) => p.name)
    .join(" e ");

function Avatar({ url, className }: { url: string | null; className: string }) {
  const [broken, setBroken] = useState(false);
  if (url && !broken) {
    return <img src={url} alt="" loading="lazy" onError={() => setBroken(true)} className={`shrink-0 rounded-sm border border-border bg-coal object-cover ${className}`} />;
  }
  return (
    <span className={`grid shrink-0 place-items-center rounded-sm border border-border bg-coal ${className}`}>
      <User className="h-1/2 w-1/2 text-military-green" />
    </span>
  );
}

/** Fotos e nomes da dupla; o link abre o Confronto, que detalha os dois lado a lado. */
function Duo({ id, ctx }: { id: number; ctx: Ctx }) {
  const [a, b] = duoPlayers(id, ctx);
  if (!a || !b) return null;
  return (
    <Link
      to="/estatisticas/confronto"
      search={{ a: a.id, b: b.id }}
      title="Ver os dois lado a lado"
      className="flex min-w-0 items-center gap-2.5 text-off-white hover:text-sand"
    >
      <span className="flex shrink-0">
        <Avatar url={a.avatarUrl} className="h-8 w-8" />
        <Avatar url={b.avatarUrl} className="-ml-1.5 h-8 w-8" />
      </span>
      <span className="min-w-0 leading-snug">
        {a.name} <span className="text-muted-foreground">e</span> {b.name}
      </span>
    </Link>
  );
}

/* ---------------------------------------------------------------- Campeões */

function Champions({ ctx, rows }: { ctx: Ctx; rows: RankedDuo[] }) {
  const first = rows[0];
  if (!first) return null;
  const pair = ctx.pairs.get(first.id)!;
  const chem = ctx.chemistry.get(first.id);
  const [a, b] = duoPlayers(first.id, ctx);
  const runnersUp = rows.slice(1, 3);
  return (
    <section className="relative overflow-hidden rounded-sm border border-sand/20 bg-stats-panel p-5 military-grid sm:p-8">
      <div className="relative grid gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(19rem,0.55fr)] xl:items-stretch">
        <div className="flex min-w-0 flex-col gap-6 sm:flex-row sm:items-center">
          <div className="flex shrink-0">
            <Avatar url={a?.avatarUrl ?? null} className="h-28 w-28 border-2 border-sand/60 sm:h-36 sm:w-36" />
            <Avatar url={b?.avatarUrl ?? null} className="-ml-4 h-28 w-28 border-2 border-sand/60 sm:h-36 sm:w-36" />
          </div>
          <div className="min-w-0">
            <div className="mb-2 flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-heat-gold">
              <Trophy className="h-4 w-4 shrink-0" /> Melhor dupla do DEA
            </div>
            <h2 className="break-words text-4xl leading-none sm:text-5xl">{duoName(first.id, ctx)}</h2>
            <p className="mt-3 max-w-xl text-sm text-muted-foreground">
              Venceram {fmtInt(first.won)} dos {fmtInt(first.rounds)} rounds que jogaram no mesmo time, em {fmtInt(pair.nights)} noites.
              {chem && chem.gain > 0 && ` Quando um joga sem o outro, a média cai para ${pctTxt(chem.apart)}.`}
            </p>
            <Link
              to="/estatisticas/confronto"
              search={{ a: a?.id ?? "", b: b?.id ?? "" }}
              className="mt-5 inline-flex items-center gap-2 rounded-sm border border-sand/50 bg-sand px-3.5 py-2.5 font-mono text-[10px] font-semibold uppercase tracking-widest text-coal transition-colors hover:border-heat-gold hover:bg-heat-gold"
            >
              <Swords className="h-4 w-4" /> Ver os dois lado a lado
            </Link>
          </div>
        </div>

        <aside aria-label="Resumo da melhor dupla" className="flex min-w-0 flex-col justify-between gap-6 rounded-sm border border-sand/20 bg-coal/60 p-5">
          <div className="flex items-end gap-3">
            <strong className="font-display text-7xl font-normal leading-none text-heat-gold">{pctTxt(first.winRate)}</strong>
            <span className="pb-1 text-xs text-muted-foreground">
              dos rounds
              <span className="block text-sand">vencidos juntos</span>
            </span>
          </div>
          <ol className="space-y-3 border-t border-border/80 pt-4 text-sm">
            {runnersUp.map((r, i) => (
              <li key={r.id} className="flex items-center justify-between gap-3">
                <span className="flex min-w-0 items-center gap-2">
                  <span className="font-mono text-muted-foreground">{i + 2}º</span>
                  <Duo id={r.id} ctx={ctx} />
                </span>
                <span className="font-mono tabular-nums text-off-white">{pctTxt(r.winRate)}</span>
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- Destaques */

function Highlight({ label, value, detail, id, ctx, icon: Icon }: { label: string; value: string; detail: string; id: number; ctx: Ctx; icon: any }) {
  return (
    <div className="relative flex min-w-0 flex-col gap-2 overflow-hidden rounded-sm border border-border/80 bg-coal/40 px-4 py-3">
      <Icon className="absolute -bottom-2 -right-1 h-12 w-12 text-sand opacity-[0.08]" />
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-display text-4xl leading-none tabular-nums" style={{ color: GOLD }}>
        {value}
      </div>
      <div className="text-sm">
        <Duo id={id} ctx={ctx} />
      </div>
      <div className="mt-auto text-xs text-muted-foreground">{detail}</div>
    </div>
  );
}

function Highlights({ ctx, eligible }: { ctx: Ctx; eligible: DuoTotals[] }) {
  const r = ctx.data.records;
  const kills = topPerRound(eligible, "kills");
  const flags = topPerRound(eligible, "captures");
  const blocks = topPerRound(eligible, "capblocks");
  const oneTwo = [...ctx.data.pairs].sort((a, b) => b.one_two - a.one_two || a.nights - b.nights)[0];
  return (
    <Panel icon={Medal} title="Recordes de dupla" subtitle="As marcas que uma dupla já fez jogando no mesmo time. Kills, bandeiras e bloqueios somam os dois.">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {r.streak && (
          <Highlight
            icon={Flame}
            label="Maior sequência de rounds vencidos"
            value={fmtInt(r.streak.n)}
            id={r.streak.id}
            ctx={ctx}
            detail={r.streak.d1 === r.streak.d2 ? `em ${fmtDate(r.streak.d1)}` : `de ${fmtDate(r.streak.d1)} a ${fmtDate(r.streak.d2)}`}
          />
        )}
        {r.night_wins && (
          <Highlight
            icon={Trophy}
            label="Mais rounds vencidos numa noite"
            value={fmtInt(r.night_wins.w)}
            id={r.night_wins.id}
            ctx={ctx}
            detail={`em ${fmtInt(r.night_wins.n)} rounds, ${fmtDate(r.night_wins.game_date)}`}
          />
        )}
        {r.night_kills && (
          <Highlight
            icon={Crosshair}
            label="Mais kills numa noite"
            value={fmtInt(r.night_kills.k)}
            id={r.night_kills.id}
            ctx={ctx}
            detail={`em ${fmtInt(r.night_kills.n)} rounds, ${fmtDate(r.night_kills.game_date)}`}
          />
        )}
        {r.round_kills && (
          <Highlight
            icon={Swords}
            label="Mais kills num round"
            value={fmtInt(r.round_kills.k)}
            id={r.round_kills.id}
            ctx={ctx}
            detail={`${resolveMapIdentity(r.round_kills).name}, ${fmtDate(r.round_kills.game_date)}`}
          />
        )}
        {kills && <Highlight icon={Skull} label="Dupla mais letal" value={fmtDec(kills.value)} id={kills.pair.id} ctx={ctx} detail="kills por round, em média" />}
        {flags && <Highlight icon={Flag} label="Dupla das bandeiras" value={fmtDec(flags.value)} id={flags.pair.id} ctx={ctx} detail="bandeiras por round, em média" />}
        {blocks && <Highlight icon={Shield} label="Dupla muralha" value={fmtDec(blocks.value)} id={blocks.pair.id} ctx={ctx} detail="bloqueios por round, em média" />}
        {oneTwo && oneTwo.one_two > 0 && (
          <Highlight icon={Medal} label="Mais dobradinhas" value={fmtInt(oneTwo.one_two)} id={oneTwo.id} ctx={ctx} detail="noites com os dois em 1º e 2º" />
        )}
      </div>
    </Panel>
  );
}

/* ---------------------------------------------------------------- Ranking geral */

function MoreButton({ open, onClick, label }: { open: boolean; onClick: () => void; label: string }) {
  return (
    <button type="button" aria-expanded={open} onClick={onClick} className="mt-4 text-[11px] font-mono uppercase tracking-widest text-sand hover:underline">
      {open ? "Mostrar menos" : label}
    </button>
  );
}

function OverallTable({ ctx, rows, min }: { ctx: Ctx; rows: RankedDuo[]; min: number }) {
  const [all, setAll] = useState(false);
  const shown = all ? rows : rows.slice(0, 10);
  return (
    <Panel
      icon={Users}
      title="Melhores duplas no geral"
      subtitle={`Pelo % de rounds vencidos no mesmo time. Conta só quem jogou pelo menos ${fmtInt(min)} rounds junto. "Separados" é a média dos dois nos rounds sem o parceiro.`}
    >
      <div className="overflow-x-auto">
        <table className="w-full text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-border text-xs text-muted-foreground">
              <th className="py-2 text-left font-normal">Dupla</th>
              <th className="py-2 pl-3 text-right font-normal">Juntos</th>
              <th className="py-2 pl-3 text-right font-normal">Separados</th>
              <th className="hidden py-2 pl-3 text-right font-normal sm:table-cell">Rounds</th>
              <th className="hidden py-2 pl-3 text-right font-normal md:table-cell">Noites</th>
              <th className="hidden py-2 pl-3 text-right font-normal md:table-cell">Kills por round</th>
              <th className="hidden py-2 pl-3 text-right font-normal sm:table-cell">K/D</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((d, i) => {
              const chem = ctx.chemistry.get(d.id);
              return (
                <tr key={d.id} className="border-b border-border/30 transition-colors hover:bg-military-green/10">
                  <td className="py-2">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="w-6 shrink-0 font-mono text-muted-foreground">{i + 1}.</span>
                      <Duo id={d.id} ctx={ctx} />
                    </span>
                  </td>
                  <td className="py-2 pl-3 text-right font-mono font-bold tabular-nums text-off-white">{pctTxt(d.winRate)}</td>
                  <td className="py-2 pl-3 text-right font-mono tabular-nums text-muted-foreground">{chem ? pctTxt(chem.apart) : "--"}</td>
                  <td className="hidden py-2 pl-3 text-right font-mono tabular-nums text-muted-foreground sm:table-cell">{fmtInt(d.rounds)}</td>
                  <td className="hidden py-2 pl-3 text-right font-mono tabular-nums text-muted-foreground md:table-cell">{fmtInt(ctx.pairs.get(d.id)!.nights)}</td>
                  <td className="hidden py-2 pl-3 text-right font-mono tabular-nums text-off-white md:table-cell">{fmtDec(d.killsPerRound)}</td>
                  <td className="hidden py-2 pl-3 text-right font-mono tabular-nums text-off-white sm:table-cell">{fmtDec(periodKd(d.kills, d.deaths))}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {rows.length > 10 && <MoreButton open={all} onClick={() => setAll((v) => !v)} label={`Ver as ${rows.length} duplas`} />}
    </Panel>
  );
}

/* ---------------------------------------------------------------- Ano, mês, mapa e arma */

function Top3({ title, rows, ctx, note }: { title: ReactNode; rows: RankedDuo[]; ctx: Ctx; note?: string | undefined }) {
  return (
    <div className="min-w-0 rounded-sm border border-border/80 bg-coal/40 p-4">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h3 className="text-2xl leading-none">{title}</h3>
        {note && <span className="text-xs text-muted-foreground">{note}</span>}
      </div>
      <ol className="space-y-3">
        {rows.slice(0, 3).map((d, i) => (
          <li key={d.id} className="flex items-center justify-between gap-3 text-sm">
            <span className="flex min-w-0 items-center gap-2">
              <span className="w-5 shrink-0 font-mono" style={{ color: i === 0 ? GOLD : "var(--color-muted-foreground)" }}>
                {i + 1}º
              </span>
              <Duo id={d.id} ctx={ctx} />
            </span>
            <span className="shrink-0 text-right">
              <span className="block font-mono text-base font-bold tabular-nums" style={{ color: i === 0 ? GOLD : "var(--color-off-white)" }}>
                {pctTxt(d.winRate)}
              </span>
              <span className="block text-[11px] tabular-nums text-muted-foreground">{fmtInt(d.rounds)} rounds</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Uma linha por mês, mapa ou arma: a campeã em destaque e as duas seguintes logo abaixo. */
function WinnerRow({ label, hint, rows, ctx, order = "win" }: { label: ReactNode; hint?: string | undefined; rows: RankedDuo[]; ctx: Ctx; order?: DuoOrder }) {
  const first = rows[0]!;
  const others = rows.slice(1, 3);
  const main = (d: RankedDuo) => (order === "win" ? pctTxt(d.winRate) : fmtDec(d.killsPerRound));
  const side = order === "win" ? `${fmtInt(first.rounds)} rounds` : `${fmtInt(first.kills)} kills`;
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-2 border-b border-border/40 py-3 text-sm sm:grid-cols-[9rem_minmax(0,1fr)_auto]">
      <div className="col-span-2 min-w-0 sm:col-span-1 sm:pt-1">
        <div className="break-words text-sand">{label}</div>
        {hint && <div className="text-[11px] text-muted-foreground">{hint}</div>}
      </div>
      <div className="min-w-0">
        <Duo id={first.id} ctx={ctx} />
        {others.length > 0 && (
          <p className="mt-1.5 text-xs text-muted-foreground">
            {others.map((d, i) => (
              <span key={d.id} className="mr-3 inline-block">
                {i + 2}º {duoName(d.id, ctx)} <span className="font-mono tabular-nums">{main(d)}</span>
              </span>
            ))}
          </p>
        )}
      </div>
      <div className="text-right">
        <div className="font-mono text-lg font-bold leading-tight tabular-nums" style={{ color: GOLD }}>
          {main(first)}
        </div>
        <div className="text-[11px] tabular-nums text-muted-foreground">{side}</div>
      </div>
    </li>
  );
}

/** Um recorte só tem "melhor dupla" quando pelo menos duas duplas podem disputar. */
const contested = <T extends { ranked: RankedDuo[] }>(items: T[]) => items.filter((i) => i.ranked.length >= 2);

function isCurrent(period: string) {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`.startsWith(period);
}

function Years({ ctx }: { ctx: Ctx }) {
  const years = contested(ctx.data.years.map((y) => ({ year: y.year, ranked: rankDuos(y.rows).rows })));
  if (years.length === 0) return null;
  return (
    <Panel icon={CalendarRange} title="Melhores duplas do ano" subtitle="As três duplas com o maior % de rounds vencidos em cada ano.">
      <div className="grid gap-4 lg:grid-cols-2">
        {years.map((y) => (
          <Top3 key={y.year} title={y.year} rows={y.ranked} ctx={ctx} note={isCurrent(y.year) ? "em andamento" : undefined} />
        ))}
      </div>
    </Panel>
  );
}

function Months({ ctx }: { ctx: Ctx }) {
  const [all, setAll] = useState(false);
  const months = contested(ctx.data.months.map((m) => ({ month: m.month, ranked: rankDuos(m.rows).rows })));
  if (months.length === 0) return null;
  const titles = new Map<number, number>();
  for (const m of months) if (!isCurrent(m.month)) titles.set(m.ranked[0]!.id, (titles.get(m.ranked[0]!.id) ?? 0) + 1);
  const most = Math.max(0, ...titles.values());
  const leaders = [...titles].filter(([, n]) => n === most).map(([id]) => duoName(id, ctx));
  const shown = all ? months : months.slice(0, 8);
  return (
    <Panel
      icon={CalendarDays}
      title="Melhor dupla de cada mês"
      subtitle={
        most > 1
          ? `Quem mais vezes foi a melhor do mês: ${leaders.join("; ")} (${most} meses${leaders.length > 1 ? " cada" : ""}).`
          : "Pelo % de rounds vencidos no mesmo time dentro do mês."
      }
    >
      <ol>
        {shown.map((m) => (
          <WinnerRow key={m.month} label={monthLabel(m.month)} hint={isCurrent(m.month) ? "em andamento" : undefined} rows={m.ranked} ctx={ctx} />
        ))}
      </ol>
      {months.length > 8 && <MoreButton open={all} onClick={() => setAll((v) => !v)} label={`Ver os ${months.length} meses`} />}
    </Panel>
  );
}

function Maps({ ctx }: { ctx: Ctx }) {
  const [all, setAll] = useState(false);
  const maps = contested(ctx.data.maps.map((m) => ({ ...m, ranked: rankDuos(m.rows).rows }))).sort(
    (a, b) => b.ranked[0]!.winRate - a.ranked[0]!.winRate || b.ranked[0]!.rounds - a.ranked[0]!.rounds || b.rounds - a.rounds,
  );
  if (maps.length === 0) return null;
  const shown = all ? maps : maps.slice(0, 10);
  return (
    <Panel icon={MapIcon} title="Melhor dupla por mapa" subtitle="Do maior para o menor % de rounds vencidos pela melhor dupla. Mapas em que só uma dupla jogou o suficiente ficam de fora.">
      <ol>
        {shown.map((m) => (
          <WinnerRow
            key={m.map_id}
            label={
              <Link to="/estatisticas/mapas/$code" params={{ code: m.code }} className="hover:underline">
                {resolveMapIdentity(m).name}
              </Link>
            }
            hint={`${fmtInt(m.rounds)} rounds no DEA`}
            rows={m.ranked}
            ctx={ctx}
          />
        ))}
      </ol>
      {maps.length > 10 && <MoreButton open={all} onClick={() => setAll((v) => !v)} label={`Ver os ${maps.length} mapas`} />}
    </Panel>
  );
}

function Weapons({ ctx, catalog }: { ctx: Ctx; catalog: Map<string, WeaponInfo> | undefined }) {
  const [order, setOrder] = useState<DuoOrder>("win");
  const weapons = contested(ctx.data.weapons.map((w) => ({ weapon: w.weapon, ranked: rankDuos(w.rows, order).rows })));
  if (weapons.length === 0) return null;
  const options: { k: DuoOrder; label: string }[] = [
    { k: "win", label: "% vencidos" },
    { k: "kills", label: "Kills por round" },
  ];
  return (
    <Panel
      icon={Crosshair}
      title="Melhores duplas com a mesma arma"
      subtitle="Conta só os rounds em que os dois mataram com aquela arma, no mesmo time. As kills somam os dois."
      actions={
        <div className="flex flex-wrap gap-1 rounded-sm border border-border/80 bg-coal/40 p-1">
          {options.map((o) => (
            <button
              key={o.k}
              type="button"
              aria-pressed={order === o.k}
              onClick={() => setOrder(o.k)}
              className={`rounded-sm border px-3 py-2 font-mono text-[10px] uppercase tracking-widest transition-colors ${
                order === o.k ? "border-sand/60 bg-sand/10 text-sand" : "border-transparent text-muted-foreground hover:bg-military-green/10 hover:text-off-white"
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
      }
    >
      <ol>
        {weapons.map((w) => (
          <WinnerRow key={w.weapon} label={weaponLabel(w.weapon, catalog)} hint={catalog?.get(w.weapon)?.category ?? undefined} rows={w.ranked} ctx={ctx} order={order} />
        ))}
      </ol>
    </Panel>
  );
}

/* ---------------------------------------------------------------- Lados e entrosamento */

function Sides({ ctx }: { ctx: Ctx }) {
  const allies = rankDuos(sideRows(ctx.data.pairs, "allies")).rows;
  const axis = rankDuos(sideRows(ctx.data.pairs, "axis")).rows;
  if (allies.length === 0 && axis.length === 0) return null;
  return (
    <Panel icon={Flag} title="Aliados x Eixo" subtitle="As duplas que mais vencem de cada lado.">
      <div className="grid gap-4 lg:grid-cols-2">
        {allies.length > 0 && <Top3 title="Aliados" rows={allies} ctx={ctx} />}
        {axis.length > 0 && <Top3 title="Eixo" rows={axis} ctx={ctx} />}
      </div>
    </Panel>
  );
}

function ChemistryList({ title, items, ctx }: { title: string; items: { id: number; chem: DuoChemistry }[]; ctx: Ctx }) {
  return (
    <div className="min-w-0">
      <h3 className="mb-2 text-xl">{title}</h3>
      <ul>
        {items.map(({ id, chem }) => (
          <li key={id} className="flex items-center justify-between gap-3 border-b border-border/40 py-2.5 text-sm">
            <Duo id={id} ctx={ctx} />
            <span className="shrink-0 text-right">
              <span className="block font-mono text-base font-bold tabular-nums" style={{ color: chem.gain >= 0 ? GOOD : BAD }}>
                {pctTxt(chem.together)}
              </span>
              <span className="block text-[11px] tabular-nums text-muted-foreground">separados {pctTxt(chem.apart)}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Chemistry({ ctx, eligible }: { ctx: Ctx; eligible: DuoTotals[] }) {
  const items = eligible
    .flatMap((p) => {
      const chem = ctx.chemistry.get(p.id);
      return chem ? [{ id: p.id, chem }] : [];
    })
    .sort((a, b) => b.chem.gain - a.chem.gain);
  if (items.length < 2) return null;
  const half = Math.min(5, Math.floor(items.length / 2));
  const most = [...ctx.data.pairs].sort((a, b) => b.rounds - a.rounds).slice(0, 5);
  return (
    <Panel
      icon={Handshake}
      title="Entrosamento"
      subtitle="Compara o % de rounds vencidos no mesmo time com a média dos dois nos rounds sem o parceiro. Quanto maior a distância, mais um puxa o outro para cima."
    >
      <div className="grid gap-8 lg:grid-cols-3">
        <ChemistryList title="Mais crescem juntos" items={items.slice(0, half)} ctx={ctx} />
        <ChemistryList title="Menos rendem juntos" items={items.slice(-half).reverse()} ctx={ctx} />
        <div className="min-w-0">
          <h3 className="mb-2 text-xl">Mais jogaram juntos</h3>
          <ul>
            {most.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 border-b border-border/40 py-2.5 text-sm">
                <Duo id={p.id} ctx={ctx} />
                <span className="shrink-0 text-right">
                  <span className="block font-mono text-base font-bold tabular-nums text-off-white">{fmtInt(p.rounds)}</span>
                  <span className="block text-[11px] tabular-nums text-muted-foreground">rounds em {fmtInt(p.nights)} noites</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Panel>
  );
}
