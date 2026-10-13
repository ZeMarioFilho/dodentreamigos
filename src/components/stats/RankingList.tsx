import { PlayerIdentity } from "@/components/stats/PlayerIdentity";
import { formatRankingValue, type RankingEntry, type RankingFormat } from "@/lib/dea/rankings.rules";

const MEDAL = ["bg-sand text-coal", "bg-off-white/25 text-off-white", "bg-burnt-red/30 text-sand"];

export function RankingList({ entries, format, unit }: { entries: RankingEntry[]; format: RankingFormat; unit: string }) {
  return (
    <ol className="divide-y divide-border/50">
      {entries.map((e) => (
        <li key={e.key ?? e.player_id} className="flex items-center gap-3 px-4 py-2.5 min-w-0">
          <span
            className={`w-7 h-7 shrink-0 grid place-items-center rounded-sm font-mono text-xs ${
              e.position <= 3 ? MEDAL[e.position - 1] : "text-muted-foreground"
            }`}
          >
            {e.position}
          </span>
          <span className="flex-1 min-w-0">
            <PlayerIdentity identity={e.identity} />
          </span>
          {e.detail ? (
            <span className="shrink-0 text-right leading-tight">
              <span className="block font-mono text-sm text-sand tabular-nums" title={unit}>
                {formatRankingValue(e.value, format)}
              </span>
              <span className="block whitespace-nowrap text-[10px] font-mono text-muted-foreground">{e.detail}</span>
            </span>
          ) : (
            <span className="shrink-0 font-mono text-sm text-sand tabular-nums" title={unit}>
              {formatRankingValue(e.value, format)}
            </span>
          )}
        </li>
      ))}
    </ol>
  );
}
