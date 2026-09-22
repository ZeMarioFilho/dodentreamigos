import { Info } from "lucide-react";

/**
 * Bloco "SOBRE ESTA TELA" — explicação curta e padronizada, exibida logo
 * abaixo do título de cada tela administrativa.
 */
export function AdminPageHelp({
  description,
  complement,
}: {
  description: string;
  complement?: string | undefined;
}) {
  return (
    <section
      aria-label="Sobre esta tela"
      className="rounded-md border border-slate-800 bg-slate-900/60 p-3"
    >
      <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-sky-400">
        <Info className="size-3.5" />
        Sobre esta tela
      </div>
      <p className="mt-2 text-xs leading-relaxed text-slate-300">{description}</p>
      {complement && <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{complement}</p>}
    </section>
  );
}
