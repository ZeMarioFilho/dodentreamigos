import { useState, type ReactNode } from "react";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { ptBR } from "react-day-picker/locale";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { MONTH_NAMES_PT, formatDayBR, formatMonthKey, fromIsoDate, monthKey, toIsoDate, yearOptions } from "@/lib/dea/temporal";

const arrowCls =
  "p-1 border border-border rounded-sm text-muted-foreground hover:text-off-white hover:border-sand/50 disabled:opacity-30 transition-colors";
const triggerCls =
  "inline-flex items-center justify-center gap-2 min-w-0 max-w-full px-2 py-1 rounded-sm border border-transparent hover:border-sand/40 font-display text-lg sm:text-2xl text-off-white tracking-wider transition-colors";

/** Barra ◀ [seletor] ▶ reutilizada por Dia, Mês e Ano. */
export function TemporalNav({
  picker,
  onPrev,
  onNext,
  prevLabel,
  nextLabel,
  sublabel,
}: {
  picker: ReactNode;
  onPrev?: (() => void) | undefined;
  onNext?: (() => void) | undefined;
  prevLabel: string;
  nextLabel: string;
  sublabel?: ReactNode | undefined;
}) {
  return (
    <div className="w-full sm:w-auto bg-card/70 border border-border rounded-sm px-3 py-3 sm:min-w-[16rem]">
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
        <button type="button" onClick={onPrev} disabled={!onPrev} aria-label={prevLabel} className={arrowCls}>
          <ChevronLeft className="w-4 h-4" />
        </button>
        <div className="flex justify-center min-w-0">{picker}</div>
        <button type="button" onClick={onNext} disabled={!onNext} aria-label={nextLabel} className={arrowCls}>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
      {sublabel && (
        <div className="mt-2 text-center text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
          {sublabel}
        </div>
      )}
    </div>
  );
}

export function DayPickerButton({
  value,
  markedDates,
  onSelect,
}: {
  value: string;
  markedDates: string[];
  onSelect: (iso: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const marked = markedDates.map(fromIsoDate);
  const first = marked.length ? marked[marked.length - 1] : undefined;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" aria-label="Escolher data" className={triggerCls}>
          <span className="truncate">{formatDayBR(value)}</span>
          <CalendarDays className="w-4 h-4 shrink-0 text-sand" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="center">
        <Calendar
          mode="single"
          locale={ptBR}
          formatters={{ formatMonthDropdown: (d) => d.toLocaleString("pt-BR", { month: "short" }) }}
          captionLayout="dropdown"
          startMonth={first ? new Date(first.getFullYear(), 0) : new Date(2006, 0)}
          endMonth={new Date(new Date().getFullYear(), 11)}
          selected={fromIsoDate(value)}
          defaultMonth={fromIsoDate(value)}
          modifiers={{ played: marked }}
          modifiersClassNames={{ played: "font-bold text-sand underline decoration-burnt-red underline-offset-4" }}
          onSelect={(d) => {
            if (!d) return;
            onSelect(toIsoDate(d));
            setOpen(false);
          }}
        />
        <p className="px-3 pb-3 text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
          <span className="text-sand underline decoration-burnt-red underline-offset-4">Sublinhado</span> = noite com partidas
        </p>
      </PopoverContent>
    </Popover>
  );
}

const selectCls =
  "bg-coal border border-border rounded-sm px-2 py-1.5 font-mono text-sm text-off-white focus:outline-none focus:border-sand/60";

export function MonthPickerButton({
  value,
  availableKeys,
  onSelect,
}: {
  value: string;
  availableKeys: string[];
  onSelect: (key: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [y, m] = value.split("-").map(Number);
  const [year, setYear] = useState(y!);
  const available = new Set(availableKeys);
  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (o) setYear(y!); }}>
      <PopoverTrigger asChild>
        <button type="button" aria-label="Escolher mês" className={triggerCls}>
          <span className="truncate">{formatMonthKey(value)}</span>
          <ChevronDown className="w-4 h-4 shrink-0 text-sand" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-3" align="center">
        <label className="flex items-center justify-between gap-2 mb-3 text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
          Ano
          <select aria-label="Ano" className={selectCls} value={year} onChange={(e) => setYear(Number(e.target.value))}>
            {yearOptions(availableKeys).map((opt) => (
              <option key={opt} value={opt}>{opt}</option>
            ))}
          </select>
        </label>
        <div className="grid grid-cols-3 gap-1">
          {MONTH_NAMES_PT.map((name, i) => {
            const key = monthKey(year, i + 1);
            const active = year === y && i + 1 === m;
            return (
              <button
                key={key}
                type="button"
                onClick={() => { onSelect(key); setOpen(false); }}
                className={`px-1 py-2 rounded-sm text-xs font-mono border transition-colors ${
                  active ? "border-burnt-red bg-burnt-red/20 text-off-white" : "border-border hover:border-sand/50"
                } ${available.has(key) ? "text-sand font-bold" : "text-muted-foreground"}`}
              >
                {name.slice(0, 3)}
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
          Em destaque = meses com partidas
        </p>
      </PopoverContent>
    </Popover>
  );
}

export function YearPickerSelect({
  value,
  availableKeys,
  onSelect,
}: {
  value: string;
  availableKeys: string[];
  onSelect: (key: string) => void;
}) {
  const available = new Set(availableKeys);
  return (
    <span className="relative inline-flex items-center">
      <select
        aria-label="Escolher ano"
        value={value}
        onChange={(e) => onSelect(e.target.value)}
        className="appearance-none bg-transparent pr-6 pl-2 py-1 rounded-sm border border-transparent hover:border-sand/40 font-display text-lg sm:text-2xl text-off-white tracking-wider cursor-pointer focus:outline-none"
      >
        {yearOptions(availableKeys).map((y) => (
          <option key={y} value={String(y)} className="bg-coal text-base">
            {y}{available.has(String(y)) ? "" : " (sem partidas)"}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-1 w-4 h-4 text-sand" />
    </span>
  );
}
