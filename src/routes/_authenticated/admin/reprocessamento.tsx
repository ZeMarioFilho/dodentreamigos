import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listReprocessableFiles, reprocessSourceFile } from "@/lib/dea/reprocess.functions";
import { invalidatePublicPeriodQueries } from "@/lib/dea/period.cache";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AdminCard } from "@/components/admin/AdminCard";
import { AdminTable, Td, Th, Tr, formatDateBR } from "@/components/admin/AdminTable";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/admin/reprocessamento")({
  head: () => ({ meta: [
    { title: "Reprocessamento de arquivos — DEA Admin" }, { name: "description", content: "Conferência administrativa dos arquivos e seu reprocessamento no DEA." },
    { property: "og:title", content: "Reprocessamento de arquivos — DEA Admin" }, { property: "og:description", content: "Conferência administrativa dos arquivos e seu reprocessamento no DEA." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: AdminReprocessPage,
});

const PAGE_SIZE = 10;

function AdminReprocessPage() {
  const queryClient = useQueryClient();
  const listFn = useServerFn(listReprocessableFiles);
  const runFn = useServerFn(reprocessSourceFile);

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [checked, setChecked] = useState(false);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const files = useQuery({
    queryKey: ["admin-reprocess-files"],
    queryFn: () => listFn({}) as Promise<any[]>,
    retry: false,
  });

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (files.data ?? []).filter((f: any) =>
      term ? `${f.fileName} ${f.gameDate ?? ""}`.toLowerCase().includes(term) : true,
    );
  }, [files.data, search]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount - 1);
  const rows = filtered.slice(currentPage * PAGE_SIZE, currentPage * PAGE_SIZE + PAGE_SIZE);
  const selected = (files.data ?? []).find((f: any) => f.id === selectedId) ?? null;

  async function handleRun() {
    if (!selected) return;
    setRunning(true);
    setError(null);
    setResult(null);
    try {
      const res = await runFn({ data: { sourceFileId: selected.id, confirm: true as const } });
      setResult(res);
      if ((res as any)?.status === "error") setError((res as any).error ?? "Falha no reprocessamento.");
      await queryClient.invalidateQueries({ queryKey: ["admin-reprocess-files"] });
      await invalidatePublicPeriodQueries(queryClient);
    } catch (err: any) {
      setError(err?.message || "Falha no reprocessamento.");
    } finally {
      setRunning(false);
      setConfirmOpen(false);
      setChecked(false);
    }
  }

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Reprocessamento de Arquivo"
        description="Relê o log original preservado no Storage, aplica o parser atual e substitui somente os eventos e os eventos não reconhecidos daquele arquivo."
        complement="O arquivo original, os demais arquivos e as regras estatísticas não são alterados. Ao final, a noite correspondente é reconstruída pelo fluxo de Rebuild já validado; a consolidação continua sendo feita na tela de Consolidação."
      />

      <AdminCard
        title="Arquivos importados"
        actions={
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            placeholder="Filtrar por arquivo ou data"
            className="h-8 w-56 rounded-md border border-slate-700 bg-slate-950 px-2 text-xs text-slate-200 placeholder:text-slate-500"
          />
        }
      >
        {files.isLoading && <p className="text-xs text-slate-400">Carregando arquivos…</p>}
        {files.isError && <p className="text-xs text-red-400">Falha ao listar arquivos.</p>}
        {!files.isLoading && filtered.length === 0 && (
          <p className="text-xs text-slate-400">Nenhum arquivo encontrado.</p>
        )}

        {filtered.length > 0 && (
          <>
            <AdminTable
              head={
                <Tr>
                  <Th>Arquivo</Th>
                  <Th>Noite</Th>
                  <Th className="text-center">Eventos</Th>
                  <Th className="text-center">Não reconhecidos</Th>
                  <Th>Status</Th>
                  <Th />
                </Tr>
              }
            >
              {rows.map((f: any) => (
                <Tr key={f.id} className={f.id === selectedId ? "bg-slate-800/60" : ""}>
                  <Td className="font-mono text-[11px]">{f.fileName}</Td>
                  <Td>{f.gameDate ? formatDateBR(f.gameDate) : "—"}</Td>
                  <Td className="text-center">{f.eventCount}</Td>
                  <Td className="text-center">{f.unknownCount}</Td>
                  <Td className="text-[11px] uppercase text-slate-400">{f.importStatus}</Td>
                  <Td className="text-right">
                    <Button
                      size="sm"
                      variant={f.id === selectedId ? "default" : "outline"}
                      disabled={!f.canReprocess}
                      onClick={() => {
                        setSelectedId(f.id);
                        setResult(null);
                        setError(null);
                      }}
                    >
                      {f.canReprocess ? "Selecionar" : "Sem log original"}
                    </Button>
                  </Td>
                </Tr>
              ))}
            </AdminTable>


            <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
              <span>
                Página {currentPage + 1} de {pageCount} — {filtered.length} arquivo(s)
              </span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>
                  Anterior
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={currentPage >= pageCount - 1}
                  onClick={() => setPage(currentPage + 1)}
                >
                  Próxima
                </Button>
              </div>
            </div>
          </>
        )}
      </AdminCard>

      {selected && (
        <AdminCard title="Arquivo selecionado">
          <dl className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="text-slate-500">Arquivo</dt>
              <dd className="font-mono text-slate-100">{selected.fileName}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Noite / Game Session</dt>
              <dd className="text-slate-100">
                {selected.gameDate ? formatDateBR(selected.gameDate) : "—"}
                <span className="block font-mono text-[10px] text-slate-500">{selected.gameSessionId ?? "—"}</span>
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Eventos atuais</dt>
              <dd className="text-slate-100">{selected.eventCount}</dd>
            </div>
            <div>
              <dt className="text-slate-500">UNKNOWN_EVENT atuais</dt>
              <dd className="text-slate-100">{selected.unknownCount}</dd>
            </div>
          </dl>

          <div className="mt-4">
            <Button disabled={running || !selected.canReprocess} onClick={() => setConfirmOpen(true)}>
              Reprocessar arquivo
            </Button>
          </div>
        </AdminCard>
      )}

      {confirmOpen && selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Cancelar"
            className="absolute inset-0 bg-black/70"
            onClick={() => setConfirmOpen(false)}
          />
          <div className="relative w-full max-w-lg rounded-md border border-slate-700 bg-slate-900 p-5">
            <h3 className="text-sm font-semibold text-slate-100">Confirmar reprocessamento</h3>
            <p className="mt-3 text-xs leading-relaxed text-slate-300">
              Este processo irá reler o arquivo original armazenado, aplicar o parser atual e substituir somente os
              eventos e eventos não reconhecidos pertencentes a este arquivo. O arquivo original e os demais arquivos
              não serão alterados.
            </p>
            <ul className="mt-3 space-y-1 text-xs text-slate-400">
              <li>Arquivo: <span className="font-mono text-slate-200">{selected.fileName}</span></li>
              <li>Noite: {selected.gameDate ? formatDateBR(selected.gameDate) : "—"}</li>
              <li>Eventos atuais: {selected.eventCount}</li>
              <li>UNKNOWN_EVENT atuais: {selected.unknownCount}</li>
            </ul>
            <label className="mt-4 flex items-start gap-2 text-xs text-slate-300">
              <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} className="mt-0.5" />
              Confirmo o reprocessamento deste arquivo e o Rebuild da noite correspondente.
            </label>
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setConfirmOpen(false)}>
                Cancelar
              </Button>
              <Button size="sm" disabled={!checked || running} onClick={handleRun}>
                {running ? "Reprocessando…" : "Confirmar"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {error && (
        <AdminCard title="Erro">
          <p className="text-xs text-red-400">{error}</p>
        </AdminCard>
      )}

      {result && (
        <AdminCard title="Resultado do reprocessamento">
          <dl className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="text-slate-500">Resultado</dt>
              <dd className="text-slate-100 uppercase">{result.status}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Linhas processadas</dt>
              <dd className="text-slate-100">{result.lineCount ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Eventos reconhecidos</dt>
              <dd className="text-slate-100">{result.recognizedEvents ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-slate-500">UNKNOWN_EVENT</dt>
              <dd className="text-slate-100">{result.unknownEvents ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Horário</dt>
              <dd className="text-slate-100">{result.finishedAt ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Rebuild da noite</dt>
              <dd className="text-slate-100">
                {result.rebuild
                  ? `${result.rebuild.rounds} rounds / ${result.rebuild.participations} participações`
                  : "—"}
              </dd>
            </div>
          </dl>
          {result.rebuildError && <p className="mt-3 text-xs text-amber-400">Rebuild: {result.rebuildError}</p>}
          {result.error && <p className="mt-3 text-xs text-red-400">{result.error}</p>}
        </AdminCard>
      )}
    </div>
  );
}
