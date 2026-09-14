# DEA — Roadmap

## Camada de snapshots estatísticos — CONCLUÍDA
- [x] Migration: 6 tabelas + enums + índices + RLS (leitura pública, escrita só service role)
- [x] Motor puro `src/lib/dea/snapshots.ts` (STATS_VERSION = DEA-STATS-1.0)
- [x] Camada de dados `src/lib/dea/snapshots.data.ts` (leitura paginada + persistência idempotente)
- [x] Server functions admin `src/lib/dea/snapshots.functions.ts`
- [x] Tela administrativa `/admin/snapshots`
- [x] Testes (28/28), tsgo, build
- [x] Consolidação real das 12 noites + teste de idempotência

## Próximas etapas (não iniciadas)
- [ ] Telas públicas de estatísticas / rankings sobre a base consolidada
- [ ] Ranking histórico mensal/anual somando ranking_points das noites fechadas
