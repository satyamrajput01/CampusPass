ALTER TABLE public.outpass_requests
ADD COLUMN IF NOT EXISTS student_email TEXT;

UPDATE public.outpass_requests
SET student_email = COALESCE(student_email, '')
WHERE student_email IS NULL;

ALTER TABLE public.outpass_requests
ALTER COLUMN student_email SET DEFAULT '';

ALTER TABLE public.outpass_requests
ALTER COLUMN student_email SET NOT NULL;
