import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Images, Map as MapIcon } from "lucide-react";
import { Nights, Players, RecordCard, Stat, fmtDate } from "@/components/stats/MapStats";
import { fetchMapProfile } from "@/lib/dea/mapprofile.queries";

export const Route = createFileRoute("/estatisticas/mapas/$code")({
  component: MapStatsPage,
  head: ({ params }) => ({
    meta: [
      { title: `${params.code} | Estatísticas de mapas | DEA` },
      {
        name: "description",
        content: `Recordes, jogadores e noites do mapa ${params.code} no DEA.`,
      },
      { property: "og:title", content: `${params.code} | Estatísticas de mapas | DEA` },
      { property: "og:type", content: "website" },
    ],
  }),
});

function MapStatsPage() {
  const { code } = Route.useParams();
  const q = useQuery({
    queryKey: ["public-map-profile", code],
    queryFn: () => fetchMapProfile(code),
  });
  const p = q.data;

  return (
    <div className="min-w-0">
      <Link
        to="/estatisticas/mapas"
        className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-muted-foreground hover:text-sand mb-6"
      >
        <ArrowLeft className="w-4 h-4" /> Estatísticas dos mapas
      </Link>

      {q.isLoading && (
        <p className="text-sm text-muted-foreground font-mono">
          Carregando estatísticas do mapa...
        </p>
      )}
      {q.isError && (
        <p className="text-sm text-heat-bad font-mono">Não foi possível carregar este mapa.</p>
      )}
      {q.isSuccess && !p && (
        <p className="text-sm text-muted-foreground font-mono">Mapa não encontrado.</p>
      )}

      {p && (
        <>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
            <div className="flex items-end gap-5">
              <div className="hidden sm:flex w-40 h-24 shrink-0 overflow-hidden rounded-sm border border-border bg-military-green/10 items-center justify-center">
                {p.identity.imageUrl ? (
                  <img
                    src={p.identity.imageUrl}
                    alt={p.identity.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <MapIcon className="w-8 h-8 text-military-green opacity-30" />
                )}
              </div>
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <MapIcon className="w-4 h-4 text-heat-bad" />
                  <span className="text-xs font-mono text-heat-bad uppercase tracking-widest">
                    Estatísticas do mapa
                  </span>
                </div>
                <h1 className="text-5xl md:text-6xl leading-none">{p.identity.name}</h1>
                {p.identity.secondary && (
                  <p className="font-mono text-sm text-muted-foreground mt-1">
                    {p.identity.secondary}
                  </p>
                )}
              </div>
            </div>
            <Link
              to="/mapas/$code"
              params={{ code }}
              className="inline-flex items-center gap-2 self-start md:self-auto border border-sand text-sand hover:bg-sand/10 px-4 py-2 rounded-sm text-xs font-mono uppercase tracking-widest"
            >
              <Images className="w-4 h-4" /> Ver fotos e detalhes do mapa
            </Link>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2 mb-12">
            <Stat label="Noites" value={p.totals.nights || "--"} />
            <Stat label="Partidas" value={p.totals.rounds || "--"} />
            <Stat
              label="Vitórias Allies"
              value={p.totals.allies_wins || "--"}
              tone="text-emerald-500"
            />
            <Stat label="Vitórias Axis" value={p.totals.axis_wins || "--"} tone="text-heat-bad" />
            <Stat label="Jogadores" value={p.totals.players || "--"} />
            <Stat
              label="Última noite"
              value={<span className="text-lg">{fmtDate(p.nights[0]?.date)}</span>}
            />
          </div>

          {(p.leaders.length > 0 || p.nightRecords.length > 0) && (
            <section className="mb-12">
              <h2 className="text-3xl mb-4">Recordes</h2>
              {p.nightRecords.length > 0 && (
                <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3 mb-3">
                  {p.nightRecords.map((r) => (
                    <RecordCard key={r.key} r={r} />
                  ))}
                </div>
              )}
              <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
                {p.leaders.map((r) => (
                  <RecordCard key={r.key} r={r} />
                ))}
              </div>
            </section>
          )}

          <section className="mb-12">
            <h2 className="text-3xl mb-4">Quem mais jogou</h2>
            <Players p={p} />
          </section>

          <section>
            <h2 className="text-3xl mb-1">Últimas noites neste mapa</h2>
            <p className="font-mono text-xs text-muted-foreground mb-4">
              Clique em uma noite para ver as partidas, as equipes e o resultado.
            </p>
            <Nights p={p} />
          </section>
        </>
      )}
    </div>
  );
}
