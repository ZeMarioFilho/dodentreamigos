import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, BarChart3 } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Characteristics, Gallery } from "@/components/maps/MapCatalog";
import { fetchMapInfo } from "@/lib/dea/mapprofile.queries";

export const Route = createFileRoute("/mapas/$code")({
  component: MapaPage,
  head: ({ params }) => ({
    meta: [
      { title: `${params.code} | Mapas | DEA — DOD Entre Amigos` },
      { name: "description", content: `Imagens e características do mapa ${params.code} no DEA.` },
      { property: "og:title", content: `${params.code} | Mapas | DEA — DOD Entre Amigos` },
      { property: "og:type", content: "website" },
    ],
  }),
});

function MapaPage() {
  const { code } = Route.useParams();
  const q = useQuery({ queryKey: ["public-map-info", code], queryFn: () => fetchMapInfo(code) });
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
              <div className="mb-8 flex flex-col md:flex-row md:items-end md:justify-between gap-4">
                <div>
                  <h1 className="text-5xl md:text-6xl mb-2">{p.identity.name}</h1>
                  {p.identity.secondary && (
                    <p className="font-mono text-sm text-muted-foreground">
                      {p.identity.secondary}
                    </p>
                  )}
                  <div className="w-24 h-1 bg-burnt-red mt-6"></div>
                </div>
                <Link
                  to="/estatisticas/mapas/$code"
                  params={{ code }}
                  className="inline-flex items-center gap-2 self-start md:self-auto border border-sand text-sand hover:bg-sand/10 px-4 py-2 rounded-sm text-xs font-mono uppercase tracking-widest"
                >
                  <BarChart3 className="w-4 h-4" /> Ver estatísticas
                </Link>
              </div>

              <div className="grid lg:grid-cols-3 gap-6">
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
                </div>
              </div>
            </>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
