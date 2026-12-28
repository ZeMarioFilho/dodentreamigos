-- Atualiza a SITUAÇÃO das noites listadas abaixo. Rodar uma vez, depois de
-- supabase/migrations/20261228030000_situacao_saida_de_jogador.sql.
-- Para cada noite: reabre, confere todos os totais com dea_validate_daily_snapshots, grava o
-- diagnóstico e fecha de novo. Usa o fluxo normal de reabertura, com registro em
-- dea_operation_history; nenhuma trava é desligada e nenhuma estatística é alterada.
-- É tudo ou nada: se uma noite não conferir ou não ficar "complete", nada é gravado.
BEGIN;
DO $$
DECLARE n record; diag jsonb; done int := 0;
  nights date[] := ARRAY['2026-11-08','2026-11-10','2026-12-08','2026-12-15','2026-12-20','2026-12-22','2026-12-27']::date[];
BEGIN
  FOR n IN
    SELECT g.id, g.game_date, g.source_revision, g.snapshot_source_revision, c.closed_by
    FROM public.game_sessions g JOIN public.game_session_closures c ON c.game_session_id=g.id AND c.status='closed'
    WHERE g.game_date=ANY(nights) ORDER BY g.game_date
  LOOP
    IF n.source_revision IS DISTINCT FROM n.snapshot_source_revision THEN
      RAISE EXCEPTION 'Noite % com consolidação desatualizada', n.game_date;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.round_player_participation p JOIN public.rounds r ON r.id=p.round_id
                   JOIN public.map_sessions m ON m.id=r.map_session_id WHERE m.game_session_id=n.id) THEN
      RAISE EXCEPTION 'Noite % sem participações de origem', n.game_date;
    END IF;
    UPDATE public.game_session_closures SET status='reopened', reopened_by=n.closed_by,
      reopen_reason='Atualização da situação: saída de jogador no meio da rodada não é dado faltando'
      WHERE game_session_id=n.id;
    diag := public.dea_validate_daily_snapshots(n.id, public.dea_daily_diagnostics(n.id));
    IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(diag) d WHERE d->>'scope'='game' AND d->>'status'='complete') THEN
      RAISE EXCEPTION 'Noite % não ficou completa', n.game_date;
    END IF;
    INSERT INTO public.daily_snapshot_diagnostics(game_session_id,diagnostics,source_revision,stats_version)
      VALUES (n.id,diag,n.source_revision,'DEA-STATS-1.0')
      ON CONFLICT(game_session_id) DO UPDATE SET diagnostics=EXCLUDED.diagnostics,
        source_revision=EXCLUDED.source_revision,stats_version=EXCLUDED.stats_version,calculated_at=now();
    UPDATE public.game_session_closures SET status='closed', closed_by=n.closed_by WHERE game_session_id=n.id;
    done := done+1;
  END LOOP;
  IF done<>cardinality(nights) THEN RAISE EXCEPTION 'Esperadas % noites fechadas, encontradas %', cardinality(nights), done; END IF;
END $$;
COMMIT;
