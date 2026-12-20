import { useMemo, useState, type KeyboardEvent } from "react";
import { Check, ChevronDown, ChevronLeft, ChevronRight, LayoutGrid, Search } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { RankEmblem } from "@/components/conquistas/ConquistasUI";

export interface PickerItem {
  id: string;
  name: string;
  rankIndex: number;
  rankName: string;
  levels: number;
  cards: number;
}

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

const arrowCls =
  "h-11 w-11 shrink-0 grid place-items-center border border-border rounded-sm text-muted-foreground hover:text-off-white hover:border-sand/50 disabled:opacity-30 disabled:pointer-events-none transition-colors focus-visible:outline-2 focus-visible:outline-heat-gold";

/**
 * Seletor de jogador: botão "Visão geral" + ◀ [combobox com busca] ▶.
 * A lista segue a ordem do quadro de colecionadores (mais níveis primeiro).
 */
export function PlayerPicker({ items, selected, onPick }: { items: PickerItem[]; selected: string; onPick: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  const pos = items.findIndex((i) => i.id === selected);
  const current = pos >= 0 ? items[pos] : undefined;
  const filtered = useMemo(() => {
    const q = norm(query.trim());
    return q ? items.filter((i) => norm(i.name).includes(q)) : items;
  }, [items, query]);

  const choose = (id: string) => {
    onPick(id);
    setOpen(false);
  };

  const onOpenChange = (o: boolean) => {
    setOpen(o);
    if (o) {
      setQuery("");
      setActive(Math.max(0, pos));
    }
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(filtered.length - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const it = filtered[active];
      if (it) choose(it.id);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={() => onPick("")}
        aria-pressed={!selected}
        className={`h-11 inline-flex items-center gap-2 rounded-sm border px-4 text-sm transition-colors ${
          !selected ? "border-heat-gold bg-heat-gold/10 text-off-white" : "border-border bg-stats-panel text-muted-foreground hover:text-sand"
        }`}
      >
        <LayoutGrid className="w-4 h-4" /> Visão geral
      </button>

      <div className="flex items-center gap-1.5 min-w-0 w-full sm:w-auto">
        <button type="button" aria-label="Jogador anterior" className={arrowCls} disabled={pos <= 0} onClick={() => onPick(items[pos - 1]!.id)}>
          <ChevronLeft className="w-4 h-4" />
        </button>

        <Popover open={open} onOpenChange={onOpenChange}>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label="Escolher jogador"
              aria-expanded={open}
              className={`h-11 min-w-0 flex-1 sm:w-80 focus-visible:outline-2 focus-visible:outline-heat-gold inline-flex items-center gap-3 rounded-sm border px-3 text-left transition-colors ${
                current ? "border-heat-gold/70 bg-heat-gold/5" : "border-border bg-stats-panel hover:border-sand/50"
              }`}
            >
              {current ? (
                <>
                  <RankEmblem index={current.rankIndex} size={26} />
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block truncate text-sm text-off-white">{current.name}</span>
                    <span className="block truncate text-[11px] font-mono text-muted-foreground">
                      {current.rankName} · {current.levels} níveis
                    </span>
                  </span>
                </>
              ) : (
                <span className="flex-1 text-sm text-muted-foreground">Escolher jogador…</span>
              )}
              <ChevronDown className="w-4 h-4 shrink-0 text-sand" />
            </button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-[min(22rem,calc(100vw-2rem))] p-0 bg-coal border-border">
            <div className="flex items-center gap-2 border-b border-border px-3">
              <Search className="w-4 h-4 text-muted-foreground" />
              <input
                autoFocus
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                }}
                onKeyDown={onKey}
                placeholder="Buscar jogador"
                aria-label="Buscar jogador"
                className="h-11 w-full bg-transparent text-sm text-off-white placeholder:text-muted-foreground focus:outline-none"
              />
            </div>
            <ul role="listbox" aria-label="Jogadores" className="max-h-80 overflow-y-auto py-1">
              {filtered.length === 0 && <li className="px-3 py-4 text-sm text-muted-foreground">Nenhum jogador encontrado.</li>}
              {filtered.map((it, i) => {
                const isSel = it.id === selected;
                return (
                  <li key={it.id} role="option" aria-selected={isSel}>
                    <button
                      type="button"
                      onMouseEnter={() => setActive(i)}
                      onClick={() => choose(it.id)}
                      className={`w-full flex items-center gap-3 px-3 py-2 text-left transition-colors ${i === active ? "bg-stats-panel" : ""}`}
                    >
                      <span className="w-5 text-right font-mono text-[11px] text-muted-foreground">{items.indexOf(it) + 1}</span>
                      <RankEmblem index={it.rankIndex} size={24} />
                      <span className="min-w-0 flex-1 leading-tight">
                        <span className={`block truncate text-sm ${isSel ? "text-heat-gold" : "text-off-white"}`}>{it.name}</span>
                        <span className="block truncate text-[11px] font-mono text-muted-foreground">
                          {it.rankName} · {it.levels} níveis{it.cards ? ` · ${it.cards} ${it.cards === 1 ? "carta" : "cartas"}` : ""}
                        </span>
                      </span>
                      {isSel && <Check className="w-4 h-4 text-heat-gold" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          </PopoverContent>
        </Popover>

        <button
          type="button"
          aria-label="Próximo jogador"
          className={arrowCls}
          disabled={pos >= items.length - 1}
          onClick={() => onPick(items[pos + 1]!.id)}
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
