# Página de Rankings — 11 rankings reais

## O que muda
- `/rankings` deixa de ser "Página em Construção". O título passa a ser "RANKINGS" e o subtítulo continua "A excelência no campo de batalha."
- Os 11 cards ficam numa grade com 3 colunas no computador, 2 no tablet e 1 no celular.
- Cada card mostra o ícone, o título, o período usado ("Ano 2026" ou "Histórico completo") e o Top 5 com posição, jogador e valor. O 1º, 2º e 3º lugares ganham medalhas discretas em ouro, prata e bronze.
- Não há nomes fictícios. Um ranking sem dados mostra uma mensagem amigável, e um erro de carregamento mostra outra mensagem, diferente da de ranking vazio.

## Regras de cada ranking (confirmadas no sistema ou definidas por você)
Todos os números vêm das estatísticas já consolidadas de cada noite. Nenhum cálculo oficial é refeito.

| # | Ranking | Período | Valor exibido |
|---|---|---|---|
| 1 | Ranking Geral | Ano atual | Pontuação do ano, com a mesma fórmula e os mesmos desempates de Resultados por Ano |
| 2 | Quem mais pegou bandeira | Ano atual | Bandeiras |
| 3 | Quem mais bloqueou | Ano atual | Bloqueios |
| 4 | Quem mais matou | Ano atual | Matou |
| 5 | Quem mais morreu | Ano atual | Morreu |
| 6 | Quem mais matou amigo | Ano atual | Matou Amigo |
| 7 | Melhor K/D geral | Histórico | Total Matou ÷ total Morreu, com 3 casas decimais |
| 8 | Melhor média de vitórias por mapa | Histórico | Total de Vitórias ÷ total de mapas jogados, com 2 casas decimais |
| 9 | Mais vezes Líder da Noite | Histórico | Noites em que o jogador terminou em 1º lugar |
| 10 | Quem mais venceu | Ano atual | Vitórias + Vitórias Bônus |
| 11 | Quem mais conquistou | Ano atual | Conquistas |

- **Ano atual:** é o ano mais recente que tem noites consolidadas, igual ao padrão da tela Por Ano. Nada fica fixo no código. Hoje, isso dá 2026.
- **K/D sem mortes:** a regra atual é mantida, ou seja, se o jogador não morreu, o K/D é igual ao total de "Matou". Nunca aparece infinito. Hoje nenhum jogador está nessa situação.
- **Média por mapa:** usa só as Vitórias, sem as Vitórias Bônus. Se quiser incluir o bônus, é só me avisar. Jogador com zero mapas fica de fora.
- **Líder da Noite:** usa a posição oficial gravada em cada noite, que já desempata por Pontuação, depois Bandeiras, depois K/D. Se o empate persistir, os dois ficam em 1º e cada um ganha uma liderança. Cada jogador conta no máximo uma vez por noite. Hoje, nas 20 noites, nenhuma teve 1º lugar empatado.
- **Empate dentro de um ranking:** quem tem o mesmo valor fica na mesma posição, e a ordem entre eles é pelo nome. Só o Ranking Geral usa os desempates oficiais.
- **Vitórias e conquistas** vêm das estatísticas consolidadas, que já contam cada partida e cada conquista uma única vez.

## Classificação completa
- **Ranking Geral:** o botão "Ver classificação completa" abre a tela Estatísticas → Por Ano, já com o ano certo, porque ela já mostra exatamente esse ranking.
- **Os outros 10:** o botão abre uma nova página `/rankings/<ranking>` com todos os jogadores, a mesma regra, o período indicado e um botão "Voltar aos Rankings". Nos rankings do ano atual, essa página terá um seletor de ano que só mostra os anos com dados.

## Desempenho
- Duas consultas atendem todos os cards: uma para o ano e outra para o histórico. Os 11 rankings são montados a partir delas.

## Testes
- Testes automáticos das regras:
  - ordenação de cada ranking;
  - K/D sem mortes;
  - média por mapa, com zero mapas;
  - liderança com empate e no máximo uma por noite;
  - Vitórias + Vitórias Bônus;
  - empates com a mesma posição;
  - Ranking Geral igual ao de Resultados por Ano.
- Conferência no banco real, apenas leitura: o Top 5 e os totais de cada card batem com os dados de verdade.
- Conferência visual no computador, no tablet e no celular, com os estados vazio, carregando e erro.
- Nenhuma alteração no banco, nenhum registro de teste criado e nada publicado.

## Fora do escopo
- Importação, reconstrução das partidas, consolidação, fechamento das noites, regras de pontuação, banco de dados e as outras telas.

## Detalhes técnicos
- `src/lib/dea/rankings.rules.ts` (novo): funções puras que montam cada ranking a partir das linhas por jogador e por noite. Reaproveita `periodKd`, `periodScore` e a ordenação de `fetchPeriodData`.
- `src/lib/dea/rankings.queries.ts` (novo): consulta pública com o cliente que o navegador já usa. Lê `game_session_player_stats` (team='total') junto com `game_sessions.game_date` e a identidade do jogador. O ano atual vem de `fetchPeriodRefs("year")[0]`.
- `src/routes/rankings/index.tsx` (reescrito), `src/routes/rankings/$metric.tsx` (novo, só aceita os 10 nomes de ranking válidos, com `?ano=`), reaproveitando `PlayerIdentity` e o padrão visual atual.
- `src/lib/dea/rankings.test.ts` (novo) com os casos de teste listados acima.
