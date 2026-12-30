-- Fecha os 12 meses de 2026 e o ano, com as resenhas. Rodar depois de 20261230050000_fechamento_periodos.sql.
-- Recusa fechar se alguma noite de 2026 não estiver fechada. Rodar de novo só atualiza o texto.
DO $guard$
BEGIN
  IF EXISTS (SELECT 1 FROM public.game_sessions gs
             WHERE gs.game_date BETWEEN '2026-01-01' AND '2026-12-31'
               AND NOT EXISTS (SELECT 1 FROM public.game_session_closures c WHERE c.game_session_id = gs.id AND c.status = 'closed')) THEN
    RAISE EXCEPTION 'Há noite de 2026 ainda não fechada';
  END IF;
END $guard$;

INSERT INTO public.dea_period_closures (period_key, recap) VALUES
('2026-01', $resenha$### O mês em poucas palavras
Janeiro abriu 2026 com 8 noites, 88 mapas, 386 partidas e 8.053 kills, e deixou a decisão para a última noite. GeThiShitDone chegou ao dia 29 na frente, 50 pontos contra 47 de Assombroso. Saiu de lá em segundo, 55 a 56. Um ponto. Começar o ano assim é maldade.
### 🏆 O campeão do mês
Assombroso levou o título vencendo uma única noite, a do dia 18. O resto foi insistência: 5 pódios em 8 noites, 1.377 kills e 108 bloqueios, o maior número do mês nos dois quesitos. No dia 29 ele fez 9 pontos e GeThi, em quarto, fez 5. Campeão de regularidade, que é o jeito educado de dizer que ele não largou o osso.
### 🥈 Quem quase estragou a festa
GeThiShitDone capturou 574 bandeiras, mais do que qualquer um, e venceu duas noites. Também morreu 1.490 vezes, porque bandeira não se pega de longe.
Cap Bigode jogou só 5 noites e subiu ao pódio nas 5, com duas vitórias e 47 pontos. Se tivesse aparecido mais, esta resenha talvez fosse sobre ele. El_Chapo, com duas vitórias seguidas nos dias 11 e 15, fechou em quarto, com 44.
### 💀 O museu das humilhações
GhostMX inaugurou a temporada de soco, pá e faca com 18 humilhações, 7 delas em Cap Bigode. GeThiShitDone foi quem mais apanhou: 24 vezes. El_Chapo sozinho cuidou de 7.
E fica registrada a noite do dia 18, em que Gustavo[Cap CV] morreu 244 vezes. Ninguém morreu tanto numa noite em 2026, e olha que ainda tinha o ano inteiro pela frente.
### 🎬 E assim terminou janeiro
Cinco vencedores diferentes em 8 noites, e Ferraz, com 3 presenças no mês, ganhando justamente a última. Os Americanos venceram 176 partidas e os Alemães, 135. O título saiu por um ponto. Guarde essa informação, porque ela volta.$resenha$),
('2026-02', $resenha$### O mês em poucas palavras
Fevereiro teve 8 noites, 85 mapas, 380 partidas e um dono. Rambroba venceu 5 noites, quatro delas em sequência, e fez o único título do ano que não ficou com Assombroso nem com GeThiShitDone.
### 🏆 O campeão do mês
Rambroba somou 62 pontos e liderou o mês em bandeiras, com 638, e em conquistas, com 65. Entre os dias 12 e 22 ganhou tudo o que foi disputado. Na última noite, já com 7 pontos de folga, terminou em sexto. O susto não veio porque Assombroso terminou em sétimo. Título comemorado no fundo da tabela, mas título.
A vítima preferida foi El_Chapo: 274 kills e 19 dominações. Teve consistência até na implicância.
### 🥈 O vice sem vitória
Assombroso foi quem mais matou, 1.333 vezes, com 268 só no dia 15, e quem mais bloqueou, 108. Não venceu nenhuma noite. Terminou com 54 pontos e a sensação de ter feito tudo, menos ganhar.
Cap Bigode repetiu a receita de janeiro: 5 noites, 5 pódios, agora com 3 vitórias. Ficou em terceiro, com 51.
### 💀 O museu das humilhações
De 70 humilhações no mês, 31 foram de GhostMX. E ele distribuiu com justiça: 6 em Assombroso, 6 em El_Chapo, 6 em GeThiShitDone, 5 em Cap Bigode e 5 em Rambroba. Ninguém pode reclamar de perseguição.
GeThiShitDone recebeu 17 no total e ainda registrou 9 team kills na noite do dia 5, recorde do ano. Os colegas mandaram lembranças.
### 🎬 E assim terminou fevereiro
Gustavo[Cap CV] apareceu em uma única noite, a última, e terminou em segundo. phbspeixoto também veio uma vez só e ficou em quarto. Fevereiro foi de Rambroba, com quatro noites seguidas para ninguém dizer que foi sorte.$resenha$),
('2026-03', $resenha$### O mês em poucas palavras
Foram 9 noites, 87 mapas, 347 partidas e 7.785 kills. As seis primeiras noites tiveram seis vencedores diferentes: Cap Bigode, GeThiShitDone, Assombroso, Rambroba, El_Chapo e Gustavo[Cap CV]. Parecia o mês mais democrático do ano. Aí Assombroso venceu as três últimas e encerrou a democracia.
### 🏆 O campeão do mês
Assombroso fez 79 pontos, a maior pontuação de um mês em 2026. Foram 4 vitórias e 8 pódios em 9 noites. A exceção foi o dia 15, quando terminou em sexto, atrás de gente que vai lembrar disso até a próxima década.
O auge foi o dia 8: 278 kills e 27 bloqueios na mesma noite. O número 278 virou assombração, porque ele repetiria a marca mais duas vezes no ano, sem nunca passar dela.
### 🥈 A briga pelo resto
Rambroba ficou em segundo com 54 pontos, 25 atrás. Cap Bigode, em terceiro com 48, seguiu no regime de pouca noite e muito pódio: 5 em 6.
GeThiShitDone e El_Chapo empataram em 34 pontos, e o quarto lugar foi de GeThi por ter mais vitórias somadas, 105 a 74.
### 🎯 O caso Zé do Bigode
Zé do Bigode terminou em sétimo com o melhor K/D do mês, 1,609, e dominou Rambroba 14 vezes. É o jogador que ninguém quer encontrar e que a tabela insiste em não promover.
### 💀 O museu das humilhações
GhostMX fez 13, e GeThiShitDone recebeu 13. Rambroba contribuiu com 12 e Ferraz com 10, 3 delas em Cap Bigode, 3 em Gustavo e 3 em Zé do Bigode.
### 🎬 E assim terminou março
Houve duas noites com apenas 3 jogadores e outra com 9. Com casa cheia ou vazia, a Vire apareceu nas 9: 27 vitórias americanas e 34 alemãs, só nela.$resenha$),
('2026-04', $resenha$### O mês em poucas palavras
Abril foi curto: 6 noites, 63 mapas e 277 partidas, encerradas no dia 19. Curto e equilibrado. Os Americanos venceram 112 partidas e os Alemães, 111. Depois de um mês inteiro de guerra, a diferença foi de uma partida.
### 🏆 O campeão do mês
Assombroso fechou com 52 pontos, 2 vitórias e 5 pódios, e foi quem mais matou e quem mais bloqueou. No dia 19 fez 29 bloqueios, recorde do ano em uma noite. Naquela noite ele perdeu, mas ninguém passou.
### 🥈 O mês de El_Chapo
El_Chapo ficou a 4 pontos do título, com 48, também com 2 vitórias. Foi o rei das bandeiras, 645 no mês, e no dia 9 fez a maior pontuação de uma noite em 2026: 42.154, com 147 bandeiras.
E ainda arrumou tempo para liderar as humilhações, com 19. Sete em GeThiShitDone, 5 em Gustavo[Cap CV] e 5 no campeão. Perdeu o título, mas cobrou pedágio.
### 🎯 Os estreantes na vitória
Zé do Bigode ganhou sua primeira noite do ano no dia 5, com 149 kills e 76 mortes. Uma semana depois fez 232 kills e terminou em quinto, para não se acostumar mal. Quem venceu naquele dia 12 foi Ferraz, que apareceu em 3 noites e levou uma.
### 💀 O museu das humilhações
Gustavo[Cap CV] recebeu 15 das 55 humilhações do mês. Assombroso também o dominou 25 vezes. Abril não foi gentil com o capitão.
### 🎬 E assim terminou abril
GeThiShitDone ficou em terceiro com 39 pontos sem vencer noite nenhuma. Pedro S fez sua primeira visita do ano. E a guerra, na soma geral, terminou praticamente empatada. Dava para ter resolvido no par ou ímpar.$resenha$),
('2026-05', $resenha$### O mês em poucas palavras
Maio começou só no dia 10, com 7 noites, 76 mapas e 321 partidas, e teve virada na última noite. El_Chapo chegou ao dia 31 líder, com 51 pontos contra 49. Assombroso venceu a noite, El_Chapo foi terceiro, e o placar final ficou 60 a 58.
### 🏆 O campeão do mês
Assombroso conquistou o terceiro título seguido com 3 vitórias, 6 pódios em 7 noites, 1.427 kills e K/D de 1,405. Fez 100 bloqueios redondos. E dominou El_Chapo, o rival direto, 23 vezes. Detalhe que a gente cita só para constar.
### 🥈 O vice que merecia mais
El_Chapo ganhou as duas primeiras noites, fez 6 pódios em 7, capturou 645 bandeiras, exatamente o mesmo número de abril, e liderou as conquistas com 59. Na noite decisiva, Ferraz se meteu no segundo lugar e empurrou El_Chapo para terceiro. Amizade é isso.
### 🎯 A noite de 269
No dia 12, com 10 jogadores na sala, Zé do Bigode fez 269 kills e morreu 128 vezes. Terminou em quarto. Há quem jogue pelos pontos e há quem jogue para dar trauma.
### 💀 O museu das humilhações
Maio foi o mês de GhostMX: 42 humilhações, o recorde mensal do ano. Quatorze foram em GeThiShitDone, que recebeu 28 no total. Isso dá 4 por noite. Uma hora vira rotina.
### 🎬 E assim terminou maio
GeThiShitDone foi terceiro com 45 pontos e Gustavo[Cap CV] venceu a noite do dia 26, sua segunda vitória no ano. Os Alemães ganharam por pouco, 129 a 126, com ajuda da Argentan, onde venceram 22 e perderam 11.$resenha$),
('2026-06', $resenha$### O mês em poucas palavras
Junho teve 9 noites, 97 mapas, 437 partidas e 8.453 kills. Depois de três títulos seguidos de Assombroso, alguém finalmente trocou a fechadura. O nome dele é GeThiShitDone.
### 🏆 O campeão do mês
GeThi fez 76 pontos e subiu ao pódio em 8 das 9 noites. Só ficou fora no dia 9, em quinto. Liderou em bandeiras, 764, em conquistas, 79, e em kills, 1.496. Foram 22 conquistas só no dia 21, a maior marca do ano em uma noite.
Morreu 1.596 vezes no caminho e terminou com K/D de 0,937. É a prova de que dá para ser campeão morrendo mais do que matando, desde que se morra em cima da bandeira. Chegou à última noite com o título já garantido.
### 🥈 Os perseguidores
Cap Bigode venceu 4 noites, o dobro do campeão, e fez 62 pontos em 7 presenças. Até o K/D ficou positivo, 1,069. Faltou aparecer nas outras duas.
Assombroso ficou em terceiro com 60. Venceu duas noites, fez 102 bloqueios e descobriu como é ver o título de longe.
### 💀 O museu das humilhações
Junho foi pródigo: 108 no total. GhostMX fez 24 e Rambroba 22, sendo 10 em GeThiShitDone. O campeão recebeu 22 ao todo, mais do que qualquer outro. Coroa na cabeça, marca de soco na cara.
### 👋 As visitas
Pedro S, Fred e Paulo passaram uma noite cada um. Paulo fez 29 kills em sua única participação no ano. O DEA segue de portas abertas, embora a recepção seja a tiros.
### 🎬 E assim terminou junho
Na Vire, os Americanos venceram 33 partidas e perderam 13, e fecharam o mês com 183 vitórias contra 168. GeThi fechou com a taça. Assombroso anotou o endereço.$resenha$),
('2026-07', $resenha$### O mês em poucas palavras
Julho reuniu 13 jogadores, o maior elenco do ano, em 7 noites, 72 mapas e 322 partidas. Seis pessoas diferentes venceram ao menos uma noite. O título, porém, não teve suspense nenhum.
### 🏆 O campeão do mês
Assombroso foi ao pódio nas 7 noites. Todas. Fez 65 pontos, 15 a mais que o segundo, com K/D de 1,744, o melhor mês dele no ano. Chegou à última noite 19 pontos à frente, podendo jogar de costas.
GeThiShitDone, campeão de junho, foi quem mais sentiu a retomada: 360 kills sofridas e 30 dominações de um homem só.
### 🥈 A tropa
GeThi reagiu vencendo a última noite e ficou em segundo, com 50. Gustavo[Cap CV] fez seu melhor mês em posição, terceiro lugar com 45 pontos, e venceu a noite do dia 26.
GhostMX foi o quarto, com a melhor noite individual do mês: no dia 19 fez 267 kills e 152 bandeiras. Nenhuma noite do ano teve mais bandeiras de um jogador do que essa.
### 👋 O batismo
PE DORMENTE estreou em julho e foi recebido com o carinho tradicional: 14 humilhações em 3 noites, 6 de GeThiShitDone e 6 de GhostMX. Morreu 378 vezes e matou 112. Voltou no mês seguinte, o que diz muito sobre o caráter dele.
### 🎯 Eficiência
Rambroba apareceu uma única vez, no dia 7, e venceu. Aproveitamento de 100% e nenhuma intenção de arriscar a estatística.
### 🎬 E assim terminou julho
Os Americanos fizeram 142 a 117. Começava aqui uma sequência de títulos que só alguém muito teimoso conseguiria interromper. Demoraria cinco meses.$resenha$),
('2026-08', $resenha$### O mês em poucas palavras
Agosto foi o mês mais violento de 2026: 9.300 kills em 9 noites, 97 mapas e 439 partidas. E três jogadores chegaram à última noite com chance de título.
### 🏆 O campeão do mês
Assombroso venceu só a primeira noite e mesmo assim foi campeão, com 72 pontos e 8 pódios em 9. Fez 1.953 kills e 149 bloqueios, os maiores números de um mês no ano. Na noite final, dia 30, foi segundo e repetiu o recorde de 29 bloqueios. Quem precisava passar não passou.
### 🥈 Os que quase chegaram
GeThiShitDone fez o que podia: venceu a última noite e terminou a 3 pontos, com 69. Capturou 760 bandeiras e somou 95 conquistas, recorde mensal do ano.
Cap Bigode venceu 4 das 6 noites que jogou, incluindo três seguidas nos dias 4, 9 e 11, e foi ao pódio nas 6. Chegou ao dia 30 em segundo, a 3 pontos do líder. E não apareceu. Ficou em terceiro com 60 pontos, e a gente fica com a dúvida.
### 🎯 Vitórias avulsas
Ferraz venceu a noite do dia 16 com 237 kills, em um mês de 3 presenças. Gustavo[Cap CV] ganhou a do dia 18, e GhostMX a do dia 25, quando só 4 compareceram.
### 💀 O museu das humilhações
GhostMX voltou à liderança com 24, 7 em Gustavo. GeThiShitDone fez 18 e recebeu 21, e com Assombroso a conta fechou empatada: 5 para cada lado. PE DORMENTE levou 10 em 3 noites. O batismo continuou.
### 🎬 E assim terminou agosto
Os Americanos venceram 192 e os Alemães, 155. Só na Vire foram 49 a 17. Alguém precisa conversar com os Alemães sobre a Vire.$resenha$),
('2026-09', $resenha$### O mês em poucas palavras
Setembro teve 8 noites, 83 mapas e 297 partidas. Americanos e Alemães venceram 107 cada, com 83 empates. O empate só não foi completo porque alguém precisava ser campeão, e foi por um ponto.
### 🏆 O campeão do mês
Na última noite, GeThiShitDone tinha 48 pontos e Assombroso, 47. No dia 29, Rambroba venceu, Assombroso foi segundo com 250 kills e GeThi, terceiro. Final: 56 a 55. Foi o segundo título por um ponto no ano, com os mesmos dois personagens de janeiro e o mesmo desfecho.
Assombroso ainda faltou a uma noite e foi sétimo em outra. GeThi jogou as 8, foi ao pódio em 5 e não venceu nenhuma. Setembro foi cruel com quem bateu ponto.
### 🥈 O dono das noites
Rambroba venceu 4 das 5 noites em que apareceu e somou 49 pontos. Faltou a 3 e ficou a 7 do título. A conta dói, mas é essa.
Cap Bigode, na mesma escola, jogou 4 e venceu 2.
### 🎯 Zé do Bigode em quarto
Foi o melhor mês de Zé do Bigode na tabela: quarto lugar, 40 pontos, vitória no dia 6 e K/D de 1,685. Empatou em pontos com Gustavo[Cap CV] e ficou à frente nas vitórias, 88 a 86. No dia 22, com 10 jogadores, fez 233 kills.
### 💀 O museu das humilhações
Mês comportado, 48 no total, com 17 de Rambroba. GeThiShitDone recebeu 10 e foi dominado por Assombroso 33 vezes, a maior marca mensal de um jogador sobre outro no ano.
### 🎬 E assim terminou setembro
Guerra empatada, título por um ponto e GeThi olhando para a tabela em silêncio. Ele guardaria essa conta até dezembro.$resenha$),
('2026-10', $resenha$### O mês em poucas palavras
Outubro teve 8 noites, 87 mapas, 384 partidas e, pelo segundo mês seguido, um título decidido por um ponto na última noite. Desta vez a vítima foi GhostMX.
### 🏆 O campeão do mês
Assombroso venceu 5 das 8 noites e mesmo assim chegou à última atrás, 57 a 60. A culpa foi do dia 11, quando fez 1 pontinho em uma sala com 10 jogadores. No dia 27 venceu e fechou em 68.
O melhor momento foi o dia 13: 278 kills, 128 mortes e K/D de 2,17. Sim, 278 de novo.
### 🥈 O melhor mês de GhostMX
GhostMX fez 67 pontos, 7 pódios em 8 noites, 2 vitórias e 720 bandeiras, mais do que todo mundo. Precisava de um segundo lugar na última noite para ser campeão. Rambroba ficou com o segundo e GhostMX foi terceiro. Dois pontinhos de diferença entre uma posição e outra, e o troféu foi embora.
Foram 585 kills de M1 Carbine no mês. A arma fez a parte dela.
### 💀 O museu das humilhações
Rambroba liderou com 29, sendo 10 em GeThiShitDone, 6 em Zé do Bigode e 5 em Assombroso. Somando com o estrago do dia 27, ele distribuiu dor de todos os jeitos possíveis. GeThi recebeu 26 ao todo.
### 👋 A visita mais discreta do ano
Jorge O'Conner entrou no dia 18, jogou 2 partidas, morreu 3 vezes, não matou ninguém e saiu com 2 pontos no ranking. Melhor custo-benefício da temporada.
### 🎬 E assim terminou outubro
Rambroba foi terceiro com 47 pontos e GeThiShitDone, quarto com 42. Assombroso chegou ao quarto título seguido e já dava para ouvir a palavra penta.$resenha$),
('2026-11', $resenha$### O mês em poucas palavras
Novembro foi o mês mais vazio do ano: 5 noites, 54 mapas, 262 partidas e 7 jogadores. Entre os dias 10 e 29, ninguém jogou. Quem apareceu encontrou Assombroso de mau humor.
### 🏆 O campeão do mês, e o penta
Assombroso perdeu a primeira noite, foi terceiro, e venceu as quatro seguintes. Fez 51 dos 55 pontos possíveis e confirmou o quinto título consecutivo, de julho a novembro. Penta.
O K/D foi de 1,656, e no dia 3 ele fez 278 kills pela terceira vez no ano. A essa altura já parece combinado.
### 🥈 O pelotão
GeThiShitDone venceu a abertura e ficou em segundo com 37 pontos, 14 atrás. El_Chapo foi terceiro com 31 e protagonizou o mês nas bandeiras: 145 no dia 1º e 152 no dia 29, igualando o recorde do ano em uma noite. Recebeu em troca 22 dominações do campeão.
### 💀 O museu das humilhações
Aqui mora a justiça. Assombroso foi quem mais humilhou, 19, empatado com Rambroba. E foi quem mais apanhou, 20. Gustavo[Cap CV] sozinho acertou 8 nele, a dupla mais repetida do mês. O penta veio com hematomas.
### 🎬 E assim terminou novembro
Os Alemães venceram 110 partidas e os Americanos, 102. Ferraz veio uma noite. Cap Bigode e Zé do Bigode não apareceram, e o mês ficou sem nenhum bigode em campo. Todo mundo foi para dezembro com a mesma pergunta: quem impede o hexa?$resenha$),
('2026-12', $resenha$### O mês em poucas palavras
Dezembro teve 8 noites, 89 mapas, 386 partidas e 8.357 kills para responder à pergunta de novembro. A resposta é GeThiShitDone, por um ponto: 68 a 67. O hexa morreu na última noite do ano.
### 🏆 O campeão do mês
GeThi venceu as duas primeiras noites, fez 7 pódios em 8 e jogou todas. Liderou em bandeiras, com 657. No dia 1º fez 22 conquistas, repetindo o recorde do ano, que já era dele.
Chegou ao dia 29 com 61 pontos contra 56. Assombroso venceu a noite, como precisava. GeThi foi terceiro. Se fosse quarto, perderia o título por um ponto. Depois de janeiro e setembro, ele finalmente ficou do lado certo da conta.
### 🥈 A arrancada que não bastou
Assombroso venceu as quatro últimas noites, nos dias 20, 22, 27 e 29. O problema foi o dia 8: ele não jogou, e GeThi fez 9 pontos. Cinco títulos seguidos, quatro vitórias seguidas, e a coroa escapou numa noite em que ele nem estava lá.
### 🎯 O melhor atirador do mês
Zé do Bigode foi quem mais matou, 1.349, com K/D de 2,066, o melhor mês de qualquer jogador no ano. No dia 22 fez 266 kills. Dominou Rambroba 24 vezes, GeThiShitDone 20 e Assombroso 17. Terminou em quinto, claro.
### 💀 O museu das humilhações
Como não se ganha tudo, Zé do Bigode também foi quem mais levou soco, pá e faca: 17. GhostMX fez 23 e Rambroba, 19, com 9 em GeThi.
### 🎬 E assim terminou dezembro
El_Chapo foi terceiro com 35 pontos. Cap Bigode jogou 3 noites e foi ao pódio nas 3, porque há tradições que se respeitam. Os Alemães venceram 156 a 141. E GeThiShitDone foi dormir campeão, com um ponto de vantagem e o ano inteiro de razão.$resenha$),
('2026', $resenha$### O ano em poucas palavras
Foram 92 noites, 978 mapas, 4.238 partidas, 15 jogadores e 86.551 kills. Também 42.539 bandeiras, 919 team kills e 926 humilhações a soco, pá e faca. Os Americanos venceram 1.742 partidas e os Alemães, 1.610. O DEA joga junto desde 2006, e em 2026 continuou sem o menor sinal de maturidade.
### 🏆 O campeão do ano
Assombroso terminou com 740 pontos, 146 à frente do segundo. Foram 9 títulos mensais, 29 noites vencidas e 72 pódios em 90 presenças. Liderou em kills, 16.543, e em bloqueios, 1.249, e fechou todos os meses do ano na ponta da classificação geral.
Três dos 9 títulos vieram por um ponto, em janeiro, setembro e outubro. O décimo não veio, em dezembro, também por um ponto. O destino tem senso de humor e sabe contar.
### 🥈 O vice que furou o bloqueio
GeThiShitDone fez 594 pontos em 88 noites e foi campeão de junho e de dezembro. Capturou 6.871 bandeiras, mais do que qualquer um. Morreu 15.884 vezes, também mais do que qualquer um, e as duas coisas têm relação.
Foi o alvo favorito da casa: 3.575 mortes e 271 dominações só para Assombroso, além de 213 humilhações recebidas. Mesmo assim, foi ele quem acabou com a sequência de três títulos de Assombroso em junho e com o sonho do hexa em dezembro. Teimosia também é talento.
### 🥉 O terceiro lugar por três pontos
Rambroba fez 394 pontos e El_Chapo, 391. Rambroba foi campeão de fevereiro, com quatro vitórias seguidas, e venceu 11 noites no ano. El_Chapo venceu 10, capturou 5.425 bandeiras e fez a maior pontuação de uma noite, em 9 de abril. Bateu na trave em abril e em maio e, agora, no ano.
### 🧔 O fenômeno Cap Bigode
Cap Bigode jogou 46 noites, metade do ano, e venceu 18. Só Assombroso venceu mais. Foram 36 pódios e média de 8,1 pontos por noite, quase igual aos 8,2 do campeão. Ficou em quinto por falta de presença. O bigode comparece pouco, mas quando comparece resolve.
### 🎯 Os que fizeram a guerra
Gustavo[Cap CV] foi sexto, com 367 pontos, 5.213 bandeiras e 4 noites vencidas. Morreu 244 vezes em uma única noite de janeiro e voltou quatro dias depois. Isso é compromisso.
GhostMX foi sétimo e perdeu o título de outubro por uma posição na última noite do mês.
Zé do Bigode foi oitavo com o melhor K/D entre todos, 1,634, e 2,066 em dezembro. Se o ranking fosse medido em trauma causado, estaríamos falando de outro campeão.
Ferraz jogou 38 noites, venceu 3 e terminou com K/D de 1,130. PE DORMENTE, phbspeixoto, Pedro S, Fred, Jorge O'Conner e Paulo completaram a lista de quem teve coragem de entrar.
### 💀 O museu das humilhações
O curador do ano é GhostMX, com 234. Rambroba fez 170, 56 delas em GeThiShitDone, a dupla mais repetida de 2026. O soco respondeu por 701 das 926, a pá por 118 e a faca por 107. É um jogo de tiro, em teoria.
### 📌 Para a parede
Maior número de kills em uma noite: 278, de Assombroso, em 8 de março, 13 de outubro e 3 de novembro. Mais bandeiras em uma noite: 152, de GhostMX em 19 de julho e de El_Chapo em 29 de novembro. A arma do ano foi a Thompson, com 26.134 kills.
### 🎬 E assim terminou 2026
Quatro meses decididos por um ponto, um penta, um hexa que não saiu e um grupo de amigos que, vinte anos depois, ainda marca hora para se xingar com carinho. Em 2027 a contagem volta a zero. As mágoas, não.$resenha$)
ON CONFLICT (period_key) DO UPDATE SET recap = EXCLUDED.recap;
