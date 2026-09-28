import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Ban,
  CalendarDays,
  Crown,
  Flag,
  Map as MapIcon,
  ShieldAlert,
  Swords,
  Target,
  Users,
} from "lucide-react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { MapIdentityLabel, PlayerIdentity } from "@/components/stats/PlayerIdentity";
import { MonthPickerButton, TemporalNav, YearPickerSelect } from "@/components/stats/TemporalNav";
import { fetchPeriodData, fetchPeriodRefs, type PeriodData, type PeriodKind } from "@/lib/dea/period.queries";
import { NO_MATCHES_MESSAGE, PUBLIC_LABELS as L, isValidKey, neighbors } from "@/lib/dea/temporal";

interface PeriodDashboardProps {
  kind: PeriodKind;
  requestedPeriod: string;
  onPeriodChange: (value: string) => void;
}

const integer = (value: number) => value.toLocaleString("pt-BR");

export function PeriodDashboard({ kind, requestedPeriod, onPeriodChange }: PeriodDashboardProps) {
  const refsQuery = useQuery({ queryKey: ["dea", "periods", kind], queryFn: () => fetchPeriodRefs(kind) });
  const refs = refsQuery.data ?? [];
  const keys = useMemo(() => refs.map((r) => r.key), [refs]);
  const selectedKey = isValidKey(kind, requestedPeriod) ? requestedPeriod : refs[0]?.key;
  const current = useMemo(() => refs.find((item) => item.key === selectedKey), [refs, selectedKey]);
  const dataQuery = useQuery({
    queryKey: ["dea", "period", kind, current?.key],
    queryFn: () => fetchPeriodData(kind, current?.key ?? ""),
    enabled: Boolean(current),
  });
  const { newer, older } = selectedKey ? neighbors(keys, selectedKey) : { newer: undefined, older: undefined };
  const title = kind === "month" ? "Resultados por Mês" : "Resultados por Ano";
  const scope = kind === "month" ? "mensal" : "anual";

  return (
    <div className="min-w-0">
      <header className="flex flex-col sm:grid sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end gap-6 mb-12">
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-2">
            <CalendarDays className="w-4 h-4 shrink-0 text-burnt-red" />
            <span className="text-xs font-mono text-burnt-red uppercase tracking-widest">Arquivo consolidado</span>
          </div>
          <h1 className="text-4xl sm:text-5xl md:text-6xl">{title}</h1>
          <p className="mt-3 text-muted-foreground italic">Cada noite conta uma parte da história.</p>
        </div>
        {selectedKey && (
          <TemporalNav
            prevLabel={`Período ${scope} anterior`}
            nextLabel={`Próximo período ${scope}`}
            onPrev={older ? () => onPeriodChange(older) : undefined}
            onNext={newer ? () => onPeriodChange(newer) : undefined}
            picker={
              kind === "month" ? (
                <MonthPickerButton value={selectedKey} availableKeys={keys} onSelect={onPeriodChange} />
              ) : (
                <YearPickerSelect value={selectedKey} availableKeys={keys} onSelect={onPeriodChange} />
              )
            }
            sublabel={
              current
                ? `${current.sessions} ${current.sessions === 1 ? "noite consolidada" : "noites consolidadas"}`
                : "Sem partidas"
            }
          />
        )}
      </header>
      {refsQuery.isLoading && <p className="font-mono text-sm text-muted-foreground">Carregando períodos...</p>}
      {!refsQuery.isLoading && refs.length === 0 && <EmptyPeriod text="Nenhum período consolidado disponível." />}
      {!refsQuery.isLoading && refs.length > 0 && selectedKey && !current && <EmptyPeriod text={NO_MATCHES_MESSAGE} />}
      {current && dataQuery.isLoading && (
        <p className="font-mono text-sm text-muted-foreground">Montando o arquivo do período...</p>
      )}
      {dataQuery.isError && <EmptyPeriod text="Não foi possível carregar este período." />}
      {current && dataQuery.data && <PeriodReport data={dataQuery.data} />}
    </div>
  );
}

function EmptyPeriod({ text }: { text: string }) {
  return (
    <div className="border border-dashed border-border bg-card/40 rounded-sm p-12 text-center text-muted-foreground">
      {text}
    </div>
  );
}

function Metric({
  label,
  value,
  icon: Icon,
  tone = "sand",
}: {
  label: string;
  value: number;
  icon: typeof Users;
  tone?: "sand" | "red" | "green";
}) {
  const color = tone === "red" ? "text-burnt-red" : tone === "green" ? "text-military-green" : "text-sand";
  return (
    <div className="relative overflow-hidden bg-card/70 border border-border/70 rounded-sm px-4 py-5">
      <Icon className={`absolute -bottom-3 -right-2 w-14 h-14 opacity-[0.06] ${color}`} />
      <div className={`text-3xl font-display leading-none ${color}`}>{integer(value)}</div>
      <div className="mt-2 text-[10px] font-mono uppercase tracking-[0.2em] text-muted-foreground">{label}</div>
    </div>
  );
}

function PeriodReport({ data }: { data: PeriodData }) {
  const allies = data.teams.find((team) => team.team === "allies");
  const axis = data.teams.find((team) => team.team === "axis");
  return (
    <div className="space-y-12">
      <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        <Metric label="Noites" value={data.totals.nights} icon={CalendarDays} />
        <Metric label="Mapas" value={data.totals.maps} icon={MapIcon} />
        <Metric label={L.rounds} value={data.totals.rounds} icon={Swords} />
        <Metric label="Jogadores" value={data.totals.players} icon={Users} />
        <Metric label={L.kills} value={data.totals.kills} icon={Target} tone="red" />
        <Metric label={L.teamKills} value={data.totals.team_kills} icon={ShieldAlert} tone="red" />
        <Metric label="Bandeiras" value={data.totals.captures} icon={Flag} />
        <Metric label="Bloqueios" value={data.totals.capblocks} icon={Ban} tone="green" />
        <Metric label="Conquistas" value={data.totals.conquests} icon={Crown} />
      </section>

      <section className="grid xl:grid-cols-[minmax(0,3fr)_minmax(15rem,1fr)] gap-6 items-stretch">
        <div className="min-w-0 bg-card/60 border border-border rounded-sm p-4 sm:p-6">
          <h2 className="text-2xl">Ranking do Período</h2>
          <p className="text-sm text-muted-foreground italic mb-6">
            Soma dos pontos oficiais conquistados em cada noite.
          </p>
          <div className="overflow-x-auto no-scrollbar">
            <table className="w-full min-w-[58rem] text-sm">
              <thead>
                <tr className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground border-b border-border">
                  <th className="py-2 text-center">#</th>
                  <th className="py-2 text-left">Jogador</th>
                  <th className="py-2 text-center">Pontos</th>
                  <th className="py-2 text-center">Noites</th>
                  <th className="py-2 text-center">Vitória</th>
                  <th className="py-2 text-center">V.Bônus</th>
                  <th className="py-2 text-center">Bandeiras</th>
                  <th className="py-2 text-center">Bloqueios</th>
                  <th className="py-2 text-center">{L.kills}</th>
                  <th className="py-2 text-center">{L.deaths}</th>
                  <th className="py-2 text-center whitespace-nowrap">{L.teamKills}</th>
                  <th className="py-2 text-center">K/D</th>
                  <th className="py-2 text-center">V+B+B</th>
                </tr>
              </thead>
              <tbody>
                {data.players.map((player, index) => (
                  <tr key={player.player_id} className="border-b border-border/40 hover:bg-military-green/10">
                    <td className="py-2 text-center font-mono text-muted-foreground">{index + 1}</td>
                    <td className="py-2">
                      <PlayerIdentity identity={player.identity} showSince />
                    </td>
                    <td className="py-2 text-center font-mono text-sand">{player.ranking_points}</td>
                    <td className="py-2 text-center font-mono">{player.nights}</td>
                    <td className="py-2 text-center font-mono">{player.victory}</td>
                    <td className="py-2 text-center font-mono">{player.victory_bonus}</td>
                    <td className="py-2 text-center font-mono">{player.captures}</td>
                    <td className="py-2 text-center font-mono">{player.capblocks}</td>
                    <td className="py-2 text-center font-mono">{player.kills}</td>
                    <td className="py-2 text-center font-mono text-muted-foreground">{player.deaths}</td>
                    <td className="py-2 text-center font-mono text-burnt-red">{player.team_kills}</td>
                    <td className="py-2 text-center font-mono">{player.kd.toFixed(2)}</td>
                    <td className="py-2 text-center font-mono">{integer(player.score)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="bg-card/60 border border-border rounded-sm p-6">
          <h2 className="text-2xl">Vitórias por Equipe</h2>
          <p className="text-sm text-muted-foreground italic mb-8">Partidas vencidas no período.</p>
          <div className="space-y-8">
            {[
              { label: "Americano", value: allies?.rounds_won ?? 0, color: "bg-military-green" },
              { label: "Alemão", value: axis?.rounds_won ?? 0, color: "bg-burnt-red" },
            ].map((team) => {
              const total = (allies?.rounds_won ?? 0) + (axis?.rounds_won ?? 0);
              const percent = total ? Math.round((team.value / total) * 100) : 0;
              return (
                <div key={team.label}>
                  <div className="flex justify-between font-mono text-xs uppercase">
                    <span>{team.label}</span>
                    <span className="text-sand">
                      {team.value} · {percent}%
                    </span>
                  </div>
                  <div className="mt-2 h-2 bg-coal border border-border overflow-hidden">
                    <div className={`h-full ${team.color}`} style={{ width: `${percent}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="grid xl:grid-cols-2 gap-6">
        <div className="bg-card/60 border border-border rounded-sm p-4 sm:p-6 min-w-0">
          <h2 className="text-2xl">Evolução do Período</h2>
          <p className="text-sm text-muted-foreground italic mb-6">
            Matou e bandeiras consolidadas {data.kind === "month" ? "por noite" : "por mês"}.
          </p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.trend} margin={{ top: 5, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} />
                <YAxis tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} />
                <Tooltip
                  contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", fontSize: 12 }}
                />
                <Line type="monotone" dataKey="kills" name={L.kills} stroke="var(--color-burnt-red)" strokeWidth={2} />
                <Line type="monotone" dataKey="captures" name="Bandeiras" stroke="var(--color-sand)" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="bg-card/60 border border-border rounded-sm p-4 sm:p-6 min-w-0">
          <h2 className="text-2xl">Mapas do Período</h2>
          <p className="text-sm text-muted-foreground italic mb-6">Frequência e resultado dos campos de batalha.</p>
          {data.maps.length ? (
            <div className="max-h-72 overflow-auto no-scrollbar">
              <table className="w-full min-w-[28rem] text-sm">
                <thead>
                  <tr className="text-[10px] font-mono uppercase text-muted-foreground border-b border-border">
                    <th className="py-2 text-left">Mapa</th>
                    <th className="py-2 text-center">Vezes</th>
                    <th className="py-2 text-center">{L.rounds}</th>
                    <th className="py-2 text-center">Americano</th>
                    <th className="py-2 text-center">Alemão</th>
                    <th className="py-2 text-center">Empates</th>
                  </tr>
                </thead>
                <tbody>
                  {data.maps.map((map) => (
                    <tr key={map.map_id} className="border-b border-border/40">
                      <td className="py-2">
                        <MapIdentityLabel
                          identity={{
                            name: map.name,
                            secondary: map.technical_name,
                            code: map.code,
                            imageUrl: map.image_url,
                          }}
                          thumb
                        />
                      </td>
                      <td className="py-2 text-center font-mono">{map.sessions}</td>
                      <td className="py-2 text-center font-mono">{map.rounds}</td>
                      <td className="py-2 text-center font-mono text-military-green">{map.allies_wins}</td>
                      <td className="py-2 text-center font-mono text-burnt-red">{map.axis_wins}</td>
                      <td className="py-2 text-center font-mono text-sand">{map.draws}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="font-mono text-xs text-muted-foreground">Nenhum mapa consolidado neste período.</p>
          )}
        </div>
      </section>
    </div>
  );
}
