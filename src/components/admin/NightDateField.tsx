import { Input } from "@/components/ui/input";

/** Data da noite escolhida na importação; em branco, vale a data do Arquivo A. */
export function NightDateField({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-2 rounded-md border border-slate-800 bg-slate-900 p-4">
      <div className="flex items-center justify-between">
        <label htmlFor="night-date" className="text-sm font-bold">
          Data da noite
        </label>
        <span className="text-[11px] text-slate-400">opcional</span>
      </div>
      <Input
        id="night-date"
        type="date"
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      />
      <p className="text-xs text-slate-400">
        Em branco, usa a data do primeiro registro do Arquivo A.
      </p>
    </div>
  );
}
