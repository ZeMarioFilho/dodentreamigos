# DEA — Plano de Correção da Auditoria da Etapa 2.1

Planejamento apenas; nenhuma implementação sem aprovação expressa. Documento completo entregue em Files (`DEA_Etapa2.1_Plano_de_Correcao_da_Auditoria.md`).

## Frente A — Integridade do resultado mensal
- Novo módulo server-only `monthly.deployment.server.ts`: modo explícito `legacy-pre-v6` | `v6-required` via configuração revisada; padrão fail-closed `v6-required`; sem downgrade automático; erro de leitura nunca infere implantação.
- Reescrever a decisão de `readMonthlySnapshot`: em `v6-required`, qualquer falha do controle é erro explícito; `closed` exige ponteiro + header + conteúdo válido; ponteiro nulo em mês fechado bloqueia a leitura; nunca fallback dinâmico para mês fechado. Aberto/reaberto segue dinâmico provisório.
- Validar conjuntos do snapshot: players e teams obrigatórios e reconciliados com o header; humilhações/conquistadores podem estar vazios legitimamente (critério a aprovar).
- Ampliar `PeriodData` com `source`: `official` (snapshot + versão) ou `provisional` (motivo explícito). Telas, rankings e cards de campeões exibem selo e nunca apresentam provisório como título oficial.
- `buildMonthlyChampions` passa a usar o estado real do mês (origem), nunca a posição no calendário.

## Frente B — Cache e atualização pública
- Incluir a chave real `['overview']` em `invalidatePublicPeriodQueries`; reinventariar todas as consultas públicas afetadas por consolidação, rebuild, reprocessamento, fechamento/reabertura e publicação mensal, com teste que falha se surgir chave sem cobertura.
- Prazo máximo de atualização para outros visitantes: `refetchInterval` (sugestão 60 s) nas consultas públicas de classificação; realtime/broadcast avaliado e documentado como evolução futura. Invalidação local do admin nunca é garantia para outros navegadores.
- Interface diferencia: dados atualizados, cache antigo em revalidação, falha de revalidação (aviso com horário dos dados) e origem oficial × provisória. Dados antigos nunca aparecem sem indicação quando a revalidação falha.

## Frente C — Classificação e empates
- `compareOfficialRanking` permanece literalmente intacto.
- `findAbsoluteTies` sai do navegador: empates absolutos são identificados no servidor, no mesmo runtime que monta o ranking, e enviados como `absoluteTiePlayerIds` no contrato.
- Testes: 3+ jogadores em empate absoluto com Unicode, ordem de entrada, efeito dos IDs das linhas; handlers completos em workerd isolado; paridade de todos os campos entre público, prévia administrativa e leitura de snapshot; documentar que a fonte auxiliar de humilhações não altera a classificação.

## Frente D — Testes e aceite
- Testes de caracterização (comportamento antigo) separados dos de aceitação (novas regras): estrutura ausente pré-v6, schema cache em v6-required, fechado com ponteiro nulo, snapshot incompleto, aberto/reaberto, snapshot válido, falha de atualização com cache antigo, dois QueryClients, prazo de atualização, Visão Geral, empates Unicode, paridade completa, ordem oficial inalterada.

## Frente E — Entrega
- Modificados: `monthly.queries.ts`, `period.queries.ts`, `period.functions.ts`, `period.cache.ts`, `rankings.rules.ts`, `PeriodDashboard.tsx`, `RankingCards.tsx`, config de queries; testes de centralização/ranking.
- Novos: `monthly.deployment.server.ts` e testes de modo/origem/empates; config workerd para handlers públicos.
- Sequência: A → C → B → testes workerd/paridade → homologação. Rollback por reversão de código; SQL v6 intacta e não aplicada.
- Riscos residuais: paridade de dados reais anon × service role só em homologação; caches HTTP/CDN fora do escopo; polling não é instantâneo; contratos `no-control` e conjuntos vazios precisam de aprovação formal.

## Limites
Sem alteração de arquivos, migrations, banco hospedado, prévias, snapshots, aprovações, publicações, fechamentos ou reprocessamento. Etapa 3 não iniciada. Aguardando aprovação expressa.
