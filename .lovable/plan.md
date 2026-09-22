# Reorganização do DEA Admin

Transformar o ambiente administrativo em um painel operacional claro, seguindo o fluxo
Importação → Rebuild → Consolidação → Revisão → Fechamento da Noite.

Nada do que já funciona é reescrito: parser, normalize, reconstrução, importador, rebuild,
motor de estatísticas, snapshots, regras de cálculo, RLS, autenticação e autorização
permanecem intactos. Só são adicionadas consultas de leitura e uma nova tabela de
fechamento (item abaixo).

## 1. Componentes visuais compartilhados

Novos componentes em `src/components/admin/`:
- `AdminPageHelp` — bloco "SOBRE ESTA TELA" com ícone de informação, usado em todas as telas.
- `AdminPageHeader` — título padronizado + descrição + complemento.
- `AdminTable`, `AdminCard`, `StatusBadge` — tabela, cartão e estados de cor com significado
  operacional (verde sucesso, amarelo atenção, laranja pendência, vermelho erro, azul
  informação, cinza neutro).

Os textos exatos de cada tela (Painel, Importação, Rebuild, Consolidação, Fechamento) são os
fornecidos no pedido.

## 2. Menu administrativo

Menu lateral reorganizado em dois grupos: Operação (Painel, Importação, Rebuild) e
Estatísticas (Consolidação, Fechamento das Noites), com título de grupo discreto. No celular
o menu vira drawer.

## 3. Painel operacional

Nova consulta de leitura agregando do banco: arquivos importados, noites registradas, noites
fechadas, noites aguardando fechamento, eventos desconhecidos pendentes, além de última
importação, última reconstrução, última consolidação e última noite fechada. Seção "ATENÇÃO"
só aparece quando existir pendência real; nenhum número inventado.

## 4. Importação

- Resultado do par A+B passa a mostrar: eventos importados, reconhecidos e desconhecidos,
  com destaque âmbar quando houver desconhecidos (sem bloquear a importação).
- Botão "Ver eventos desconhecidos" abre um painel com data/hora, arquivo, linha, tipo
  UNKNOWN_EVENT, `raw_line` e motivo. Somente leitura — nada é apagado nem corrigido
  automaticamente.
- Nova seção "Últimos eventos importados" com seletor 50 / 100 (padrão) / 200, ordenada pela
  ordem física de ingestão (arquivo + número da linha), mostrando data/hora, arquivo, linha,
  tipo, jogador, alvo, equipe e raw_line resumida. Consulta sempre limitada.

## 5. Rebuild

- Coluna de data formatada como `13/09/2026`, sem quebra de linha.
- Filtro por data inicial e data final + botão Buscar (e limpar).
- Paginação de 10 sessões por página com "Mostrando 1–10 de N".
- Tabela enxuta: Data, Mapas (quantidade), Map Sessions, Arquivos, Eventos, Rounds, Status.
  A lista de nomes de mapas passa para o painel de detalhes da sessão selecionada, junto do
  botão "Reconstruir sessão" e da dupla confirmação atual, que continuam funcionando igual.

## 6. Consolidação

Mesma operação de hoje, apresentação melhorada: data da sessão, quantidade de mapas, linhas
consolidadas, data/hora do cálculo, versão das estatísticas e status. Ação "Recalcular
estatísticas" com o texto de confirmação pedido.

## 7. Fechamento das Noites (tela nova)

Rota nova `/admin/fechamento`, dentro da mesma área protegida.

Lista de sessões com Data, Mapas, Rounds, Jogadores, Eventos, Snapshots, Status e Fechamento.
Status: aguardando revisão, fechada, requer revisão, reaberta.

Ao escolher uma noite, é exibido o resumo de conferência com os números reais consolidados
(mapas, rounds, jogadores, eventos, conquistas, bandeiras, bloqueios, kills, mortes, team
kills, vitórias por equipe, eventos desconhecidos, presença dos snapshots de round/mapa/noite
e ranking). Só depois da caixa "Confirmo que revisei os dados desta noite" o botão
"Fechar noite" é habilitado.

Noite fechada mostra o cadeado com data/hora, administrador responsável e versão das
estatísticas, e oferece "Reabrir noite" com o texto de confirmação pedido.

### Nota técnica necessária

O fechamento precisa ser guardado em algum lugar. Como as tabelas existentes não podem ser
alteradas, será criada **uma tabela nova e isolada** (`game_session_closures`), com um único
registro por noite, guardando: situação (fechada ou reaberta), quando e por quem foi fechada,
quando e por quem foi reaberta, e a versão das estatísticas do fechamento.

Reabrir não apaga o registro: a noite passa para "reaberta" e fica gravado quem reabriu e
quando. Ao fechar de novo, a situação volta para "fechada" com nova data, responsável e
versão — o histórico operacional da noite é preservado.

Essa tabela é administrativa: a leitura fica restrita a usuários autenticados com papel de
administrador, e gravação acontece apenas pelo fluxo administrativo no servidor. Nenhuma das
seis tabelas de snapshots, nem qualquer regra existente, é tocada.

## 8. Responsividade e validação

Desktop, tablet e celular sem estouro horizontal; tabelas com rolagem interna; filtros
empilhados no celular.

Validação: testes, typecheck, build e verificação no navegador de importação, eventos
desconhecidos, últimos eventos, filtro e paginação do Rebuild, seleção de sessão,
consolidação, fechamento e reabertura, além da checagem de que um usuário não administrador
continua sem acesso. Tudo com os dados reais existentes.
