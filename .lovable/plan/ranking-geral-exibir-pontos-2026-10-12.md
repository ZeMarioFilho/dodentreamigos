# Ranking Geral — exibir Pontos

## Ajuste solicitado
- No card **Ranking Geral** da página `/rankings`, substituir o valor de **Pontuação** pelo total anual de **Pontos**, igual à coluna Pontos de Estatísticas → Por Ano.
- Trocar o rótulo “Ano … · Pontuação” por “Ano … · Pontos”. Manter a formatação inteira em português brasileiro.
- Preservar a ordem dos jogadores, as posições e os desempates oficiais de Por Ano. A mudança é apenas do valor exibido, não da classificação.
- Manter o botão “Ver classificação completa” direcionado a Estatísticas → Por Ano com o ano correspondente.

## Confirmação no código
- Atualmente, o Ranking Geral exibe `period_score` (Pontuação).
- A consulta anual já retorna `ranking_points`, usado pela coluna Pontos em Por Ano. Não é necessária uma consulta nova nem alteração no banco.

## Detalhes técnicos
- Incluir `ranking_points` no tipo `YearRow` e usá-lo como valor de `buildYearRanking("geral", rows)`.
- Alterar apenas a unidade do Ranking Geral para “Pontos”. Os demais dez rankings permanecem intactos.
- Atualizar os dados dos testes existentes e acrescentar um caso com Pontos e Pontuação diferentes, verificando o valor correto e a preservação da ordem e das posições, inclusive com empate em Pontos.

## Validação
- Executar os testes de Rankings.
- Conferir com dados reais se os cinco valores do card coincidem com a coluna Pontos de Por Ano para os mesmos jogadores e ano.
- Conferir visualmente o rótulo, os valores e o destino do botão.
- Relatar separadamente verificações realizadas e eventuais pendências.

## Limites
Sem alteração das outras telas, das regras estatísticas, dos dados históricos, das permissões ou do banco; sem migrations, recálculo ou publicação. As melhorias de desempenho e de ano inválido identificadas anteriormente ficam fora deste ajuste.