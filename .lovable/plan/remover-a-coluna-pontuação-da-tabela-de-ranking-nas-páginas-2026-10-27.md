Remover a coluna "Pontuação" da tabela de Ranking nas páginas Por Mês e Por Ano.

- Em `src/components/stats/PeriodDashboard.tsx` (usado só por Mês e Ano), retirar a coluna `score` da lista de colunas do ranking.
- A ordem da classificação, os cálculos e a coluna "Pontos" continuam iguais.
- A página Por Dia não usa esse componente, então a coluna Pontuação permanece lá.
- Conferir no navegador Mês, Ano (sem a coluna) e Dia (com a coluna). Não publicar.
