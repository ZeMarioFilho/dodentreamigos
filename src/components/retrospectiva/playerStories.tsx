import { minSample } from "@/lib/dea/jogador.queries";
import { resolveMapIdentity } from "@/lib/admin/cadastros";
import {
  GROUP_SLUG,
  MIN_NIGHTS,
  absenceText,
  capitalize,
  count,
  dayText,
  eligible,
  int,
  kdText,
  leaders,
  monthName,
  monthSeries,
  pctText,
  retroPartners,
  retroProfile,
  retroRivals,
  retroTitles,
  rowKd,
  standings,
  streakName,
  topMonth,
  type RetroGroup,
  type RetroPlayer,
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
  TitleGrid,
  fit,
  u,
  type Story,
} from "@/components/retrospectiva/StoryKit";
import { shareStory } from "@/components/retrospectiva/ShareCard";

function Scope() {
  return (
    <svg
      aria-hidden="true"
      viewBox="84 84 392 392"
      fill="none"
      style={{
        position: "absolute",
        left: "50%",
        top: "47%",
        width: u(330),
        height: u(330),
        transform: "translate(-50%, -50%)",
      }}
    >
      <circle cx="280" cy="280" r="186" fill={C.sand} />
      <path d="M94 318 Q170 288 240 312 T400 300 L466 296 A186 186 0 0 1 100 322Z" fill="#a8946a" />
      <path d="M112 356 Q230 326 350 350 T452 350 A186 186 0 0 1 112 356Z" fill="#6f6547" />
      <path
        d="M280 254c10 0 16 7 16 16v5h7v5h-46v-5h7v-5c0-9 6-16 16-16zM268 282h24v10c14 4 20 14 20 28v28h-64v-28c0-14 6-24 20-28z"
        fill={C.olive}
      />
      <circle cx="280" cy="280" r="188" stroke={C.coal} strokeWidth="15" />
      <path d="M94 280h150M316 280h150M280 316v150" stroke={C.coal} strokeWidth="6" />
      <path d="M244 280h72M280 94v222" stroke={C.coal} strokeWidth="1.5" />
    </svg>
  );
}

function Duel({ killed, died }: { killed: number; died: number }) {
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
        <Big size={54} color={C.red}>
          {int(killed)}
        </Big>
        <Big size={54}>{int(died)}</Big>
      </div>
      <div style={{ display: "flex", gap: u(4), height: u(18), margin: `${u(6)} 0` }}>
        <div
          style={{ width: `${(killed / Math.max(1, killed + died)) * 100}%`, background: C.red }}
        />
        <div style={{ flex: 1, background: C.coal }} />
      </div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontWeight: 600,
          fontSize: u(15),
        }}
      >
        <span>você matou</span>
        <span>matou você</span>
      </div>
    </div>
  );
}

const duelText = (killed: number, died: number) =>
  killed > died
    ? "Mas no confronto direto quem levou a melhor foi você."
    : killed < died
      ? `No confronto direto, faltaram ${count(died - killed, "kill", "kills")} para empatar.`
      : "No confronto direto, deu empate.";

export function playerStories({
  data,
  group,
  name,
  names,
  note,
  path,
}: {
  data: RetroPlayer;
  group: RetroGroup;
  name: string;
  names: Map<string, string>;
  note: string | null;
  path: string;
}): Story[] {
  const row = group.players.find((p) => p.player_id === data.player_id);
  if (!row) return [];
  const year = group.year;
  const who = (id: string) => names.get(id) ?? "Outro jogador";
  const out: Story[] = [];

  out.push({
    key: "abertura",
    label: "Abertura",
    bg: C.coal,
    ink: C.off,
    under: (
      <Photo
        position="22% 50%"
        shade="linear-gradient(180deg, rgba(20,20,15,.6) 0%, rgba(20,20,15,.1) 30%, rgba(20,20,15,.95) 66%)"
      />
    ),
    body: (
      <>
        <Gap />
        <Title size={40}>{name}, você apareceu em</Title>
        <div style={{ display: "flex", alignItems: "flex-end", gap: u(12) }}>
          <Big size={180} color={C.gold}>
            {row.nights}
          </Big>
          <Text size={19} bold style={{ paddingBottom: u(14) }}>
            das {group.nights} noites do DEA em {year}
          </Text>
        </div>
        <Text>
          Foram {count(row.maps, "mapa", "mapas")} e {count(row.rounds, "round", "rounds")}.
          {row.kills > 0 && " Vamos ver o que você fez com eles."}
        </Text>
        {note && (
          <Text size={13} color={C.sand}>
            {note}
          </Text>
        )}
      </>
    ),
  });

  const best = topMonth(data.months);
  if (row.kills > 0 && best) {
    const total = int(row.kills);
    out.push({
      key: "kills",
      label: "Kills no ano",
      bg: C.red,
      ink: C.off,
      body: (
        <>
          <Title size={40}>Você derrubou</Title>
          <Big size={fit(total, 140)}>{total}</Big>
          <Text size={18} bold>
            {row.kills === 1 ? "soldado" : "soldados"} em {year}, e morreu{" "}
            {count(row.deaths, "vez", "vezes")}.
          </Text>
          <Gap />
          <MonthBars
            values={monthSeries(data.months)}
            height={150}
            label={`Kills por mês; o maior é ${monthName(best.month)}, com ${int(best.kills)}`}
          />
          <Text>
            {data.months.length > 1 &&
              `${capitalize(monthName(best.month))} foi o seu melhor mês, com ${count(best.kills, "kill", "kills")}. `}
            {absenceText(data.months, group.months)}
          </Text>
        </>
      ),
    });
  }

  const profile = retroProfile(
    data.classes,
    data.weapons.reduce((s, w) => s + w.kills, 0),
    group.classes,
    group.kills,
  );
  if (profile) {
    const weapons = data.weapons.filter((w) => w.class === profile.class).slice(0, 2);
    out.push({
      key: "arma",
      label: "Arma do ano",
      bg: C.olive,
      ink: C.off,
      under: <Scope />,
      body: (
        <>
          <Title size={profile.class.length > 8 ? 33 : 42}>
            {Math.round(profile.share * 100)}% das suas kills foram de {profile.class}
          </Title>
          <Gap />
          <Text size={14}>
            No DEA inteiro, {profile.class} fez {Math.round(profile.groupShare * 100)}% das kills.
          </Text>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
              gap: u(16),
            }}
          >
            {weapons.map((w) => (
              <Stat
                key={w.weapon}
                value={int(w.kills)}
                label={`com ${w.name?.trim() || w.weapon}`}
                size={52}
                color={C.gold}
              />
            ))}
          </div>
        </>
      ),
    });
  }

  const { nemesis, victim } = retroRivals(data.duels);
  if (nemesis && victim) {
    const same = nemesis.player_id === victim.player_id;
    out.push({
      key: "rivais",
      label: "Rivais",
      bg: C.sand,
      ink: C.coal,
      body: (
        <>
          <Text size={18} bold>
            Quem mais te matou
          </Text>
          <Title size={fit(who(nemesis.player_id), 62)}>{who(nemesis.player_id)}</Title>
          <Text size={17}>{duelText(nemesis.killed, nemesis.died)}</Text>
          <Duel {...nemesis} />
          <Gap />
          {same ? (
            <Title size={38}>E também foi quem você mais matou</Title>
          ) : (
            <>
              <Text size={18} bold>
                Quem você mais matou
              </Text>
              <Title size={fit(who(victim.player_id), 52)}>{who(victim.player_id)}</Title>
              <Duel {...victim} />
            </>
          )}
        </>
      ),
    });
  }

  const partners = retroPartners(data.mates, minSample(row.rounds));
  const duo = partners[0];
  if (duo) {
    out.push({
      key: "dupla",
      label: "Dupla do ano",
      bg: C.green,
      ink: C.off,
      body: (
        <>
          <Text size={18} bold>
            Sua dupla do ano
          </Text>
          <Title size={fit(who(duo.player_id), 84)} color={C.gold}>
            {who(duo.player_id)}
          </Title>
          <Text size={18}>
            Jogando no mesmo time, vocês venceram {int(duo.won)} de {int(duo.rounds)} rounds.
          </Text>
          <Gap />
          <Text bold>Rounds vencidos ao lado de cada um</Text>
          {partners.slice(0, 3).map((p, i) => (
            <RateBar
              key={p.player_id}
              label={`${who(p.player_id)}, ${count(p.rounds, "round", "rounds")}`}
              value={pctText(p.rate)}
              ratio={p.rate}
              color={i === 0 ? C.gold : C.off}
            />
          ))}
          <RateBar
            label="Sua média no ano"
            value={pctText(row.rounds_won / Math.max(1, row.rounds))}
            ratio={row.rounds_won / Math.max(1, row.rounds)}
            color={C.sand}
          />
        </>
      ),
    });
  }

  if (data.best_night) {
    const n = data.best_night;
    out.push({
      key: "noite",
      label: "Melhor noite",
      bg: C.coal,
      ink: C.off,
      body: (
        <>
          <Text size={18} bold>
            Sua noite mais sangrenta
          </Text>
          <Title size={fit(dayText(n.date), 64)}>{dayText(n.date)}</Title>
          <Big size={fit(int(n.kills), 190)} color={C.gold}>
            {int(n.kills)}
          </Big>
          <Text size={19} bold>
            {n.kills === 1 ? "kill" : "kills"} em {count(n.maps, "mapa", "mapas")}.
            {n.position === 1
              ? " E você venceu a noite."
              : n.position
                ? ` Você terminou a noite em ${n.position}º lugar.`
                : ""}
          </Text>
          <Gap />
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
              gap: u(16),
              borderTop: "2px solid currentColor",
              paddingTop: u(16),
            }}
          >
            <Stat value={int(data.kill_streak)} label="kills seguidas sem morrer" />
            <Stat value={int(data.best_round)} label="kills no seu melhor round" />
          </div>
        </>
      ),
    });
  }

  const titles = retroTitles(group, data.player_id);
  if (titles) {
    const { months, best: run, open } = titles;
    const head = run.length > 1 ? streakName(run.length) : "Campeão do mês";
    const next = open && open.wouldBe > run.length ? streakName(open.wouldBe) : "";
    out.push({
      key: "titulos",
      label: "Títulos do mês",
      bg: C.red,
      ink: C.off,
      body: (
        <>
          <Text size={18} bold>
            {run.length > 1 ? "Você é" : "Você foi"}
          </Text>
          <Title size={fit(head, 150)} color={C.gold}>
            {head}
          </Title>
          <Text size={18} bold>
            {run.length > 1
              ? `${run.length} títulos seguidos de campeão do mês, de ${monthName(run.from)} a ${monthName(run.to)}.`
              : `Em ${months.map(monthName).join(" e ")}, ninguém ficou na sua frente.`}
          </Text>
          <Gap />
          {months.length > run.length && run.length > 1 && (
            <Text bold>No ano inteiro foram {months.length} títulos.</Text>
          )}
          <TitleGrid won={months} open={open?.month ?? null} />
          {open && (
            <Text>
              {capitalize(monthName(open.month))} ainda está em disputa: você está em{" "}
              {open.position}º
              {open.rivalId &&
                (open.gap === 0
                  ? `, com os mesmos pontos de ${who(open.rivalId)}`
                  : `, ${count(open.gap, "ponto", "pontos")} ${open.position === 1 ? "na frente" : "atrás"} de ${who(open.rivalId)}`)}
              .{next && ` Se vencer, vira ${next}.`}
            </Text>
          )}
        </>
      ),
    });
  }

  const mine = standings(group.players, data.player_id);
  const top = mine[0];
  if (top) {
    const lead = leaders(group.players, top.criterion.key);
    const shared = top.rank === 1 && lead.rows.length > 1;
    const field = eligible(group.players).length;
    const next = eligible(group.players)
      .filter((r) => r.player_id !== data.player_id)
      .sort((a, b) => top.criterion.value(b) - top.criterion.value(a))[0];
    out.push({
      key: "posicao",
      label: "Você no DEA",
      bg: C.gold,
      ink: C.coal,
      body: (
        <>
          <Title size={44}>
            {top.rank === 1 && !shared
              ? top.criterion.best
              : `Seu ponto forte: ${top.criterion.label}`}
          </Title>
          <div style={{ display: "flex", alignItems: "flex-end", gap: u(14) }}>
            <Big size={120} color={C.red}>
              {top.rank}º
            </Big>
            <Text size={17} bold style={{ paddingBottom: u(8) }}>
              {top.criterion.key === "kd" && "K/D de "}
              {top.criterion.format(top.value)}
              {shared && ", na liderança dividida"}
              {top.rank > 1 &&
                `. Na frente de todos ficou ${lead.rows.map((r) => who(r.player_id)).join(" e ")}, com ${top.criterion.format(lead.value)}`}
              {top.rank === 1 &&
                !shared &&
                next &&
                `. Em segundo ficou ${who(next.player_id)}, com ${top.criterion.format(top.criterion.value(next))}`}
              .
            </Text>
          </div>
          <Gap />
          <div>
            {[
              {
                label: "Ranking do ano",
                value: count(row.points, "ponto", "pontos"),
                rank: row.position,
              },
              ...mine.slice(1, 4).map((s) => ({
                label: s.criterion.label,
                value: s.criterion.format(s.value),
                rank: s.rank,
              })),
            ].map((r) => (
              <div
                key={r.label}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  borderTop: "2px solid currentColor",
                  padding: `${u(5)} 0`,
                }}
              >
                <div>
                  <Text bold>{r.label}</Text>
                  <Text size={14}>{r.value}</Text>
                </div>
                <Big size={42}>{r.rank}º</Big>
              </div>
            ))}
          </div>
          <Text size={14}>
            Posições entre os {field} jogadores com {MIN_NIGHTS} noites ou mais. O ranking do ano
            conta todos.
          </Text>
        </>
      ),
    });
  }

  const weapon = data.weapons[0];
  const cells = [
    [count(row.nights, "noite", "noites").split(" ")[0]!, row.nights === 1 ? "noite" : "noites"],
    [int(row.kills), row.kills === 1 ? "kill" : "kills"],
    [kdText(rowKd(row)), "K/D"],
    weapon ? [weapon.name?.trim() || weapon.weapon, "arma"] : [int(row.rounds), "rounds"],
    data.top_map ? [resolveMapIdentity(data.top_map).name, "mapa"] : [int(row.maps), "mapas"],
    titles
      ? [int(titles.months.length), titles.months.length === 1 ? "título do mês" : "títulos do mês"]
      : [int(data.dominations), data.dominations === 1 ? "dominação" : "dominações"],
  ] as [string, string][];
  out.push(
    shareStory({
      year,
      kicker: profile ? `Meu perfil no DEA em ${year}` : `Meu ${year} no DEA`,
      title: profile ? profile.name : name,
      subtitle: [
        profile ? name : null,
        titles && titles.best.length > 2
          ? `${streakName(titles.best.length)} de ${monthName(titles.best.from)} a ${monthName(titles.best.to)}`
          : top
            ? `${top.rank}º em ${top.criterion.label}`
            : `${row.position}º no ranking do ano`,
      ]
        .filter(Boolean)
        .join(", "),
      cells,
      fileName: `retrospectiva-dea-${year}-${path.split("/").pop() ?? GROUP_SLUG}`,
      path,
    }),
  );
  return out;
}
