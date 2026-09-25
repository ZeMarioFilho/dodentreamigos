import { User, Map as MapIcon } from "lucide-react";
import type { MapIdentityView, PlayerIdentityView } from "@/lib/admin/cadastros";

export function PlayerIdentity({
  identity,
  showSince = false,
  highlight = false,
  size = "sm",
}: {
  identity: PlayerIdentityView;
  showSince?: boolean;
  highlight?: boolean;
  size?: "sm" | "md";
}) {
  const box = size === "md" ? "w-10 h-10" : "w-8 h-8";
  return (
    <span className="flex items-center gap-2 min-w-0">
      {identity.avatarUrl ? (
        <img src={identity.avatarUrl} alt={identity.name} loading="lazy" className={`${box} shrink-0 rounded-sm border border-border bg-coal object-cover`} />
      ) : (
        <span className={`${box} shrink-0 rounded-sm border border-border bg-military-green/20 grid place-items-center`}>
          <User className="w-4 h-4 text-military-green/70" />
        </span>
      )}
      <span className="min-w-0 leading-tight">
        <span className={`block truncate ${highlight ? "text-sand font-medium" : "text-off-white"}`}>{identity.name}</span>
        {(identity.secondary || (showSince && identity.since)) && (
          <span className="block truncate text-[10px] font-mono text-muted-foreground">
            {[identity.secondary, showSince ? identity.since : null].filter(Boolean).join(" · ")}
          </span>
        )}
      </span>
    </span>
  );
}

export function MapIdentityLabel({ identity, thumb = false }: { identity: MapIdentityView; thumb?: boolean }) {
  return (
    <span className="flex items-center gap-2 min-w-0">
      {thumb &&
        (identity.imageUrl ? (
          <img src={identity.imageUrl} alt={identity.name} loading="lazy" className="w-12 h-8 shrink-0 rounded-sm border border-border object-cover" />
        ) : (
          <span className="w-12 h-8 shrink-0 rounded-sm border border-border bg-military-green/15 grid place-items-center">
            <MapIcon className="w-4 h-4 text-military-green/60" />
          </span>
        ))}
      <span className="min-w-0 leading-tight">
        <span className="block truncate text-off-white">{identity.name}</span>
        {identity.secondary && <span className="block truncate text-[10px] font-mono text-muted-foreground">{identity.secondary}</span>}
      </span>
    </span>
  );
}
