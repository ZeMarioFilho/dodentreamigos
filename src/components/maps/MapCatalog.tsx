import { useCallback, useEffect, useState } from "react";
import {
  Bomb,
  ChevronLeft,
  ChevronRight,
  Flag,
  Map as MapIcon,
  Moon,
  Ruler,
  X,
} from "lucide-react";
import type { MapImage, MapInfo } from "@/lib/dea/mapprofile.queries";

const TYPE_LABEL: Record<string, string> = {
  dod: "Day of Defeat",
  ww2: "2ª Guerra",
  current: "Hoje",
};

export function Lightbox({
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

export function Gallery({ images, name }: { images: MapImage[]; name: string }) {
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

export function Characteristics({ p }: { p: MapInfo }) {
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
