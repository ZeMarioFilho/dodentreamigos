-- Existing "Admins manage" policies already authorize administrator reads.
-- Remove the redundant reads added in the previous migration.
DROP POLICY IF EXISTS "Admins read manual_bonuses" ON public.manual_bonuses;
DROP POLICY IF EXISTS "Admins read source_files" ON public.source_files;
DROP POLICY IF EXISTS "Admins read unrecognized_events" ON public.unrecognized_events;
-- Conqueror source rows are consumed only by administrator statistics functions.
DROP POLICY IF EXISTS "Public Read" ON public.map_round_conquerors;
-- Fail rather than silently leave any anonymous or non-admin read policy.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['manual_bonuses','source_files','unrecognized_events','map_round_conquerors'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname=t AND c.relrowsecurity) THEN
      RAISE EXCEPTION 'Row protection missing for %', t;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename=t AND policyname='Admins manage' AND cmd='ALL' AND roles=ARRAY['authenticated']::name[] AND qual='has_role(auth.uid(), ''admin''::app_role)' AND with_check='has_role(auth.uid(), ''admin''::app_role)') THEN
      RAISE EXCEPTION 'Administrator policy mismatch for %', t;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename=t AND cmd IN ('ALL','SELECT') AND (policyname<>'Admins manage' OR roles<>ARRAY['authenticated']::name[])) THEN
      RAISE EXCEPTION 'Unexpected read policy for %', t;
    END IF;
  END LOOP;
END $$;