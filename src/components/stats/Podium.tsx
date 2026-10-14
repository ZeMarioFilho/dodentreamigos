import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { User } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { PlayerIdentityView } from "@/lib/admin/cadastros";
import { fmtKd } from "@/components/stats/StatsBlocks";
import { podiumVisualOrder } from "@/lib/dea/podium";
import heroBg from "@/assets/hero_background.png.asset.json";
import alliesMedal from "@/assets/icone-vitoria-aliados.png.asset.json";
import axisMedal from "@/assets/icone-vitoria-alemaes.png.asset.json";

export interface PodiumPlayer {
  player_id: string;
  identity: PlayerIdentityView;
  victory: number;
  victory_bonus: number;
  captures: number;
  capblocks: number;
  kd: number;
}

/** Busca o avatar militar só dos jogadores do pódio (leitura pública). */
function useMilitaryAvatars(ids: string[]) {
  return useQuery({
    queryKey: ["dea", "podium-military", [...ids].sort().join(",")],
    enabled: ids.length > 0,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("players")
        .select("id, military_avatars(image_url, name, is_active)")
        .in("id", ids);
      if (error) throw error;
      const out = new Map<string, { url: string; name: string }>();
      for (const r of (data ?? []) as any[]) {
        const a = r.military_avatars;
        if (a?.image_url && a.is_active) out.set(r.id, { url: a.image_url, name: a.name });
      }
      return out;
    },
  });
}

function Flag({ side }: { side: "us" | "de" }) {
  if (side === "us") {
    return (
      <svg viewBox="0 0 38 20" className="hidden sm:block h-8 w-14 opacity-80" aria-hidden>
        {Array.from({ length: 7 }).map((_, i) => (
          <rect key={i} y={i * (20 / 6.5)} width="38" height={20 / 13} fill="var(--color-burnt-red)" />
        ))}
        <rect width="16" height="11" fill="var(--color-olive-drab)" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 38 20" className="hidden sm:block h-8 w-14 opacity-80" aria-hidden>
      <rect width="38" height="6.67" fill="var(--color-coal)" />
      <rect y="6.67" width="38" height="6.67" fill="var(--color-burnt-red)" />
      <rect y="13.33" width="38" height="6.67" fill="var(--color-sand)" />
    </svg>
  );
}

function PeriodBanner({ eyebrow, label }: { eyebrow: string; label: string }) {
  return (
    <div className="relative z-20 mx-auto flex w-full max-w-3xl items-center justify-between gap-2 rounded-sm border border-sand/30 px-2 py-2 sm:px-4 shadow-lg podium-banner">
      <div className="flex items-center gap-1 sm:gap-2">
        <img src={alliesMedal.url} alt="Símbolo dos Aliados" className="h-9 w-9 sm:h-12 sm:w-12 object-contain" />
        <Flag side="us" />
      </div>
      <div className="min-w-0 text-center">
        <p className="font-mono text-[9px] sm:text-[11px] uppercase tracking-[0.15em] sm:tracking-[0.3em] text-sand">{eyebrow}</p>
        <p className="text-sm sm:text-2xl uppercase tracking-wide sm:tracking-wider text-off-white leading-tight">{label}</p>
      </div>
      <div className="flex items-center gap-1 sm:gap-2">
        <Flag side="de" />
        <img src={axisMedal.url} alt="Símbolo do Eixo" className="h-9 w-9 sm:h-12 sm:w-12 object-contain" />
      </div>
    </div>
  );
}

function Soldier({ avatar, first, name }: { avatar?: { url: string; name: string } | undefined; first: boolean; name: string }) {
  const [broken, setBroken] = useState(false);
  const h = first ? "h-32 sm:h-48" : "h-24 sm:h-36";
  if (avatar && !broken) {
    return (
      <img
        src={avatar.url}
        alt={`Avatar militar de ${name}: ${avatar.name}`}
        loading="lazy"
        onError={() => setBroken(true)}
        className={`${h} w-auto max-w-full object-contain object-bottom drop-shadow-[0_8px_12px_rgba(0,0,0,0.6)]`}
      />
    );
  }
  return (
    <div className={`${h} flex items-end justify-center`} aria-hidden>
      <User className={`${first ? "h-28 w-28 sm:h-40 sm:w-40" : "h-20 w-20 sm:h-28 sm:w-28"} text-off-white/15`} strokeWidth={1} />
    </div>
  );
}

function Card({ p, position, first, compact }: { p: PodiumPlayer; position: number; first: boolean; compact: boolean }) {
  const [broken, setBroken] = useState(false);
  const stats = [
    [compact ? "Vit." : "Vitórias", p.victory.toLocaleString("pt-BR"), "Vitórias"],
    [compact ? "V.B." : "V. Bônus", p.victory_bonus.toLocaleString("pt-BR"), "Vitórias Bônus"],
    [compact ? "Band." : "Bandeiras", p.captures.toLocaleString("pt-BR"), "Bandeiras"],
    [compact ? "Bloq." : "Bloqueios", p.capblocks.toLocaleString("pt-BR"), "Bloqueios"],
    ["K/D", fmtKd(p.kd), "K/D"],
  ];
  return (
    <div className={`relative w-full rounded-sm border bg-coal/90 backdrop-blur-sm p-2 sm:p-3 ${first ? "border-sand shadow-[0_0_24px_rgba(197,184,154,0.25)]" : "border-border"}`}>
      <span className={`absolute -top-3 left-1/2 -translate-x-1/2 rounded-sm px-2 font-mono text-xs font-bold ${first ? "bg-sand text-coal" : "bg-military-green text-off-white"}`}>
        {position}º
      </span>
      <div className="mt-1 flex items-center gap-2 min-w-0">
        {p.identity.avatarUrl && !broken ? (
          <img src={p.identity.avatarUrl} alt={p.identity.name} loading="lazy" onError={() => setBroken(true)} className="h-9 w-9 sm:h-10 sm:w-10 shrink-0 rounded-sm border border-border object-cover" />
        ) : (
          <span className="h-9 w-9 sm:h-10 sm:w-10 shrink-0 grid place-items-center rounded-sm border border-border bg-military-green/20">
            <User className="h-4 w-4 text-military-green/70" />
          </span>
        )}
        <span className="min-w-0 leading-tight">
          <span className={`block truncate text-sm ${first ? "text-sand" : "text-off-white"}`}>{p.identity.name}</span>
          {p.identity.secondary && <span className="block truncate font-mono text-[10px] text-muted-foreground">{p.identity.secondary}</span>}
        </span>
      </div>
      <dl className={`mt-2 grid gap-x-1 gap-y-1.5 text-center ${compact ? "grid-cols-3" : "grid-cols-5"}`}>
        {stats.map(([k, v, full]) => (
          <div key={full} className="min-w-0" title={full}>
            <dt className="truncate font-mono text-[8px] sm:text-[9px] uppercase text-muted-foreground">{k}</dt>
            <dd className="font-mono text-[11px] sm:text-xs text-off-white">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function Podium({
  eyebrow,
  label,
  items,
}: {
  eyebrow: string;
  label: string;
  items: { row: PodiumPlayer; position: number }[];
}) {
  const ids = items.map((i) => i.row.player_id);
  const mil = useMilitaryAvatars(ids);
  const ordered = podiumVisualOrder(items);
  const five = items.length > 3;

  return (
    <section aria-label={`Pódio — ${label}`} className="relative overflow-hidden rounded-sm border border-border">
      <img src={heroBg.url} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover opacity-50" />
      <div className="absolute inset-0 bg-gradient-to-b from-coal/40 via-coal/50 to-coal/95" aria-hidden />
      <div className="relative px-3 pt-4 pb-4 sm:px-6 sm:pt-6">
        <PeriodBanner eyebrow={eyebrow} label={label} />
        {items.length === 0 ? (
          <p className="py-16 text-center font-mono text-sm text-muted-foreground">Sem classificação para este período.</p>
        ) : (
          <div
            className={`mt-4 grid gap-x-2 gap-y-6 sm:gap-x-4 items-end ${
              five ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5" : "grid-cols-1 sm:grid-cols-3"
            }`}
          >
            {items.map(({ row, position }) => {
              const first = row.player_id === items[0]!.row.player_id;
              const visual = ordered.findIndex((o) => o.row.player_id === row.player_id);
              const ORDER = ["sm:order-1", "sm:order-2", "sm:order-3", "sm:order-4", "sm:order-5"];
              const LG = ["lg:order-1", "lg:order-2", "lg:order-3", "lg:order-4", "lg:order-5"];
              const cls = five ? LG[visual]! : ORDER[visual]!;
              return (
                <div
                  key={row.player_id}
                  className={`flex flex-col items-center ${cls} ${first ? (five ? "col-span-full sm:col-span-1" : "") : five ? "lg:pt-10" : "sm:pt-10"}`}
                >
                  <Soldier avatar={mil.data?.get(row.player_id)} first={first} name={row.identity.name} />
                  <div className="-mt-4 w-full">
                    <Card p={row} position={position} first={first} compact={five} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
