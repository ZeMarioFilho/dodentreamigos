import { useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Bomb, Flag, LayoutGrid, List, Map as MapIcon, Moon, Ruler } from "lucide-react";
import { fetchPublicMaps, type PublicMap } from "@/lib/dea/maps.queries";
import { MAP_SIZE_LABEL } from "@/lib/admin/cadastros";

export const Route = createFileRoute("/mapas/")({
  component: Mapas,
  head: () => ({
    meta: [
      { title: "Mapas | DEA — DOD Entre Amigos" },
      { name: "description", content: "Biblioteca histórica dos mapas do DEA." },
      { property: "og:title", content: "Mapas | DEA — DOD Entre Amigos" },
      { property: "og:description", content: "Biblioteca histórica dos mapas do DEA." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

type SortKey = "partidas" | "nome" | "bandeiras" | "tamanho";
type SizeFilter = "todos" | "1" | "2" | "3";
type ViewMode = "cards" | "lista";

function FlagGrid({ m }: { m: PublicMap }) {
  const counts = new Map((m.details.flags ?? []).map((f) => [f.value, f.count]));
  const known = m.details.flags !== null;
  return (
    <div>
      <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-2">
        <span className="flex items-center gap-1.5">
          <Flag className="w-3 h-3" /> Bandeiras
        </span>
        <span className="text-sand">{known ? `${m.details.totalFlags} no total` : "--"}</span>
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        {([1, 2, 3, 4] as const).map((v) => {
          const c = counts.get(v) ?? 0;
          return (
            <div
              key={v}
              className={`border rounded-sm px-1 py-1.5 text-center ${
                c > 0 ? "border-sand/40 bg-sand/5" : "border-border/60 opacity-50"
              }`}
              title={`Bandeiras de ${v} ponto${v > 1 ? "s" : ""}`}
            >
              <div className="text-[9px] font-mono uppercase text-muted-foreground">de {v}</div>
              <div
                className={`text-base leading-tight ${c > 0 ? "text-off-white" : "text-muted-foreground"}`}
              >
                {known ? c : "–"}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Tag({ children, tone }: { children: React.ReactNode; tone: "night" | "tnt" | "size" }) {
  const cls = {
    night: "border-sky-400/40 text-sky-300 bg-sky-400/5",
    tnt: "border-burnt-red/50 text-heat-bad bg-burnt-red/10",
    size: "border-military-green/50 text-sand bg-military-green/10",
  }[tone];
  return (
    <span
      className={`inline-flex items-center gap-1 border rounded-sm px-2 py-0.5 text-[10px] font-mono uppercase tracking-widest ${cls}`}
    >
      {children}
    </span>
  );
}

function MapaCard({ m }: { m: PublicMap }) {
  const played = m.sessions > 0;
  const d = m.details;
  return (
    <Link
      to="/mapas/$code"
      params={{ code: m.identity.code }}
      className="bg-card border border-border rounded-sm hover:border-sand transition-all group relative overflow-hidden flex flex-col"
    >
      <div className="h-40 bg-military-green/10 border-b border-military-green/20 flex items-center justify-center relative overflow-hidden military-grid">
        {m.identity.imageUrl ? (
          <img
            src={m.identity.imageUrl}
            alt={m.identity.name}
            loading="lazy"
            className="w-full h-full object-cover opacity-85 group-hover:opacity-100 transition-opacity"
          />
        ) : (
          <MapIcon className="w-12 h-12 text-military-green opacity-30" />
        )}
        <div className="absolute top-2 left-2 flex flex-wrap gap-1">
          {d.isNight && (
            <Tag tone="night">
              <Moon className="w-3 h-3" /> Noite
            </Tag>
          )}
          {d.isTnt && (
            <Tag tone="tnt">
              <Bomb className="w-3 h-3" /> TNT
            </Tag>
          )}
        </div>
        {m.imageCount > 1 && (
          <span className="absolute bottom-2 right-2 bg-coal/80 border border-border rounded-sm px-2 py-0.5 text-[10px] font-mono uppercase tracking-widest text-off-white">
            +{m.imageCount - 1} {m.imageCount - 1 === 1 ? "foto" : "fotos"}
          </span>
        )}
      </div>
      <div className="p-5 flex flex-col gap-4 flex-grow">
        <div>
          <h3 className="text-xl text-off-white group-hover:text-sand transition-colors truncate">
            {m.identity.name}
          </h3>
          <p className="font-mono text-[10px] text-muted-foreground truncate">
            {m.identity.secondary ? m.identity.secondary : "\u00a0"}
          </p>
        </div>

        <FlagGrid m={m} />

        <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <Ruler className="w-3 h-3" /> Tamanho
          </span>
          {d.sizeLabel ? <Tag tone="size">{d.sizeLabel}</Tag> : <span>--</span>}
        </div>

        <div className="grid grid-cols-2 gap-2 text-[10px] font-mono uppercase text-muted-foreground mt-auto">
          <div className="flex justify-between border-b border-border/50 pb-1">
            <span>Partidas:</span>
            <span className="text-sand">{played ? m.rounds : "--"}</span>
          </div>
          <div className="flex justify-between border-b border-border/50 pb-1">
            <span>Noites:</span>
            <span className="text-sand">{played ? m.sessions : "--"}</span>
          </div>
        </div>
      </div>
      <div className="w-full h-1 bg-border group-hover:bg-sand transition-colors" />
    </Link>
  );
}

function MapasTabela({ maps }: { maps: PublicMap[] }) {
  const navigate = useNavigate();
  const th =
    "px-3 py-2 text-[10px] font-mono uppercase tracking-widest text-muted-foreground font-normal";
  const num = (v: number | undefined, known: boolean) => (known ? v || "" : "");
  return (
    <div className="overflow-x-auto border border-border rounded-sm bg-card">
      <table className="w-full text-sm">
        <thead className="border-b border-border bg-coal/60">
          <tr>
            <th className={`${th} text-left`}>Mapa</th>
            <th className={`${th} text-center`}>Band. de 1</th>
            <th className={`${th} text-center`}>Band. de 2</th>
            <th className={`${th} text-center`}>Band. de 3</th>
            <th className={`${th} text-center`}>Band. de 4</th>
            <th className={`${th} text-center`}>Total</th>
            <th className={`${th} text-center`}>TNT</th>
            <th className={`${th} text-center`}>Noite</th>
            <th className={`${th} text-center`}>Tamanho</th>
            <th className={`${th} text-right`}>Partidas</th>
            <th className={`${th} text-right`}>Noites</th>
          </tr>
        </thead>
        <tbody>
          {maps.map((m) => {
            const d = m.details;
            const known = d.flags !== null;
            const counts = new Map((d.flags ?? []).map((f) => [f.value, f.count]));
            return (
              <tr
                key={m.id}
                onClick={() => navigate({ to: "/mapas/$code", params: { code: m.identity.code } })}
                className="border-b border-border/50 last:border-0 hover:bg-sand/5 transition-colors cursor-pointer"
              >
                <td className="px-3 py-2">
                  <Link
                    to="/mapas/$code"
                    params={{ code: m.identity.code }}
                    className="text-off-white hover:text-sand"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {m.identity.name}
                  </Link>
                  {m.identity.secondary && (
                    <div className="font-mono text-[10px] text-muted-foreground">
                      {m.identity.secondary}
                    </div>
                  )}
                </td>
                {([1, 2, 3, 4] as const).map((v) => (
                  <td key={v} className="px-3 py-2 text-center font-mono text-off-white">
                    {num(counts.get(v), known)}
                  </td>
                ))}
                <td className="px-3 py-2 text-center font-mono text-sand">
                  {known ? d.totalFlags : "--"}
                </td>
                <td className="px-3 py-2 text-center">
                  {d.isTnt && <Bomb className="w-4 h-4 text-heat-bad inline" aria-label="TNT" />}
                </td>
                <td className="px-3 py-2 text-center">
                  {d.isNight && <Moon className="w-4 h-4 text-sky-300 inline" aria-label="Noite" />}
                </td>
                <td className="px-3 py-2 text-center font-mono text-xs uppercase text-sand">
                  {d.sizeLabel ?? "--"}
                </td>
                <td className="px-3 py-2 text-right font-mono text-sand">
                  {m.sessions > 0 ? m.rounds : "--"}
                </td>
                <td className="px-3 py-2 text-right font-mono text-sand">
                  {m.sessions > 0 ? m.sessions : "--"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const btn = (on: boolean) =>
  `px-3 py-1.5 border rounded-sm text-xs font-mono uppercase tracking-widest transition-colors ${
    on
      ? "border-sand text-sand bg-sand/10"
      : "border-border text-muted-foreground hover:border-sand/60"
  }`;

function Mapas() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["public-maps"],
    queryFn: fetchPublicMaps,
  });
  const [search, setSearch] = useState("");
  const [size, setSize] = useState<SizeFilter>("todos");
  const [onlyNight, setOnlyNight] = useState(false);
  const [onlyTnt, setOnlyTnt] = useState(false);
  const [sort, setSort] = useState<SortKey>("partidas");
  const [view, setView] = useState<ViewMode>("cards");

  const maps = useMemo(() => {
    const s = search.trim().toLowerCase();
    const list = (data ?? []).filter(
      (m) =>
        (!s || [m.identity.name, m.identity.code].some((v) => v.toLowerCase().includes(s))) &&
        (size === "todos" || m.details.size === Number(size)) &&
        (!onlyNight || m.details.isNight) &&
        (!onlyTnt || m.details.isTnt),
    );
    const byName = (a: PublicMap, b: PublicMap) =>
      a.identity.name.localeCompare(b.identity.name, "pt-BR");
    const cmp: Record<SortKey, (a: PublicMap, b: PublicMap) => number> = {
      partidas: (a, b) => b.rounds - a.rounds || byName(a, b),
      nome: byName,
      bandeiras: (a, b) =>
        (b.details.totalFlags ?? -1) - (a.details.totalFlags ?? -1) || byName(a, b),
      tamanho: (a, b) => (b.details.size ?? 0) - (a.details.size ?? 0) || byName(a, b),
    };
    return [...list].sort(cmp[sort]);
  }, [data, search, size, onlyNight, onlyTnt, sort]);

  return (
    <div className="min-h-screen bg-coal flex flex-col">
      <Navbar />

      <main className="flex-grow pt-32 pb-24 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="mb-10">
            <h1 className="text-5xl md:text-6xl mb-4">Mapas</h1>
            <p className="text-sand text-lg italic">
              "MAPAS QUE JÁ FIZERAM PARTE DA NOSSA HISTÓRIA."
            </p>
            <div className="w-24 h-1 bg-burnt-red mt-6"></div>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center gap-3 mb-8">
            <input
              className="bg-card border border-border rounded-sm px-3 py-2 text-sm text-off-white placeholder:text-muted-foreground focus:outline-none focus:border-sand lg:w-72"
              placeholder="Buscar mapa"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <div className="flex flex-wrap gap-2">
              {(["todos", "1", "2", "3"] as const).map((k) => (
                <button key={k} className={btn(size === k)} onClick={() => setSize(k)}>
                  {k === "todos" ? "Todos" : MAP_SIZE_LABEL[Number(k)]}
                </button>
              ))}
              <button className={btn(onlyNight)} onClick={() => setOnlyNight(!onlyNight)}>
                Noite
              </button>
              <button className={btn(onlyTnt)} onClick={() => setOnlyTnt(!onlyTnt)}>
                TNT
              </button>
            </div>
            <label className="flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-muted-foreground lg:ml-auto">
              Ordenar
              <select
                className="bg-card border border-border rounded-sm px-2 py-1.5 text-off-white normal-case tracking-normal"
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
              >
                <option value="partidas">Mais jogados</option>
                <option value="nome">Nome</option>
                <option value="bandeiras">Nº de bandeiras</option>
                <option value="tamanho">Tamanho</option>
              </select>
            </label>
            <div className="flex gap-1" role="group" aria-label="Modo de exibição">
              <button
                className={btn(view === "cards")}
                onClick={() => setView("cards")}
                title="Ver em cards"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                className={btn(view === "lista")}
                onClick={() => setView("lista")}
                title="Ver em lista"
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>

          {isLoading && (
            <p className="text-sm text-muted-foreground font-mono">Carregando mapas...</p>
          )}
          {error && (
            <p className="text-sm text-heat-bad font-mono">Não foi possível carregar os mapas.</p>
          )}
          {data && maps.length === 0 && (
            <p className="text-sm text-muted-foreground font-mono">
              Nenhum mapa encontrado com esses filtros.
            </p>
          )}
          {data && maps.length > 0 && (
            <p className="text-xs font-mono uppercase tracking-widest text-muted-foreground mb-4">
              {maps.length} {maps.length === 1 ? "mapa" : "mapas"}
            </p>
          )}

          {view === "lista" ? (
            maps.length > 0 && <MapasTabela maps={maps} />
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {maps.map((m) => (
                <MapaCard key={m.id} m={m} />
              ))}
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
