
-- ===== ENUMS =====
CREATE TYPE public.app_role AS ENUM ('student','mentor','hod','security','admin');
CREATE TYPE public.request_status AS ENUM (
  'PENDING_MENTOR','REJECTED_BY_MENTOR','PENDING_HOD','REJECTED_BY_HOD',
  'ACTIVE','USED','EXPIRED','REVOKED'
);
CREATE TYPE public.request_category AS ENUM ('emergency','medical','personal','academic','other');

-- ===== PROFILES =====
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  roll_number TEXT UNIQUE,
  department TEXT,
  section TEXT,
  mentor_id UUID REFERENCES public.profiles(id),
  hod_id UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- ===== USER ROLES =====
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  UNIQUE(user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN
LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE OR REPLACE FUNCTION public.current_user_has_role(_role public.app_role)
RETURNS BOOLEAN
LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT public.has_role(auth.uid(), _role)
$$;

-- Profile policies
CREATE POLICY "profiles_self_read" ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid()
      OR public.current_user_has_role('admin')
      OR public.current_user_has_role('mentor')
      OR public.current_user_has_role('hod')
      OR public.current_user_has_role('security'));
CREATE POLICY "profiles_self_update" ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid() OR public.current_user_has_role('admin'));
CREATE POLICY "profiles_admin_all" ON public.profiles FOR ALL TO authenticated
  USING (public.current_user_has_role('admin'))
  WITH CHECK (public.current_user_has_role('admin'));

-- user_roles policies
CREATE POLICY "roles_self_read" ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.current_user_has_role('admin'));

-- ===== OUTPASS REQUESTS =====
CREATE TABLE public.outpass_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.profiles(id),
  mentor_id UUID NOT NULL REFERENCES public.profiles(id),
  hod_id UUID NOT NULL REFERENCES public.profiles(id),
  reason TEXT NOT NULL,
  category public.request_category NOT NULL,
  exit_date DATE NOT NULL,
  exit_time TIME NOT NULL,
  expected_return TIME,
  status public.request_status NOT NULL DEFAULT 'PENDING_MENTOR',
  mentor_remarks TEXT,
  hod_remarks TEXT,
  parent_contact_status TEXT,
  parent_contact_time TIMESTAMPTZ,
  pass_id TEXT UNIQUE,
  secure_token TEXT UNIQUE,
  approved_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  used_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  revoke_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ON public.outpass_requests (student_id);
CREATE INDEX ON public.outpass_requests (mentor_id);
CREATE INDEX ON public.outpass_requests (hod_id);
CREATE INDEX ON public.outpass_requests (status);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.outpass_requests TO authenticated;
GRANT ALL ON public.outpass_requests TO service_role;
ALTER TABLE public.outpass_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "requests_student_select" ON public.outpass_requests FOR SELECT TO authenticated
  USING (student_id = auth.uid()
      OR mentor_id = auth.uid()
      OR hod_id = auth.uid()
      OR public.current_user_has_role('admin')
      OR public.current_user_has_role('security'));
CREATE POLICY "requests_student_insert" ON public.outpass_requests FOR INSERT TO authenticated
  WITH CHECK (student_id = auth.uid());
CREATE POLICY "requests_staff_update" ON public.outpass_requests FOR UPDATE TO authenticated
  USING (mentor_id = auth.uid() OR hod_id = auth.uid() OR public.current_user_has_role('admin') OR public.current_user_has_role('security'))
  WITH CHECK (true);

-- ===== TIMELINE =====
CREATE TABLE public.request_timeline (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES public.outpass_requests(id) ON DELETE CASCADE,
  event TEXT NOT NULL,
  actor_id UUID REFERENCES public.profiles(id),
  actor_name TEXT,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ON public.request_timeline (request_id);
GRANT SELECT, INSERT ON public.request_timeline TO authenticated;
GRANT ALL ON public.request_timeline TO service_role;
ALTER TABLE public.request_timeline ENABLE ROW LEVEL SECURITY;
CREATE POLICY "timeline_select" ON public.request_timeline FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.outpass_requests r WHERE r.id = request_id AND (
    r.student_id = auth.uid() OR r.mentor_id = auth.uid() OR r.hod_id = auth.uid()
    OR public.current_user_has_role('admin') OR public.current_user_has_role('security'))));

-- ===== NOTIFICATIONS =====
CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT,
  read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ON public.notifications (user_id, read);
GRANT SELECT, UPDATE ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "notif_self" ON public.notifications FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "notif_self_update" ON public.notifications FOR UPDATE TO authenticated USING (user_id = auth.uid());

-- ===== EXIT LOGS =====
CREATE TABLE public.exit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES public.outpass_requests(id),
  scanned_by UUID REFERENCES public.profiles(id),
  scanned_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.exit_logs TO authenticated;
GRANT ALL ON public.exit_logs TO service_role;
ALTER TABLE public.exit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "exitlogs_view" ON public.exit_logs FOR SELECT TO authenticated
  USING (public.current_user_has_role('security') OR public.current_user_has_role('admin') OR public.current_user_has_role('hod')
      OR EXISTS(SELECT 1 FROM public.outpass_requests r WHERE r.id = request_id AND r.student_id = auth.uid()));
