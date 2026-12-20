# DEA — Roadmap

## Clareza das conquistas — 20/12/2026
- [x] Explicar avanço entre níveis, raridade e desbloqueio de cartas; destacar próximos objetivos sem mudar critérios.
- [x] Nove testes aprovados, compilação OK e navegador validado no computador e celular: atalhos, coleção expansível e ausência de rolagem horizontal.

## SQL diária v3.1 — homologação local (30/11/2026, autorizada)
- [x] Criar v3.1 separada; v3 preservada (hash 69bb5888…f179f7); diff somente aditivo (linha 4 e linhas 197–258)
- [x] Homologar em PostgreSQL 17 local descartável: regressão 154/154 em v3 e v3.1; 57 verificações novas da v3.1 aprovadas (210/210)
- [x] Entregar SQL, hashes, diff, relatório e evidências; cluster destruído
- [x] Pré-voo read-only em produção: apta (30/11 05:00 UTC)
- [x] Instalação autorizada em produção: COMMIT 30/11 05:07 UTC, texto idêntico ao hash f3d2f510…; auditoria 44/44 conforme; nenhuma noite reaberta/recalculada
- [ ] Aguardando autorização: qualquer recálculo, reabertura ou mudança nas permissões das 29 tabelas existentes

## Selected security findings — 24/11/2026
- [x] Restrict reads of internal bonuses, log files, unrecognized events and conqueror source rows to administrators; preserve existing administrator writes.
- [x] Verify live policies and anonymous denial; public Dia/Mês/Rankings remain populated; four selected warnings absent from the verification scan.
- [x] Authorized continuation: restrict the five remaining public reads to consolidated history and public columns; melee events exclude chat, technical logs and extra metadata; service-role reads and existing writes preserved.
- [x] Validation: 9 PostgreSQL tests in a destroyed socket-only synthetic cluster, 5 internal-policy tests and 71 ranking regressions passed; 29 nights, 311 maps, 1,331 rounds, 7,439 participation rows and 304 melee events remain publicly available. Dia/Mês/Ano/Rankings/Mapas and seven Vire matches verified without browser errors; selected findings cleared after rescan.
- [x] No deployment or historical data change; unrelated function/password-protection warnings left untouched. Signed-in hosted checks unavailable for this external unmanaged authentication; administrator and non-admin rules verified locally.
- Only the nine selected findings are in scope; other findings and monthly work remain untouched.

## Rollback controlado do fechamento mensal — 24/11/2026
- [x] Criar checkpoint do estado atual: 86b38a1b472325d499ed49398bc26a8cb2784229 (estado de aplicação idêntico a 899a0de)
- [x] Base funcional de referência: 326321e3e2275636c49c2132b475124f37d69188; primeira integração mensal em 7b9d6a2, preservando proteções diárias
- [x] Retirar fluxo mensal e restaurar consultas/apresentação; 45 arquivos exclusivos preservados em arquivo inerte verificado
- [x] Regressões: 284/284 + 3/3 handlers diários + 4/4 executor + 33/33 ACL estáticas; Mês/Ano/Rankings/Visão Geral e detalhe de mapa verificados somente leitura; build OK
- [x] Relatório entregue; sem SQL/migration/escrita hospedada ou deploy; validação de importação e painel logado não executada, pois exige sessão administrativa e escrita real
- Iniciativa mensal definitivamente encerrada: tarefas mensais abaixo são histórico cancelado, não autorização nem pendências a executar.

## Fase 1 — revisão técnica complementar (16/11/2026)
- [x] Corrigir executor e testar códigos de saída, infraestrutura e ignorados (4/4)
- [x] Sincronizar concorrência por locks observados em PostgreSQL local descartável (154/154)
- [x] Paginar jogadores sem perdas silenciosas e testar limites/erros (7 novos)
- [x] Verificar ownership, ACLs, herança e MAINTAIN localmente; recomendar FK restritiva
- [x] Regressões 381 aprovadas/17 ignoradas + 3 handlers + 33 ACL; relatório/evidências e hashes
- [ ] Bloqueado por aprovação própria: reforço separado MAINTAIN/ownership, decisão de retenção e qualquer validação hospedada/próxima fase

## Homologação local SQL v3 — 16/11/2026 (autorizada)
- [x] Preparar cluster novo sem TCP, baseline sintética explícita e cinco migrations versionadas necessárias
- [x] Aplicar exclusivamente v3, testar grupos A–F (136 aprovados) e comparar payloads do motor com PostgreSQL
- [x] Entregar matriz, logs, rollback e parecer; cluster destruído, sem produção ou deploy

## Revisão ACL dos diagnósticos — 16/11/2026
- [x] Preparar SQL v3 completa com revogações explícitas e pós-condições de privilégios efetivos, preservando v2
- [x] Testar ACLs estaticamente (33 aprovados), analisar sintaxe e entregar relatório atualizado; nenhum SQL executado

## Revisão spectator/unknown — 16/11/2026
- [x] Revisar filtros e casts da SQL pendente, preservando a proposta anterior
- [x] Testar dados individuais, equipes e paridade dos estados com consultas artificiais sem migrations (13 adicionais; 82 regressões + 3 handlers aprovados)
- [x] Entregar SQL v2 e relatório; sem Supabase, escrita hospedada ou deploy

## Consolidação por equipe — 16/11/2026
- [x] Corrigir validação e diagnósticos do motor sem inventar equipes ou alterar pontuação
- [x] Preparar SQL pendente com consistência dos seis conjuntos e diagnósticos atômicos; não aplicar
- [x] Integrar leitura administrativa dos diagnósticos persistidos e testar com serviços simulados, sem banco hospedado
- [x] Entregar relatório com limites, pendências e testes; nenhuma publicação ou escrita real
- [ ] Bloqueado até autorização própria: catálogo hospedado, instalação real e fluxo administrativo hospedado; testes transacionais locais concluídos em 16/11

## Etapa 2 — Frente 2: proteção SQL aditiva (06/11, autorização expressa)
- [ ] Inspecionar SQL v6 real e schema-base; preservar SHA-256 aprovado
- [ ] Desenvolver provisionamento idempotente/auditável, proteção TRUNCATE, privacidade por superfícies mínimas e reabertura com ator autenticado
- [ ] Integrar somente o código necessário à Frente 1, sem alterar cálculos/rankings
- [ ] Criar e executar suíte em cluster PostgreSQL local novo, sem TCP, isolado e descartável; incluir concorrência, casos negativos e regressões
- [ ] Propor executor Workerd independente com manifesto/lockfile fixados, sem alterar dependências principais
- [ ] Entregar migration separada com hash, inventário, aplicação/rollback, revisão de segurança, matriz final e relatório; parar antes de qualquer ambiente hospedado
- [ ] Bloqueado até autorização posterior: aplicar SQL v6/aditiva, provisionar meses reais, backfill, prévias/publicações, homologação e Etapa 3

## Etapa 2 — Frente 1: correções em código (06/11, autorização expressa)
- [x] Ler estado pela view pública, resolver mês + versão vigente, reler controle e remover campos administrativos dos DTOs
- [x] Carregar e validar os dez conjuntos relacionais; detalhe oficial de mapa sob demanda e cache por origem/mês/versão/mapa
- [x] Estado administrativo not_provisioned; fluxo de reabertura autenticado, restrito à homologação e com ator da sessão
- [x] Investigar Workerd sem upgrade amplo: adaptador instalado exige Vitest 4; integração segura permanece isolada/documentada
- [x] Concluir regressão (329 aprovados/17 pulados + 27 handlers), build OK, prévia pública artificial sem chamadas Supabase e relatório técnico; nenhum banco, SQL v6, migration ou operação real executado
- [ ] Bloqueado: Frente 2, homologação, migrations aditivas e Etapa 3 aguardam nova autorização expressa

## Etapa 2 — Planejamento da homologação (31/10, 03:36 UTC)
- [x] Registrar aceite técnico da correção Etapa 2.1 e limites: apenas planejamento/inspeção, sem acesso a produção ou operações hospedadas
- [x] Recuperar SQL v6 integral, conferir SHA-256 e inspecionar dependências, aplicação e rollback sem modificar SQL
- [x] Propor homologação separada, registrar candidatos DEV_DEA/Exportar Log DOD e evidências parciais; nenhum destino comprovado/autorizado
- [x] Entregar plano em Files com matriz de testes, validação do payload, comparação individual agosto/setembro/outubro, critérios/riscos e sequência; registrar bloqueios de grants públicos, no-control, cobertura do validador, ordenação SQL, TRUNCATE e reabertura sem corrigir
- [ ] Execução bloqueada: aguardar autorização expressa e identificação comprovada do projeto separado; nenhuma migration/prévia/escrita/Etapa 3

## Etapa 2 — correções e validação (30/10, 19:12 UTC)
- [x] Paginação determinística e testes acima de 1.000 registros/lotes
- [x] Identidade autorizada independente e HTTPS; manter homologação bloqueada
- [x] Comprovar ranking/desempates existentes sem fórmula paralela; avaliar SQL sem alterá-la
- [x] Investigar/testar caminho real das Server Functions e documentar limitações de autenticação
- [x] Leitura oficial após publicação exclusivamente artificial e revertida
- [x] Relatório de encerramento e nova revisão; nenhuma operação real/Etapa 3

- [ ] Bloqueado: autenticação hospedada, HTTP/UI completo e prévias reais dependem de homologação isolada autorizada; SQL adicional exige nova revisão.

## Etapa 2 — Server Functions mensais (30/10, 18:29 UTC)
- [x] Diagnosticar arquitetura, contrato v6 e dependências de homologação antes do código
- [x] Implementar consulta, prévia, aprovação independente e publicação restrita à homologação
- [x] Reutilizar montadores reais e integrar Fechamento Mensal com publicação bloqueada em produção
- [x] Executar testes isolados possíveis e entregar relatório com pendências e limitações
- [ ] Bloqueado: homologar prévias de agosto/setembro/outubro somente com estrutura e fontes disponíveis em ambiente isolado
- [ ] Proibido nesta tarefa: aplicar SQL v6 em produção, criar snapshots reais, fechar/reabrir meses reais, capturar fatos históricos, alterar noites/seis snapshots ou iniciar Etapa 3

## Etapa 2 — Fechamento mensal e integridade
- [ ] Preservar leitura dinâmica provisória em meses abertos/reabertos; excluir fevereiro/2025 somente de campeões/títulos/sequências, sem justificativa pública
- [ ] Manter validação administrativa e de não administrador pendente até testes com contas reais
- [ ] Proteger escritas de game_sessions e noites fechadas no banco, preservando leituras e operações legítimas
- [ ] Tornar reconstrução dos seis snapshots atômica; corrigir reabertura diária e auditoria
- [ ] Criar controle mensal, versões imutáveis e estruturas relacionais completas
- [ ] Reutilizar cálculos atuais para elegibilidade, validações e prévia mensal
- [ ] Criar administração de fechamento/reabertura e integrar snapshot oficial à página mensal existente
- [ ] Validar segurança, atomicidade e reprodução sem dados artificiais em produção; declarar limitações
- [ ] Apresentar comparação individual de agosto/setembro/outubro e relatório, sem fechar meses reais ou publicar

## Ranking Geral — Pontos
- [x] Trocar o valor exibido de Pontuação por Pontos, preservando a classificação oficial
- [x] Validar testes e comparar o card com a coluna Pontos de Por Ano (9 testes; Top 5 real e destino do botão conferidos)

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
- [x] Migration aplicada e verificada no banco real
- [x] Bucket privado improvement-attachments (10 MB, sem políticas de acesso direto)
- [x] Funções de servidor (admin-only), Kanban, Lista, formulário, detalhes, histórico, anexos
- [x] Testes de regras (11) + verificações reais de acesso sem login
- [ ] Teste ponta a ponta logado como administrador (aguarda o usuário: este projeto não permite login automático nos testes)

## Card Campeões dos últimos meses
- [x] Layout sem duplicar o mês: uma linha por campeão, mês/ano à direita do nome, status [EM ANDAMENTO] só no mês corrente (conferido em 1414, 1280 e 390)

## Melhores K/D por Mapa
- [x] Classificação completa limitada às 20 melhores ocorrências (limite após a ordenação; empates preservados) — conferido em 1280 e 390; card principal segue Top 5


## Pódio inspirado na referência
- [x] Cenário dedicado, faixa de período, soldados cadastrados e cartões com estatísticas laterais
- [x] Dados preservados em Dia/Mês/Ano; visual conferido em 1414, 820 e 390; troca de dia/mês validada; ano disponível apenas 2026; 29 testes passaram

## Pontos no pódio de Mês e Ano
- [x] Linha "Pontos - N" abaixo do nick, com a mesma letra do nome (22 px); valores conferidos contra a coluna Pontos do ranking (Mês 40/28/24/17/16, Ano 156/148/108/106/94); Dia sem a linha; 5 testes passaram

## Refinamento visual do pódio
- [x] Louros abertos, colocação encorpada com ordinal à direita e faixa lateral elevada com topo chanfrado
- [x] Conferir Dia/Mês/Ano em 1492/820/390 px; posições, estatísticas e Pontos correspondem às tabelas reais; sem rolagem horizontal ou erros de console; 5 testes do pódio passaram; build OK

## Pódio — legibilidade e imponência
- [x] Fonte leve nos indicadores, metal texturizado, louros iluminados, posições alongadas, avatares enquadrados e cartões em degraus
- [x] Dia/Mês/Ano conferidos com dados reais em 1492/820/390 px; posições, estatísticas e Pontos preservados; sem rolagem lateral ou erros de página; 5 testes passaram e compilação OK

## Pódio — sobreposição dos avatares e fontes
- [x] Avatares inteiros em camada atrás dos cartões opacos, sem recortar a imagem
- [x] Bebas Neue nos destaques e Roboto Mono nas estatísticas e nicks; Dia/Mês/Ano conferidos em 1492/1155/390 px, sem rolagem lateral ou erros de página; 5 testes passaram e compilação OK

## Etapa 2 — revisão do usuário (30/10)
- [x] Revisão adicional: proteger todos os caminhos mensais e INSERT de fatos; fingerprint completo; comprovar seis coberturas e transições em PostgreSQL isolado; entregar SQL integral v3 sem aplicação em produção (145 verificações isoladas).
- [x] Pausar migração mensal; segurança das noites já aplicada com sucesso.
- [x] Revisar SQL conforme 6 pontos do usuário (proteção integral, exposição admin, fingerprint, completude, imutabilidade de fatos, dependências).
- [x] Testar versão revisada em PostgreSQL isolado (EXIT=0).
- [x] v4: stats_version IS DISTINCT FROM nos seis conjuntos; resultado mensal preso à prévia (hash) e reconciliado com noites oficiais; 73 verificações isoladas.
- [ ] Aguardar confirmação final do usuário antes de aplicar a migração mensal.
- [ ] Após aprovação: aplicar migração mensal, integrar leitura pública (snapshot oficial vs provisório), fechamento admin, validação com contas reais.
- [ ] NÃO autorizado: snapshots mensais reais, fechar meses, capturar fatos históricos de humilhações, alterar datas/reconstruir noites.

## Etapa 2.1 — Centralização do ranking oficial no servidor (30/10, 21:40 UTC)
- [x] Server Function pública somente leitura (cliente publishable/RLS, sem supabaseAdmin)
- [x] Telas Mês/Ano/Rankings/Visão Geral migradas para o cálculo no servidor
- [x] Comparador oficial centralizado em period.rules.ts sem alterar semântica
- [x] Selo de empate absoluto na classificação pública
- [x] Invalidação de cache público após consolidação, rebuild, reprocessamento, fechamento/reabertura e publicação
- [x] Fallback dinâmico quando a estrutura mensal (SQL v6) não existe no ambiente
- [x] 24 testes novos; suíte 283/300 (17 pulados condicionais); typecheck limpo; telas verificadas no navegador
- [ ] Bloqueado: testes com contas reais admin/não-admin e prévias reais aguardam homologação autorizada

## Etapa 2.1 — Correção da auditoria (31/10, aprovação condicionada) — CONCLUÍDA, aguardando revisão
- [x] Frente A: modo de implantação explícito server-only (legacy-pre-v6 × v6-required, fail-closed); no-control = erro em v6-required; fechado sem ponteiro/snapshot incompleto = erro, nunca dinâmico; validação de integridade dos conjuntos; origem official/provisional propagada
- [x] Frente C: empates absolutos identificados no servidor (comparador intacto); absoluteTiePlayerIds no contrato; testes 3+ empates Unicode
- [x] Frente B: invalidar ['overview']; polling 60s sem garantia absoluta; refetch em foco/conexão; horário da última atualização; aviso de dados antigos em falha de revalidação; erro uniforme
- [x] Frente D: testes de caracterização × aceitação; handlers em workerd isolado (executor /tmp, vitest 4 + @cloudflare/vitest-plugin, 4/4); paridade completa
- [x] Proteção de títulos: provisório não gera título/histórico/sequência oficial de campeões (selo do mês corrente depende da origem real)
- [x] Respeitado: nenhuma alteração em SQL v6, migrations, banco hospedado, prévias/snapshots/aprovações reais, fechar/reabrir, reprocessar, Etapa 3
- [x] Relatório detalhado entregue (DEA_Etapa2.1_Relatorio_Correcao_Auditoria.md); aguardando revisão e autorização para a próxima etapa
- [ ] Pendente (bloqueado por homologação): aplicar SQL v6 e mudar DEA_MONTHLY_SCHEMA_MODE para v6-required; validação com contas reais; testes workerd integrados ao projeto exigem upgrade do Vitest para 4
