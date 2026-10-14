# Pódio DEA — legibilidade, acabamento e imponência

## Objetivo
Refinar exclusivamente o visual dos pódios de Dia, Mês e Ano, usando a imagem enviada como referência e mantendo os jogadores e avatares cadastrados.

## Ajustes
1. **Informações mais legíveis:** substituir a fonte estreita da coluna de estatísticas por uma fonte sem serifa de peso regular ou médio, sem contorno nem efeitos sobre os textos. Ajustar largura, tamanho e espaçamento para números e rótulos ficarem nítidos, inclusive o K/D com três casas decimais. Preservar as fontes dos nomes, nicks e Pontos.
2. **Louros com volume:** manter os ramos abertos, mas dar às folhas iluminação direcional, reflexos claros, tons intermediários e sombras localizadas, criando relevo metálico em ouro, prata e bronze. Evitar brilho excessivo e sombras largas que prejudiquem a nitidez.
3. **Faixa lateral texturizada:** manter a projeção acima do cartão e o topo chanfrado; acrescentar textura fina de metal escovado/desgastado, com iluminação suave. Tornar o contorno mais fino e discreto, deixando o material — não a borda — definir a peça. A textura não deve competir com os números.
4. **Colocações próximas da referência:** usar números altos, fortes e com desenho mais próximo da imagem, substituindo a atual fonte Inter apenas nas posições. Refinar o acabamento metálico sem engrossar o contorno; manter o ordinal imediatamente à direita, com espaço livre entre número e louros.
5. **Avatares militares da cintura para cima:** ampliar os avatares cadastrados e enquadrar cabeça, ombros e tronco; ocultar a parte inferior atrás dos cartões, em vez de mostrar o corpo inteiro. Manter a cabeça inteira visível e o primeiro colocado mais imponente, sem substituir os avatares ou alterar suas imagens originais.
6. **Cartões em degraus, conforme sua escolha:** dar alturas diferentes aos cartões, com base comum: 1º mais alto, 2º intermediário, 3º menor; 4º e 5º com alturas menores e equilibradas. A faixa de estatísticas acompanha cada cartão. Preservar espaço para retrato, nome, nick e Pontos, sem comprimir conteúdo.
7. **Telas menores:** adaptar enquadramento e alturas à reorganização dos cartões, preservando destaque do primeiro, leitura e ausência de cortes ou sobreposições.

## Preservação
- Manter campeões, posições e disposição oficial: Dia com três jogadores; Mês/Ano com cinco.
- Manter cenário, faixa do período, fotos, nomes, nicks e alternativas para imagens ausentes.
- Manter Pontos abaixo do nick em Mês/Ano com o mesmo tamanho de fonte do nome; Dia sem essa linha.
- Não alterar dados, consultas, cálculos, regras, banco, permissões, RLS ou outros cartões.
- Não reconstruir, consolidar nem publicar o site.
- A imagem enviada é referência visual, não será usada como banner pronto; o resultado será uma aproximação com os avatares do DEA.

## Detalhes técnicos
- Concentrar as mudanças em `src/components/stats/Podium.tsx` e nos estilos e tokens semânticos `.podium-*` de `src/styles.css`.
- Aplicar iluminação individual nas folhas do SVG, com identificadores únicos por pódio/colocação, evitando interferência entre os acabamentos.
- Criar textura leve e reutilizável para a faixa, separada do texto; se necessário, usar uma imagem sem números ou nomes.
- Enquadrar os avatares por tamanho, posicionamento e recorte de apresentação, sem modificar cadastros ou arquivos originais.
- Definir alturas e espaços estáveis por colocação; ajustar a coluna lateral para os textos reais caberem com a nova fonte.
- Se for necessária uma fonte adicional para as posições, carregá-la no cabeçalho compartilhado, sem trocar a tipografia do restante do site.

## Validação
- Conferir Dia, Mês e Ano com dados reais, comparando posições, estatísticas e Pontos com as tabelas oficiais.
- Inspecionar computador, tablet e celular: nitidez dos indicadores, relevo dos louros, bordas discretas, ordinal à direita e cartões em degraus.
- Confirmar cabeça e tronco dos avatares visíveis, ausência de pernas expostas sob a colocação e nenhum corte de cabeça.
- Verificar nomes/nicks longos, K/D com três casas e ausência de sobreposições ou rolagem lateral.
- Executar os testes existentes do pódio e conferir console e compilação automática.
- Informar os arquivos alterados e confirmar que o ajuste foi somente visual, sem publicação.