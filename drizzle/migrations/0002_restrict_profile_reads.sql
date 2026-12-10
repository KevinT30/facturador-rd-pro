ALTER POLICY "profiles read" ON public.profiles TO authenticated
USING (
  id = (select auth.uid())
  OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
);