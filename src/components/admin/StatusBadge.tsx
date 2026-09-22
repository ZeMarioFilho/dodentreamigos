import { cn } from "@/lib/utils";

/**
 * Estados operacionais padronizados do Admin.
 * Cada cor tem significado — nunca decorativa.
 */
export type AdminTone = "success" | "warning" | "pending" | "error" | "info" | "neutral";

const TONES: Record<AdminTone, string> = {
  success: "border-emerald-700 bg-emerald-950/50 text-emerald-300",
  warning: "border-yellow-700 bg-yellow-950/40 text-yellow-300",
  pending: "border-orange-700 bg-orange-950/40 text-orange-300",
  error: "border-red-800 bg-red-950/50 text-red-300",
  info: "border-sky-800 bg-sky-950/40 text-sky-300",
  neutral: "border-slate-700 bg-slate-900 text-slate-300",
};

export function StatusBadge({
  tone = "neutral",
  children,
  className,
}: {
  tone?: AdminTone;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-sm border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider",
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
