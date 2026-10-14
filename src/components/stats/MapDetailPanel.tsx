import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { fetchMapDetail, type MapDetailRow } from "@/lib/dea/mapdetail.queries";
import { PUBLIC_LABELS as L } from "@/lib/dea/temporal";
import { MapMatches } from "./MapMatches";
import { RankingTable, fmtDec, type RankColumn } from "./StatsBlocks";

const COLUMNS: RankColumn<MapDetailRow>[] = [
  { key: "rounds", label: L.rounds, value: (r) => r.rounds_played },
  { key: "victory", label: "Vitória", value: (r) => r.victory },
  { key: "vb", label: "V.Bônus", value: (r) => r.victory_bonus },
  { key: "cap", label: "Bandeiras", value: (r) => r.captures },
  { key: "blk", label: "Bloqueios", value: (r) => r.capblocks },
  { key: "kills", label: L.kills, value: (r) => r.kills },
  { key: "deaths", label: L.deaths, value: (r) => r.deaths, heat: "bad" },
  { key: "tk", label: L.teamKills, tip: L.teamKillsTip, value: (r) => r.team_kills, heat: "bad" },
  { key: "kd", label: "K/D", value: (r) => r.kd, format: fmtDec },
];

/** Estatísticas de um mapa ESPECIFICAMENTE no recorte (noite, mês ou ano) selecionado. */
export function MapDetailPanel({
  title,
  mapSessionIds,
  onClose,
  matchesFor,
}: {
  title: string;
  mapSessionIds: string[];
  onClose: () => void;
  matchesFor?: { mapName: string; mapSessionId: string };
}) {
  const q = useQuery({
    queryKey: ["dea", "map-detail", mapSessionIds.join(",")],
    queryFn: () => fetchMapDetail(mapSessionIds),
    enabled: mapSessionIds.length > 0,
  });
  return (
    <div className="mt-4 border border-heat-gold/40 rounded-sm bg-stats-bg/60 p-4">
      <div className="flex items-start justify-between gap-3 mb-4">
        <h3 className="text-xl leading-none">{title}</h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar estatísticas do mapa"
          className="text-muted-foreground hover:text-off-white"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      {q.isLoading && <p className="font-mono text-xs text-muted-foreground">Carregando estatísticas do mapa...</p>}
      {q.isError && <p className="font-mono text-xs text-muted-foreground">Não foi possível carregar este mapa.</p>}
      {q.data && q.data.length === 0 && (
        <p className="font-mono text-xs text-muted-foreground">Sem estatísticas de jogadores para este mapa.</p>
      )}
      {q.data && q.data.length > 0 && (
        <RankingTable
          rows={q.data}
          rowKey={(r) => r.player_id}
          identity={(r) => r.identity}
          position={(_, i) => i + 1}
          columns={COLUMNS}
        />
      )}
      {matchesFor && <MapMatches mapName={matchesFor.mapName} mapSessionId={matchesFor.mapSessionId} />}
    </div>
  );
}
