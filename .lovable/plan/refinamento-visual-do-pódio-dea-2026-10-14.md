# Refinamento visual do pódio DEA

## Objetivo

Aproximar os pódios de Por Dia, Por Mês e Por Ano da imagem enviada, ajustando somente louros, colocação e faixa lateral de estatísticas.

## Ajustes

1. **Louros mais abertos:** afastar os ramos do centro e ampliar o espaço reservado ao número. Manter folhas bem definidas, simetria e cores ouro, prata, bronze e neutra, sem encostar no número ou no símbolo ordinal.
2. **Colocação mais visível:** usar uma fonte sem serifa, mais encorpada e menos estreita, exclusivamente para os números de posição. Aproximar o acabamento metálico da referência com contorno e sombra discretos. Colocar o símbolo **º** imediatamente à direita do número, menor e próximo da parte superior, mas sem ficar acima dele. Os demais textos mantêm suas fontes atuais.
3. **Faixa de estatísticas elevada:** transformar a coluna lateral atual em uma peça visual independente, integrada à esquerda do cartão e projetada acima de sua borda superior. Usar topo chanfrado, contorno metálico, fundo na cor da colocação e sombra discreta, seguindo a referência. Preservar os cinco indicadores e seus valores: Vitórias, V.Bônus, Bandeiras, Bloqueios e K/D.
4. **Encaixe da composição:** reservar espaço para a faixa elevada sem cobrir os louros, a colocação, o retrato ou os cartões vizinhos. Ajustar o encaixe nos pódios de três e cinco jogadores e em computador, tablet e celular.

## Preservação

- Manter nomes, nicks, fotos, avatares militares, cenário, faixa de período e posições oficiais.
- Manter Pontos abaixo do nick em Mês/Ano, com o mesmo tamanho de fonte do nome; Dia permanece sem essa linha.
- Manter K/D com três casas decimais e todos os dados reais existentes.
- Não alterar consultas, cálculos, regras, banco, permissões, RLS ou outros cartões das páginas.
- Não reconstruir, consolidar ou publicar o site.

## Detalhes técnicos

- Concentrar a apresentação em `src/components/stats/Podium.tsx` e nas regras `.podium-*` de `src/styles.css`.
- O número atualmente usa a fonte de títulos e o ordinal tem posicionamento próprio; substituir somente a tipografia da colocação e seu alinhamento.
- A faixa atual está contida na grade do cartão; criar a projeção visual mantendo espaço reservado e dimensões estáveis.
- Usar cores e acabamentos definidos em tokens semânticos. A imagem enviada será apenas referência, sem incorporar seus jogadores ou valores fictícios.

## Validação

- Conferir os três pódios com dados reais e comparar posições e valores com as tabelas oficiais.
- Inspecionar em computador, tablet e celular: louros sem colisões, ordinal à direita e faixa elevada sem cortes ou sobreposições.
- Confirmar que nomes, nicks e Pontos continuam legíveis e que não há rolagem horizontal.
- Verificar erros de console e o resultado da compilação automática; executar os testes existentes do pódio.
- Informar os arquivos alterados e confirmar que a mudança foi exclusivamente visual, sem publicação.
