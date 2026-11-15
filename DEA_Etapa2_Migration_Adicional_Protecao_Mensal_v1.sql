-- DEA — Etapa 2 / Frente 2 — REVIEW ONLY.
-- Additive to DEA_Etapa2_Migration_Mensal_Revisada_v6.sql; never a replacement.
-- Apply only after the exact reviewed v6, in an explicitly authorized environment.
-- No controls are provisioned, no month is closed/reopened and no historical data is changed here.

BEGIN;
SET LOCAL lock_timeout = '15s';

DO $preconditions$
DECLARE
  required_tables text[] := ARRAY[
    'monthly_closures','monthly_snapshots','monthly_snapshot_sessions','monthly_snapshot_players',
    'monthly_snapshot_teams','monthly_snapshot_maps','monthly_snapshot_map_sessions',
    'monthly_snapshot_map_players','monthly_snapshot_evolution','monthly_snapshot_trend',
    'monthly_snapshot_humiliations','monthly_snapshot_conquerors','monthly_closure_history',
    'daily_humiliation_manifests','daily_humiliation_pairs','monthly_preview_approvals',
    'game_sessions','game_session_closures','map_sessions','rounds','round_events','source_files',
    'unrecognized_events','round_player_participation','map_round_conquerors','manual_bonuses',
    'round_player_stats','round_team_stats','map_session_player_stats','map_session_team_stats',
    'game_session_player_stats','game_session_team_stats','game_session_recaps','dea_night_operations',
    'dea_operation_history','players','maps','map_images','player_avatars','military_avatars','weapons'
  ];
  required_functions text[] := ARRAY[
    'public.dea_lock_month(date)',
    'public.has_role(uuid,public.app_role)',
    'public.dea_monthly_reopen(date,uuid,text)',
    'public.dea_publish_month(date,uuid,uuid,jsonb,jsonb)',
    'public.dea_approve_month_preview(date,uuid,text,text,jsonb,jsonb)',
    'auth.uid()'
  ];
  t text;
  f text;
  executor pg_catalog.pg_roles%ROWTYPE;
BEGIN
  SELECT * INTO executor FROM pg_catalog.pg_roles WHERE rolname = 'dea_monthly_executor';
  IF executor.rolname IS NULL OR executor.rolcanlogin OR executor.rolinherit THEN
    RAISE EXCEPTION 'Pré-condição ausente: dea_monthly_executor deve existir como NOLOGIN NOINHERIT';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_catalog.pg_auth_members m
    JOIN pg_catalog.pg_roles r ON r.oid = m.roleid
    WHERE r.rolname = 'dea_monthly_executor'
       OR m.member = (SELECT oid FROM pg_catalog.pg_roles WHERE rolname = 'dea_monthly_executor')
  ) THEN
    RAISE EXCEPTION 'Membership inesperada envolvendo dea_monthly_executor; revise antes de aplicar';
  END IF;

  FOREACH t IN ARRAY required_tables LOOP
    IF to_regclass('public.' || t) IS NULL THEN
      RAISE EXCEPTION 'Pré-condição v6/schema-base ausente: public.%', t;
    END IF;
    IF (SELECT pg_get_userbyid(c.relowner) FROM pg_catalog.pg_class c WHERE c.oid = to_regclass('public.' || t))
       IN ('anon','authenticated','service_role','dea_monthly_executor') THEN
      RAISE EXCEPTION 'Ownership operacional insegura em public.%', t;
    END IF;
  END LOOP;
  FOREACH f IN ARRAY required_functions LOOP
    IF to_regprocedure(f) IS NULL THEN
      RAISE EXCEPTION 'Pré-condição v6/schema-base ausente: %', f;
    END IF;
  END LOOP;
  IF to_regclass('public.monthly_public_status') IS NULL THEN
    RAISE EXCEPTION 'Pré-condição v6 ausente: public.monthly_public_status';
  END IF;
  IF to_regprocedure('public.dea_provision_monthly_control(date)') IS NOT NULL
     OR to_regprocedure('public.dea_monthly_reopen_authenticated(date,text)') IS NOT NULL
     OR to_regprocedure('public.dea_reject_truncate()') IS NOT NULL
     OR to_regprocedure('public.dea_monthly_snapshot_published(uuid)') IS NOT NULL THEN
    RAISE EXCEPTION 'Objetos da proteção aditiva já existem; não reaplique nem substitua objetos sem revisão';
  END IF;
END
$preconditions$;

-- 1. Statement-level protection. Row triggers and RLS do not protect TRUNCATE.
CREATE FUNCTION public.dea_reject_truncate() RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_catalog
AS $$
BEGIN
  IF TG_OP = 'TRUNCATE' THEN
    RAISE EXCEPTION 'TRUNCATE proibido em %.% (papel %)', TG_TABLE_SCHEMA, TG_TABLE_NAME, current_user
      USING DETAIL = format('Operação %s; tabela protegida %s.%s; current_user=%s; session_user=%s',
        TG_OP, TG_TABLE_SCHEMA, TG_TABLE_NAME, current_user, session_user);
  END IF;
  RAISE EXCEPTION 'dea_reject_truncate instalada em contexto inesperado: %', TG_OP;
END
$$;
ALTER FUNCTION public.dea_reject_truncate() OWNER TO dea_monthly_executor;
REVOKE ALL ON FUNCTION public.dea_reject_truncate() FROM PUBLIC, anon, authenticated, service_role;
COMMENT ON FUNCTION public.dea_reject_truncate() IS
  'DEA Frente 2: rejeita TRUNCATE por statement; não substitui controle de ownership/superusuário.';

DO $truncate_guards$
DECLARE
  protected_tables text[] := ARRAY[
    -- 16 tabelas mensais da v6.
    'monthly_closures','monthly_snapshots','monthly_snapshot_sessions','monthly_snapshot_players',
    'monthly_snapshot_teams','monthly_snapshot_maps','monthly_snapshot_map_sessions',
    'monthly_snapshot_map_players','monthly_snapshot_evolution','monthly_snapshot_trend',
    'monthly_snapshot_humiliations','monthly_snapshot_conquerors','monthly_closure_history',
    'daily_humiliation_manifests','daily_humiliation_pairs','monthly_preview_approvals',
    -- Fontes de noites, snapshots diários, auditoria operacional e cadastros do fingerprint.
    'game_sessions','game_session_closures','map_sessions','rounds','round_events','source_files',
    'unrecognized_events','round_player_participation','map_round_conquerors','manual_bonuses',
    'round_player_stats','round_team_stats','map_session_player_stats','map_session_team_stats',
    'game_session_player_stats','game_session_team_stats','game_session_recaps','dea_night_operations',
    'dea_operation_history','players','maps','map_images','player_avatars','military_avatars','weapons'
  ];
  t text;
BEGIN
  FOREACH t IN ARRAY protected_tables LOOP
    EXECUTE format(
      'CREATE TRIGGER dea_reject_truncate BEFORE TRUNCATE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION public.dea_reject_truncate()', t
    );
    EXECUTE format(
      'REVOKE TRUNCATE ON public.%I FROM PUBLIC, anon, authenticated, service_role, dea_monthly_executor', t
    );
  END LOOP;
END
$truncate_guards$;

-- 2. Least-privilege public surfaces. Front 1 queries these exact public columns.
-- Administrative reads remain with service_role/dea_monthly_executor; authenticated admins
-- deliberately use the reviewed server path instead of direct table access to secrets.
REVOKE SELECT ON public.monthly_snapshots FROM PUBLIC, anon, authenticated;
GRANT SELECT (
  id,period_month,version,stats_version,period_label,total_nights,total_maps,total_rounds,
  total_players,total_kills,total_team_kills,total_captures,total_capblocks,total_conquests
) ON public.monthly_snapshots TO anon, authenticated;

REVOKE SELECT ON public.monthly_snapshot_sessions FROM PUBLIC, anon, authenticated;
GRANT SELECT (snapshot_id,game_session_id,game_date,position)
  ON public.monthly_snapshot_sessions TO anon, authenticated;

-- 2b. Child-table policies must not need column access to approved_at. A narrow definer
-- predicate returns only a boolean and replaces the v6 subquery in the ten child policies.
CREATE FUNCTION public.dea_monthly_snapshot_published(p_snapshot uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$ SELECT EXISTS (SELECT 1 FROM public.monthly_snapshots s WHERE s.id = p_snapshot AND s.approved_at IS NOT NULL) $$;
ALTER FUNCTION public.dea_monthly_snapshot_published(uuid) OWNER TO dea_monthly_executor;
REVOKE ALL ON FUNCTION public.dea_monthly_snapshot_published(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dea_monthly_snapshot_published(uuid) TO anon, authenticated;

DO $child_policies$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['monthly_snapshot_sessions','monthly_snapshot_players','monthly_snapshot_teams',
    'monthly_snapshot_maps','monthly_snapshot_map_sessions','monthly_snapshot_map_players','monthly_snapshot_evolution',
    'monthly_snapshot_trend','monthly_snapshot_humiliations','monthly_snapshot_conquerors'] LOOP
    EXECUTE format('ALTER POLICY %I ON public.%I USING (public.dea_monthly_snapshot_published(snapshot_id))',
      'Read published ' || t, t);
  END LOOP;
END
$child_policies$;

-- 3. Authenticated, canonical, idempotent and auditable provisioning.
-- The browser supplies only the month. The actor is derived from the verified JWT.
CREATE FUNCTION public.dea_provision_monthly_control(p_month date) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_actor uuid;
  v_control public.monthly_closures%ROWTYPE;
  v_created boolean;
  v_operation text;
BEGIN
  v_actor := auth.uid();
  IF v_actor IS NULL OR NOT public.has_role(v_actor, 'admin') THEN
    RAISE EXCEPTION 'Administrador autenticado obrigatório';
  END IF;
  IF p_month IS NULL OR p_month IS DISTINCT FROM date_trunc('month', p_month)::date THEN
    RAISE EXCEPTION 'Período inválido: use o primeiro dia do mês';
  END IF;

  -- Same advisory lock family/order as reopening and publication.
  PERFORM public.dea_lock_month(p_month);

  INSERT INTO public.monthly_closures(period_month)
  VALUES (p_month)
  ON CONFLICT (period_month) DO NOTHING
  RETURNING * INTO v_control;
  v_created := FOUND;

  IF NOT v_created THEN
    -- Never update an existing open/closed/reopened control.
    SELECT * INTO STRICT v_control FROM public.monthly_closures WHERE period_month = p_month;
  END IF;

  v_operation := CASE WHEN v_created THEN 'control_provisioned' ELSE 'control_provision_existing' END;
  INSERT INTO public.monthly_closure_history(period_month,snapshot_id,actor_user_id,operation,reason)
  VALUES (p_month,NULL,v_actor,v_operation,
    CASE WHEN v_created THEN 'Controle inicial provisionado como open/0'
         ELSE 'Chamada idempotente; controle existente preservado: ' || v_control.status END);

  RETURN jsonb_build_object(
    'month', to_char(p_month,'YYYY-MM'),
    'result', CASE WHEN v_created THEN 'created' ELSE 'existing' END,
    'status', v_control.status,
    'currentVersion', v_control.current_version
  );
END
$$;
ALTER FUNCTION public.dea_provision_monthly_control(date) OWNER TO dea_monthly_executor;
REVOKE ALL ON FUNCTION public.dea_provision_monthly_control(date) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.dea_provision_monthly_control(date) TO authenticated;
COMMENT ON FUNCTION public.dea_provision_monthly_control(date) IS
  'DEA Frente 2: provisiona open/0 ou preserva controle existente; ator=auth.uid(); auditoria na mesma transação.';

-- 4. Reopening bound to Supabase Auth. The legacy p_actor RPC is no longer callable
-- by service_role or browser roles; only its NOLOGIN owner can invoke it internally.
CREATE FUNCTION public.dea_monthly_reopen_authenticated(p_month date,p_reason text) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_actor uuid;
BEGIN
  v_actor := auth.uid();
  IF v_actor IS NULL OR NOT public.has_role(v_actor, 'admin') THEN
    RAISE EXCEPTION 'Administrador autenticado obrigatório';
  END IF;
  IF p_month IS NULL OR p_month IS DISTINCT FROM date_trunc('month', p_month)::date THEN
    RAISE EXCEPTION 'Período inválido: use o primeiro dia do mês';
  END IF;
  IF nullif(btrim(p_reason), '') IS NULL THEN
    RAISE EXCEPTION 'Justificativa obrigatória';
  END IF;

  -- v6 retains the month lock, closed->reopened transition, version/snapshot
  -- preservation, same-transaction audit and does not reopen any night.
  PERFORM public.dea_monthly_reopen(p_month, v_actor, p_reason);
END
$$;
ALTER FUNCTION public.dea_monthly_reopen_authenticated(date,text) OWNER TO dea_monthly_executor;
REVOKE ALL ON FUNCTION public.dea_monthly_reopen_authenticated(date,text) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.dea_monthly_reopen_authenticated(date,text) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.dea_monthly_reopen(date,uuid,text)
  FROM PUBLIC, anon, authenticated, service_role;
COMMENT ON FUNCTION public.dea_monthly_reopen_authenticated(date,text) IS
  'DEA Frente 2: wrapper autenticado da reabertura v6; nenhum ator é aceito do cliente.';

-- 5. Fail closed if inheritance/ownership would defeat the intended effective ACLs.
DO $postconditions$
DECLARE
  protected_tables text[] := ARRAY[
    'monthly_closures','monthly_snapshots','monthly_snapshot_sessions','monthly_snapshot_players',
    'monthly_snapshot_teams','monthly_snapshot_maps','monthly_snapshot_map_sessions',
    'monthly_snapshot_map_players','monthly_snapshot_evolution','monthly_snapshot_trend',
    'monthly_snapshot_humiliations','monthly_snapshot_conquerors','monthly_closure_history',
    'daily_humiliation_manifests','daily_humiliation_pairs','monthly_preview_approvals',
    'game_sessions','game_session_closures','map_sessions','rounds','round_events','source_files',
    'unrecognized_events','round_player_participation','map_round_conquerors','manual_bonuses',
    'round_player_stats','round_team_stats','map_session_player_stats','map_session_team_stats',
    'game_session_player_stats','game_session_team_stats','game_session_recaps','dea_night_operations',
    'dea_operation_history','players','maps','map_images','player_avatars','military_avatars','weapons'
  ];
  sensitive_snapshot_columns text[] := ARRAY[
    'source_fingerprint','payload_hash','approval_id','generated_by','approved_by','approved_at','created_at'
  ];
  operational_roles text[] := ARRAY['anon','authenticated','service_role','dea_monthly_executor'];
  t text;
  c text;
  r text;
BEGIN
  FOREACH t IN ARRAY protected_tables LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_catalog.pg_trigger
      WHERE tgrelid = to_regclass('public.' || t) AND tgname = 'dea_reject_truncate' AND NOT tgisinternal
    ) THEN
      RAISE EXCEPTION 'Trigger TRUNCATE ausente em %', t;
    END IF;
    FOREACH r IN ARRAY operational_roles LOOP
      IF has_table_privilege(r, 'public.' || t, 'TRUNCATE') THEN
        RAISE EXCEPTION 'Privilégio TRUNCATE efetivo remanescente: papel %, tabela %', r, t;
      END IF;
    END LOOP;
  END LOOP;

  FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF has_table_privilege(r, 'public.monthly_snapshots', 'SELECT')
       OR has_table_privilege(r, 'public.monthly_snapshot_sessions', 'SELECT') THEN
      RAISE EXCEPTION 'Grant de tabela pública remanescente para %', r;
    END IF;
    FOREACH c IN ARRAY sensitive_snapshot_columns LOOP
      IF has_column_privilege(r, 'public.monthly_snapshots', c, 'SELECT') THEN
        RAISE EXCEPTION 'Coluna administrativa % exposta para %', c, r;
      END IF;
    END LOOP;
    IF has_column_privilege(r, 'public.monthly_snapshot_sessions', 'source_revision', 'SELECT') THEN
      RAISE EXCEPTION 'source_revision exposta para %', r;
    END IF;
    IF NOT has_column_privilege(r, 'public.monthly_snapshots', 'id', 'SELECT')
       OR NOT has_column_privilege(r, 'public.monthly_snapshots', 'version', 'SELECT')
       OR NOT has_column_privilege(r, 'public.monthly_snapshot_sessions', 'game_date', 'SELECT') THEN
      RAISE EXCEPTION 'Superfície pública mínima ausente para %', r;
    END IF;
    IF NOT has_table_privilege(r, 'public.monthly_public_status', 'SELECT') THEN
      RAISE EXCEPTION 'monthly_public_status indisponível para %', r;
    END IF;
  END LOOP;

  IF has_function_privilege('service_role', 'public.dea_monthly_reopen(date,uuid,text)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.dea_monthly_reopen(date,uuid,text)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.dea_monthly_reopen(date,uuid,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'RPC antiga de reabertura ainda executável por papel operacional';
  END IF;
  IF has_function_privilege('anon', 'public.dea_monthly_reopen_authenticated(date,text)', 'EXECUTE')
     OR has_function_privilege('service_role', 'public.dea_monthly_reopen_authenticated(date,text)', 'EXECUTE')
     OR NOT has_function_privilege('authenticated', 'public.dea_monthly_reopen_authenticated(date,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'ACL inválida na reabertura autenticada';
  END IF;
  IF has_function_privilege('anon', 'public.dea_provision_monthly_control(date)', 'EXECUTE')
     OR has_function_privilege('service_role', 'public.dea_provision_monthly_control(date)', 'EXECUTE')
     OR NOT has_function_privilege('authenticated', 'public.dea_provision_monthly_control(date)', 'EXECUTE') THEN
    RAISE EXCEPTION 'ACL inválida no provisionamento autenticado';
  END IF;
END
$postconditions$;

COMMIT;
