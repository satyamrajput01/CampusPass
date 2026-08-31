
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN LANGUAGE SQL STABLE SECURITY INVOKER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role) $$;

CREATE OR REPLACE FUNCTION public.current_user_has_role(_role public.app_role)
RETURNS BOOLEAN LANGUAGE SQL STABLE SECURITY INVOKER SET search_path = public
AS $$ SELECT public.has_role(auth.uid(), _role) $$;

-- user_roles needs to be readable for the helper to work under invoker rights;
-- allow authenticated users to read role rows (already granted), and add policy:
DROP POLICY IF EXISTS "roles_self_read" ON public.user_roles;
CREATE POLICY "roles_read_all_auth" ON public.user_roles FOR SELECT TO authenticated USING (true);
