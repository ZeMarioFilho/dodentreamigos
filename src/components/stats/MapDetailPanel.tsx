import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { fetchMapDetail, type MapDetailRow } from "@/lib/dea/mapdetail.queries";
import { getPublicMonthlyMapDetail } from "@/lib/dea/period.functions";
import type { PeriodSource } from "@/lib/dea/period.queries";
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

type MonthlyScope = { month: string; mapId: string; source: PeriodSource };

/** Estatísticas de um mapa no recorte selecionado; mês fechado nunca consulta fontes dinâmicas. */
export function MapDetailPanel({ title, mapSessionIds, onClose, matchesFor, monthly }: {
  title: string;
  mapSessionIds: string[];
  onClose: () => void;
  matchesFor?: { mapName: string; mapSessionId: string };
  monthly?: MonthlyScope | undefined;
}) {
  const version = monthly?.source.type === "official" ? monthly.source.version : monthly?.source.reason;
  const q = useQuery({
    queryKey: monthly
      ? ["dea", "map-detail", "month", monthly.month, monthly.source.type, version, monthly.mapId]
      : ["dea", "map-detail", "dynamic", mapSessionIds.join(",")],
    queryFn: async () => monthly
      ? getPublicMonthlyMapDetail({ data: { month: monthly.month, mapId: monthly.mapId } })
      : { source: { type: "provisional" as const, reason: "dynamic-year" as const }, rows: await fetchMapDetail(mapSessionIds) },
    enabled: monthly ? Boolean(monthly.month && monthly.mapId) : mapSessionIds.length > 0,
  });
  const rows = q.data?.rows;
  return (
    <div className="mt-4 border border-heat-gold/40 rounded-sm bg-stats-bg/60 p-4">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="text-xl leading-none">{title}</h3>
          {monthly && <p className="mt-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            {monthly.source.type === "official" ? `Detalhe oficial do snapshot · versão ${monthly.source.version}` : "Detalhe provisório · apuração dinâmica"}
          </p>}
        </div>
        <button type="button" onClick={onClose} aria-label="Fechar estatísticas do mapa" className="text-muted-foreground hover:text-off-white"><X className="w-4 h-4" /></button>
      </div>
      {q.isLoading && <p className="font-mono text-xs text-muted-foreground">Carregando estatísticas do mapa...</p>}
      {q.isError && <p role="alert" className="font-mono text-xs text-muted-foreground">Não foi possível carregar este mapa.</p>}
      {rows && rows.length === 0 && <p className="font-mono text-xs text-muted-foreground">Sem estatísticas de jogadores para este mapa.</p>}
      {rows && rows.length > 0 && <RankingTable rows={rows} rowKey={(r) => r.player_id} identity={(r) => r.identity} position={(_, i) => i + 1} columns={COLUMNS} />}
      {matchesFor && <MapMatches mapName={matchesFor.mapName} mapSessionId={matchesFor.mapSessionId} />}
    </div>
  );
}
