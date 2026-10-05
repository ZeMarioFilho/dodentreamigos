# Importação em Lote

Nova página administrativa `/admin/importacao-lote` que organiza vários logs em pares A+B e envia cada par, um de cada vez, para o importador que já existe. A importação manual atual não muda.

## O que o administrador verá

1. **Menu OPERAÇÃO:** Painel, Importação, **Importação em Lote**, Rebuild, Reprocessamento.
2. **Cabeçalho e "Sobre esta tela"** com os textos do documento, no mesmo visual das outras páginas admin.
3. **Dois botões de seleção:** "Selecionar pasta" e "Selecionar arquivos" (vários de uma vez). Se o navegador não aceitar escolher uma pasta, o segundo botão resolve.
4. **Pré-validação** (antes de liberar a importação):
   - aceita só nomes `l<número>.log`; os outros são ignorados, com o aviso "X arquivos foram ignorados por não seguirem o padrão esperado";
   - ordena pelo número, não pela ordem em que foram escolhidos;
   - bloqueia se houver número duplicado ("Arquivo duplicado"), número faltando ("Esperado: l1004167.log / Encontrado: l1004168.log"), quantidade ímpar, um só arquivo ou nenhum arquivo.
5. **Prévia "Pares identificados":** "22 arquivos encontrados / 11 pares identificados" e a tabela # | Arquivo A | Arquivo B | Situação ("Pronto" ou "Já importado"). No celular a tabela vira cards.
6. **Botão "Importar N pares novos"**, liberado só quando a validação passa e existe pelo menos um par novo. Os pares já importados são pulados sozinhos, sem precisar tirá-los da seleção.
7. **Progresso:** "Par 4 de 11", barra, par atual (A + B) e status "Importando...".
8. **Histórico na tela:** "Par 01 — Importado / Par 02 — Já importado / Par 05 — Erro: <mensagem>". Fica visível até o fim.
9. **Resumo final:** pares processados, importados, já existentes, com erro, e qual par falhou.

## Regras de segurança e dados

- Cada par usa **exatamente o mesmo importador** da tela manual. Não há parser novo, regra nova nem segundo sistema de importação.
- Os pares vão **um por vez**: o próximo só começa quando o anterior termina.
- **Sem duplicidade:** o importador atual já reconhece arquivos repetidos pela impressão digital do conteúdo. A prévia usa essa mesma informação, só para leitura.
- **Erro em um par:** os pares anteriores continuam salvos. Cada par é resolvido de forma independente (o arquivo A define a sessão do mapa e o B entra nela), então o lote continua no próximo par e o erro fica registrado. Não existe "desfazer tudo", e não vou criar um.
- A permissão de administrador é conferida no servidor, igual à importação atual.
- Parser, normalização, reconstrução, snapshots, consolidação, fechamento, regras estatísticas e dados históricos não mudam.

## Ponto de atenção

Hoje, quando um par traz arquivo novo, o importador atual já reconstrói sozinho as partidas daquele mapa. Isso faz parte do processo existente e vai continuar acontecendo em cada par. A Importação em Lote não roda nenhum Rebuild geral, nem Reprocessamento, nem Consolidação por conta própria.

## Detalhes técnicos

- `src/lib/dea/batch.ts` (novo, funções puras): `analyzeBatch(fileNames)` → arquivos válidos, ignorados, ordenados, duplicados, lacunas, aviso de quantidade ímpar/vazia/um só, e pares; `summarizeBatch(results)`.
- `src/lib/dea/batch.test.ts`: os 14 casos do documento (o 12, erro, cobre a montagem do resumo e do histórico a partir de resultados simulados).
- `src/lib/dea/importer.functions.ts`: só um acréscimo, a função somente leitura `checkImportedHashes({ hashes })` (`requireSupabaseAuth` + `assertAdmin`), que consulta `source_files.file_hash`. `importLogPair` não muda.
- Hash SHA-256 e leitura do arquivo feitos no navegador, do mesmo jeito que em `import.tsx`; os dois passam a sair de um pequeno helper compartilhado só se isso não mudar o comportamento da tela manual. Senão, a lógica é copiada na página nova.
- `src/routes/_authenticated/admin/importacao-lote.tsx` (nova): `<input webkitdirectory multiple>` e `<input multiple accept=".log">`; laço `for…await` chamando `importLogPair` por par; status `duplicate` vira "Já importado", `success` vira "Importado", `partial`/`error` viram "Erro".
- `AdminLayout.tsx`: novo item e tipo de rota.
- Validação: testes, typecheck, build, abrir a página no navegador (computador e celular) e confirmar que `/admin/import` continua igual.
