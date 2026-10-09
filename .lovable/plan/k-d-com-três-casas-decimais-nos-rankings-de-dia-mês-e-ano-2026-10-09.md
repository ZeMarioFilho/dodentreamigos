# K/D com três casas decimais nos Rankings de Dia, Mês e Ano

## Objetivo
Na coluna K/D das tabelas "Ranking da Noite" (Resultados por Dia), "Ranking do Mês" e "Ranking do Ano", exibir o valor com três casas decimais (ex.: 1,235) em vez de duas.

## Escopo — somente apresentação
- `src/components/stats/StatsBlocks.tsx`: adicionar um formatador `fmtKd` ao lado de `fmtDec`, usando `toLocaleString("pt-BR")` com `minimumFractionDigits: 3, maximumFractionDigits: 3`.
- `src/routes/estatisticas/dia.tsx`: na coluna `kd` de `DAY_COLUMNS`, trocar `format: fmtDec` por `format: fmtKd`.
- `src/components/stats/PeriodDashboard.tsx`: na coluna `kd` de `periodColumns`, trocar `format: fmtDec` por `format: fmtKd` (atende Mês e Ano de uma vez, pois ambos usam este componente).

## O que NÃO muda
- Nenhum cálculo de K/D (continua `kills totais / deaths totais`); apenas a exibição.
- As demais colunas que usam `fmtDec` (Média Pts/Noite) e o K/D em outros lugares não citados (Visão Geral, ficha de detalhe do mapa, Jogadores).
- Nenhum dado histórico, snapshot, regra estatística, parser, import, rebuild, consolidação ou fechamento.

## Validação
- Testes existentes, typecheck e build.
- Conferência visual da coluna K/D nas três telas.
