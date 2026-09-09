import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { listRebuildSessions, rebuildGameSession } from "@/lib/dea/rebuild.functions";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/admin/rebuild")({
  component: AdminRebuildPage,
});

function AdminRebuildPage() {
  const listFn = useServerFn(listRebuildSessions);
  const rebuildFn = useServerFn(rebuildGameSession);

  const [sessions, setSessions] = useState<any[] | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [checked, setChecked] = useState(false);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    listFn({})
      .then((rows: any) => active && setSessions(rows))
      .catch((err: any) => active && setError(err?.message || "Falha ao listar sessões."));
    return () => {
      active = false;
    };
  }, [listFn]);

  const selected = sessions?.find((s) => s.id === selectedId) ?? null;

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
    } catch (err: any) {
      setError(err?.message || "Erro desconhecido no rebuild.");
    } finally {
      setRunning(false);
    }
  }

  return (
    <AdminLayout>
      <div className="max-w-3xl space-y-6">
        <div>
          <h1 className="text-xl font-bold">Rebuild de Sessão</h1>
          <p className="mt-1 text-xs text-slate-400">
            Reconstrói apenas os dados derivados (rounds, participações e conquistas) de uma única
            sessão. Arquivos, eventos brutos e Storage não são alterados.
          </p>
        </div>

        {error && (
          <div className="rounded border border-red-800 bg-red-950/50 p-3 text-sm text-red-300">
            {error}
          </div>
        )}

        {!sessions && !error && <p className="text-sm text-slate-400">Carregando sessões...</p>}

        {sessions && (
          <div className="overflow-x-auto rounded border border-slate-800">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900 text-slate-400">
                <tr>
                  <th className="p-2"></th>
                  <th className="p-2">Data</th>
                  <th className="p-2">Mapas</th>
                  <th className="p-2">Map Sessions</th>
                  <th className="p-2">Arquivos</th>
                  <th className="p-2">Eventos</th>
                  <th className="p-2">Rounds</th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((s) => (
                  <tr key={s.id} className="border-t border-slate-800">
                    <td className="p-2">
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
                    </td>
                    <td className="p-2">{s.game_date}</td>
                    <td className="p-2 font-mono">{s.maps.join(", ") || "—"}</td>
                    <td className="p-2">{s.mapSessionCount}</td>
                    <td className="p-2">{s.fileCount}</td>
                    <td className="p-2">{s.eventCount}</td>
                    <td className="p-2">{s.roundCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {selected && (
          <div className="space-y-3 rounded border border-slate-800 bg-slate-900 p-4 text-sm">
            <p className="font-bold">
              {selected.game_date} — {selected.maps.join(", ") || "sem mapa"}
            </p>
            <p className="text-xs text-slate-400">
              {selected.mapSessionCount} map sessions · {selected.fileCount} arquivos ·{" "}
              {selected.eventCount} eventos · {selected.roundCount} rounds atuais
            </p>

            {!confirmOpen ? (
              <Button onClick={() => setConfirmOpen(true)}>Reconstruir sessão</Button>
            ) : (
              <div className="space-y-3 rounded border border-amber-800 bg-amber-950/30 p-3">
                <p className="text-xs text-amber-200">
                  Você está prestes a reconstruir os dados derivados desta sessão. Essa operação
                  pode recriar rounds, participações e conquistas. Deseja continuar?
                </p>
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => setChecked(e.target.checked)}
                  />
                  Confirmo que desejo reconstruir esta sessão.
                </label>
                <div className="flex gap-2">
                  <Button onClick={handleRebuild} disabled={!checked || running}>
                    {running ? "Reconstruindo..." : "Confirmar Rebuild"}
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
        )}

        {result && (
          <div className="space-y-1 rounded border border-slate-800 bg-slate-900 p-4 text-sm">
            <p>
              <span className="text-slate-400">Status: </span>
              <strong>{result.status}</strong>
            </p>
            {result.error && <p className="text-red-400">{result.error}</p>}
            {result.status === "success" && (
              <div className="space-y-1 font-mono text-xs text-slate-300">
                <div>sessão: {result.gameDate}</div>
                <div>map sessions processadas: {result.mapSessionsProcessed}</div>
                <div>rounds: {result.roundsRebuilt}</div>
                <div>participações: {result.participations}</div>
                <div>conquistas: {result.conquerors}</div>
                <div>eventos associados: {result.eventsLinked}</div>
                <div>duração: {result.durationMs} ms</div>
                <div className="pt-2 text-slate-400">
                  antes → rounds {result.before.rounds}, participações{" "}
                  {result.before.participations}, conquistas {result.before.conquerors}, eventos{" "}
                  {result.before.events}
                </div>
                <div className="text-slate-400">
                  depois → rounds {result.after.rounds}, participações {result.after.participations}
                  , conquistas {result.after.conquerors}, eventos {result.after.events}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
