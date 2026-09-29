# Sprint: menu Estatísticas + refinamento "Partidas do Mapa"

## DEA-015 / DEA-016 (já aplicados)
- "Conquistas" e "Recordes" já saíram do menu lateral de Estatísticas.
- Páginas, dados, consultas e componentes de Conquistas/Recordes permanecem intactos (nada excluído).

## Refinamento visual dos cards de partida (conforme mockup)
Cada card ganha uma **faixa de resultado** no topo como principal destaque:
- Faixa sólida com ícone circular à esquerda e texto em caixa alta centralizado:
  - Vitória Aliados: faixa verde militar, ícone estrela — "VITÓRIA — ALIADOS".
  - Vitória Alemães: faixa vermelho queimado, ícone cruz de ferro — "VITÓRIA — ALEMÃES".
  - Vitória Bônus: faixa escura com **borda e texto dourados**, ícone troféu — "VITÓRIA BÔNUS — ALIADOS/ALEMÃES".
  - Tempo esgotado / empate / não registrado: faixa neutra.
- Abaixo: "Partida N" e horário em linha discreta; depois as duas colunas "★ ALIADOS" e "✠ ALEMÃES" com os jogadores (lado vencedor em destaque, perdedor esmaecido).
- Sem placar numérico em lugar nenhum.
- Composição dos times continua vindo exatamente dos dados históricos existentes (sem mudar a busca).

## Validação
- Todos os testes, typecheck e build; conferência visual no navegador (desktop e celular).
- Confirmar que nenhuma regra estatística ou dado histórico foi alterado.

## Detalhes técnicos
- Editar apenas `src/components/stats/MapMatches.tsx` (layout do `MatchCard`, ícones lucide `Star`, `Trophy`, `Cross`/SVG cruz, `Timer`) usando tokens existentes (`heat-good`, `heat-bad`, `heat-gold`, `stats-panel`); se preciso, adicionar tokens de fundo das faixas em `src/styles.css`.
- `outcomeLabel` passa a retornar texto sem emojis; ajustar `mapmatches.test.ts` se depender dos emojis.
- Nenhuma alteração em `mapmatches.ts`, queries, snapshots, parser, import ou rebuild.
