import { useMemo, useState, type ReactNode } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import { z } from "zod";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeftRight,
  CalendarDays,
  ChevronDown,
  Crosshair,
  Flame,
  Handshake,
  Info,
  Map as MapIcon,
  Skull,
  Swords,
  Trophy,
  User,
} from "lucide-react";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Panel, StatsPageHeader, fmtDec, fmtInt } from "@/components/stats/StatsBlocks";
import { fmtDate } from "@/components/stats/MapStats";
import { resolveMapIdentity, type PlayerIdentityView } from "@/lib/admin/cadastros";
import { fetchPublicPlayers, type PublicPlayer } from "@/lib/dea/players.queries";
import { periodKd } from "@/lib/dea/period.rules";
import {
  duelTimeline,
  fetchConfronto,
  fetchWeaponCatalog,
  mergeWeapons,
  nightsAhead,
  pct,
  sumNights,
  weaponLabel,
  type Confronto,
  type ConfrontoPlayer,
  type PlayerCount,
  type WeaponInfo,
} from "@/lib/dea/confronto.queries";

const TITLE = "Confronto | DEA — DOD Entre Amigos";
const DESC = "Jogador x Jogador: quem venceu, quem matou e quem dominou quem no DEA.";

export const Route = createFileRoute("/estatisticas/confronto")({
  validateSearch: zodValidator(
    z.object({
      a: fallback(z.string(), "").default(""),
      b: fallback(z.string(), "").default(""),
    }),
  ),
  component: ConfrontoPage,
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

const COLOR_A = "var(--color-heat-good)";
const COLOR_B = "var(--color-heat-bad)";

function ConfrontoPage() {
  const { a, b } = Route.useSearch();
  const navigate = useNavigate({ from: "/estatisticas/confronto" });
  const players = useQuery({ queryKey: ["public-players"], queryFn: fetchPublicPlayers });
  const weapons = useQuery({ queryKey: ["weapon-catalog"], queryFn: fetchWeaponCatalog, staleTime: 3600_000 });
  const ready = Boolean(a && b && a !== b);
  const data = useQuery({
    queryKey: ["confronto", a, b],
    queryFn: () => fetchConfronto(a, b),
    enabled: ready,
    staleTime: 300_000,
  });

  const byId = useMemo(() => new Map((players.data ?? []).map((p) => [p.id, p])), [players.data]);
  const pa = byId.get(a);
  const pb = byId.get(b);
  const set = (next: { a?: string; b?: string }) => navigate({ search: { a: next.a ?? a, b: next.b ?? b } });

  return (
    <div className="min-w-0">
      <StatsPageHeader
        eyebrow="Frente a frente"
        title="Confronto"
        subtitle="Escolha dois jogadores e veja quem leva a melhor: rounds, kills, dominações, armas, mapas e noites."
        icon={Swords}
      />

      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end mb-10">
        <PlayerSelect label="Jogador A" color={COLOR_A} value={a} other={b} players={players.data ?? []} onChange={(v) => set({ a: v })} />
        <button
          type="button"
          onClick={() => set({ a: b, b: a })}
          disabled={!a && !b}
          className="justify-self-center inline-flex items-center gap-2 border border-border hover:border-sand text-muted-foreground hover:text-sand px-3 py-2.5 rounded-sm text-[11px] font-mono uppercase tracking-widest disabled:opacity-40"
          title="Inverter os lados"
        >
          <ArrowLeftRight className="w-4 h-4" /> Inverter
        </button>
        <PlayerSelect label="Jogador B" color={COLOR_B} value={b} other={a} players={players.data ?? []} onChange={(v) => set({ b: v })} />
      </div>

      {!ready && (
        <div className="border border-dashed border-border rounded-sm p-10 text-center text-muted-foreground">
          <Swords className="w-10 h-10 mx-auto mb-3 opacity-40" />
          <p>Escolha os dois jogadores acima para começar o confronto.</p>
        </div>
      )}

      {ready && data.isLoading && <p className="text-sm text-muted-foreground font-mono">Montando o confronto...</p>}
      {ready && data.isError && (
        <p className="text-sm text-heat-bad font-mono">Não foi possível carregar o confronto agora. Tente de novo em instantes.</p>
      )}

      {ready && data.data && pa && pb && (
        <ConfrontoView c={data.data} pa={pa} pb={pb} byId={byId} catalog={weapons.data} />
      )}
    </div>
  );
}

function PlayerSelect({
  label,
  color,
  value,
  other,
  players,
  onChange,
}: {
  label: string;
  color: string;
  value: string;
  other: string;
  players: PublicPlayer[];
  onChange: (v: string) => void;
}) {
  return (
    <label className="block min-w-0">
      <span className="block text-[10px] font-mono uppercase tracking-widest mb-1.5" style={{ color }}>
        {label}
      </span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-stats-panel border border-border rounded-sm px-3 py-2.5 text-off-white focus:outline-none focus:border-sand"
        style={{ borderLeft: `3px solid ${color}` }}
      >
        <option value="">Escolha um jogador</option>
        {players.map((p) => (
          <option key={p.id} value={p.id} disabled={p.id === other}>
            {p.identity.name}
            {p.identity.secondary ? ` (${p.identity.secondary.replace("Nick: ", "")})` : ""}
          </option>
        ))}
      </select>
    </label>
  );
}

function Avatar({ identity, color, align }: { identity: PlayerIdentityView; color: string; align: "left" | "right" }) {
  const [broken, setBroken] = useState(false);
  return (
    <div className={`flex items-center gap-4 min-w-0 ${align === "right" ? "flex-row-reverse text-right" : ""}`}>
      {identity.avatarUrl && !broken ? (
        <img
          src={identity.avatarUrl}
          alt={identity.name}
          onError={() => setBroken(true)}
          className="w-16 h-16 sm:w-24 sm:h-24 shrink-0 rounded-sm object-cover bg-coal"
          style={{ border: `2px solid ${color}` }}
        />
      ) : (
        <span className="w-16 h-16 sm:w-24 sm:h-24 shrink-0 rounded-sm bg-military-green/20 grid place-items-center" style={{ border: `2px solid ${color}` }}>
          <User className="w-10 h-10 text-military-green opacity-50" />
        </span>
      )}
      <div className="min-w-0">
        <div className="text-2xl sm:text-4xl leading-none truncate text-off-white">{identity.name}</div>
        {identity.secondary && <div className="text-xs font-mono text-muted-foreground mt-1 truncate">{identity.secondary}</div>}
      </div>
    </div>
  );
}

function ConfrontoView({
  c,
  pa,
  pb,
  byId,
  catalog,
}: {
  c: Confronto;
  pa: PublicPlayer;
  pb: PublicPlayer;
  byId: Map<string, PublicPlayer>;
  catalog: Map<string, WeaponInfo> | undefined;
}) {
  const d = c.duel;
  const ahead = nightsAhead(c.nights);
  const logSince = d.log_since ? fmtDate(d.log_since) : "ago/2026";
  const nA = pa.identity.name;
  const nB = pb.identity.name;
  const leader =
    d.a_round_wins === d.b_round_wins ? null : d.a_round_wins > d.b_round_wins ? { name: nA, color: COLOR_A } : { name: nB, color: COLOR_B };

  return (
    <div className="space-y-8">
      {/* Placar principal */}
      <section className="relative overflow-hidden bg-stats-panel border border-border/80 rounded-sm p-5 sm:p-8 military-grid">
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 sm:gap-6">
          <Avatar identity={pa.identity} color={COLOR_A} align="left" />
          <div className="text-center">
            <div className="text-[10px] font-mono uppercase tracking-[0.25em] text-muted-foreground mb-1">Rounds vencidos</div>
            <div className="font-display text-5xl sm:text-7xl leading-none tabular-nums">
              <span style={{ color: COLOR_A }}>{fmtInt(d.a_round_wins)}</span>
              <span className="text-muted-foreground/50 mx-2 sm:mx-3 text-3xl sm:text-5xl align-middle">x</span>
              <span style={{ color: COLOR_B }}>{fmtInt(d.b_round_wins)}</span>
            </div>
            <div className="text-[11px] font-mono text-muted-foreground mt-2">
              {fmtInt(d.rounds_opposed)} rounds em lados opostos · {fmtInt(d.round_draws)} empates
            </div>
          </div>
          <Avatar identity={pb.identity} color={COLOR_B} align="right" />
        </div>
        <SplitBar a={d.a_round_wins} b={d.b_round_wins} className="mt-6 h-3" />
        <p className="mt-4 text-center text-sm text-muted-foreground">
          {d.rounds_opposed === 0 ? (
            "Esses dois ainda não se enfrentaram em times opostos."
          ) : leader ? (
            <>
              <strong style={{ color: leader.color }}>{leader.name}</strong> leva a melhor no confronto direto, com{" "}
              {pct(Math.max(d.a_round_wins, d.b_round_wins), d.rounds_opposed)}% dos rounds.
            </>
          ) : (
            "Empate absoluto no confronto direto."
          )}
        </p>
      </section>

      {/* Destaques rápidos */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Highlight icon={Crosshair} label="Kills um no outro" a={d.a_kills_b} b={d.b_kills_a} />
        <Highlight icon={Flame} label="Dominações" a={d.a_dom_b} b={d.b_dom_a} />
        <Highlight icon={Trophy} label="Noites à frente no ranking" a={ahead.a} b={ahead.b} />
        <Highlight icon={Skull} label="Maior sequência de kills" a={d.a_streak} b={d.b_streak} />
      </div>

      {/* Frente a frente */}
      <Panel icon={Swords} title="Um contra o outro" subtitle={`Rounds desde 2025. Kills, dominações e vinganças desde ${logSince} (antes só há as mortes corpo a corpo).`}>
        <DuelHeader a={nA} b={nB} />
        <DuelRow label="Rounds vencidos em lados opostos" a={d.a_round_wins} b={d.b_round_wins} />
        <KillsRow c={c} nA={nA} nB={nB} catalog={catalog} />
        <DuelRow label="Dominações" tip="Vezes que um passou a dominar o outro (várias mortes seguidas sem resposta, pelo aviso do servidor)." a={d.a_dom_b} b={d.b_dom_a} />
        <DuelRow label="Vinganças" tip="Vezes que um matou o outro quando estava sendo dominado por ele." a={d.a_rev_b} b={d.b_rev_a} />
        <DuelRow label="Maior sequência de kills seguidas" tip="Mais kills seguidas de um no outro, sem o outro responder no meio." a={d.a_streak} b={d.b_streak} />
        <DuelRow label="Noites terminadas à frente" tip="Noites em que os dois jogaram e um ficou acima do outro no ranking da noite." a={ahead.a} b={ahead.b} />
        <DuelRow label="Pontos nas noites em comum" a={sumNights(c.nights, "a_points")} b={sumNights(c.nights, "b_points")} />
        <DuelRow label="Kills nas noites em comum" tip="Kills em todo mundo, só nas noites em que os dois jogaram." a={sumNights(c.nights, "a_kills")} b={sumNights(c.nights, "b_kills")} />
        <DuelRow label="Vitórias nas noites em comum" a={sumNights(c.nights, "a_vict")} b={sumNights(c.nights, "b_vict")} />
        <DuelRow label="Fogo amigo um no outro" tip="Mortes no mesmo time. Aqui quem tem menos é melhor." a={d.a_tk_b} b={d.b_tk_a} lowerIsBetter />
      </Panel>

      {/* Juntos */}
      <Panel icon={Handshake} title="Quando jogam juntos" subtitle="Rounds em que os dois estavam no mesmo time.">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <MiniStat label="Rounds juntos" value={fmtInt(d.rounds_together)} />
          <MiniStat label="Vencidos" value={fmtInt(d.rounds_together_won)} tone={COLOR_A} />
          <MiniStat label="Perdidos" value={fmtInt(d.rounds_together_lost)} tone={COLOR_B} />
          <MiniStat label="Aproveitamento" value={`${pct(d.rounds_together_won, d.rounds_together)}%`} />
        </div>
        <p className="mt-4 text-xs text-muted-foreground">
          Juntos: {pct(d.rounds_together_won, d.rounds_together)}% de vitórias. Cada um, no geral: {nA}{" "}
          {pct(c.a.totals.rounds_won, c.a.totals.rounds)}% e {nB} {pct(c.b.totals.rounds_won, c.b.totals.rounds)}%.
        </p>
      </Panel>

      {/* Comparativo geral */}
      <Panel icon={Trophy} title="Comparativo geral" subtitle="Números de cada um em toda a história do DEA, contra todo mundo.">
        <DuelHeader a={nA} b={nB} />
        <GeneralRows a={c.a} b={c.b} />
      </Panel>

      {/* Perfil de cada um */}
      <div className="grid gap-6 lg:grid-cols-2">
        <PlayerProfile p={c.a} name={nA} color={COLOR_A} byId={byId} catalog={catalog} />
        <PlayerProfile p={c.b} name={nB} color={COLOR_B} byId={byId} catalog={catalog} />
      </div>

      {/* Evolução */}
      <Timeline c={c} nA={nA} nB={nB} />

      {/* Mapas */}
      <MapsTable c={c} nA={nA} nB={nB} />

      {/* Noites */}
      <NightsTable c={c} nA={nA} nB={nB} />

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="w-4 h-4 shrink-0 mt-0.5" />
        Rounds, vitórias, pontos e posições valem para todas as noites consolidadas, desde 2025. Kills de um no outro, dominações,
        vinganças, armas e sequências vêm dos logs do servidor, disponíveis a partir de {logSince}; nas noites anteriores só as mortes corpo a
        corpo foram registradas.
      </p>
    </div>
  );
}

function SplitBar({ a, b, className = "h-1.5" }: { a: number; b: number; className?: string }) {
  const total = a + b;
  const pa = total > 0 ? (a / total) * 100 : 50;
  return (
    <div className={`flex w-full overflow-hidden rounded-full bg-border/60 ${className}`}>
      <div style={{ width: `${pa}%`, background: total ? COLOR_A : "transparent" }} />
      <div style={{ width: `${100 - pa}%`, background: total ? COLOR_B : "transparent" }} />
    </div>
  );
}

function Highlight({ icon: Icon, label, a, b }: { icon: any; label: string; a: number; b: number }) {
  return (
    <div className="relative overflow-hidden bg-stats-panel border border-border/80 rounded-sm px-4 py-4">
      <Icon className="absolute -bottom-2 -right-1 w-12 h-12 opacity-[0.08] text-sand" />
      <div className="font-display text-3xl leading-none tabular-nums">
        <span style={{ color: COLOR_A }}>{fmtInt(a)}</span>
        <span className="text-muted-foreground/50 text-xl mx-1.5">x</span>
        <span style={{ color: COLOR_B }}>{fmtInt(b)}</span>
      </div>
      <div className="mt-2 text-[10px] font-mono uppercase tracking-[0.18em] text-muted-foreground">{label}</div>
      <SplitBar a={a} b={b} className="mt-3 h-1" />
    </div>
  );
}

function MiniStat({ label, value, tone }: { label: string; value: ReactNode; tone?: string }) {
  return (
    <div className="border border-border/80 bg-coal/40 rounded-sm px-4 py-3">
      <div className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="text-2xl tabular-nums" style={{ color: tone ?? "var(--color-sand)" }}>
        {value}
      </div>
    </div>
  );
}

function DuelHeader({ a, b }: { a: string; b: string }) {
  return (
    <div className="grid grid-cols-[5rem_minmax(0,1fr)_5rem] sm:grid-cols-[7rem_minmax(0,1fr)_7rem] gap-3 pb-2 mb-1 border-b border-border text-[10px] font-mono uppercase tracking-widest">
      <span className="truncate" style={{ color: COLOR_A }}>
        {a}
      </span>
      <span />
      <span className="truncate text-right" style={{ color: COLOR_B }}>
        {b}
      </span>
    </div>
  );
}

function DuelRow({
  label,
  a,
  b,
  tip,
  format = fmtInt,
  lowerIsBetter = false,
  onClick,
  open,
}: {
  label: string;
  a: number | null;
  b: number | null;
  tip?: string;
  format?: (n: number) => string;
  lowerIsBetter?: boolean;
  onClick?: () => void;
  open?: boolean;
}) {
  const va = a ?? 0;
  const vb = b ?? 0;
  const aWins = va !== vb && (lowerIsBetter ? va < vb : va > vb);
  const bWins = va !== vb && !aWins;
  const barA = lowerIsBetter ? vb : va;
  const barB = lowerIsBetter ? va : vb;
  const inner = (
    <>
      <span
        className={`font-mono tabular-nums text-lg sm:text-xl ${aWins ? "font-bold" : "opacity-60"}`}
        style={{ color: aWins ? COLOR_A : undefined }}
      >
        {a == null ? "--" : format(va)}
      </span>
      <span className="min-w-0">
        <span className="flex items-center justify-center gap-1.5 text-xs sm:text-sm text-off-white text-center">
          {label}
          {tip && (
            <span title={tip} className="inline-flex">
              <Info className="w-3 h-3 text-muted-foreground/80" />
            </span>
          )}
          {onClick && <ChevronDown className={`w-4 h-4 text-sand transition-transform ${open ? "rotate-180" : ""}`} />}
        </span>
        <SplitBar a={barA} b={barB} className="mt-1.5 h-1" />
      </span>
      <span
        className={`font-mono tabular-nums text-lg sm:text-xl text-right ${bWins ? "font-bold" : "opacity-60"}`}
        style={{ color: bWins ? COLOR_B : undefined }}
      >
        {b == null ? "--" : format(vb)}
      </span>
    </>
  );
  const cls =
    "grid grid-cols-[5rem_minmax(0,1fr)_5rem] sm:grid-cols-[7rem_minmax(0,1fr)_7rem] items-center gap-3 py-2.5 border-b border-border/40 w-full text-left";
  return onClick ? (
    <button type="button" onClick={onClick} className={`${cls} hover:bg-military-green/10 cursor-pointer`} aria-expanded={open}>
      {inner}
    </button>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

function WeaponName({ code, catalog }: { code: string; catalog: Map<string, WeaponInfo> | undefined }) {
  const img = catalog?.get(code)?.image_url;
  return (
    <span className="flex items-center gap-2 min-w-0">
      {img ? (
        <img src={img} alt="" className="h-5 w-12 object-contain shrink-0" loading="lazy" />
      ) : (
        <Crosshair className="w-4 h-4 shrink-0 text-muted-foreground/60" />
      )}
      <span className="truncate">{weaponLabel(code, catalog)}</span>
    </span>
  );
}

function KillsRow({ c, nA, nB, catalog }: { c: Confronto; nA: string; nB: string; catalog: Map<string, WeaponInfo> | undefined }) {
  const [open, setOpen] = useState(false);
  const d = c.duel;
  const rows = mergeWeapons(d.a_weapons, d.b_weapons);
  return (
    <>
      <DuelRow label="Kills um no outro (clique para ver por arma)" a={d.a_kills_b} b={d.b_kills_a} onClick={() => setOpen((v) => !v)} open={open} />
      {open && (
        <div className="bg-coal/40 border border-border/60 rounded-sm my-2 p-3 sm:p-4">
          {rows.length === 0 ? (
            <p className="text-xs text-muted-foreground">Nenhuma kill registrada entre os dois.</p>
          ) : (
            <table className="w-full text-xs sm:text-sm">
              <thead>
                <tr className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground border-b border-border">
                  <th className="py-1.5 text-left font-normal">Arma</th>
                  <th className="py-1.5 text-right font-normal" style={{ color: COLOR_A }}>
                    {nA} matou
                  </th>
                  <th className="py-1.5 text-right font-normal" style={{ color: COLOR_B }}>
                    {nB} matou
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.weapon} className="border-b border-border/30">
                    <td className="py-1.5 pr-2 text-off-white">
                      <WeaponName code={r.weapon} catalog={catalog} />
                    </td>
                    <td className={`py-1.5 text-right font-mono tabular-nums ${r.a > r.b ? "font-bold" : "opacity-70"}`} style={{ color: r.a > r.b ? COLOR_A : undefined }}>
                      {r.a ? fmtInt(r.a) : "-"}
                    </td>
                    <td className={`py-1.5 text-right font-mono tabular-nums ${r.b > r.a ? "font-bold" : "opacity-70"}`} style={{ color: r.b > r.a ? COLOR_B : undefined }}>
                      {r.b ? fmtInt(r.b) : "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </>
  );
}

function GeneralRows({ a, b }: { a: ConfrontoPlayer; b: ConfrontoPlayer }) {
  const ta = a.totals;
  const tb = b.totals;
  const kdA = periodKd(ta.kills, ta.deaths);
  const kdB = periodKd(tb.kills, tb.deaths);
  const per = (v: number, n: number) => (n > 0 ? v / n : 0);
  return (
    <>
      <DuelRow label="Noites jogadas" a={ta.nights} b={tb.nights} />
      <DuelRow label="Mapas jogados" a={ta.maps} b={tb.maps} />
      <DuelRow label="Rounds jogados" a={ta.rounds} b={tb.rounds} />
      <DuelRow label="Pontos" a={ta.points} b={tb.points} />
      <DuelRow label="Pontos por noite" a={per(ta.points, ta.nights)} b={per(tb.points, tb.nights)} format={fmtDec} />
      <DuelRow label="Noites vencidas (1º lugar)" a={ta.nights_won} b={tb.nights_won} />
      <DuelRow label="Pódios (top 3 da noite)" a={ta.podiums} b={tb.podiums} />
      <DuelRow label="Posição média na noite" a={ta.avg_position == null ? null : Number(ta.avg_position)} b={tb.avg_position == null ? null : Number(tb.avg_position)} format={fmtDec} lowerIsBetter />
      <DuelRow label="Vitórias" a={ta.victory} b={tb.victory} />
      <DuelRow label="Vitórias bônus" a={ta.victory_bonus} b={tb.victory_bonus} />
      <DuelRow label="% de rounds vencidos" a={pct(ta.rounds_won, ta.rounds)} b={pct(tb.rounds_won, tb.rounds)} format={(n) => `${n}%`} />
      <DuelRow label="Bandeiras" a={ta.captures} b={tb.captures} />
      <DuelRow label="Bloqueios" a={ta.capblocks} b={tb.capblocks} />
      <DuelRow label="Conquistas de mapa" a={ta.conquests} b={tb.conquests} />
      <DuelRow label="Kills" a={ta.kills} b={tb.kills} />
      <DuelRow label="Mortes" a={ta.deaths} b={tb.deaths} lowerIsBetter />
      <DuelRow label="K/D" a={kdA} b={kdB} format={fmtDec} />
      <DuelRow label="Kills por noite" a={per(ta.kills, ta.nights)} b={per(tb.kills, tb.nights)} format={fmtDec} />
      <DuelRow label="Recorde de kills numa noite" a={ta.best_kills_night} b={tb.best_kills_night} />
      <DuelRow label="Fogo amigo" a={ta.team_kills} b={tb.team_kills} lowerIsBetter />
      <DuelRow label="Dominações (em todos)" a={a.events.dominations} b={b.events.dominations} />
      <DuelRow label="Vezes dominado" a={a.events.dominated} b={b.events.dominated} lowerIsBetter />
      <DuelRow label="Vinganças (em todos)" a={a.events.revenges} b={b.events.revenges} />
      <DuelRow label="Suicídios" a={a.events.suicides} b={b.events.suicides} lowerIsBetter />
    </>
  );
}

function PeopleList({ title, rows, byId, color }: { title: string; rows: PlayerCount[]; byId: Map<string, PublicPlayer>; color: string }) {
  return (
    <div>
      <div className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-2">{title}</div>
      {rows.length === 0 ? (
        <p className="text-xs text-muted-foreground">--</p>
      ) : (
        <ol className="space-y-1">
          {rows.map((r, i) => (
            <li key={r.player_id} className="flex items-center justify-between gap-2 text-sm">
              <span className="truncate text-off-white">
                <span className="text-muted-foreground font-mono mr-2">{i + 1}.</span>
                {byId.get(r.player_id)?.identity.name ?? "Ex-jogador"}
              </span>
              <span className="font-mono tabular-nums" style={{ color }}>
                {fmtInt(r.n)}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function PlayerProfile({
  p,
  name,
  color,
  byId,
  catalog,
}: {
  p: ConfrontoPlayer;
  name: string;
  color: string;
  byId: Map<string, PublicPlayer>;
  catalog: Map<string, WeaponInfo> | undefined;
}) {
  const [all, setAll] = useState(false);
  const total = p.weapons.reduce((s, w) => s + w.kills, 0);
  const shown = all ? p.weapons : p.weapons.slice(0, 6);
  const max = p.weapons[0]?.kills ?? 0;
  return (
    <section className="min-w-0 bg-stats-panel border border-border/80 rounded-sm p-4 sm:p-6" style={{ borderTop: `3px solid ${color}` }}>
      <h2 className="text-2xl leading-none text-off-white mb-1">{name}</h2>
      <p className="text-xs text-muted-foreground mb-5">
        No DEA de {fmtDate(p.totals.first_night)} a {fmtDate(p.totals.last_night)}
      </p>
      <div className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-2">Armas que mais matam</div>
      {shown.length === 0 ? (
        <p className="text-xs text-muted-foreground mb-4">Sem kills registradas nos logs.</p>
      ) : (
        <ul className="space-y-1.5 mb-2">
          {shown.map((w) => (
            <li key={w.weapon} className="text-sm">
              <div className="flex items-center justify-between gap-2">
                <WeaponName code={w.weapon} catalog={catalog} />
                <span className="font-mono tabular-nums text-off-white">
                  {fmtInt(w.kills)} <span className="text-muted-foreground text-xs">({pct(w.kills, total)}%)</span>
                </span>
              </div>
              <div className="h-1 mt-1 rounded-full bg-border/50 overflow-hidden">
                <div className="h-full" style={{ width: `${max ? (w.kills / max) * 100 : 0}%`, background: color }} />
              </div>
            </li>
          ))}
        </ul>
      )}
      {p.weapons.length > 6 && (
        <button type="button" onClick={() => setAll((v) => !v)} className="text-[11px] font-mono uppercase tracking-widest text-sand hover:underline mb-4">
          {all ? "Mostrar menos" : `Ver todas as ${p.weapons.length} armas`}
        </button>
      )}
      <div className="grid grid-cols-2 gap-4 mt-3">
        <PeopleList title="Vítimas favoritas" rows={p.victims} byId={byId} color={color} />
        <PeopleList title="Quem mais o matou" rows={p.nemeses} byId={byId} color={color} />
      </div>
    </section>
  );
}

function Timeline({ c, nA, nB }: { c: Confronto; nA: string; nB: string }) {
  const points = duelTimeline(c.nights);
  if (points.length < 2) return null;
  return (
    <Panel icon={CalendarDays} title="Evolução do confronto" subtitle="Rounds vencidos um contra o outro, somados noite após noite.">
      <div className="h-64 sm:h-72">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={points} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="date" tickFormatter={(v: string) => `${v.slice(5, 7)}/${v.slice(2, 4)}`} tick={{ fill: "var(--color-muted-foreground)", fontSize: 11 }} minTickGap={24} />
            <YAxis tick={{ fill: "var(--color-muted-foreground)", fontSize: 11 }} width={44} />
            <Tooltip
              contentStyle={{ background: "var(--color-popover)", border: "1px solid var(--color-border)", fontSize: 12 }}
              labelFormatter={(v) => fmtDate(String(v))}
            />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Line type="monotone" dataKey="a" name={nA} stroke={COLOR_A} strokeWidth={2} dot={false} />
            <Line type="monotone" dataKey="b" name={nB} stroke={COLOR_B} strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  );
}

function MapsTable({ c, nA, nB }: { c: Confronto; nA: string; nB: string }) {
  const [all, setAll] = useState(false);
  const rows = [...c.maps].filter((m) => m.opposed > 0).sort((x, y) => y.opposed - x.opposed);
  if (rows.length === 0) return null;
  const shown = all ? rows : rows.slice(0, 12);
  return (
    <Panel icon={MapIcon} title="Confronto por mapa" subtitle="Rounds em lados opostos e kills de um no outro em cada mapa.">
      <div className="overflow-x-auto">
        <table className="w-full text-xs sm:text-sm min-w-[36rem]">
          <thead>
            <tr className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground border-b border-border">
              <th className="py-2 text-left font-normal">Mapa</th>
              <th className="py-2 text-right font-normal">Rounds</th>
              <th className="py-2 text-right font-normal" style={{ color: COLOR_A }}>
                {nA}
              </th>
              <th className="py-2 text-right font-normal" style={{ color: COLOR_B }}>
                {nB}
              </th>
              <th className="py-2 font-normal w-24 sm:w-32" />
              <th className="py-2 text-right font-normal">Kills</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((m) => {
              const id = resolveMapIdentity(m);
              return (
                <tr key={m.map_id} className="border-b border-border/30">
                  <td className="py-2 pr-2 text-off-white truncate max-w-[12rem]">{id.name}</td>
                  <td className="py-2 text-right font-mono tabular-nums text-muted-foreground">{fmtInt(m.opposed)}</td>
                  <td className={`py-2 text-right font-mono tabular-nums ${m.a_wins > m.b_wins ? "font-bold" : ""}`} style={{ color: m.a_wins > m.b_wins ? COLOR_A : undefined }}>
                    {fmtInt(m.a_wins)}
                  </td>
                  <td className={`py-2 text-right font-mono tabular-nums ${m.b_wins > m.a_wins ? "font-bold" : ""}`} style={{ color: m.b_wins > m.a_wins ? COLOR_B : undefined }}>
                    {fmtInt(m.b_wins)}
                  </td>
                  <td className="py-2 px-3">
                    <SplitBar a={m.a_wins} b={m.b_wins} />
                  </td>
                  <td className="py-2 text-right font-mono tabular-nums whitespace-nowrap">
                    <span style={{ color: COLOR_A }}>{fmtInt(m.a_kills_b)}</span>
                    <span className="text-muted-foreground"> x </span>
                    <span style={{ color: COLOR_B }}>{fmtInt(m.b_kills_a)}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {rows.length > 12 && (
        <button type="button" onClick={() => setAll((v) => !v)} className="mt-3 text-[11px] font-mono uppercase tracking-widest text-sand hover:underline">
          {all ? "Mostrar menos" : `Ver todos os ${rows.length} mapas`}
        </button>
      )}
    </Panel>
  );
}

function NightsTable({ c, nA, nB }: { c: Confronto; nA: string; nB: string }) {
  const [all, setAll] = useState(false);
  if (c.nights.length === 0) return null;
  const shown = all ? c.nights : c.nights.slice(0, 15);
  const pos = (v: number | null) => (v == null ? "--" : `${v}º`);
  return (
    <Panel icon={CalendarDays} title="Noite a noite" subtitle={`${fmtInt(c.nights.length)} noites em que os dois jogaram, da mais recente para a mais antiga.`}>
      <div className="overflow-x-auto">
        <table className="w-full text-xs sm:text-sm min-w-[40rem]">
          <thead>
            <tr className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground border-b border-border">
              <th className="py-2 text-left font-normal">Noite</th>
              <th className="py-2 text-center font-normal">Posição</th>
              <th className="py-2 text-center font-normal">Pontos</th>
              <th className="py-2 text-center font-normal">Kills</th>
              <th className="py-2 text-center font-normal">Rounds um x outro</th>
              <th className="py-2 text-center font-normal">Kills um no outro</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((n) => (
              <tr key={n.game_session_id} className="border-b border-border/30">
                <td className="py-2 text-off-white font-mono">{fmtDate(n.game_date)}</td>
                <Pair a={n.a_pos ?? 0} b={n.b_pos ?? 0} lowerIsBetter text={[pos(n.a_pos), pos(n.b_pos)]} />
                <Pair a={n.a_points} b={n.b_points} />
                <Pair a={n.a_kills} b={n.b_kills} />
                <Pair a={n.a_wins} b={n.b_wins} />
                <Pair a={n.a_kills_b} b={n.b_kills_a} />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between gap-3 mt-3 text-[11px] font-mono text-muted-foreground">
        <span>
          <span style={{ color: COLOR_A }}>{nA}</span> x <span style={{ color: COLOR_B }}>{nB}</span>
        </span>
        {c.nights.length > 15 && (
          <button type="button" onClick={() => setAll((v) => !v)} className="uppercase tracking-widest text-sand hover:underline">
            {all ? "Mostrar menos" : `Ver todas as ${c.nights.length} noites`}
          </button>
        )}
      </div>
    </Panel>
  );
}

function Pair({ a, b, lowerIsBetter = false, text }: { a: number; b: number; lowerIsBetter?: boolean; text?: [string, string] }) {
  const aWins = a !== b && (lowerIsBetter ? a < b : a > b);
  const bWins = a !== b && !aWins;
  return (
    <td className="py-2 text-center font-mono tabular-nums whitespace-nowrap">
      <span className={aWins ? "font-bold" : "opacity-70"} style={{ color: aWins ? COLOR_A : undefined }}>
        {text ? text[0] : fmtInt(a)}
      </span>
      <span className="text-muted-foreground/60"> x </span>
      <span className={bWins ? "font-bold" : "opacity-70"} style={{ color: bWins ? COLOR_B : undefined }}>
        {text ? text[1] : fmtInt(b)}
      </span>
    </td>
  );
}
