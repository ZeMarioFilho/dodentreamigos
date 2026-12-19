import { useCallback, useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  Bomb,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Flag,
  Map as MapIcon,
  Moon,
  Ruler,
  X,
} from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { MapMatches } from "@/components/stats/MapMatches";
import { RankingTable, fmtDec, fmtInt, type RankColumn } from "@/components/stats/StatsBlocks";
import { PUBLIC_LABELS as L } from "@/lib/dea/temporal";
import {
  fetchMapProfile,
  type MapImage,
  type MapProfile,
  type MapRecord,
} from "@/lib/dea/mapprofile.queries";
import type { MapDetailRow } from "@/lib/dea/mapdetail.queries";

export const Route = createFileRoute("/mapas/$code")({
  component: MapaPage,
  head: ({ params }) => ({
    meta: [
      { title: `${params.code} | Mapas | DEA — DOD Entre Amigos` },
      {
        name: "description",
        content: `Imagens, características e histórico do mapa ${params.code} no DEA.`,
      },
      { property: "og:title", content: `${params.code} | Mapas | DEA — DOD Entre Amigos` },
      { property: "og:type", content: "website" },
    ],
  }),
});

const PLAYER_COLUMNS: RankColumn<MapDetailRow>[] = [
  { key: "rounds", label: L.rounds, value: (r) => r.rounds_played },
  { key: "victory", label: "Vitória", value: (r) => r.victory },
  { key: "vb", label: "V.Bônus", value: (r) => r.victory_bonus },
  { key: "cap", label: "Bandeiras", value: (r) => r.captures },
  { key: "blk", label: "Bloqueios", value: (r) => r.capblocks },
  { key: "kills", label: L.kills, value: (r) => r.kills },
  { key: "deaths", label: L.deaths, value: (r) => r.deaths, heat: "bad" },
  { key: "kd", label: "K/D", value: (r) => r.kd, format: fmtDec },
];

const TYPE_LABEL: Record<string, string> = {
  dod: "Day of Defeat",
  ww2: "2ª Guerra",
  current: "Hoje",
};

const fmtDate = (iso: string | null | undefined) => {
  if (!iso) return "--";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return y && m && d ? `${d}/${m}/${y}` : iso;
};

function Lightbox({
  images,
  index,
  onClose,
  onIndex,
}: {
  images: MapImage[];
  index: number;
  onClose: () => void;
  onIndex: (i: number) => void;
}) {
  const n = images.length;
  const go = useCallback((d: number) => onIndex((index + d + n) % n), [index, n, onIndex]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [go, onClose]);
  const img = images[index];
  if (!img) return null;
  return (
    <div
      className="fixed inset-0 z-[200] bg-black flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label="Galeria do mapa"
      onClick={onClose}
    >
      <div className="flex items-center justify-between px-4 py-3 text-xs font-mono uppercase tracking-widest text-muted-foreground">
        <span>
          {index + 1} / {n} · {TYPE_LABEL[img.type] ?? img.type}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar galeria"
          className="p-2 hover:text-off-white"
        >
          <X className="w-6 h-6" />
        </button>
      </div>
      <div
        className="flex-1 flex items-center justify-center relative min-h-0 px-4"
        onClick={(e) => e.stopPropagation()}
      >
        {n > 1 && (
          <button
            type="button"
            onClick={() => go(-1)}
            aria-label="Imagem anterior"
            className="absolute left-2 md:left-6 p-3 rounded-full bg-coal/70 border border-border text-off-white hover:border-sand"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
        )}
        <img
          src={img.url}
          alt={img.title ?? "Imagem do mapa"}
          className="max-h-full max-w-full object-contain"
        />
        {n > 1 && (
          <button
            type="button"
            onClick={() => go(1)}
            aria-label="Próxima imagem"
            className="absolute right-2 md:right-6 p-3 rounded-full bg-coal/70 border border-border text-off-white hover:border-sand"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        )}
      </div>
      <div className="px-4 py-4 text-center min-h-16" onClick={(e) => e.stopPropagation()}>
        {img.title && <p className="text-off-white">{img.title}</p>}
        {img.description && (
          <p className="text-sm text-muted-foreground max-w-3xl mx-auto">{img.description}</p>
        )}
      </div>
    </div>
  );
}

function Gallery({ images, name }: { images: MapImage[]; name: string }) {
  const [open, setOpen] = useState<number | null>(null);
  if (images.length === 0) {
    return (
      <div className="h-72 md:h-96 bg-military-green/10 border border-military-green/20 rounded-sm flex items-center justify-center military-grid">
        <MapIcon className="w-16 h-16 text-military-green opacity-30" />
      </div>
    );
  }
  const [main, ...rest] = images;
  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen(0)}
        className="block w-full h-72 md:h-[28rem] overflow-hidden rounded-sm border border-border hover:border-sand transition-colors"
        aria-label="Abrir galeria"
      >
        <img src={main!.url} alt={main!.title ?? name} className="w-full h-full object-cover" />
      </button>
      {rest.length > 0 && (
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2 mt-2">
          {rest.map((img, i) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setOpen(i + 1)}
              className="h-20 md:h-24 overflow-hidden rounded-sm border border-border hover:border-sand transition-colors"
              aria-label={`Abrir imagem ${i + 2}`}
            >
              <img
                src={img.url}
                alt={img.title ?? name}
                loading="lazy"
                className="w-full h-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
      {open !== null && (
        <Lightbox images={images} index={open} onClose={() => setOpen(null)} onIndex={setOpen} />
      )}
    </div>
  );
}

function Stat({
  label,
  value,
  tone = "text-sand",
}: {
  label: string;
  value: React.ReactNode;
  tone?: string;
}) {
  return (
    <div className="border border-border bg-card rounded-sm px-4 py-3">
      <div className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
        {label}
      </div>
      <div className={`text-2xl ${tone}`}>{value}</div>
    </div>
  );
}

function Characteristics({ p }: { p: MapProfile }) {
  const d = p.details;
  const counts = new Map((d.flags ?? []).map((f) => [f.value, f.count]));
  return (
    <div className="border border-border bg-card rounded-sm p-5 space-y-4">
      <h2 className="text-xl">Características</h2>
      <div>
        <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-2">
          <span className="flex items-center gap-1.5">
            <Flag className="w-3 h-3" /> Bandeiras
          </span>
          <span className="text-sand">{d.flags ? `${d.totalFlags} no total` : "--"}</span>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {([1, 2, 3, 4] as const).map((v) => {
            const c = counts.get(v) ?? 0;
            return (
              <div
                key={v}
                className={`border rounded-sm py-2 text-center ${c > 0 ? "border-sand/40 bg-sand/5" : "border-border/60 opacity-50"}`}
              >
                <div className="text-[9px] font-mono uppercase text-muted-foreground">de {v}</div>
                <div className="text-lg leading-tight">{d.flags ? c : "–"}</div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 text-[10px] font-mono uppercase tracking-widest">
        <div className="border border-border/60 rounded-sm p-2 text-center">
          <Ruler className="w-4 h-4 mx-auto mb-1 text-muted-foreground" />
          <span className="text-sand">{d.sizeLabel ?? "--"}</span>
        </div>
        <div
          className={`border rounded-sm p-2 text-center ${d.isNight ? "border-sky-400/40 text-sky-300" : "border-border/60 text-muted-foreground opacity-60"}`}
        >
          <Moon className="w-4 h-4 mx-auto mb-1" />
          {d.isNight ? "Noite" : "Dia"}
        </div>
        <div
          className={`border rounded-sm p-2 text-center ${d.isTnt ? "border-burnt-red/50 text-heat-bad" : "border-border/60 text-muted-foreground opacity-60"}`}
        >
          <Bomb className="w-4 h-4 mx-auto mb-1" />
          {d.isTnt ? "TNT" : "Sem TNT"}
        </div>
      </div>
    </div>
  );
}

function RecordCard({ r }: { r: MapRecord }) {
  return (
    <div className="border border-border bg-card rounded-sm p-4">
      <div className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
        {r.label}
      </div>
      <div className="flex items-baseline justify-between gap-3 mt-1">
        <span className="text-off-white truncate">{r.identity.name}</span>
        <span className="text-2xl text-sand">
          {r.format === "dec" ? fmtDec(r.value) : fmtInt(r.value)}
        </span>
      </div>
      {r.date !== undefined && (
        <div className="text-[10px] font-mono text-muted-foreground mt-1">{fmtDate(r.date)}</div>
      )}
    </div>
  );
}

function Nights({ p }: { p: MapProfile }) {
  const [limit, setLimit] = useState(10);
  const [open, setOpen] = useState<string | null>(null);
  if (p.nights.length === 0) {
    return (
      <p className="font-mono text-xs text-muted-foreground">
        Este mapa ainda não foi jogado em noites consolidadas.
      </p>
    );
  }
  return (
    <div>
      <div className="border border-border rounded-sm bg-card divide-y divide-border/50">
        {p.nights.slice(0, limit).map((n) => {
          const isOpen = open === n.map_session_id;
          return (
            <div key={n.map_session_id}>
              <button
                type="button"
                onClick={() => setOpen(isOpen ? null : n.map_session_id)}
                className="w-full flex items-center gap-4 px-4 py-3 text-left hover:bg-sand/5 transition-colors"
                aria-expanded={isOpen}
              >
                <span className="font-mono text-sm text-off-white w-24">{fmtDate(n.date)}</span>
                <span className="font-mono text-xs text-muted-foreground flex-1">
                  {n.rounds} {n.rounds === 1 ? "partida" : "partidas"}
                </span>
                <span className="font-mono text-sm">
                  <span className="text-emerald-500">Allies {n.allies_wins}</span>
                  <span className="text-muted-foreground"> × </span>
                  <span className="text-heat-bad">{n.axis_wins} Axis</span>
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-muted-foreground transition-transform ${isOpen ? "rotate-180" : ""}`}
                />
              </button>
              {isOpen && (
                <div className="px-4 pb-4">
                  <MapMatches
                    mapName={`${p.identity.name} — ${fmtDate(n.date)}`}
                    mapSessionId={n.map_session_id}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
      {p.nights.length > limit && (
        <button
          type="button"
          onClick={() => setLimit(limit + 20)}
          className="mt-3 text-xs font-mono uppercase tracking-widest text-sand hover:text-off-white"
        >
          Ver mais noites ({p.nights.length - limit})
        </button>
      )}
    </div>
  );
}

function Players({ p }: { p: MapProfile }) {
  const [all, setAll] = useState(false);
  if (p.players.length === 0)
    return (
      <p className="font-mono text-xs text-muted-foreground">Sem estatísticas de jogadores.</p>
    );
  const rows = all ? p.players : p.players.slice(0, 15);
  return (
    <div>
      <RankingTable
        rows={rows}
        rowKey={(r) => r.player_id}
        identity={(r) => r.identity}
        position={(_, i) => i + 1}
        columns={PLAYER_COLUMNS}
      />
      {p.players.length > 15 && (
        <button
          type="button"
          onClick={() => setAll(!all)}
          className="mt-3 text-xs font-mono uppercase tracking-widest text-sand hover:text-off-white"
        >
          {all ? "Mostrar só os 15 primeiros" : `Ver todos os ${p.players.length} jogadores`}
        </button>
      )}
    </div>
  );
}

function MapaPage() {
  const { code } = Route.useParams();
  const q = useQuery({
    queryKey: ["public-map-profile", code],
    queryFn: () => fetchMapProfile(code),
  });
  const p = q.data;

  return (
    <div className="min-h-screen bg-coal flex flex-col">
      <Navbar />
      <main className="flex-grow pt-32 pb-24 px-4">
        <div className="max-w-7xl mx-auto">
          <Link
            to="/mapas"
            className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-muted-foreground hover:text-sand mb-6"
          >
            <ArrowLeft className="w-4 h-4" /> Todos os mapas
          </Link>

          {q.isLoading && (
            <p className="text-sm text-muted-foreground font-mono">Carregando mapa...</p>
          )}
          {q.isError && (
            <p className="text-sm text-heat-bad font-mono">Não foi possível carregar este mapa.</p>
          )}
          {q.isSuccess && !p && (
            <p className="text-sm text-muted-foreground font-mono">Mapa não encontrado.</p>
          )}

          {p && (
            <>
              <div className="mb-8">
                <h1 className="text-5xl md:text-6xl mb-2">{p.identity.name}</h1>
                {p.identity.secondary && (
                  <p className="font-mono text-sm text-muted-foreground">{p.identity.secondary}</p>
                )}
                <div className="w-24 h-1 bg-burnt-red mt-6"></div>
              </div>

              <div className="grid lg:grid-cols-3 gap-6 mb-12">
                <div className="lg:col-span-2">
                  <Gallery images={p.images} name={p.identity.name} />
                  {p.description && (
                    <p className="text-muted-foreground leading-relaxed mt-6 whitespace-pre-line">
                      {p.description}
                    </p>
                  )}
                </div>
                <div className="space-y-4">
                  <Characteristics p={p} />
                  <div className="grid grid-cols-2 gap-2">
                    <Stat label="Noites" value={p.totals.nights || "--"} />
                    <Stat label="Partidas" value={p.totals.rounds || "--"} />
                    <Stat
                      label="Vitórias Allies"
                      value={p.totals.allies_wins || "--"}
                      tone="text-emerald-500"
                    />
                    <Stat
                      label="Vitórias Axis"
                      value={p.totals.axis_wins || "--"}
                      tone="text-heat-bad"
                    />
                    <Stat label="Jogadores" value={p.totals.players || "--"} />
                    <Stat
                      label="Última noite"
                      value={<span className="text-lg">{fmtDate(p.nights[0]?.date)}</span>}
                    />
                  </div>
                </div>
              </div>

              {(p.leaders.length > 0 || p.nightRecords.length > 0) && (
                <section className="mb-12">
                  <h2 className="text-3xl mb-4">Recordes</h2>
                  {p.nightRecords.length > 0 && (
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-3">
                      {p.nightRecords.map((r) => (
                        <RecordCard key={r.key} r={r} />
                      ))}
                    </div>
                  )}
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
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
      </main>
      <Footer />
    </div>
  );
}
