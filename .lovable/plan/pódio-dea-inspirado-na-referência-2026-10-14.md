# Pódio DEA inspirado na referência

## Objetivo
Redesenhar somente o visual do banner/pódio das páginas Por Dia, Por Mês e Por Ano, aproximando-o da imagem enviada e mantendo os avatares militares cadastrados de cada jogador.

## Ajustes visuais
- **Cenário:** criar uma imagem de fundo de uma rua europeia em ruínas, com luz quente e profundidade semelhantes à referência, sem soldados fixos, nomes, números ou cartões impressos. A imagem enviada será usada como referência, não como banner pronto.
- **Faixa superior:** ampliar o destaque da data/período, com textura discreta verde à esquerda e vermelha à direita, símbolos dos Aliados/Eixo nas extremidades e título central. Retirar as pequenas bandeiras da faixa para aproximar sua composição da referência.
- **Soldados:** aumentar a presença dos avatares militares cadastrados e posicioná-los atrás dos cartões, com o primeiro colocado mais alto e destacado. Não substituir avatares por soldados genéricos; manter alternativa neutra quando faltar imagem.
- **Colocações:** destacar os números com louros e acabamentos ouro, prata e bronze para os três primeiros, sem alterar as posições oficiais.
- **Cartões:** aproximar o formato da referência: estatísticas numa faixa vertical lateral; foto do jogador em destaque na área principal, seguida de nome e nick. Manter Vitórias, Vitória Bônus, Bandeiras, Bloqueios e K/D com três casas decimais e valores reais.
- **Por Dia:** manter três jogadores, na disposição visual 2º–1º–3º.
- **Por Mês e Por Ano:** adaptar a mesma linguagem aos cinco jogadores existentes, mantendo a disposição 4º–2º–1º–3º–5º no computador e destaque central para o primeiro.
- **Telas menores:** reorganizar os elementos para preservar leitura e evitar sobreposições, sem tentar comprimir a composição inteira do computador no celular.

## Preservação
- Não alterar campeões, posições, fontes de dados, consultas, fórmulas ou regras estatísticas.
- Não alterar banco, permissões, políticas RLS, importação, reconstrução ou consolidação.
- Não modificar os demais cartões e tabelas das páginas.
- Não publicar o site.

## Detalhes técnicos
- Concentrar as mudanças em `src/components/stats/Podium.tsx`, nos estilos semânticos necessários em `src/styles.css` e nos novos arquivos de imagens.
- Manter a consulta existente dos avatares militares e os dados recebidos pelas páginas.
- Produzir o cenário como imagem separada; data, identidades, posições e estatísticas permanecem elementos dinâmicos da tela, não texto gravado na imagem.
- Usar os símbolos e fotos cadastrados existentes, preservando as alternativas para imagens ausentes ou quebradas.

## Validação
- Conferir Por Dia, Por Mês e Por Ano com dados reais, incluindo a troca de período.
- Comparar nomes, posições e estatísticas antes/depois para confirmar que a mudança é exclusivamente visual.
- Inspecionar computador, tablet e celular: cenário carregado, soldados enquadrados, textos legíveis, sem sobreposição nem rolagem lateral.
- Conferir console e verificações automatizadas existentes, sem executar operações sobre dados históricos.

O resultado será uma composição inspirada na referência, não uma cópia exata: os soldados e as fotos serão os cadastrados no DEA, e Mês/Ano continuarão com cinco jogadores.