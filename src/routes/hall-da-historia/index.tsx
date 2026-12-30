import { useMemo } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Crown, Medal, Trophy } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { PlayerIdentity } from "@/components/stats/PlayerIdentity";
import { Panel, StatsPageHeader } from "@/components/stats/StatsBlocks";
import { resolveMapName, resolvePlayerIdentity, type PlayerIdentityView } from "@/lib/admin/cadastros";
import { fetchHall } from "@/lib/dea/hall.queries";
import {
  RECORD_GROUPS,
  isSingleNight,
  monthsByYear,
  recordHolders,
  recordWhen,
  titleCount,
  titleStreaks,
  yearPodiums,
  type HallData,
  type HallRecordRow,
  type RecordDef,
} from "@/lib/dea/hall.rules";
import { fetchPublicPlayers } from "@/lib/dea/players.queries";
import { MONTH_NAMES_PT, formatDayBR } from "@/lib/dea/temporal";

const TITLE = "Hall da História | DEA — DOD Entre Amigos";
const DESC = "Os campeões do ano e do mês e os recordes do DEA, com dono e data.";

export const Route = createFileRoute("/hall-da-historia/")({
  component: HallDaHistoria,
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

type IdentityOf = (id: string) => PlayerIdentityView;

const fmt = (n: number, decimals = 0) =>
  n.toLocaleString("pt-BR", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

function HallDaHistoria() {
  const players = useQuery({ queryKey: ["public-players"], queryFn: fetchPublicPlayers });
  const hall = useQuery({ queryKey: ["hall-da-historia"], queryFn: fetchHall, staleTime: 300_000 });
  const identityOf = useMemo<IdentityOf>(() => {
    const byId = new Map((players.data ?? []).map((p) => [p.id, p.identity]));
    return (id) => byId.get(id) ?? resolvePlayerIdentity(null);
  }, [players.data]);
  const since = hall.data?.first_night;

  return (
    <div className="min-h-screen bg-coal flex flex-col">
      <Navbar />
      <main className="flex-grow pt-28 pb-24 px-4">
        <div className="max-w-7xl mx-auto">
          <StatsPageHeader
            eyebrow="Memória do DEA"
            title="Hall da História"
            subtitle="Quem entrou para a história do DEA, e com qual feito."
            icon={Medal}
          >
            {since && <p className="text-sm text-sand">Números desde {formatDayBR(since)}</p>}
          </StatsPageHeader>

          {hall.isError || players.isError ? (
            <p className="text-heat-bad">Não foi possível carregar o Hall da História agora. Tente de novo em instantes.</p>
          ) : !hall.data || !players.data ? (
            <p className="text-muted-foreground">Carregando o Hall da História…</p>
          ) : (
            <div className="space-y-6">
              <YearChampions data={hall.data} identityOf={identityOf} />
              <MonthChampions data={hall.data} identityOf={identityOf} />
              <Records data={hall.data} identityOf={identityOf} />
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}

function YearChampions({ data, identityOf }: { data: HallData; identityOf: IdentityOf }) {
  const years = yearPodiums(data.years);
  if (years.length === 0) return null;
  return (
    <Panel icon={Crown} title="Campeões do ano" subtitle="O pódio de cada ano encerrado.">
      <div className="grid gap-4 md:grid-cols-2">
        {years.map(({ year, rows }) => (
          <article key={year} className="min-w-0 rounded-sm border border-heat-gold/40 bg-stats-bg p-4 sm:p-5">
            <h3 className="mb-4 text-4xl leading-none text-heat-gold">
              <Link to="/estatisticas/ano" search={{ ano: year }} className="hover:underline">
                {year}
              </Link>
            </h3>
            <ol className="space-y-3">
              {rows.map((r) => (
                <li key={r.player_id} className="flex items-center gap-2 sm:gap-3">
                  <span className={`w-6 shrink-0 font-display text-2xl sm:w-7 ${r.position === 1 ? "text-heat-gold" : "text-sand"}`}>{r.position}º</span>
                  <Link to="/estatisticas/jogadores/$id" params={{ id: r.player_id }} className="group min-w-0 flex-1">
                    <PlayerIdentity identity={identityOf(r.player_id)} size={r.position === 1 ? "lg" : "md"} />
                  </Link>
                  <span className="shrink-0 text-right">
                    <span className={`font-display text-off-white ${r.position === 1 ? "text-4xl" : "text-2xl"}`}>{fmt(r.points)}</span>
                    <span className="block text-xs text-muted-foreground sm:ml-1 sm:inline">pontos</span>
                  </span>
                </li>
              ))}
            </ol>
          </article>
        ))}
      </div>
    </Panel>
  );
}

function MonthChampions({ data, identityOf }: { data: HallData; identityOf: IdentityOf }) {
  const count = titleCount(data.months);
  if (count.length === 0) return null;
  return (
    <Panel icon={Trophy} title="Campeões do mês" subtitle="Só entram meses encerrados.">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.4fr)]">
        <div>
          <h3 className="mb-3 text-xl text-sand">Quem tem mais títulos</h3>
          <ol className="divide-y divide-border/60">
            {count.map((c) => (
              <li key={c.player_id} className="flex items-center justify-between gap-3 py-2">
                <Link to="/estatisticas/jogadores/$id" params={{ id: c.player_id }} className="min-w-0 hover:underline">
                  <PlayerIdentity identity={identityOf(c.player_id)} />
                </Link>
                <span className="shrink-0 font-display text-2xl text-heat-gold">{c.titles}</span>
              </li>
            ))}
          </ol>
        </div>
        <div className="space-y-6">
          {monthsByYear(data.months).map(({ year, months }) => (
            <div key={year}>
              <h3 className="mb-3 text-xl text-sand">{year}</h3>
              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
                {months.map(({ month, champions }) => (
                  <li key={month} className="min-w-0">
                    <Link
                      to="/estatisticas/mes"
                      search={{ mes: month }}
                      className="block h-full rounded-sm bg-stats-bg px-3 py-2 transition-colors hover:bg-military-green/20"
                    >
                      <span className="block text-xs text-muted-foreground">{MONTH_NAMES_PT[Number(month.slice(5)) - 1]}</span>
                      {champions.map((c) => (
                        <span key={c.player_id} className="block truncate font-semibold text-off-white">{identityOf(c.player_id).name}</span>
                      ))}
                      <span className="block text-xs text-sand">{fmt(champions[0]!.points)} pontos</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </Panel>
  );
}

function Records({ data, identityOf }: { data: HallData; identityOf: IdentityOf }) {
  const rows = [...data.records, ...titleStreaks(data.months)];
  const groups = RECORD_GROUPS.map((g) => ({
    ...g,
    records: g.records.map((def) => ({ def, rows: rows.filter((r) => r.id === def.id) })).filter((r) => r.rows.length > 0),
  })).filter((g) => g.records.length > 0);

  return (
    <Panel icon={Medal} title="Recordes do DEA" subtitle="Mudam sozinhos quando alguém bate a marca. Em caso de empate, todos aparecem.">
      <div className="space-y-10">
        {groups.map((g) => (
          <section key={g.title}>
            <h3 className="text-2xl text-off-white">{g.title}</h3>
            <p className="mb-4 text-sm text-muted-foreground">{g.subtitle}</p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {g.records.map((r) => (
                <RecordCard key={r.def.id} def={r.def} rows={r.rows} identityOf={identityOf} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </Panel>
  );
}

function RecordCard({ def, rows, identityOf }: { def: RecordDef; rows: HallRecordRow[]; identityOf: IdentityOf }) {
  return (
    <article className="flex min-w-0 flex-col rounded-sm border border-border bg-stats-bg p-4">
      <h4 className="font-sans text-sm font-semibold normal-case tracking-normal text-sand">{def.title}</h4>
      <p className="mt-1 leading-none">
        <span className="font-display text-5xl text-heat-gold">{fmt(rows[0]!.value, def.decimals)}</span>
        <span className="ml-2 text-sm text-muted-foreground">{def.unit}</span>
      </p>
      {def.note && <p className="mt-2 text-xs text-muted-foreground">{def.note}</p>}
      <ul className="mt-4 space-y-3 border-t border-border/60 pt-3">
        {recordHolders(rows).map((h) => (
          <li key={h.player_id ?? "grupo"}>
            {h.player_id && (
              <Link to="/estatisticas/jogadores/$id" params={{ id: h.player_id }} className="mb-1 block hover:underline">
                <PlayerIdentity identity={identityOf(h.player_id)} />
              </Link>
            )}
            <p className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-off-white">
              {h.rows.map((r) => (
                <When key={`${r.date}${r.map?.code ?? ""}`} row={r} />
              ))}
            </p>
          </li>
        ))}
      </ul>
    </article>
  );
}

function When({ row }: { row: HallRecordRow }) {
  const text = `${recordWhen(row)}${row.map ? `, em ${resolveMapName(row.map)}` : ""}`;
  const link = "underline decoration-sand/40 underline-offset-4 hover:text-sand";
  if (isSingleNight(row))
    return <Link to="/estatisticas/dia" search={{ data: row.date, session: "" }} className={link}>{text}</Link>;
  if (row.id === "mes_pontos")
    return <Link to="/estatisticas/mes" search={{ mes: row.date.slice(0, 7) }} className={link}>{text}</Link>;
  return <span>{text}</span>;
}
