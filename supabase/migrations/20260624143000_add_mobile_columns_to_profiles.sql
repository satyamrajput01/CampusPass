-- Add student and parent mobile fields to profiles
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS student_mobile TEXT,
  ADD COLUMN IF NOT EXISTS parent_mobile TEXT;
