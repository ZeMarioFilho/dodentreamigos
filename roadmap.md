# DEA — Roadmap

## Camada de snapshots estatísticos — CONCLUÍDA
- [x] Migration: 6 tabelas + enums + índices + RLS (leitura pública, escrita só service role)
- [x] Motor puro `src/lib/dea/snapshots.ts` (STATS_VERSION = DEA-STATS-1.0)
- [x] Camada de dados `src/lib/dea/snapshots.data.ts` (leitura paginada + persistência idempotente)
- [x] Server functions admin `src/lib/dea/snapshots.functions.ts`
- [x] Tela administrativa `/admin/snapshots`
- [x] Testes (28/28), tsgo, build
- [x] Consolidação real das 12 noites + teste de idempotência

## Telas públicas de estatísticas
- [x] Resultados por noite sobre snapshots consolidados
- [x] Layout e navegação compartilhados da área de Estatísticas
- [x] Painéis mensais e anuais com ranking pela soma dos ranking_points das noites fechadas
- [ ] Demais rankings históricos sobre a base consolidada
