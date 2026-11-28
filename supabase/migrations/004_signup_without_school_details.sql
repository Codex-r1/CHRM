-- 004: Sign-up no longer asks for class year, course or country.
-- Members add these later on their profile, so the database must allow them to be empty.
-- Safe to run now (also fine for the code that is live today) and safe to re-run.
-- Nothing is deleted: existing values are kept.

-- 1. Let graduation year, course, country and county be empty on new accounts.
DO $$
DECLARE
  col text;
BEGIN
  FOREACH col IN ARRAY ARRAY['graduation_year', 'course', 'country', 'county'] LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = col AND is_nullable = 'NO'
    ) THEN
      EXECUTE format('ALTER TABLE public.profiles ALTER COLUMN %I DROP NOT NULL', col);
      RAISE NOTICE 'profiles.% is now optional', col;
    END IF;
  END LOOP;
END $$;

-- 2. Sign-up and the profile page accept international numbers (e.g. +44 7700 900123),
--    but the original schema only allowed Kenyan formats. Replace that rule so alumni
--    abroad can join: 9 to 15 digits, optionally starting with +, or 0 plus 9 digits.
-- NOT VALID: existing rows aren't re-checked; every new or edited number must pass.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'phone_number'
  ) THEN
    ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS valid_phone;
    ALTER TABLE public.profiles
      ADD CONSTRAINT valid_phone CHECK (phone_number ~ '^(\+?[0-9]{9,15}|0[0-9]{9})$') NOT VALID;
  END IF;
END $$;

-- 3. Check: these should all say YES.
SELECT column_name, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'profiles'
  AND column_name IN ('graduation_year', 'course', 'country', 'county')
ORDER BY column_name;
