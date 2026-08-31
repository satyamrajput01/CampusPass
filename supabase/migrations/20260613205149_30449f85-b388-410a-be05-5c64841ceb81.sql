
DROP POLICY IF EXISTS roles_read_all_auth ON public.user_roles;
CREATE POLICY user_roles_self_read ON public.user_roles
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.current_user_has_role('admin'::app_role));

DROP POLICY IF EXISTS profiles_self_read ON public.profiles;
CREATE POLICY profiles_scoped_read ON public.profiles
  FOR SELECT TO authenticated
  USING (
    id = auth.uid()
    OR public.current_user_has_role('admin'::app_role)
    OR (public.current_user_has_role('mentor'::app_role) AND mentor_id = auth.uid())
    OR (public.current_user_has_role('hod'::app_role) AND hod_id = auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.outpass_requests r
      WHERE (r.student_id = profiles.id OR r.mentor_id = profiles.id OR r.hod_id = profiles.id)
        AND (r.student_id = auth.uid() OR r.mentor_id = auth.uid() OR r.hod_id = auth.uid())
    )
    OR (
      public.current_user_has_role('security'::app_role)
      AND EXISTS (SELECT 1 FROM public.outpass_requests r WHERE r.student_id = profiles.id)
    )
  );

DROP POLICY IF EXISTS requests_student_insert ON public.outpass_requests;
CREATE POLICY requests_student_insert ON public.outpass_requests
  FOR INSERT TO authenticated
  WITH CHECK (
    student_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.mentor_id = outpass_requests.mentor_id
        AND p.hod_id = outpass_requests.hod_id
    )
  );

CREATE POLICY exitlogs_security_insert ON public.exit_logs
  FOR INSERT TO authenticated
  WITH CHECK (
    scanned_by = auth.uid()
    AND (
      public.current_user_has_role('security'::app_role)
      OR public.current_user_has_role('admin'::app_role)
    )
  );
