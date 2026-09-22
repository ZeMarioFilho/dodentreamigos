import type { ReactNode } from "react";
import { AdminPageHelp } from "./AdminPageHelp";

/** Cabeçalho padronizado das telas administrativas: título + "Sobre esta tela". */
export function AdminPageHeader({
  title,
  description,
  complement,
  actions,
}: {
  title: string;
  description: string;
  complement?: string | undefined;
  actions?: ReactNode;
}) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-bold uppercase tracking-wide text-slate-100">{title}</h1>
        {actions}
      </div>
      <AdminPageHelp description={description} complement={complement} />
    </div>
  );
}
