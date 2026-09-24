import type { ReactNode } from "react";
import { X } from "lucide-react";

/** Modal simples no padrão visual do Admin. */
export function AdminModal({
  title,
  onClose,
  children,
  wide,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4">
      <div
        className={`mt-10 w-full ${wide ? "max-w-3xl" : "max-w-lg"} rounded-md border border-slate-800 bg-slate-900 p-4 text-slate-100`}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider">{title}</h2>
          <button type="button" aria-label="Fechar" onClick={onClose} className="rounded p-1 hover:bg-slate-800">
            <X className="size-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export const inputCls =
  "w-full rounded border border-slate-700 bg-slate-950 px-2 py-1.5 text-sm text-slate-100 focus:border-slate-500 focus:outline-none";

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block space-y-1">
      <span className="text-[11px] uppercase tracking-wider text-slate-400">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-slate-500">{hint}</span>}
    </label>
  );
}

export function ReadOnly({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="space-y-1">
      <span className="text-[11px] uppercase tracking-wider text-slate-500">{label} (técnico)</span>
      <div className="rounded border border-slate-800 bg-slate-950/60 px-2 py-1.5 font-mono text-xs text-slate-400">
        {value || "—"}
      </div>
    </div>
  );
}
