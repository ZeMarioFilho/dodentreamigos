import { useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Map as MapIcon } from "lucide-react";
import { fetchPublicMaps, type PublicMap } from "@/lib/dea/maps.queries";
import { fmtInt } from "@/components/stats/StatsBlocks";

export const Route = createFileRoute("/estatisticas/mapas/")({
  component: Mapas,
  head: () => ({
    meta: [
      { title: "Mapas | Estatísticas | DEA — DOD Entre Amigos" },
      {
        name: "description",
        content: "Partidas, noites e vitórias por equipe em cada mapa do DEA.",
      },
      { property: "og:title", content: "Mapas | Estatísticas | DEA — DOD Entre Amigos" },
      {
        property: "og:description",
        content: "Partidas, noites e vitórias por equipe em cada mapa do DEA.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

type SortKey = "nome" | "noites" | "partidas" | "allies" | "axis" | "pctAllies";

const pctAllies = (m: PublicMap) => {
  const t = m.allies_wins + m.axis_wins;
  return t > 0 ? m.allies_wins / t : -1;
};

const VALUE: Record<SortKey, (m: PublicMap) => number | string> = {
  nome: (m) => m.identity.name,
  noites: (m) => m.sessions,
  partidas: (m) => m.rounds,
  allies: (m) => m.allies_wins,
  axis: (m) => m.axis_wins,
  pctAllies,
};

function Mapas() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["public-maps"],
    queryFn: fetchPublicMaps,
  });
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [showUnplayed, setShowUnplayed] = useState(false);
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({
    key: "partidas",
    desc: true,
  });

  const all = useMemo(() => data ?? [], [data]);
  const unplayed = all.filter((m) => m.sessions === 0).length;
  const rows = useMemo(() => {
    const s = search.trim().toLowerCase();
    const list = all.filter(
      (m) =>
        (showUnplayed || m.sessions > 0) &&
        (!s || [m.identity.name, m.identity.code].some((v) => v.toLowerCase().includes(s))),
    );
    const v = VALUE[sort.key];
    return [...list].sort((a, b) => {
      const x = v(a);
      const y = v(b);
      const c = typeof x === "string" ? x.localeCompare(y as string, "pt-BR") : x - (y as number);
      return (sort.desc ? -c : c) || a.identity.name.localeCompare(b.identity.name, "pt-BR");
    });
  }, [all, search, showUnplayed, sort]);

  const totals = useMemo(
    () =>
      all.reduce(
        (t, m) => ({
          noites: t.noites + m.sessions,
          partidas: t.partidas + m.rounds,
          allies: t.allies + m.allies_wins,
          axis: t.axis + m.axis_wins,
          jogados: t.jogados + (m.sessions > 0 ? 1 : 0),
        }),
        { noites: 0, partidas: 0, allies: 0, axis: 0, jogados: 0 },
      ),
    [all],
  );

  const th = (key: SortKey, label: string, align = "text-right") => (
    <th className={`px-3 py-2 font-normal ${align}`}>
      <button
        type="button"
        onClick={() => setSort((s) => ({ key, desc: s.key === key ? !s.desc : key !== "nome" }))}
        className={`inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-widest hover:text-sand ${
          sort.key === key ? "text-sand" : "text-muted-foreground"
        }`}
      >
        {label}
        {sort.key === key &&
          (sort.desc ? <ArrowDown className="w-3 h-3" /> : <ArrowUp className="w-3 h-3" />)}
      </button>
    </th>
  );

  return (
    <div className="min-w-0">
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-2">
          <MapIcon className="w-4 h-4 text-heat-bad" />
          <span className="text-xs font-mono text-heat-bad uppercase tracking-widest">
            Locais de Jogo
          </span>
        </div>
        <h1 className="text-5xl md:text-6xl">Mapas</h1>
        <p className="text-muted-foreground text-sm mt-2">
          Clique em um mapa para ver recordes, quem mais jogou e as últimas noites.
        </p>
      </div>

      {data && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-8">
          {[
            ["Mapas jogados", totals.jogados, "text-sand"],
            ["Partidas", totals.partidas, "text-sand"],
            ["Vitórias Allies", totals.allies, "text-emerald-500"],
            ["Vitórias Axis", totals.axis, "text-heat-bad"],
          ].map(([label, value, tone]) => (
            <div
              key={label as string}
              className="border border-border bg-card rounded-sm px-4 py-3"
            >
              <div className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
                {label}
              </div>
              <div className={`text-2xl ${tone}`}>{fmtInt(value as number)}</div>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-4">
        <input
          className="bg-card border border-border rounded-sm px-3 py-2 text-sm text-off-white placeholder:text-muted-foreground focus:outline-none focus:border-sand sm:w-72"
          placeholder="Buscar mapa"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {unplayed > 0 && (
          <label className="flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-muted-foreground">
            <input
              type="checkbox"
              checked={showUnplayed}
              onChange={(e) => setShowUnplayed(e.target.checked)}
            />
            Mostrar mapas ainda não jogados ({unplayed})
          </label>
        )}
      </div>

      {isLoading && <p className="text-sm text-muted-foreground font-mono">Carregando mapas...</p>}
      {error && (
        <p className="text-sm text-heat-bad font-mono">Não foi possível carregar os mapas.</p>
      )}
      {data && rows.length === 0 && (
        <p className="text-sm text-muted-foreground font-mono">Nenhum mapa encontrado.</p>
      )}

      {rows.length > 0 && (
        <div className="overflow-x-auto border border-border rounded-sm bg-card">
          <table className="w-full text-sm">
            <thead className="border-b border-border bg-coal/60">
              <tr>
                <th className="px-3 py-2 w-8 text-[10px] font-mono font-normal text-muted-foreground">
                  #
                </th>
                {th("nome", "Mapa", "text-left")}
                {th("noites", "Noites")}
                {th("partidas", "Partidas")}
                {th("allies", "Vit. Allies")}
                {th("axis", "Vit. Axis")}
                {th("pctAllies", "% Allies")}
              </tr>
            </thead>
            <tbody>
              {rows.map((m, i) => {
                const pct = pctAllies(m);
                return (
                  <tr
                    key={m.id}
                    onClick={() =>
                      navigate({
                        to: "/estatisticas/mapas/$code",
                        params: { code: m.identity.code },
                      })
                    }
                    className="border-b border-border/50 last:border-0 hover:bg-sand/5 transition-colors cursor-pointer"
                  >
                    <td className="px-3 py-2 font-mono text-xs text-muted-foreground">{i + 1}</td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-3">
                        <div className="hidden sm:flex w-16 h-9 shrink-0 overflow-hidden rounded-sm bg-military-green/10 items-center justify-center">
                          {m.identity.imageUrl ? (
                            <img
                              src={m.identity.imageUrl}
                              alt=""
                              loading="lazy"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <MapIcon className="w-4 h-4 text-military-green opacity-40" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <Link
                            to="/estatisticas/mapas/$code"
                            params={{ code: m.identity.code }}
                            onClick={(e) => e.stopPropagation()}
                            className="text-off-white hover:text-sand"
                          >
                            {m.identity.name}
                          </Link>
                          {m.identity.secondary && (
                            <div className="font-mono text-[10px] text-muted-foreground truncate">
                              {m.identity.secondary}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-sand">
                      {m.sessions ? fmtInt(m.sessions) : "--"}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-sand">
                      {m.rounds ? fmtInt(m.rounds) : "--"}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-emerald-500">
                      {m.sessions ? fmtInt(m.allies_wins) : "--"}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-heat-bad">
                      {m.sessions ? fmtInt(m.axis_wins) : "--"}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-off-white">
                      {pct >= 0 ? `${Math.round(pct * 100)}%` : "--"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
