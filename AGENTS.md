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
- Monthly integration must reuse the existing period/map assemblers and visual components with relational immutable versions. Why: official monthly snapshots must reproduce current calculations without a parallel scoring engine.
- Monthly state changes run only through a no-login definer role, and month guards cover every source link before night guards. Why: privileged callers must not forge versions or bypass closed months through reopened nights.
- Monthly publication payloads are built on the server, bound to the approved preview hash, and reconciled in the database against closed nights; the browser sends only month, fingerprint and preview hash. Why: browser input must never become an official result.
