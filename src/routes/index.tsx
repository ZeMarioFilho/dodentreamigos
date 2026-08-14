import { createFileRoute } from "@tanstack/react-router";

// No head() here: the home route inherits title/description/og/twitter from
// __root.tsx, and ships no og:image so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  component: Index,
});

// IMPORTANT: Replace this placeholder. See ./README.md for routing conventions.
function Index() {
  return (
    <div className="flex min-h-screen items-center justify-center p-8 bg-zinc-950 text-zinc-100">
      <pre className="whitespace-pre-wrap text-sm leading-relaxed max-w-4xl">
        Execute esta instrucao no projeto: Vamos iniciar o desenvolvimento do projeto "DEA — DOD Entre Amigos".

IMPORTANTE:
Esta é a SPRINT 1 do projeto.

Nesta sprint queremos construir a identidade, estrutura, navegação e experiência visual do site.

NÃO devemos implementar ainda a lógica definitiva das estatísticas, importação dos logs ou regras de pontuação. Essas regras serão definidas posteriormente após uma análise completa dos logs reais do servidor.

==================================================
1. SOBRE O PROJETO
==================================================

O DEA significa:

DOD Entre Amigos

É um grupo privado de amigos que joga Day of Defeat regularmente.

A história do grupo começou aproximadamente entre 2005 e 2007, quando alguns integrantes trabalhavam juntos em uma empresa de plano de saúde.

Na época, o grupo já jogava Need for Speed durante o horário de almoço. Um dos integrantes apresentou o Day of Defeat aos demais e o jogo passou a fazer parte da rotina do grupo.

Com o passar dos anos, cada integrante seguiu seu próprio caminho, mudando de empresas, cidades e países.

Durante a pandemia de 2020, antigos colegas retomaram o contato. A partir desse reencontro surgiu a ideia de voltar a jogar Day of Defeat online.

Desde 2020 o grupo mantém essa atividade regularmente.

Hoje existe um servidor privado do grupo, acessível apenas a integrantes e convidados.

Os participantes estão espalhados por diferentes lugares, incluindo Brasil, Canadá, Estados Unidos e Irlanda.

Alguns são antigos colegas de trabalho; outros são amigos, familiares, sobrinhos e convidados.

O jogo é apenas o elemento que mantém o grupo reunido.

A essência do projeto é:

UMA AMIZADE QUE ATRAVESSOU FRONTEIRAS.

O site deve transmitir que não somos simplesmente um clã competitivo ou uma comunidade genérica de jogadores.

Somos um grupo de amigos que continua jogando junto mesmo estando fisicamente distante.

==================================================
2. NOME E MARCA
==================================================

Nome principal:

DEA

Nome completo:

DOD ENTRE AMIGOS

A sigla DEA deve ser utilizada como marca principal.

A identidade visual definida possui os seguintes conceitos:

- Day of Defeat
- Segunda Guerra Mundial
- Nostalgia dos jogos de PC
- Amizade
- História
- Distância
- Conexão

IMPORTANTE:

A sigla DEA não deve ser associada visualmente à Drug Enforcement Administration.

Não utilizar elementos policiais, narcóticos, drogas, distintivos policiais ou estética de agência governamental americana.

A estética militar deve estar relacionada ao universo histórico do Day of Defeat e à Segunda Guerra Mundial.

==================================================
3. IDENTIDADE VISUAL
==================================================

Utilizar a identidade visual da DEA fornecida pelo usuário como referência principal.

A logo principal possui:

- DEA em destaque
- composição inspirada em uma insígnia militar
- elementos visuais Allies e Axis
- estrela Allied
- cruz associada ao Axis
- dog tags
- elementos militares
- textura vintage
- verde oliva
- vermelho queimado
- khaki/areia
- carvão
- off-white

A marca deve funcionar como uma identidade militar vintage reinterpretada de forma contemporânea.

Paleta principal:

Verde Oliva Escuro:
#3F4636

Verde Militar:
#59634A

Khaki / Areia:
#C5B89A

Off-white Envelhecido:
#E7E1D2

Carvão:
#1C1D1A

Vermelho Queimado:
#8B2D27

Utilizar o vermelho apenas como cor de destaque.

A identidade não deve ser excessivamente colorida.

==================================================
4. PERSONALIDADE DO SITE
==================================================

O site deve transmitir:

- amizade
- nostalgia
- história
- diversão
- competição saudável
- pertencimento
- autenticidade
- tecnologia
- espírito gamer

Evitar:

- aparência de e-sports profissional
- excesso de agressividade
- visual infantil
- visual cyberpunk
- excesso de neon
- estética policial
- excesso de camuflagem
- aparência de site militar institucional

A estética deve ser:

MILITAR + NOSTALGIA + AMIZADE + TECNOLOGIA

==================================================
5. EXPERIÊNCIA DA HOME
==================================================

A Home deve ser emocional e apresentar a história antes das estatísticas.

Hero principal:

DEA
DOD ENTRE AMIGOS

Mensagem principal:

"Uma amizade que atravessou fronteiras."

Mensagem secundária:

"Um jogo que começou no intervalo do almoço e continua reunindo amigos, mapa após mapa."

Criar uma experiência visual forte, com a identidade DEA em destaque.

Não transformar a Home em um simples dashboard.

A primeira impressão deve comunicar que existe uma história por trás do grupo.

==================================================
6. SEÇÃO NOSSA HISTÓRIA
==================================================

Criar uma seção/página chamada:

"Nossa História"

Apresentar a história do grupo em formato de timeline.

Momentos principais:

2005–2007
"O começo"

Colegas de trabalho descobrem o Day of Defeat e começam a jogar durante o horário de almoço.

Depois:
"Cada um seguiu seu caminho"

Os integrantes deixam de trabalhar juntos e seguem diferentes caminhos profissionais e pessoais.

2020
"O reencontro"

Durante a pandemia, antigos colegas retomam o contato e decidem voltar a jogar online.

2020 → Hoje
"A história continua"

O grupo passa a jogar regularmente em um servidor privado, mantendo a amizade mesmo à distância.

Hoje
"Amigos espalhados pelo mundo"

Integrantes vivem no Brasil, Canadá, Estados Unidos e Irlanda, mas continuam se encontrando regularmente para jogar.

Quando amigos que vivem fora retornam ao Brasil, o grupo também procura se reunir presencialmente.

Mensagem de encerramento:

"Não é apenas sobre o jogo.
É sobre continuar juntos."

==================================================
7. ESTRUTURA PRINCIPAL DO SITE
==================================================

Criar inicialmente a seguinte navegação:

HOME

NOSSA HISTÓRIA

ESTATÍSTICAS

  ├── Visão Geral
  ├── Jogadores
  ├── Mapas
  ├── Partidas
  ├── Armas
  ├── Duplas
  └── Trios

RANKINGS

  ├── Geral
  ├── Jogadores
  ├── Mapas
  ├── Duplas
  └── Trios

HALL DA HISTÓRIA

==================================================
8. DASHBOARD / VISÃO GERAL
==================================================

Criar a estrutura visual da futura página de estatísticas.

Por enquanto os números podem ser dados demonstrativos claramente identificados como dados de demonstração.

NÃO inventar números como se fossem dados reais do grupo.

Criar cards preparados para receber futuramente:

- Noites jogadas
- Mapas jogados
- Rounds
- Jogadores
- Kills
- Mortes
- K/D
- Bandeiras
- Vitórias
- Empates

Também criar espaço para gráficos futuros.

==================================================
9. PÁGINA DE JOGADORES
==================================================

Criar uma página preparada para listar os jogadores.

Cada jogador deverá futuramente possuir:

- nome
- avatar
- SteamID
- mapas jogados
- vitórias
- derrotas
- empates
- K/D
- kills
- mortes
- bandeiras
- bloqueios
- dominações
- revanches
- histórico

Nesta sprint criar apenas a estrutura visual.

Não implementar ainda o modelo estatístico definitivo.

==================================================
10. PÁGINA DE MAPAS
==================================================

Criar estrutura para futuramente apresentar:

- mapas mais jogados
- mapas com mais vitórias
- mapas com melhor aproveitamento
- rounds por mapa
- estatísticas por jogador
- histórico do mapa

IMPORTANTE:

Distinguir visualmente no futuro:

VITÓRIA DE ROUND
de
VITÓRIA DE MAPA/PARTIDA.

A regra definitiva será implementada somente após a análise dos logs.

==================================================
11. PÁGINA DE PARTIDAS
==================================================

Criar estrutura para listar as partidas/mapas.

Uma partida representa um mapa com aproximadamente 15 minutos de duração.

Futuramente teremos:

- data
- horário
- mapa
- jogadores
- equipes
- rounds
- resultado
- placar
- eventos

Também deverá ser possível acessar o detalhe de uma partida.

Nesta sprint criar somente a experiência visual.

==================================================
12. RANKINGS
==================================================

Criar estrutura visual para rankings futuros.

Exemplos:

- Mais kills
- Melhor K/D
- Mais vitórias
- Mais bandeiras
- Mais bloqueios
- Mais dominações
- Mais revanches
- Melhor aproveitamento
- Melhor mapa
- Melhor dupla
- Melhor trio

Não criar regras definitivas de cálculo nesta sprint.

==================================================
13. HALL DA HISTÓRIA
==================================================

Criar uma área especial para recordes e momentos históricos do grupo.

Exemplos de categorias futuras:

- Maior número de vitórias
- Maior número de kills
- Melhor K/D
- Mais bandeiras
- Maior sequência de vitórias
- Dupla mais vitoriosa
- Trio mais vitorioso
- Melhor jogador de determinado mapa

Também reservar espaço para recordes curiosos e divertidos do grupo.

O tom deve ser descontraído e amigável.

==================================================
14. DESIGN RESPONSIVO
==================================================

O site deve funcionar muito bem em:

- desktop
- notebook
- tablet
- celular

No desktop, aproveitar bem o espaço horizontal para dashboards e tabelas.

No celular, reorganizar os componentes de forma natural.

Não simplesmente reduzir o dashboard de desktop.

==================================================
15. COMPONENTES REUTILIZÁVEIS
==================================================

Criar componentes reutilizáveis para:

- Header
- Menu
- Footer
- Cards
- Cards estatísticos
- Tabelas
- Rankings
- Badges
- Tags
- Timeline
- Player Card
- Map Card
- Match Card
- Section Header
- Modal/Drawer de detalhes

==================================================
16. DIREÇÃO VISUAL
==================================================

Criar uma interface premium, elegante e contemporânea.

A estética militar deve aparecer principalmente através de:

- paleta
- textura
- tipografia
- divisores
- badges
- elementos de identificação
- mapas
- pequenos detalhes gráficos

Não aplicar textura pesada em todos os elementos.

O conteúdo deve continuar extremamente legível.

Usar fundos escuros predominantemente.

Criar contraste com khaki, off-white e vermelho queimado.

Utilizar a logo DEA de forma estratégica.

==================================================
17. MICRODETALHES
==================================================

Adicionar detalhes que remetam ao universo do projeto sem exagerar:

- pequenos números de identificação
- linhas de coordenadas
- grids discretos
- marcadores
- badges
- pequenas referências a mapas
- divisores inspirados em documentos militares
- efeitos sutis de desgaste

Esses elementos devem ser decorativos e não prejudicar a usabilidade.

==================================================
18. IMPORTANTE SOBRE DADOS
==================================================

Nesta Sprint 1:

NÃO implementar:

- importação de logs
- processamento dos logs
- cálculo definitivo de vitórias
- cálculo de derrotas
- cálculo de empates
- cálculo de duplas
- cálculo de trios
- regras de peso 2x
- modelo definitivo de pontuação

Essas regras serão definidas em uma sprint posterior após analisarmos os 22 logs de uma noite completa.

A arquitetura deve, entretanto, ser preparada para receber esses dados futuramente.

==================================================
19. RESULTADO ESPERADO
==================================================

Ao final desta sprint quero ter um site visualmente convincente que já pareça ser o verdadeiro site do DEA — DOD Entre Amigos.

Mesmo sem os dados reais, o usuário deve conseguir navegar pela experiência e compreender:

- quem somos
- nossa história
- o que é o DEA
- que jogamos Day of Defeat
- que existe uma comunidade de amigos por trás do jogo
- que o site futuramente armazenará nossa história estatística.

Priorizar qualidade visual, identidade e experiência.

Não criar uma aplicação genérica de estatísticas.

O site precisa ter personalidade própria.

==================================================
20. FRASES DA MARCA
==================================================

Utilizar com moderação algumas das frases:

"Uma amizade que atravessou fronteiras."

"Mais que um jogo. Uma amizade que continua."

"Amigos no jogo. Amigos na vida."

"Mais um mapa. Mais uma história."

"Desde o intervalo do almoço."

A frase principal da Home deve ser:

"Uma amizade que atravessou fronteiras."

==================================================

Antes de implementar qualquer funcionalidade não especificada, preserve a estrutura conceitual acima.

O resultado deve parecer uma marca real e uma comunidade real, não um template genérico de gaming.
      </pre>
    </div>
  );
}

