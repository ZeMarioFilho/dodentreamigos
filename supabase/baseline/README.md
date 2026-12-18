# Esquema de base do banco DEA

`20261218_esquema_base.sql` é o esquema completo do schema `public` do banco de produção, gerado em 18/12/2026. Ele inclui tipos, as 30 tabelas, restrições, índices, as 23 funções, RLS e políticas, gatilhos, permissões e os buckets do Storage.

Por que existe: várias tabelas centrais (players, maps, game_sessions, rounds, round_events, user_roles…) e a função `has_role` nunca tiveram `CREATE` em `supabase/migrations/`. Sem este arquivo, um banco novo não pode ser recriado só a partir do repositório.

**Não é uma migration.** Não rode no banco de produção, que já tem tudo isto. A pasta fica fora de `supabase/migrations/` de propósito.

## Como foi conferido
Ele foi aplicado num PostgreSQL vazio, com os substitutos mínimos do Supabase de `supabase_stubs_teste_local.sql`. Depois, as impressões digitais (md5) foram comparadas com as de produção, e as três bateram:
- colunas, restrições, políticas, gatilhos e permissões: 1.114 itens;
- as 23 funções: corpo, `SECURITY DEFINER` e `search_path`;
- os 90 índices.

## Uso
- **Projeto Supabase novo:** rode `20261218_esquema_base.sql` no SQL Editor e, depois, as migrations com data posterior a 18/12/2026.
- **PostgreSQL local:** rode primeiro `supabase_stubs_teste_local.sql`. No PostgreSQL 16, tire o privilégio `MAINTAIN` dos `GRANT`, porque ele só existe a partir do 17.

Ao mudar o esquema, continue criando migrations normalmente. Este arquivo é a fotografia de 18/12/2026.
