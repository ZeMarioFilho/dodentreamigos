DROP POLICY IF EXISTS "Public Read" ON public.manual_bonuses;
DROP POLICY IF EXISTS "Public Read" ON public.source_files;
DROP POLICY IF EXISTS "Public Read" ON public.unrecognized_events;
CREATE POLICY "Admins read manual_bonuses" ON public.manual_bonuses FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admins read source_files" ON public.source_files FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admins read unrecognized_events" ON public.unrecognized_events FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));