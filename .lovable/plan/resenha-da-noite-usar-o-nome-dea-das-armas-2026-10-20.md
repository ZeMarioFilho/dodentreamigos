# Resenha da Noite: usar o "Nome DEA" das armas

## O que muda
Quando a resenha for gerada, as humilhações corpo a corpo vão citar a arma pelo nome amigável cadastrado em Armas (campo "Nome DEA", ex.: "Soquinho") em vez do nome técnico do log (ex.: "punch").

- Se a arma não tiver cadastro, ou estiver inativa, continua aparecendo o nome original do log (mesma regra já usada no resto do site).
- Resenhas já geradas não mudam; o novo nome vale para as próximas gerações/regenerações.
- Nada muda nas estatísticas, eventos, parser ou cadastros.

## Detalhes técnicos
- `src/lib/admin/recaps.functions.ts` (`collectRecapFacts`): após buscar os eventos melee, ler `weapons` (`dod_name, dea_name, is_active`), montar mapa por `dod_name` normalizado (trim + minúsculas) e usar `dea_name` ao preencher `weapon` das humilhações; fallback para o valor técnico.
- Extrair a resolução para uma função pura (ex.: `resolveWeaponName`) em `src/lib/dea/recap.ts` e adicionar teste em `recap.test.ts`: "punch" com cadastro ativo "Soquinho" vira "Soquinho"; sem cadastro ou inativa mantém "punch".
