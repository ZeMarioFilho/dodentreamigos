# Etapa 2 — Server Functions do Fechamento Mensal

## Diagnóstico da arquitetura encontrada
- As operações administrativas usam `createServerFn`, `requireSupabaseAuth` e `assertAdmin(context)`; este último consulta `has_role` com o usuário da sessão validada. O cliente privilegiado é importado somente dentro do servidor, após a autorização.
- Rotas administrativas ficam em `src/routes/_authenticated/admin/`. A proteção visual de administrador está em `admin/route.tsx`; cada operação também precisa validar o administrador no servidor.
- `src/start.ts` já anexa o token da sessão, protege chamadas contra CSRF e trata falhas inesperadas. As páginas usam TanStack Query e invalidam consultas após confirmação das operações.
- Reutilização estatística: `src/lib/dea/period.queries.ts` contém `fetchPeriodData` e `fetchDynamicPeriodData`; `mapdetail.queries.ts` contém `fetchMapDetail`; `period.rules.ts` contém `buildHumiliationMatrix`, `cumulativePoints`, K/D, médias e pontuação. `STATS_VERSION` está em `snapshots.ts`.
- `closures.functions.ts` e `recaps.functions.ts`, em `src/lib/admin/`, são os padrões operacionais existentes. `recap.queries.ts` apenas lê a resenha diária; não será transformado em gerador mensal.
- `monthly.queries.ts` já contém um leitor de versões mensais oficiais, mas não um montador de payload, aprovação ou publicação. `PeriodDashboard.tsx` permanece a apresentação compartilhada, sem novo motor ou redesenho público nesta tarefa.

## Dependências e diferenças identificadas
1. A v6 continua proposta não aplicada em produção. Não executar migrations nem capturar fatos nesta tarefa. Sem suas tabelas e funções em homologação, exibir dependência explícita e bloquear ações indisponíveis.
2. Não foi encontrada configuração explícita de homologação mensal no código ou nas variáveis verificadas. A existência de um ambiente externo separado ainda precisa ser confirmada; não tratar a pré-visualização como homologação segura, pois o diagnóstico anterior a vinculou à produção.
3. O item 4.2 do documento menciona registrar aprovação durante geração; o item 4.4 exige aprovação independente. Seguir a separação explícita: gerar prévia não grava aprovação; somente a ação Aprovar chama `dea_approve_month_preview`. A v6 não possui tabela de prévias não aprovadas. A conferência usa fingerprint/hash recalculados no servidor e comparados pelo banco, sem nova tabela.
4. O montador dinâmico seleciona noites pela existência de estatísticas de jogadores; a v6 exige noites com partidas e ocorrências de mapa com partidas. Não alterar critérios silenciosamente: conferir conjuntos antes da montagem e bloquear com diagnóstico se divergirem. A resolução de uma divergência real que exija alterar montador ou SQL será apresentada para autorização.
5. O rótulo atual é “Outubro de 2026”, enquanto a v6 exige “OUTUBRO 2026”. Converter somente o rótulo de transporte, preservando cálculos e apresentação pública.
6. Evolução e matriz atuais usam nomes; a v6 exige IDs de jogadores. Mapear resultados aos IDs oficiais sem recalcular valores; detectar nomes ambíguos e bloquear em vez de atribuir dados por suposição. Usar pares auxiliares oficiais para a matriz, nunca capturar eventos brutos nesta tarefa.
7. O hash SQL usa a representação JSONB do PostgreSQL. Obter o hash pela função SQL aprovada, não por `JSON.stringify` no navegador ou algoritmo paralelo.

## Implementação proposta
- Criar módulos pequenos de contratos/validação, montagem e operações mensais, reutilizando os padrões existentes.
- **Consultar situação:** retornar noites elegíveis e sem partidas, fechamento, operações, cobertura dos seis snapshots, versão, revisões, fatos auxiliares, pendências e histórico. Apresentar `ready` apenas após todas as verificações; erros ou estruturas ausentes nunca viram prontidão.
- **Gerar prévia:** validar administrador, estado e fontes; montar os dez conjuntos com o montador real e detalhes de mapas; consultar fingerprint antes/depois e hash no banco; retornar a prévia provisória sem aprovar, consumir aprovação ou publicar.
- **Aprovar prévia:** receber somente mês e valores de conferência; reconstruir no servidor, validar estabilidade e chamar a RPC v6 com ator exclusivamente da sessão. Retornar aprovação e validade de 30 minutos confirmadas pelo banco.
- **Publicar:** receber somente identificador da aprovação; buscar mês e vínculo do aprovador no servidor, reconstruir e revalidar; chamar `dea_publish_month` com os dados montados. Não executar com meses reais.
- Manter publicação bloqueada também no servidor por padrão. Exigir ambiente isolado explicitamente configurado e autorizado, com identidade de projeto diferente da produção; não usar apenas `NODE_ENV` ou hostname do navegador como proteção.
- Preservar a v6 integralmente: locks, transação, auditoria, versões imutáveis e consumo da aprovação permanecem nas funções SQL. A aplicação não cria transações alternativas nem grava diretamente nas tabelas mensais.

## Administração e testes
- Adicionar **Fechamento Mensal** ao menu Estatísticas e uma página com mês, situação, noites, pendências, prévia e versões; separar Consultar, Gerar, Aprovar e Publicar, com confirmação do servidor antes de marcar sucesso.
- Não criar reabertura real ou novas funcionalidades públicas da Etapa 3. Preservar meses dinâmicos provisórios, leitura oficial dos fechados e exclusões públicas já aprovadas.
- Criar testes direcionados para contratos estritos, autorização, elegibilidade, versões nulas/incompatíveis, fontes instáveis, aprovação e bloqueio de produção. Separar testes unitários com substitutos de validação real de segurança.
- Executar testes de integração em PostgreSQL isolado quando disponível, com dados artificiais e a v6 inalterada. Conferir igualdade do montador com a reconciliação SQL; documentar cenários que dependerem de homologação e contas reais.
- Entregar relatório A–G com resultados, limitações, arquivos e declaração explícita de que nenhuma operação proibida ocorreu. As prévias de agosto/setembro/outubro dependem de fontes validadas e estrutura em homologação; não inventar valores ou importar produção automaticamente.

## Limites operacionais
Não aplicar SQL v6 em produção; não criar snapshots mensais reais; não fechar/reabrir meses reais; não capturar humilhações históricas; não alterar/reprocessar noites ou os seis snapshots diários; preservar migração de segurança diária; não publicar o site; não iniciar Etapa 3.