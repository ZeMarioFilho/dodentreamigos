# Menu compartilhado e estatísticas por mês/ano

## Objetivo
Transformar Estatísticas em uma área única, com o mesmo menu lateral em todas as telas, mantendo-o visível durante a rolagem no desktop. Criar também os painéis completos por mês e por ano usando apenas os snapshots oficiais já consolidados.

## Navegação e estrutura
- Criar um layout compartilhado para todas as rotas sob `/estatisticas`, com Navbar, rodapé, menu lateral e área de conteúdo.
- Aplicar esse layout automaticamente a `/estatisticas`, `/estatisticas/dia`, `/estatisticas/jogadores`, `/estatisticas/mapas` e às novas `/estatisticas/mes` e `/estatisticas/ano`.
- Remover das páginas atuais apenas os contêineres duplicados de navegação/layout, preservando seus conteúdos e estilos.
- Fazer o item ativo ser identificado pela rota atual, sem depender de cada página informar manualmente seu nome.
- Incluir no menu: Visão Geral, Por Dia, Por Mês, Por Ano, Jogadores, Mapas, Conquistas e Recordes.
- Manter Recordes desativado enquanto não houver página correspondente.

## Menu sempre visível
- No desktop, manter o menu fixo abaixo da barra superior durante toda a rolagem da página, limitado à altura visível e com rolagem interna somente se necessário.
- No celular e tablet, preservar a faixa horizontal rolável para não reduzir a área útil do conteúdo.
- Evitar rolagem horizontal da página e manter os itens legíveis em larguras menores.

## Painel por mês
- Criar `/estatisticas/mes` com seletor `?mes=AAAA-MM`; abrir por padrão o mês consolidado mais recente.
- Exibir somente períodos que tenham noites com snapshots consolidados e mostrar estado vazio explícito quando não houver dados.
- Mostrar resumo do período: noites, mapas, rounds, jogadores, kills, team kills, bandeiras, bloqueios e conquistas.
- Montar ranking mensal pela soma dos `ranking_points` oficiais de cada noite; desempates visuais usarão os totais oficiais agregados, sem criar nova pontuação.
- Exibir totais por jogador, desempenho dos exércitos, mapas do período e evolução noite a noite.

## Painel por ano
- Criar `/estatisticas/ano` com seletor `?ano=AAAA`; abrir por padrão o ano consolidado mais recente.
- Repetir a leitura oficial do painel mensal no escopo anual.
- Mostrar ranking anual pela soma dos pontos oficiais das noites, totais do ano, exércitos, mapas e evolução mês a mês.
- Exibir estados claros para ano sem snapshots ou dados incompletos, sem preencher números fictícios.

## Dados e regras
- Criar uma camada pública, somente leitura, para buscar em lotes as sessões e snapshots necessários ao período escolhido.
- Somar apenas campos consolidados em `game_session_*` e `map_session_*`; recalcular K/D somente por `kills totais / deaths totais`, conforme a regra existente.
- Não criar tabelas, migrations, snapshots mensais/anuais ou novas regras de pontuação.
- Não alterar parser, normalização, reconstrução, importador, rebuild, motor de estatísticas, motor de snapshots, autenticação, RLS ou área administrativa.

## Validação
- Confirmar os resultados mensais e anuais contra a soma das noites consolidadas reais.
- Executar os testes DEA existentes e a verificação de tipos/build.
- Validar em navegador desktop e celular: menu persistente, item ativo, seletores, navegação, tabelas/gráficos e ausência de overflow horizontal.
- Garantir metadados próprios para as duas novas páginas.

## Detalhes técnicos
- O layout será uma rota-pai TanStack com `<Outlet />`, mantendo as páginas-filhas e URLs existentes.
- A agregação de ranking mensal/anual será a soma dos pontos já atribuídos em cada noite, conforme o roadmap existente; não haverá novo ranqueamento pelo Score agregado.
- A implementação seguirá o visual militar/nostálgico atual e os componentes já usados em Resultados por Dia.
