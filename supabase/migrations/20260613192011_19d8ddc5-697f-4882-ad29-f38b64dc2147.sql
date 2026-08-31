
REVOKE EXECUTE ON FUNCTION public.has_role(UUID, public.app_role) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.current_user_has_role(public.app_role) FROM PUBLIC, anon;

DROP POLICY IF EXISTS "requests_staff_update" ON public.outpass_requests;
CREATE POLICY "requests_staff_update" ON public.outpass_requests FOR UPDATE TO authenticated
  USING (mentor_id = auth.uid() OR hod_id = auth.uid()
      OR public.current_user_has_role('admin') OR public.current_user_has_role('security'))
  WITH CHECK (mentor_id = auth.uid() OR hod_id = auth.uid()
      OR public.current_user_has_role('admin') OR public.current_user_has_role('security'));
