# Refinamento Final da Home - Sprint 1

Realizar correções textuais e de conteúdo na Home para alinhar com a história real do grupo DEA, removendo termos incorretos (clã, 2005, coordenadas) e padronizando a marca.

## Alterações Sugeridas

### 1. Identidade e Marca
- **Arquivo:** `src/routes/index.tsx`, `src/components/layout/Navbar.tsx`, `src/components/layout/Footer.tsx`, `src/routes/historia/index.tsx`, `src/routes/hall-da-historia/index.tsx`.
- Padronizar "DEA — DOD Entre Amigos".
- Substituir "Established 2005" por "DESDE 2006".
- Remover todas as referências ao ano 2005.
- Remover termos como "Clan", "Clã", "DOD DEA Entre Amigos".

### 2. Seção Hero (Home)
- **Arquivo:** `src/routes/index.tsx`
- Corrigir o título principal para "DEA" grande com "DOD ENTRE AMIGOS" abaixo.
- Atualizar o elemento decorativo lateral para remover coordenadas e usar apenas os nomes das cidades/países.
- Garantir que o texto de introdução use o novo tom amigável.

### 3. Conexão Global
- **Arquivo:** `src/routes/index.tsx`
- Alterar título da seção para "AMIGOS ESPALHADOS PELO MUNDO".
- Substituir o texto sobre "campo de batalha virtual" por "amizade que continuamos cultivando juntos".
- Listar exatamente as cidades: Recife, Olinda, Paulista, João Pessoa (Brasil); Montreal, Toronto (Canadá); Orlando, Buffalo (EUA); Dublin (Irlanda).
- Remover menções a latitude/longitude.

### 4. Seção "O QUE NOS UNE"
- **Arquivo:** `src/routes/index.tsx`
- Substituir "Mais que um Clã" (ou "Mais que um Grupo") por "O QUE NOS UNE".
- Atualizar o texto para refletir que a amizade mantém o grupo vivo, mencionando antigos colegas, familiares e convidados.

### 5. Limpeza de Dados e Status
- **Arquivo:** `src/components/layout/Footer.tsx`, `src/routes/index.tsx`
- Remover "Server Status: Online" e qualquer referência a status de servidor ou estatísticas fictícias remanescentes.
- Verificar e remover termos como "Intelligence Briefing" ou "Personnel" se ainda existirem.

### 6. Idioma e Frases
- **Arquivo:** `src/routes/index.tsx`
- Remover "FRIENDSHIP ACROSS BORDERS".
- Garantir o uso das frases: "Uma amizade que atravessou fronteiras", "Amigos no jogo. Amigos na vida", "Não é apenas sobre o jogo. É sobre continuar juntos".

## Detalhes Técnicos
- Utilizar `line_replace` para as edições pontuais.
- Manter a estética visual (cores, tipografia, layout) intacta.
- Realizar uma busca global final para garantir que nenhum termo proibido (2005, Clan, LAT/LONG) permaneça.
