# Etapa 2 — Fechamento mensal e proteção dos resultados DEA

## Objetivo e limites
Implementar o fechamento mensal versionado, proteger noites fechadas e preservar a página mensal existente, sem mudar pontuação ou desempates.

Não publicar, não reclassificar datas históricas, não reconstruir/consolidar noites reais e não fechar agosto, setembro ou outubro sem aprovação específica de cada prévia. Não iniciar a Etapa 3.

## Situação confirmada por leitura
- A pré-visualização utiliza o Supabase externo de produção.
- `game_sessions` tem a política permissiva “Auth All” para usuários autenticados; as leituras públicas serão preservadas.
- Agosto/2026 tem 9 noites; setembro e outubro têm 8 cada. Todas possuem partidas, fechamento e estatísticas consolidadas. A conferência completa dos dados ainda será executada.
- A reconstrução dos seis snapshots usa operações separadas. O fechamento atual não impede alterações posteriores e a reabertura não exige estado realmente fechado.
- A matriz mensal de humilhações ainda consulta eventos, em vez de fatos diários consolidados.

## 1. Segurança e atomicidade, primeiro
- Substituir a escrita permissiva de `game_sessions` por autorização administrativa validada no banco, mantendo leituras compatíveis.
- Proteger no banco e no servidor os caminhos de importação, reprocessamento, reconstrução, estatísticas e resenha que possam alterar uma noite fechada. Validar vínculos antigos e novos, inclusive arquivos duplicados, e impedir fechamento durante operações incompletas.
- Substituir a gravação separada dos seis snapshots por uma operação transacional: todos os registros são publicados juntos ou nada muda. Manter o motor estatístico existente.
- Registrar geração/revisão de origem para detectar alterações concorrentes entre leitura, cálculo e gravação.
- Tornar fechamento e reabertura diários transições atômicas e auditáveis; reabertura exige estado fechado, confirmação e motivo. Mês fechado bloqueia reabertura da noite.

## 2. Estruturas mensais relacionais
- Criar `monthly_closures`, com período único, estado, versão vigente e referências de fechamento/reabertura.
- Criar `monthly_snapshots`, com versões imutáveis, versão estatística, autoria, geração e aprovação.
- Criar tabelas relacionais para jogadores, equipes, mapas, detalhes por mapa, evolução e humilhações.
- Acrescentar vínculos das noites/gerações incluídas, ocorrências de mapas, eixo da evolução e auditoria append-only. Justificativa: esses dados são necessários para reproduzir os gráficos e detalhes atuais sem consultar resultados mutáveis.
- Preservar todas as versões anteriores, sem exclusão em cascata a partir de jogadores, mapas ou noites.
- Manter leitura pública apenas dos resultados publicados e escrita exclusivamente por operações administrativas autorizadas.

## 3. Uma única consolidação mensal
- Reutilizar a agregação de `fetchPeriodData`, `fetchMapDetail`, `buildHumiliationMatrix`, `period.rules.ts` e `STATS_VERSION`, separando leitura de montagem sem criar fórmulas paralelas.
- Determinar elegibilidade pelas noites com partidas, independentemente da existência de snapshots; mostrar cada pendência em vez de escondê-la.
- Validar completude dos seis conjuntos, versões, fechamentos, integridade e estabilidade das origens.
- Congelar também identidades, ordem, mapas e seus detalhes, para que a versão publicada não dependa de consultas mutáveis.
- Registrar fatos diários de humilhações em estrutura auxiliar, sem recalcular ou alterar os seis snapshots históricos. A captura inicial dos fatos existentes será comparada com a matriz atual e apresentada antes de qualquer gravação histórica necessária. Enquanto esses fatos oficiais não existirem, bloquear o fechamento mensal correspondente; nunca consultar eventos brutos durante a consolidação mensal.

## 4. Administração e página pública
- Criar “Fechamento Mensal” no menu administrativo: períodos, noites elegíveis/fechadas/pendentes, validações, versão e último fechamento.
- Estados: Aberto, Aguardando fechamento, Pronto para fechamento, Fechado e Reaberto.
- Exibir prévia completa usando os componentes existentes: indicadores, pódio, ranking, estatísticas, mapas/detalhes, equipes, evolução, humilhações e conquistas.
- Confirmação explícita publica uma versão completa, revalidando as origens sob bloqueio e registrando aprovação/auditoria na mesma transação.
- Reabertura exige administrador e justificativa; preserva a versão anterior e permite novo fechamento com nova versão.
- Mês aberto/reaberto usa o cálculo dinâmico atual identificado como provisório; mês fechado lê exclusivamente o snapshot vigente, inclusive ao abrir o detalhe de um mapa.
- Excluir fevereiro/2025 somente da classificação histórica de campeões, contagem de títulos e sequências, preservando dados internos e sem justificativa pública. Junho/julho de 2026 continuam aguardando Power BI, sem inventar resultados.

## 5. Horário operacional
- O parser atual interpreta horários com `-03:00`. O arquivo B mantém a noite do A, mas um novo par iniciado após meia-noite pode criar outra noite.
- Auditar datas e continuidade dos pares em leitura, usando America/Sao_Paulo.
- Para novas importações, permitir identificação explícita da noite operacional e manter essa associação entre pares, sem mover sessões existentes automaticamente.
- Apresentar riscos e exceções históricos antes de qualquer mudança na interpretação temporal.

## 6. Validação e aplicação controlada
- Validar o SQL e testar autorização, rollback, concorrência, transições, imutabilidade e versionamento em PostgreSQL isolado, nunca criando dados artificiais em produção.
- Aplicar migrations em etapas após essas verificações; conferir permissões, políticas e estrutura reais por leitura.
- Executar regressões automatizadas e comparar a prévia completa e cada detalhe de mapa com os resultados reais atuais.
- Conferir a página mensal e navegação no navegador, sem executar fechamento real.
- Separar no relatório: testes automatizados, testes SQL isolados, verificações reais somente leitura e verificações visuais.
- **Limitação:** este Supabase externo não permite injetar sessão administrativa nos testes. Fluxos com administrador e usuário autenticado não administrador precisam de validação acompanhada pelo usuário; não serão declarados testados aqui.

## 7. Entrega e aprovações pendentes
Entregar relatório de segurança, permissões, atomicidade, estruturas, fechamento/versionamento, integração, testes e riscos; apresentar separadamente as prévias de agosto, setembro e outubro.

O fechamento oficial de cada mês e qualquer captura histórica auxiliar apresentada ficam pendentes de aprovação; não serão executados automaticamente.

## Detalhes técnicos essenciais
- Operações internas em TanStack Server Functions, com sessão validada e `assertAdmin` antes do cliente privilegiado.
- Gravações completas via funções transacionais do banco; privilégios explícitos, RLS e triggers também protegem operações com service role.
- Protocolo de bloqueio consistente: mês, depois noites em ordem estável; revisões impedem publicação de cálculos com origem desatualizada.
- JSON pode ser transporte transitório de uma chamada, mas os resultados persistidos ficam em tabelas relacionais.
- Cache inclui identificador da versão oficial; página mensal e prévia compartilham os mesmos componentes e cálculos.