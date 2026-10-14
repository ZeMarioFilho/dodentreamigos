# Pontos no pódio de Mês e Ano

## Objetivo
Nos cartões do pódio das páginas Por Mês e Por Ano, exibir abaixo do nick o valor oficial da coluna Pontos, no formato `Pontos - 40`, com a mesma altura de letra do nome do jogador. Por Dia permanece como está.

## O que muda
- **Nova linha no cartão:** abaixo da linha do nick, aparece `Pontos - 40` (rótulo, traço e valor separados por espaços).
- **Fonte:** mesmo tamanho e família da letra do nome (hoje 26 px; 22 px nos cartões de Mês/Ano em tela larga), na mesma cor clara do nome.
- **Somente Mês e Ano:** o pódio de Por Dia não recebe esse valor e continua sem a nova linha.
- **Valor real:** o número vem exatamente da coluna Pontos já usada na tabela de Ranking do período (Flávio, por exemplo, mostra o mesmo valor das duas telas).
- **Sem dados:** se um jogador não tiver pontos registrados, a linha não aparece — nada de zero inventado.

## Preservação
- Nenhuma mudança em campeões, posições, fórmulas, consultas, banco, permissões ou políticas RLS.
- Nick, estatísticas da faixa lateral, retratos, avatares militares, cenários e demais cartões permanecem iguais.
- O site não será publicado.

## Detalhes técnicos
- `src/lib/dea/podium.ts`: novo formatador `podiumPointsLabel`, que devolve `Pontos - 40` (com separador de milhar em pt-BR) ou `null` quando não há valor.
- `src/components/stats/Podium.tsx`: o tipo do jogador do pódio passa a aceitar `points` opcional e o cartão renderiza a nova linha só quando há valor.
- `src/components/stats/PeriodDashboard.tsx`: passa `points` a partir de `ranking_points` dos jogadores do período (Mês e Ano).
- `src/styles.css`: nova regra `.podium-points` reaproveitando tamanho, família e cor de `.podium-name`; a linha do nick não muda.
- `src/lib/dea/podium.test.ts`: teste do formatador com valores de exemplo (um dígito, milhar e ausência de valor).

## Validação
- Abrir Por Mês e Por Ano com dados reais e comparar a linha de cada cartão com a coluna Pontos da tabela de Ranking.
- Conferir computador, tablet e celular: nova linha legível, sem sobreposição, sem rolagem lateral e sem cortar nomes longos.
- Confirmar que Por Dia continua sem a linha de Pontos.
- Rodar testes e verificação de tipos; conferir console do navegador e o log de build.
