import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Tabela administrativa padronizada, com rolagem interna no mobile. */
export function AdminTable({
  head,
  children,
  className,
  maxHeight,
}: {
  head: ReactNode;
  children: ReactNode;
  className?: string;
  maxHeight?: string;
}) {
  return (
    <div
      className={cn("w-full overflow-x-auto rounded-md border border-slate-800", className)}
      style={maxHeight ? { maxHeight, overflowY: "auto" } : undefined}
    >
      <table className="w-full min-w-[640px] text-left text-xs">
        <thead className="sticky top-0 bg-slate-900 text-[10px] uppercase tracking-wider text-slate-400">
          {head}
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function Th({
  children,
  className,
}: {
  children?: ReactNode;
  className?: string;
}) {
  return <th className={cn("whitespace-nowrap p-2 font-semibold", className)}>{children}</th>;
}

export function Td({
  children,
  className,
}: {
  children?: ReactNode;
  className?: string;
}) {
  return <td className={cn("p-2 align-top", className)}>{children}</td>;
}

export function Tr({
  children,
  className,
  onClick,
}: {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <tr
      onClick={onClick}
      className={cn("border-t border-slate-800", onClick && "cursor-pointer hover:bg-slate-900/60", className)}
    >
      {children}
    </tr>
  );
}

/** Formata uma data ISO (AAAA-MM-DD) como 13/09/2026. */
export function formatDateBR(isoDate: string | null | undefined): string {
  if (!isoDate) return "—";
  const [y, m, d] = isoDate.slice(0, 10).split("-");
  if (!y || !m || !d) return isoDate;
  return `${d}/${m}/${y}`;
}

/** Formata um timestamp ISO como 13/09/2026 20:31. */
export function formatDateTimeBR(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = formatDateBR(iso.slice(0, 10));
  const time = iso.slice(11, 16);
  return time ? `${date} ${time}` : date;
}
