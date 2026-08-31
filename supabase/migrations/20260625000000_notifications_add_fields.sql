-- Notifications enhancement: add type/message/is_read/related_outpass_id

-- NOTE: Keep existing columns (title, body, read, created_at) for backward compatibility.

ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS type TEXT,
  ADD COLUMN IF NOT EXISTS message TEXT,
  ADD COLUMN IF NOT EXISTS is_read BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS related_outpass_id UUID;

-- Backfill new columns from legacy ones (best-effort)
-- is_read <- read
UPDATE public.notifications
SET is_read = read
WHERE is_read IS DISTINCT FROM read;

-- message <- body
UPDATE public.notifications
SET message = body
WHERE (message IS NULL OR message = '') AND body IS NOT NULL;

-- type default for existing rows
UPDATE public.notifications
SET type = 'pass_applied'
WHERE type IS NULL;

-- Indexes
CREATE INDEX IF NOT EXISTS notifications_user_id_created_at_idx
  ON public.notifications (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS notifications_user_id_is_read_idx
  ON public.notifications (user_id, is_read);

-- RLS policies: keep existing ones, add new ones for new columns.
-- Ensure policies exist for SELECT/UPDATE. Existing project uses policies:
--   "notif_self" and "notif_self_update".

-- SELECT own notifications
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'notifications'
      AND policyname = 'notif_self'
  ) THEN
    CREATE POLICY notif_self ON public.notifications
      FOR SELECT TO authenticated
      USING (user_id = auth.uid());
  END IF;
END $$;

-- UPDATE own notifications
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'notifications'
      AND policyname = 'notif_self_update'
  ) THEN
    CREATE POLICY notif_self_update ON public.notifications
      FOR UPDATE TO authenticated
      USING (user_id = auth.uid());
  END IF;
END $$;

-- Allow service_role (supabase server) to create notifications.
-- Grant is already set in earlier migration. This policy is optional with service_role
-- bypassing RLS. Included for completeness.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'notifications'
      AND policyname = 'notif_service_insert'
  ) THEN
    CREATE POLICY notif_service_insert ON public.notifications
      FOR INSERT TO service_role
      WITH CHECK (true);
  END IF;
END $$;

