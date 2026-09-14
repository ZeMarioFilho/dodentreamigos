import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { listSnapshotSessions, rebuildSessionSnapshots } from "@/lib/dea/snapshots.functions";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/admin/snapshots")({
  component: AdminSnapshotsPage,
});

function AdminSnapshotsPage() {
  const listFn = useServerFn(listSnapshotSessions);
  const rebuildFn = useServerFn(rebuildSessionSnapshots);

  const [sessions, setSessions] = useState<any[] | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  function reload() {
    listFn({})
      .then((rows: any) => setSessions(rows))
      .catch((err: any) => setError(err?.message || "Falha ao listar sessões."));
  }

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selected = sessions?.find((s) => s.id === selectedId) ?? null;

  async function handleRebuild() {
    if (!selectedId || !checked) return;
    setRunning(true);
    setResult(null);
    setError(null);
    try {
      const res: any = await rebuildFn({ data: { gameSessionId: selectedId } });
      setResult(res);
      setChecked(false);
      reload();
    } catch (err: any) {
      setError(err?.message || "Erro desconhecido na consolidação.");
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-xl font-bold">Consolidação de Estatísticas</h1>
        <p className="mt-1 text-xs text-slate-400">
          Recalcula as estatísticas consolidadas (round, mapa e noite) de uma sessão. Operação
          idempotente: os dados brutos não são alterados, apenas os números derivados.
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
                <th className="p-2">Linhas consolidadas</th>
                <th className="p-2">Calculado em</th>
                <th className="p-2">Versão</th>
              </tr>
            </thead>
            <tbody>
              {sessions.map((s) => (
                <tr key={s.id} className="border-t border-slate-800">
                  <td className="p-2">
                    <input
                      type="radio"
                      name="snapshot-session"
                      checked={selectedId === s.id}
                      onChange={() => {
                        setSelectedId(s.id);
                        setChecked(false);
                        setResult(null);
                      }}
                    />
                  </td>
                  <td className="p-2">{s.game_date}</td>
                  <td className="p-2">{s.map_count ?? "—"}</td>
                  <td className="p-2">{s.snapshot_players}</td>
                  <td className="p-2 font-mono">
                    {s.snapshot_calculated_at ? s.snapshot_calculated_at.slice(0, 19).replace("T", " ") : "—"}
                  </td>
                  <td className="p-2 font-mono">{s.stats_version ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selected && (
        <div className="space-y-3 rounded border border-slate-800 bg-slate-900 p-4 text-sm">
          <p className="font-bold">{selected.game_date}</p>
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
            Confirmo o recálculo das estatísticas desta sessão.
          </label>
          <Button onClick={handleRebuild} disabled={!checked || running}>
            {running ? "Calculando..." : "Recalcular estatísticas"}
          </Button>
        </div>
      )}

      {result && (
        <div className="space-y-1 rounded border border-slate-800 bg-slate-900 p-4 font-mono text-xs text-slate-300">
          <div>versão: {result.stats_version}</div>
          <div>rounds lidos: {result.source_counts.rounds}</div>
          <div>eventos lidos: {result.source_counts.events}</div>
          <div>linhas por round: {result.persisted.round_player_stats}</div>
          <div>linhas por mapa: {result.persisted.map_session_player_stats}</div>
          <div>linhas da noite: {result.persisted.game_session_player_stats}</div>
          <div className="pt-2 text-slate-400">
            kills {result.totals.kills} · mortes {result.totals.deaths} · team kills{" "}
            {result.totals.team_kills} · capturas {result.totals.captures} · bloqueios{" "}
            {result.totals.capblocks} · conquistas {result.totals.conquests} · vitórias{" "}
            {result.totals.victory} · bônus {result.totals.victory_bonus}
          </div>
        </div>
      )}
    </div>
  );
}
