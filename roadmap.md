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

## DEA Admin — reorganização operacional
- [ ] Componentes admin compartilhados (AdminPageHelp, header, tabela, badges de estado)
- [ ] Menu admin agrupado (Operação / Estatísticas) + drawer no mobile
- [ ] Painel operacional com indicadores reais e seção ATENÇÃO
- [ ] Importação: reconhecidos/desconhecidos, detalhe de eventos desconhecidos, últimos eventos (50/100/200)
- [ ] Rebuild: data dd/mm/aaaa, filtro por período, paginação 10/pág, tabela enxuta + painel de detalhes
- [ ] Consolidação: apresentação com versão, linhas e data do cálculo
- [ ] Fechamento das noites: tabela game_session_closures (registro único, status closed/reopened, auditoria), tela de resumo, fechar/reabrir
- [ ] Segurança: leitura de closures apenas para admin; escrita apenas via servidor
- [ ] Validação: testes, typecheck, build, navegador desktop/tablet/mobile
- [x] Cadastros DEA: Jogadores, Armas, Mapas (+avatares, imagens de mapas), admin-only writes
- [x] players/maps: leitura pública (anon + authenticated), sem escrita direta

## Central de Melhorias (Admin)
- [x] Revisar/corrigir migration (aprovada)
- [ ] Aplicar migration no banco real e verificar
- [ ] Bucket privado de anexos, server functions, Kanban, Lista, detalhes, testes
- [ ] Indicadores: ativas, em andamento, concluídas, suspensas, atrasadas (doc versão aprovada)
