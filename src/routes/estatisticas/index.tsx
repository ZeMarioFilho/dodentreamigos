import { createFileRoute, Link } from "@tanstack/react-router";
import { Users, Map, Sword, Target, Flag, TrendingUp, Medal } from "lucide-react";

export const Route = createFileRoute("/estatisticas/")({
  component: Estatisticas,
  head: () => ({
    meta: [
      { title: "Estatísticas | DEA — DOD Entre Amigos" },
      { name: "description", content: "Visão geral das estatísticas do servidor DEA." },
      { property: "og:title", content: "Estatísticas | DEA — DOD Entre Amigos" },
      { property: "og:description", content: "Visão geral das estatísticas do servidor DEA." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function StatCard({ label, value, icon: Icon, color = "olive", reference }: { label: string, value: string | number, icon: any, color?: "olive" | "red" | "sand", reference: string }) {
  const colorClasses = {
    olive: "text-military-green border-military-green/30",
    red: "text-burnt-red border-burnt-red/30",
    sand: "text-sand border-sand/30"
  };

  return (
    <div className="bg-card border border-border p-6 rounded-sm hover:border-military-green transition-colors relative overflow-hidden group">
      <div className="flex justify-between items-start">
        <div>
          <p className="text-xs font-mono uppercase tracking-widest text-muted-foreground mb-1">{label}</p>
          <h4 className="text-3xl font-display text-off-white">{value}</h4>
        </div>
        <div className={`p-2 border rounded-sm ${colorClasses[color]}`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>
      {/* Decorative identification number */}
      <div className="absolute -bottom-1 -right-1 text-[8px] font-mono text-muted-foreground/10 select-none">
        REF: {reference}
      </div>
    </div>
  );
}

function Estatisticas() {
  return (
    <div className="min-w-0">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <div className="w-2 h-2 bg-burnt-red animate-pulse"></div>
                <span className="text-xs font-mono text-burnt-red uppercase tracking-widest">Registros Históricos</span>
              </div>
              <h1 className="text-5xl md:text-6xl">Visão Geral</h1>
            </div>
            <div className="flex items-center gap-3">
              <Link
                to="/estatisticas/dia"
                className="border border-sand/40 text-sand hover:bg-sand/10 px-4 py-2 rounded-sm text-xs font-mono uppercase tracking-widest transition-colors"
              >
                Resultados por Dia →
              </Link>
              <div className="bg-burnt-red/10 border border-burnt-red/20 px-4 py-2 rounded-sm">
                <span className="text-xs font-mono text-burnt-red uppercase">EM RECONSTRUÇÃO</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 mb-8">
            <StatCard label="Noites Jogadas" value="--" icon={Users} reference="DEA-NGT" />
            <StatCard label="Mapas Jogados" value="--" icon={Map} color="sand" reference="DEA-MAP" />
            <StatCard label="Partidas" value="--" icon={Sword} reference="DEA-RND" />
            <StatCard label="Total Matou" value="--" icon={Target} color="red" reference="DEA-KIL" />
            <StatCard label="Bandeiras" value="--" icon={Flag} color="sand" reference="DEA-CAP" />
          </div>

          <div className="grid lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-8">
              <div className="bg-card border border-border rounded-sm p-6 relative">
                <div className="flex items-center justify-between mb-8">
                  <h3 className="text-xl flex items-center gap-2">
                    <TrendingUp className="w-5 h-5 text-burnt-red" />
                    Atividade Recente
                  </h3>
                  <div className="flex gap-2">
                    <div className="w-3 h-3 border border-border"></div>
                    <div className="w-3 h-3 border border-border"></div>
                    <div className="w-3 h-3 border border-border"></div>
                  </div>
                </div>
                
                {/* Mock Chart Area */}
                <div className="h-64 border border-dashed border-border flex items-center justify-center relative overflow-hidden military-grid">
                  <div className="text-muted-foreground/30 font-mono text-xs text-center uppercase">
                    Gráfico de Atividade Histórica<br />
                    [Aguardando logs definitivos]
                  </div>
                  {/* Subtle decorative grid/lines */}
                  <div className="absolute bottom-4 left-4 right-4 flex justify-between text-[10px] font-mono text-muted-foreground/40">
                    <span>JAN</span><span>MAR</span><span>MAI</span><span>JUL</span><span>SET</span><span>NOV</span>
                  </div>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-8">
                <div className="bg-card border border-border rounded-sm p-6">
                  <h3 className="text-xl mb-6 border-b border-border pb-2">Top Jogadores (K/D)</h3>
                  <div className="space-y-4">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <div key={i} className="flex items-center justify-between group cursor-default">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-military-green/20 border border-border flex items-center justify-center text-xs font-mono group-hover:bg-military-green/40 transition-colors">
                            {i}
                          </div>
                          <span className="text-off-white font-medium">Jogador {i}</span>
                        </div>
                        <span className="font-mono text-sand">--</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-card border border-border rounded-sm p-6">
                  <h3 className="text-xl mb-6 border-b border-border pb-2">Mapas Favoritos</h3>
                  <div className="space-y-4">
                    {["dod_donner", "dod_avalanche", "dod_flash", "dod_anzio", "dod_charlie"].map((map, i) => (
                      <div key={map} className="flex items-center justify-between group cursor-default">
                        <span className="text-off-white font-mono text-sm group-hover:text-sand transition-colors">{map}</span>
                        <div className="flex items-center gap-2 w-24">
                          <div className="h-1 bg-border flex-grow overflow-hidden">
                            <div className="h-full bg-military-green" style={{ width: `0%` }}></div>
                          </div>
                          <span className="font-mono text-[10px] text-muted-foreground">--%</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-8">
              <div className="bg-card border border-border rounded-sm p-6 border-l-4 border-l-burnt-red">
                <h3 className="text-xl mb-4 text-burnt-red">Nossa história também está nos logs</h3>
                <p className="text-sm text-muted-foreground leading-relaxed mb-4">
                  Durante muito tempo jogamos apenas por diversão, sem registrar nossa história. Com o passar dos anos começamos a guardar os registros das partidas.
                </p>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Agora estamos transformando esses registros em um arquivo da nossa história. As estatísticas reais estão sendo reconstruídas.
                </p>
              </div>

              <div className="bg-card border border-border rounded-sm p-6 relative overflow-hidden scanline">
                <h3 className="text-xl mb-6">Próximos Passos</h3>
                <ul className="space-y-4 text-sm text-muted-foreground font-mono">
                  <li className="flex gap-2">
                    <span className="text-burnt-red">[ ]</span> Importação de Logs
                  </li>
                  <li className="flex gap-2">
                    <span className="text-burnt-red">[ ]</span> Cálculo de Duplas/Trios
                  </li>
                  <li className="flex gap-2">
                    <span className="text-burnt-red">[ ]</span> Definição de Pesos (x2)
                  </li>
                  <li className="flex gap-2 text-off-white">
                    <span className="text-military-green">[x]</span> UI Architecture
                  </li>
                </ul>
                <div className="absolute top-0 right-0 p-2 opacity-10">
                  <Medal className="w-16 h-16" />
                </div>
              </div>
            </div>
          </div>
    </div>
  );
}
