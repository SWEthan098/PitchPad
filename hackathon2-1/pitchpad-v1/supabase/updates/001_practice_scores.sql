-- For databases created with supabase/setup.sql before practice history existed.
-- Supabase > SQL Editor > paste > Run. Safe to run more than once; it changes no existing rows.
ALTER TABLE "PracticeSession"
  ADD COLUMN IF NOT EXISTS "wpm" INTEGER,
  ADD COLUMN IF NOT EXISTS "deliveryScore" DOUBLE PRECISION;
