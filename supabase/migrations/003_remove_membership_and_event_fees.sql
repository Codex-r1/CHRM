-- 003: Membership and events are free. Removes the fee columns; keeps all payment history.
--
-- Run in TWO parts in the Supabase SQL editor:
--   PART 1 now. It is safe for the code that is live today and lets the new code create events.
--   PART 2 only after the redesign branch is merged and deployed to production, because the
--   old live code still reads events.price and would break if the columns disappear first.
--
-- Nothing here deletes payments, registrations or memberships.

-- =====================================================================
-- PART 1: run now
-- =====================================================================

-- New events are created without a price.
ALTER TABLE public.events ALTER COLUMN price SET DEFAULT 0;
ALTER TABLE public.events ALTER COLUMN price DROP NOT NULL;
ALTER TABLE public.events ALTER COLUMN member_discount SET DEFAULT 0;

-- Every event is free from now on.
UPDATE public.events SET price = 0, member_discount = 0
WHERE coalesce(price, 0) <> 0 OR coalesce(member_discount, 0) <> 0;

-- Unfinished paid sign-ups kept a password hash (or, on very old rows, a plain password)
-- in payments.metadata. Those sign-ups can no longer complete, so remove the secrets.
UPDATE public.payments
SET metadata = jsonb_set(
      metadata,
      '{registration_data}',
      (metadata -> 'registration_data') - 'password' - 'password_hash'
    )
WHERE metadata ? 'registration_data'
  AND ((metadata -> 'registration_data') ? 'password' OR (metadata -> 'registration_data') ? 'password_hash');

-- Membership is now free for life: new members get expiry_date 9999-12-31.
-- OPTIONAL: give existing members the same lifetime membership. Remove the leading
-- "-- " from the next three lines to run it.
-- UPDATE public.memberships
-- SET expiry_date = '9999-12-31', is_active = true, updated_at = now()
-- WHERE user_id IN (SELECT id FROM public.profiles WHERE status = 'active');

-- =====================================================================
-- PART 2: run ONLY after the new code is live in production
-- =====================================================================

-- ALTER TABLE public.events DROP CONSTRAINT IF EXISTS events_price_check;
-- ALTER TABLE public.events DROP CONSTRAINT IF EXISTS events_member_discount_check;
-- ALTER TABLE public.events DROP COLUMN IF EXISTS price;
-- ALTER TABLE public.events DROP COLUMN IF EXISTS member_discount;

-- Check afterwards: both columns should be gone (this returns no rows).
-- SELECT column_name FROM information_schema.columns
-- WHERE table_schema = 'public' AND table_name = 'events' AND column_name IN ('price', 'member_discount');
