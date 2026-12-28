<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Central de Melhorias
- improvement_* tables are written only by admin-checked server functions via the service role; code numbers, lifecycle dates and history come from DB triggers. Why: authorship and audit trail must never depend on browser input.
- Attachments live in the private improvement-attachments bucket with no storage.objects policies; access is via server-issued signed URLs only. Why: deny-by-default for non-admins.
- Rankings: seções e lista vêm de RANKINGS/RANKING_SECTIONS em src/lib/dea/rankings.rules.ts; novos rankings entram ali sem mexer no menu. Por quê: uma única fonte para ordem, seção e formato.

- Public podium presentation stays in the shared Podium component; pages supply official ordered rows and period labels. Why: visual updates must not change ranking calculations or data sources.
- Podium metallic gradients derive their tokens on each contender, and SVG finishes use unique IDs. Why: inherited variables must resolve to each placement's metal without cross-podium collisions.
- Podium soldier images remain uncropped in a lower stacking layer beneath opaque player cards. Why: the card, not an image crop, hides the lower body.
- Daily snapshot publication uses a single database transaction with source revision checks; closed-night guards apply in the database even to service-role writes. Why: partial publication and silent historical mutation must be impossible.
- Daily consolidation diagnostics are persisted by the replacement RPC in the same transaction, with source revision checks on read; reviewed SQL stays in supabase/pending until an authorized install, which runs it byte-identical (hash-checked) as postgres. Why: completeness must survive reloads without stale claims or accidental deployment of unreviewed SQL.
- Daily SQL review tests may execute extracted SELECTs against registered in-memory artificial relations, never DDL or RPCs; PostgreSQL parsers validate syntax separately. Why: query parity evidence must not imply migration or transactional PostgreSQL certification.
- Authorized daily PostgreSQL homologation uses a fresh temporary socket-only cluster, explicit synthetic prerequisites and unchanged versioned SQL; always destroy it on exit. Why: local transactional evidence must never connect to or imply parity with production.
- Daily SQL variants run the same hash-pinned regression via DEA_SQL_VARIANT/DEA_LOCAL_OWNER; v3.1 adds detect-only owner/MAINTAIN/membership/function postconditions and never repairs grants. Why: added safety must be proven without changing v3 behaviour.
- Daily local evidence runners persist each result and return nonzero on failures or incomplete infrastructure; concurrency requires observed PostgreSQL blocking edges. Why: timing and a zero exit must never falsely certify tests.
- Snapshot player reads use unique-ID cursor pagination through an empty terminal page and fail on errors or nonprogress. Why: API row caps must not truncate the identity index silently.
- Public month/year reads aggregate existing daily snapshots directly; abandoned monthly code/tests are preserved only as an inert archive. Why: restoring the pre-closure behavior must not change daily processing, security, or existing data.
- Public period rankings (Mês/Ano/Rankings/Visão Geral) are produced only on the server via src/lib/dea/period.functions.ts using the publishable client; the browser never re-sorts the official classification and uses each row's server-side position. Why: one runtime owns order and positions.
- The official Mês/Ano order lives once in compareOfficialRanking/rankOfficial (src/lib/dea/period.rules.ts): Pontos, Vitórias + Vitórias Bônus, Bandeiras + Bloqueios, Matou, K/D, compared criterion by criterion (no weighted score); players equal on all five share the position, and the nickname never decides a position. Why: a weighted sum let summed victories outweigh Pontos.
- Shared-position IDs (absoluteTiePlayerIds) are computed server-side in fetchPeriodData/fetchDynamicPeriodData; the browser never derives ties. Why: tie identity must come from the single server comparator.
- Admin daily mutations (consolidação, rebuild, reprocessamento, fechamento/reabertura) call invalidatePublicPeriodQueries. Why: public rankings must never serve stale daily data.
- Internal bonuses, imported source files, unrecognized events and conqueror source rows are read through administrator-only access; public views use consolidated statistics. Why: raw import metadata must not be exposed to visitors.
- Public source reads are snapshot-scoped with column-level grants; event reads expose only melee kills with weapon-only metadata, while admin server reads retain full access. Why: rankings and match details must not expose unprocessed history, chat or raw logs.
- Consolidation screen status comes from src/lib/dea/snapshots.status.ts: without the diagnostics table it shows "consolidated, no diagnostics" or "pending", and "complete" only from a current persisted diagnostic. Why: snapshot existence is never proof of verification.
- Administrative server notices that must leave no trace are dropped in parseLogLine (returns null) by exact-content match, never downstream. Why: one discard point keeps the reconstruction engine and counters unaware of them.
- Log import treats each A+B pair as one match: a new pair always gets a new map_session (same map twice in a night stays two matches); a pair is reused only when its own files are already registered (pickPairMapSession). If either file fails, rollbackPair removes everything the pair wrote. Why: a night must never hold half a pair or merge two matches.
- The public Confronto page (/estatisticas/confronto) reads only public.dea_confronto, a SECURITY DEFINER function that returns aggregates for two players over consolidated rounds (rounds with round_player_stats); it never returns raw events, chat or log lines. Why: head-to-head kills need all Kill events, which visitors cannot read directly.
- The public player sheet (/estatisticas/jogadores/$id) and the list cards read only public.dea_jogador and public.dea_jogadores_resumo, SECURITY DEFINER functions that return per-player aggregates over consolidated nights/rounds; they never return raw events, chat or log lines. Why: weapon, partner and rival stats need all Kill events and round rows, which visitors cannot read directly.
- The public Conquistas page (/conquistas) reads only public.dea_conquistas, a SECURITY DEFINER function that returns per-player achievement metrics (counts, records, completed-month/year titles) over consolidated nights/rounds; it never returns raw events, chat or log lines. Levels, cards and ranks are computed in src/lib/dea/conquistas.rules.ts. Why: weapon, domination and life-streak metrics need all Kill events, which visitors cannot read directly.
- The public Duplas page (/estatisticas/duplas) reads only public.dea_duplas, a SECURITY DEFINER function that returns per-pair aggregates (same team, same round) over consolidated rounds; it never returns raw events, chat or log lines. Order and minimum sample live once in src/lib/dea/duplas.rules.ts. Why: same-weapon stats need all Kill events, which visitors cannot read directly, and every duo ranking must follow one rule.
- The Consolidação list (loadSnapshotSessions) reads every night in two fixed queries with embedded rows, never one query per night. Why: per-night reads grew to about 890 sequential round trips and froze the screen.
- A player who went to spectator or disconnected mid-round is a recorded exit, not missing data: leftRoundEarly (src/lib/dea/snapshots.ts) and public.dea_daily_diagnostics hold the same rule and must change together; "partial" is only for rounds without players or with an unexplained final team. Why: the publishing RPC rejects diagnostics that differ from its own.
- Nights imported with ready-made numbers (no round_player_participation) are never recalculated (assertRecalculable). Why: recalculating from an empty source would erase their statistics.
