import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listRebuildSessions, rebuildGameSession } from "@/lib/dea/rebuild.functions";
import { invalidatePublicPeriodQueries } from "@/lib/dea/period.cache";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AdminCard } from "@/components/admin/AdminCard";
import { AdminTable, Td, Th, Tr, formatDateBR } from "@/components/admin/AdminTable";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/admin/rebuild")({
  head: () => ({ meta: [
    { title: "Reconstrução de noites — DEA Admin" }, { name: "description", content: "Conferência administrativa da reconstrução das noites do DEA." },
    { property: "og:title", content: "Reconstrução de noites — DEA Admin" }, { property: "og:description", content: "Conferência administrativa da reconstrução das noites do DEA." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: AdminRebuildPage,
});

const PAGE_SIZE = 10;
type PeriodFilter = "all" | "30" | "90" | "year";

const PERIODS: { key: PeriodFilter; label: string }[] = [
  { key: "all", label: "Todas" },
  { key: "30", label: "Últimos 30 dias" },
  { key: "90", label: "Últimos 90 dias" },
  { key: "year", label: "Ano atual" },
];

function withinPeriod(date: string, period: PeriodFilter): boolean {
  if (period === "all") return true;
  const d = new Date(`${date.slice(0, 10)}T00:00:00Z`);
  const now = new Date();
  if (period === "year") return d.getUTCFullYear() === now.getUTCFullYear();
  const days = Number(period);
  return now.getTime() - d.getTime() <= days * 86400000;
}

function AdminRebuildPage() {
  const queryClient = useQueryClient();
  const listFn = useServerFn(listRebuildSessions);
  const rebuildFn = useServerFn(rebuildGameSession);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [checked, setChecked] = useState(false);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [period, setPeriod] = useState<PeriodFilter>("all");
  const [page, setPage] = useState(0);

  const sessions = useQuery({
    queryKey: ["admin-rebuild-sessions"],
    queryFn: () => listFn({}) as Promise<any[]>,
    retry: false,
  });

  const filtered = useMemo(
    () => (sessions.data ?? []).filter((s: any) => withinPeriod(s.game_date, period)),
    [sessions.data, period],
  );
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount - 1);
  const rows = filtered.slice(currentPage * PAGE_SIZE, currentPage * PAGE_SIZE + PAGE_SIZE);
  const selected = filtered.find((s: any) => s.id === selectedId) ?? null;

  async function handleRebuild() {
    if (!selectedId || !checked) return;
    setRunning(true);
    setResult(null);
    setError(null);
    try {
      const res: any = await rebuildFn({ data: { gameSessionId: selectedId, confirm: true } });
      setResult(res);
      setConfirmOpen(false);
      setChecked(false);
      await queryClient.invalidateQueries({ queryKey: ["admin-rebuild-sessions"] });
      await queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
      await invalidatePublicPeriodQueries(queryClient);
    } catch (err: any) {
      setError(err?.message || "Erro desconhecido no rebuild.");
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="max-w-4xl space-y-6">
      <AdminPageHeader
        title="Rebuild de Sessão"
        description="Reconstrói a estrutura de uma noite — rounds, participações e conquistas — a partir dos eventos já importados. Serve para corrigir uma noite cuja estrutura ficou incompleta."
        complement="Os arquivos e eventos originais nunca são alterados: apenas os dados derivados são recriados."
      />

      {error && (
        <div className="rounded border border-red-800 bg-red-950/50 p-3 text-sm text-red-300">
          {error}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {PERIODS.map((p) => (
          <button
            key={p.key}
            type="button"
            onClick={() => {
              setPeriod(p.key);
              setPage(0);
            }}
            className={`rounded border px-2 py-1 text-[11px] ${
              period === p.key
                ? "border-slate-500 bg-slate-800 text-slate-100"
                : "border-slate-800 text-slate-400 hover:text-slate-200"
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {sessions.isPending && <p className="text-sm text-slate-400">Carregando noites...</p>}
      {sessions.isError && (
        <div className="rounded border border-red-800 bg-red-950/50 p-3 text-sm text-red-300">
          {(sessions.error as Error)?.message}
        </div>
      )}

      {sessions.data && (
        <>
          {rows.length === 0 ? (
            <p className="text-sm text-slate-400">Nenhuma noite neste período.</p>
          ) : (
            <AdminTable
              head={
                <tr>
                  <Th />
                  <Th>Data</Th>
                  <Th>Mapas</Th>
                  <Th>Rounds</Th>
                  <Th>Eventos</Th>
                </tr>
              }
            >
              {rows.map((s: any) => (
                <Tr key={s.id}>
                  <Td>
                    <input
                      type="radio"
                      name="session"
                      checked={selectedId === s.id}
                      onChange={() => {
                        setSelectedId(s.id);
                        setConfirmOpen(false);
                        setChecked(false);
                        setResult(null);
                      }}
                    />
                  </Td>
                  <Td className="whitespace-nowrap font-mono">{formatDateBR(s.game_date)}</Td>
                  <Td>{s.mapSessionCount}</Td>
                  <Td>{s.roundCount}</Td>
                  <Td>{s.eventCount}</Td>
                </Tr>
              ))}
            </AdminTable>
          )}

          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>
              {filtered.length} noite(s) · página {currentPage + 1} de {pageCount}
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={currentPage === 0}
                onClick={() => setPage(currentPage - 1)}
              >
                Anterior
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={currentPage >= pageCount - 1}
                onClick={() => setPage(currentPage + 1)}
              >
                Próxima
              </Button>
            </div>
          </div>
        </>
      )}

      {selected && (
        <AdminCard title={`Detalhes — ${formatDateBR(selected.game_date)}`}>
          <p className="font-mono text-xs text-slate-300">
            {selected.maps.join(", ") || "sem mapa"}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {selected.mapSessionCount} mapas · {selected.fileCount} arquivos · {selected.eventCount}{" "}
            eventos · {selected.roundCount} rounds atuais
          </p>

          <div className="mt-4">
            {!confirmOpen ? (
              <Button onClick={() => setConfirmOpen(true)}>Reconstruir noite</Button>
            ) : (
              <div className="space-y-3 rounded border border-amber-800 bg-amber-950/30 p-3">
                <p className="text-xs text-amber-200">
                  Os rounds, participações e conquistas desta noite serão recriados a partir dos
                  eventos originais. Deseja continuar?
                </p>
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => setChecked(e.target.checked)}
                  />
                  Confirmo que desejo reconstruir esta noite.
                </label>
                <div className="flex gap-2">
                  <Button onClick={handleRebuild} disabled={!checked || running}>
                    {running ? "Reconstruindo..." : "Confirmar rebuild"}
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setConfirmOpen(false);
                      setChecked(false);
                    }}
                    disabled={running}
                  >
                    Cancelar
                  </Button>
                </div>
              </div>
            )}
          </div>
        </AdminCard>
      )}

      {result && (
        <AdminCard title="Resultado do rebuild">
          <p className="text-sm">
            <span className="text-slate-400">Status: </span>
            <strong>{result.status}</strong>
          </p>
          {result.error && <p className="text-sm text-red-400">{result.error}</p>}
          {result.status === "success" && (
            <div className="mt-2 space-y-1 font-mono text-xs text-slate-300">
              <div>noite: {formatDateBR(result.gameDate)}</div>
              <div>mapas processados: {result.mapSessionsProcessed}</div>
              <div>rounds: {result.roundsRebuilt}</div>
              <div>participações: {result.participations}</div>
              <div>conquistas: {result.conquerors}</div>
              <div>eventos associados: {result.eventsLinked}</div>
              <div>duração: {result.durationMs} ms</div>
              <div className="pt-2 text-slate-400">
                antes → rounds {result.before.rounds}, participações {result.before.participations},
                conquistas {result.before.conquerors}, eventos {result.before.events}
              </div>
              <div className="text-slate-400">
                depois → rounds {result.after.rounds}, participações {result.after.participations},
                conquistas {result.after.conquerors}, eventos {result.after.events}
              </div>
            </div>
          )}
        </AdminCard>
      )}
    </div>
  );
}
