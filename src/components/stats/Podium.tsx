import { useId, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { User } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { PlayerIdentityView } from "@/lib/admin/cadastros";
import { fmtKd } from "@/components/stats/StatsBlocks";
import { podiumPointsLabel, podiumVisualOrder } from "@/lib/dea/podium";
import streetBg from "@/assets/podium-street.jpg";
import metalTexture from "@/assets/podium-metal.jpg";
import alliesTexture from "@/assets/textura-aliados.png.asset.json";
import axisTexture from "@/assets/textura-eixo.png.asset.json";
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
  /** Pontos oficiais do período (Mês/Ano); ausente em Por Dia. */
  points?: number | null;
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

function PeriodBanner({ eyebrow, label }: { eyebrow: string; label: string }) {
  return (
    <div className="podium-period">
      <div className="podium-period-textures" aria-hidden>
        <img src={alliesTexture.url} alt="" />
        <img src={axisTexture.url} alt="" />
      </div>
      <img src={alliesMedal.url} alt="Símbolo dos Aliados" className="podium-emblem" />
      <div className="podium-period-copy">
        <p className="podium-eyebrow">{eyebrow}</p>
        <p className="podium-period-label">{label}</p>
      </div>
      <img src={axisMedal.url} alt="Símbolo do Eixo" className="podium-emblem" />
    </div>
  );
}

function Soldier({ avatar, name }: { avatar?: { url: string; name: string } | undefined; name: string }) {
  const [broken, setBroken] = useState(false);
  return (
    <div className="podium-soldier">
      {avatar && !broken ? (
        <img
          src={avatar.url}
          alt={`Avatar militar de ${name}: ${avatar.name}`}
          loading="lazy"
          onError={() => setBroken(true)}
        />
      ) : (
        <User className="podium-soldier-placeholder" strokeWidth={1} aria-hidden />
      )}
    </div>
  );
}

function Place({ position }: { position: number }) {
  const finishId = `podium-leaf-${useId().replace(/:/g, "")}`;
  return (
    <div className="podium-place" aria-label={`${position}º lugar`}>
      <svg viewBox="0 0 180 100" aria-hidden>
        <defs>
          <linearGradient id={finishId} x1="0" y1="0" x2="1" y2="0.8">
            <stop offset="0" className="podium-leaf-light" />
            <stop offset="0.32" className="podium-leaf-metal" />
            <stop offset="0.49" className="podium-leaf-light" />
            <stop offset="0.56" className="podium-leaf-metal" />
            <stop offset="1" className="podium-leaf-dark" />
          </linearGradient>
        </defs>
        {[false, true].map((mirrored) => (
          <g key={String(mirrored)} transform={mirrored ? "translate(180 0) scale(-1 1)" : undefined}>
            <path
              d="M61 96C34 93 18 73 19 48C19 31 24 17 31 8"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            {[
              [47, 92, -78, 30],
              [36, 85, -65, 27],
              [28, 76, -53, 30],
              [22, 65, -42, 35],
              [19, 53, -31, 42],
              [20, 41, -22, 48],
              [23, 29, -13, 53],
            ].map(([x, y, outer, inner], index) => (
              <g key={index}>
                {[outer, inner].map((angle, side) => (
                  <g key={side} transform={`translate(${x} ${y}) rotate(${angle})`}>
                    <path d="M0 0C-5-3-7-11 0-18C7-11 5-3 0 0Z" fill={`url(#${finishId})`} className="podium-leaf" />
                    <path d="M0 -2L0 -15" className="podium-leaf-vein" fill="none" />
                  </g>
                ))}
              </g>
            ))}
            <path d="M27 20C25 13 30 5 37 2C38 10 33 17 27 20Z" fill={`url(#${finishId})`} />
          </g>
        ))}
      </svg>
      <span className="podium-position">
        <b>{position}</b>
        <sup>º</sup>
      </span>
    </div>
  );
}

function Card({ p }: { p: PodiumPlayer }) {
  const [broken, setBroken] = useState(false);
  const pointsLabel = podiumPointsLabel(p.points);
  const stats = [
    ["Vitórias", p.victory.toLocaleString("pt-BR")],
    ["V.Bônus", p.victory_bonus.toLocaleString("pt-BR")],
    ["Bandeiras", p.captures.toLocaleString("pt-BR")],
    ["Bloqueios", p.capblocks.toLocaleString("pt-BR")],
    ["K/D", fmtKd(p.kd)],
  ];
  return (
    <div className="podium-player-card">
      <dl className="podium-stats">
        <img
          src={metalTexture}
          width={576}
          height={1152}
          loading="lazy"
          alt=""
          aria-hidden
          className="podium-stats-texture"
        />
        {stats.map(([label, value]) => (
          <div key={label} title={label === "V.Bônus" ? "Vitórias Bônus" : label}>
            <dd>{value}</dd>
            <dt>{label}</dt>
          </div>
        ))}
      </dl>
      <div className="podium-identity">
        {p.identity.avatarUrl && !broken ? (
          <img
            src={p.identity.avatarUrl}
            alt={p.identity.name}
            loading="lazy"
            onError={() => setBroken(true)}
            className="podium-portrait"
          />
        ) : (
          <span className="podium-portrait podium-portrait-placeholder">
            <User aria-hidden />
          </span>
        )}
        <p className="podium-name">{p.identity.name}</p>
        {p.identity.secondary && <p className="podium-nick">{p.identity.secondary}</p>}
        {pointsLabel && <p className="podium-points">{pointsLabel}</p>}
      </div>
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
  const mil = useMilitaryAvatars(items.map((i) => i.row.player_id));
  const ordered = podiumVisualOrder(items);
  const five = items.length > 3;
  const orderClasses = ["podium-order-1", "podium-order-2", "podium-order-3", "podium-order-4", "podium-order-5"];
  return (
    <section aria-label={`Pódio — ${label}`} className={`dea-podium ${five ? "dea-podium-five" : "dea-podium-three"}`}>
      <img src={streetBg} alt="" aria-hidden className="podium-scenery" />
      <div className="podium-scene-shade" aria-hidden />
      <div className="podium-content">
        <PeriodBanner eyebrow={eyebrow} label={label} />
        {items.length === 0 ? (
          <p className="py-16 text-center font-mono text-sm text-muted-foreground">
            Sem classificação para este período.
          </p>
        ) : (
          <div className="podium-stage">
            {items.map(({ row, position }) => {
              const first = row.player_id === items[0]?.row.player_id;
              const visual = ordered.findIndex((o) => o.row.player_id === row.player_id);
              const finish =
                position === 1
                  ? "podium-gold"
                  : position === 2
                    ? "podium-silver"
                    : position === 3
                      ? "podium-bronze"
                      : "podium-neutral";
              return (
                <div
                  key={row.player_id}
                  className={`podium-contender ${finish} ${first ? "podium-first" : ""} ${orderClasses[visual] ?? ""}`}
                >
                  <Soldier avatar={mil.data?.get(row.player_id)} name={row.identity.name} />
                  <Place position={position} />
                  <Card p={row} />
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
