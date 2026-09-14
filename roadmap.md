# Roadmap — DEA

## Camada de snapshots estatísticos
- [ ] Criar as 6 tabelas de snapshot (round/map/game × player/team) com índices e RLS
- [ ] RLS: leitura pública; sem escrita para authenticated; escrita só server-side (service role)
- [ ] Motor puro `src/lib/dea/snapshots.ts`
- [ ] Camada de dados `src/lib/dea/snapshots.data.ts` (delete + insert por escopo)
- [ ] Server function admin `src/lib/dea/snapshots.functions.ts` (rebuild por game_session)
- [ ] Testes unitários + idempotência
- [ ] tsgo --noEmit + build
- [ ] Validação real e comparação com o Snapshot de Migração v1
