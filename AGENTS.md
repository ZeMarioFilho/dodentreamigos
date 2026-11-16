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
- Daily consolidation diagnostics are persisted by the replacement RPC in the same transaction, with source revision checks on read; pending SQL stays outside supabase/migrations. Why: completeness must survive reloads without stale claims or accidental deployment of unreviewed SQL.
- Daily SQL review tests may execute extracted SELECTs against registered in-memory artificial relations, never DDL or RPCs; PostgreSQL parsers validate syntax separately. Why: query parity evidence must not imply migration or transactional PostgreSQL certification.
- Authorized daily PostgreSQL homologation uses a fresh temporary socket-only cluster, explicit synthetic prerequisites and unchanged versioned SQL; always destroy it on exit. Why: local transactional evidence must never connect to or imply parity with production.
- Daily local evidence runners persist each result and return nonzero on failures or incomplete infrastructure; concurrency requires observed PostgreSQL blocking edges. Why: timing and a zero exit must never falsely certify tests.
- Snapshot player reads use unique-ID cursor pagination through an empty terminal page and fail on errors or nonprogress. Why: API row caps must not truncate the identity index silently.
- Monthly integration must reuse the existing period/map assemblers and visual components with relational immutable versions. Why: official monthly snapshots must reproduce current calculations without a parallel scoring engine.
- Monthly state changes run only through a no-login definer role, and month guards cover every source link before night guards. Why: privileged callers must not forge versions or bypass closed months through reopened nights.
- Monthly preview assembly reuses period/map assemblers; approval accepts only month and comparison tokens, and publication accepts only an approval ID. Why: browser input must never determine official results or the approval actor.
- Monthly preview/approval/publication default to denied unless an explicitly authorized staging project is identified separately from production in server configuration. Why: the preview can share production and must never become an implicit testing target.
- Monthly deployment authorization uses a reviewed server-only registry and pinned production identity, never environment declarations alone. Why: mislabeling production as staging must not authorize publication.
- Monthly pagination uses reviewed unique keys, including composite snapshot keys, and deduplicates scope batches. Why: offset pages must not silently omit or duplicate facts.

- Monthly provider tests use the installed official Start compiler and real authentication middleware, with external services simulated; run them with tests/monthly-functions.vitest.config.ts separately. Why: raw Vitest imports do not represent transformed server functions.
- Public period rankings (Mês/Ano/Rankings/Visão Geral) are produced only on the server via src/lib/dea/period.functions.ts using the publishable client; the browser never re-sorts the official classification. Why: one runtime (workerd) owns the localeCompare tie-break, eliminating Chromium/server divergence.
- The official Mês/Ano comparator lives once in compareOfficialRanking (src/lib/dea/period.rules.ts) and is shared by the public path and the admin preview. Why: a single expression prevents parallel ranking algorithms.
- Monthly deployment mode is explicit and server-only (DEA_MONTHLY_SCHEMA_MODE: legacy-pre-v6 | v6-required, default fail-closed v6-required) in src/lib/dea/monthly.deployment.server.ts. Why: schema-cache absence must never be silently confused with an intact monthly control.
- readMonthlySnapshot fails closed and reads monthly_public_status, resolving the official header by month + current_version and rechecking status after validation; all ten sets must pass validateMonthlySnapshotIntegrity, public DTOs use explicit allowlists, and monthly map details use the same reader with dynamic assembly only for open/reopened months. Why: closed results and their map details must remain on one current immutable version without exposing administrative fields or silently degrading to provisional data.
- Absolute-tie IDs (absoluteTiePlayerIds) are computed server-side in fetchPeriodData/fetchDynamicPeriodData; the browser never derives ties. Why: tie identity must come from the single server comparator.
- Admin mutations that change official data (consolidação, rebuild, reprocessamento, fechamento/reabertura, publicação mensal) call invalidatePublicPeriodQueries. Why: public rankings must never serve stale official data.
