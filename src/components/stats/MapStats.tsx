import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { MapMatches } from "@/components/stats/MapMatches";
import { RankingTable, fmtDec, fmtInt, type RankColumn } from "@/components/stats/StatsBlocks";
import { PUBLIC_LABELS as L } from "@/lib/dea/temporal";
import type { MapProfile, MapRecord } from "@/lib/dea/mapprofile.queries";
import type { MapDetailRow } from "@/lib/dea/mapdetail.queries";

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

export const fmtDate = (iso: string | null | undefined) => {
  if (!iso) return "--";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return y && m && d ? `${d}/${m}/${y}` : iso;
};

export function Stat({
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

export function RecordCard({ r }: { r: MapRecord }) {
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

export function Nights({ p }: { p: MapProfile }) {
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

export function Players({ p }: { p: MapProfile }) {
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
