import { createFileRoute } from "@tanstack/react-router";
import { BookOpen, CalendarDays, CalendarRange, Crosshair, Flag, Trophy } from "lucide-react";
import { Panel, StatsPageHeader } from "@/components/stats/StatsBlocks";

export const Route = createFileRoute("/estatisticas/como-funciona")({
  component: HowItWorks,
  head: () => ({
    meta: [
      { title: "Como funciona a pontuação | DEA — DOD Entre Amigos" },
      {
        name: "description",
        content: "Como o DEA calcula a pontuação da noite, os Pontos e o ranking de Mês e Ano.",
      },
      { property: "og:title", content: "Como funciona a pontuação | DEA — DOD Entre Amigos" },
      {
        property: "og:description",
        content: "Como o DEA calcula a pontuação da noite, os Pontos e o ranking de Mês e Ano.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

/** Pontos por posição na noite (mesma tabela de rankingPoints em stats.ts). */
const POINTS = [
  ["1º", 11],
  ["2º", 9],
  ["3º", 7],
  ["4º", 5],
  ["5º", 4],
  ["6º", 3],
  ["7º", 2],
  ["8º em diante", 1],
] as const;

function Formula({ children }: { children: React.ReactNode }) {
  return (
    <div className="my-4 rounded-sm border border-border bg-coal/60 px-4 py-3 font-mono text-sm text-off-white">
      {children}
    </div>
  );
}

function Criteria({ items }: { items: string[] }) {
  return (
    <ol className="mt-3 space-y-1.5 text-sm">
      {items.map((item, i) => (
        <li key={item} className="flex gap-3">
          <span className="font-display text-heat-gold w-5 shrink-0">{i + 1}</span>
          <span>{item}</span>
        </li>
      ))}
    </ol>
  );
}

function HowItWorks() {
  return (
    <div className="space-y-6">
      <StatsPageHeader
        eyebrow="Estatísticas · Regras"
        title="Como funciona"
        subtitle="No Day of Defeat vence quem cumpre o objetivo. Por isso a pontuação do DEA premia vitórias, bandeiras e bloqueios; matar entra só no desempate."
        icon={BookOpen}
      />

      <Panel
        icon={CalendarDays}
        title="A noite"
        subtitle="Cada noite de jogo tem seu próprio ranking."
      >
        <p className="text-sm text-muted-foreground">A classificação da noite usa a Pontuação:</p>
        <Formula>Pontuação = (Vitórias + Vitórias Bônus) × 1000 + Bandeiras + Bloqueios</Formula>
        <p className="text-sm text-muted-foreground">
          Em caso de empate na Pontuação, desempata quem pegou mais Bandeiras e, depois, quem tem o
          melhor K/D. Quem empata em tudo divide a mesma posição.
        </p>
        <p className="mt-4 text-sm text-muted-foreground">
          A posição na noite vale Pontos para o Mês e o Ano:
        </p>
        <div className="mt-3 grid grid-cols-4 sm:grid-cols-8 gap-2">
          {POINTS.map(([place, pts]) => (
            <div
              key={place}
              className="rounded-sm border border-border bg-coal/40 px-2 py-2 text-center"
            >
              <div className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
                {place}
              </div>
              <div className="font-display text-2xl text-heat-gold leading-none mt-1">{pts}</div>
            </div>
          ))}
        </div>
        <p className="mt-4 text-sm text-muted-foreground">
          O 1º colocado é o <span className="text-off-white">Líder da Noite</span>.
        </p>
      </Panel>

      <Panel
        icon={CalendarRange}
        title="O mês e o ano"
        subtitle="Somam os Pontos de todas as noites fechadas do período."
      >
        <p className="text-sm text-muted-foreground">
          A classificação compara um critério de cada vez. O seguinte só conta quando o anterior
          empata:
        </p>
        <Criteria
          items={["Pontos", "Vitórias + Vitórias Bônus", "Bandeiras + Bloqueios", "Matou", "K/D"]}
        />
        <p className="mt-4 text-sm text-muted-foreground">
          Quem empata nos cinco critérios divide a mesma posição e aparece com o selo [Empate]. O
          nome do jogador nunca decide posição.
        </p>
      </Panel>

      <Panel icon={Trophy} title="Vitória e Vitória Bônus" subtitle="Contadas a cada round.">
        <ul className="space-y-2 text-sm text-muted-foreground list-disc pl-5">
          <li>
            <span className="text-off-white">Vitória:</span> +1 para cada jogador do lado que venceu
            o round, com as equipes do momento em que o round foi vencido.
          </li>
          <li>
            <span className="text-off-white">Vitória Bônus:</span> +1 extra quando o lado vencedor
            tinha menos jogadores que o perdedor.
          </li>
          <li>Round encerrado pelo limite de tempo é empate: ninguém ganha vitória.</li>
          <li>O desempenho conta para o lado em que o jogador terminou o round.</li>
        </ul>
      </Panel>

      <Panel icon={Flag} title="Objetivos" subtitle="Bandeiras, bloqueios e conquistas.">
        <ul className="space-y-2 text-sm text-muted-foreground list-disc pl-5">
          <li>
            <span className="text-off-white">Bandeira:</span> cada captura dá +1 a todos os
            jogadores que participaram dela.
          </li>
          <li>
            <span className="text-off-white">Bloqueio:</span> +1 para quem impediu uma captura
            inimiga.
          </li>
          <li>
            <span className="text-off-white">Conquista:</span> quem participou da última captura
            antes da vitória do round. Não entra na Pontuação.
          </li>
        </ul>
      </Panel>

      <Panel
        icon={Crosshair}
        title="Combate"
        subtitle="Aparece nas estatísticas e serve de desempate."
      >
        <ul className="space-y-2 text-sm text-muted-foreground list-disc pl-5">
          <li>
            <span className="text-off-white">Matou:</span> abates em adversários. Abater alguém do
            próprio lado conta como Matou Amigo, nunca como Matou.
          </li>
          <li>
            <span className="text-off-white">K/D:</span> Matou ÷ Morreu. Sem mortes, vale o próprio
            Matou. No mapa, na noite e no período é sempre calculado pelos totais.
          </li>
          <li>Suicídio não conta nada.</li>
          <li>
            <span className="text-off-white">Humilhação:</span> abate com faca, pá ou soco.
          </li>
        </ul>
      </Panel>
    </div>
  );
}
