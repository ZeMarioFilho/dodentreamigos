DO $$ DECLARE t text; BEGIN
FOREACH t IN ARRAY ARRAY['map_sessions','rounds','round_player_participation','round_events','map_round_conquerors','source_files','unrecognized_events','manual_bonuses'] LOOP
  EXECUTE format('DROP POLICY IF EXISTS "Auth All" ON public.%I', t);
  EXECUTE format('CREATE POLICY "Admins manage" ON public.%I FOR ALL TO authenticated USING (public.has_role(auth.uid(),''admin'')) WITH CHECK (public.has_role(auth.uid(),''admin''))', t);
END LOOP; END $$;
DROP POLICY IF EXISTS "Admin full access to dea-logs" ON storage.objects;
CREATE POLICY "Admin full access to dea-logs" ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'dea-logs' AND public.has_role(auth.uid(),'admin'))
  WITH CHECK (bucket_id = 'dea-logs' AND public.has_role(auth.uid(),'admin'));