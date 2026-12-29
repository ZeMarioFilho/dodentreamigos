import { resolveMapIdentity } from "@/lib/admin/cadastros";
import {
  MIN_NIGHTS,
  capitalize,
  count,
  dayText,
  int,
  leaders,
  monthName,
  monthSeries,
  topMonth,
  type CriterionKey,
  type RetroGroup,
} from "@/lib/dea/retrospectiva.rules";
import {
  Big,
  C,
  Gap,
  MonthBars,
  Photo,
  RateBar,
  Stat,
  Text,
  Title,
  fit,
  u,
  type Story,
} from "@/components/retrospectiva/StoryKit";
import { shareStory } from "@/components/retrospectiva/ShareCard";

export function groupStories({
  group,
  names,
  note,
  path,
}: {
  group: RetroGroup;
  names: Map<string, string>;
  note: string | null;
  path: string;
}): Story[] {
  if (group.nights === 0) return [];
  const year = group.year;
  const who = (id: string) => names.get(id) ?? "Outro jogador";
  const out: Story[] = [];

  out.push({
    key: "abertura",
    label: "O ano do grupo",
    bg: C.coal,
    ink: C.off,
    under: (
      <Photo
        position="62% 50%"
        shade="linear-gradient(180deg, rgba(20,20,15,.6) 0%, rgba(20,20,15,.15) 30%, rgba(20,20,15,.95) 62%)"
      />
    ),
    body: (
      <>
        <Gap />
        <Title size={62}>O DEA inteiro em {year}</Title>
        <div
          style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: u(14) }}
        >
          <Stat value={int(group.nights)} label="noites" color={C.gold} />
          <Stat value={int(group.maps)} label="mapas" color={C.gold} />
          <Stat value={int(group.kills)} label="kills" color={C.gold} />
          <Stat value={int(group.captures)} label="bandeiras" color={C.gold} />
        </div>
        {note && (
          <Text size={13} color={C.sand}>
            {note}
          </Text>
        )}
      </>
    ),
  });

  const best = topMonth(group.months);
  if (best) {
    const title = capitalize(monthName(best.month));
    out.push({
      key: "meses",
      label: "Mês mais violento",
      bg: C.red,
      ink: C.off,
      body: (
        <>
          <Text size={18} bold>
            O mês mais violento
          </Text>
          <Title size={fit(title, 110)}>{title}</Title>
          <Text size={18} bold>
            {count(best.kills, "kill", "kills")} em {count(best.nights, "noite", "noites")}.
          </Text>
          <Gap />
          <MonthBars
            values={monthSeries(group.months)}
            height={250}
            label={`Kills do grupo por mês; o maior é ${monthName(best.month)}, com ${int(best.kills)}`}
          />
        </>
      ),
    });
  }

  const podium = group.players.filter((p) => p.position <= 3);
  if (podium.length > 0) {
    out.push({
      key: "podio",
      label: "Pódio do ano",
      bg: C.gold,
      ink: C.coal,
      body: (
        <>
          <Title size={62}>Pódio de {year}</Title>
          {note && <Text bold>{note}</Text>}
          <Gap />
          {podium.map((p) => (
            <div
              key={p.player_id}
              style={{
                display: "flex",
                alignItems: "center",
                gap: u(16),
                borderTop: "2px solid currentColor",
                paddingTop: u(12),
              }}
            >
              <Big size={p.position === 1 ? 118 : 78} color={C.red} style={{ width: u(96) }}>
                {p.position}º
              </Big>
              <div className="min-w-0">
                <Big size={fit(who(p.player_id), p.position === 1 ? 50 : 38, 226)}>
                  {who(p.player_id)}
                </Big>
                <Text bold>
                  {count(p.points, "ponto", "pontos")},{" "}
                  {count(p.nights_won, "noite vencida", "noites vencidas")}
                </Text>
              </div>
            </div>
          ))}
          <Gap />
        </>
      ),
    });
  }

  if (group.champions.length > 0) {
    const leader = group.open_month.filter((r) => r.position === 1);
    const months = [...new Set(group.champions.map((c) => c.month))];
    const rows = months.map((month) => ({
      month,
      open: false,
      name: group.champions
        .filter((c) => c.month === month)
        .map((c) => who(c.player_id))
        .join(" e "),
    }));
    if (leader[0])
      rows.push({
        month: leader[0].month,
        open: true,
        name: leader.map((r) => who(r.player_id)).join(" e "),
      });
    out.push({
      key: "campeoes",
      label: "Campeões do mês",
      bg: C.red,
      ink: C.off,
      body: (
        <>
          <Title size={50}>Campeões do mês</Title>
          <Gap />
          <div>
            {rows.map((r) => (
              <div
                key={r.month}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: u(12),
                  borderTop: "1px solid rgba(239,231,214,.4)",
                  height: u(33),
                }}
              >
                <Text size={15}>
                  {capitalize(monthName(r.month))}
                  {r.open && ", em disputa"}
                </Text>
                <Big size={fit(r.name, 25, 180)} color={r.open ? C.off : C.gold}>
                  {r.name}
                </Big>
              </div>
            ))}
          </div>
          {leader[0] && (
            <Text size={14}>
              Em {monthName(leader[0].month)}, o nome é de quem está na frente. O título só sai
              quando o mês terminar.
            </Text>
          )}
        </>
      ),
    });
  }

  const record = group.best_nights[0];
  const awards: { label: string; who: string; value: string }[] = [];
  if (record) {
    const holders = [...new Set(group.best_nights.map((n) => n.player_id))];
    const when =
      group.best_nights.length === 1
        ? `em ${dayText(record.date)}`
        : `em ${group.best_nights.length} noites`;
    awards.push({
      label: "Mais kills numa noite",
      who: holders.map(who).join(" e "),
      value: `${count(record.kills, "kill", "kills")}, ${when}`,
    });
  }
  for (const [key, label] of [
    ["kd", "Melhor K/D"],
    ["captures", "Mais bandeiras"],
    ["nights_won", "Mais noites vencidas"],
    ["nights", "Mais presença"],
  ] as [CriterionKey, string][]) {
    const lead = leaders(group.players, key);
    if (lead.rows[0])
      awards.push({
        label,
        who: lead.rows.map((r) => who(r.player_id)).join(" e "),
        value: valueText(key, lead.value),
      });
  }
  if (awards.length > 0) {
    out.push({
      key: "destaques",
      label: "Destaques do ano",
      bg: C.olive,
      ink: C.off,
      body: (
        <>
          <Title size={54}>Os donos do ano</Title>
          <Gap />
          {awards.map((a) => (
            <div key={a.label} style={{ borderTop: `1px solid ${C.sand}`, paddingTop: u(8) }}>
              <Text size={14} color={C.sand}>
                {a.label}
              </Text>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "baseline",
                  gap: u(10),
                }}
              >
                <Big size={fit(a.who, 34, 190)} color={C.gold}>
                  {a.who}
                </Big>
                <Text size={14} bold style={{ textAlign: "right" }}>
                  {a.value}
                </Text>
              </div>
            </div>
          ))}
          <Text size={13}>
            K/D, bandeiras e presença entre quem jogou {MIN_NIGHTS} noites ou mais.
          </Text>
        </>
      ),
    });
  }

  const map = group.top_maps[0];
  if (map) {
    const name = resolveMapIdentity(map).name;
    out.push({
      key: "mapas",
      label: "Mapa do ano",
      bg: C.green,
      ink: C.off,
      body: (
        <>
          <Text size={18} bold>
            O mapa do ano
          </Text>
          <Title size={fit(name, 110)} color={C.gold}>
            {name}
          </Title>
          <Text size={18}>Entrou em campo {count(map.played, "vez", "vezes")}.</Text>
          <Gap />
          {group.top_maps.map((m, i) => (
            <RateBar
              key={m.code}
              label={resolveMapIdentity(m).name}
              value={int(m.played)}
              ratio={m.played / map.played}
              color={i === 0 ? C.gold : C.off}
            />
          ))}
        </>
      ),
    });
  }

  const champion = podium
    .filter((p) => p.position === 1)
    .map((p) => who(p.player_id))
    .join(" e ");
  out.push(
    shareStory({
      year,
      kicker: "O ano do grupo",
      title: `DEA em ${year}`,
      subtitle: champion ? `${champion} em 1º no ranking do ano` : "DOD Entre Amigos",
      cells: [
        [int(group.nights), "noites"],
        [int(group.maps), "mapas"],
        [int(group.kills), "kills"],
        [int(group.captures), "bandeiras"],
        [map ? resolveMapIdentity(map).name : "—", "mapa do ano"],
        [int(group.players.length), "jogadores"],
      ],
      fileName: `retrospectiva-dea-${year}`,
      path,
    }),
  );
  return out;
}

function valueText(key: CriterionKey, v: number): string {
  if (key === "kd")
    return v.toLocaleString("pt-BR", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
  if (key === "captures") return count(v, "captura", "capturas");
  return count(v, "noite", "noites");
}
