-- Step 17: remove eLitmus verification (no longer needed).
-- Run once in Supabase → SQL Editor, AFTER the app version without verification is deployed.
-- (The older app still reads is_verified; dropping the column first would break it.)
-- Undoes step 11c and step 16.
-- Wrapped in one transaction: if any statement fails, nothing is changed.

begin;

-- 1. The trigger that set the badge when a profile was created
drop trigger if exists on_profile_created_verify on public.profiles;
drop function if exists public.set_elitmus_verified();

-- 2. The "Verify with eLitmus" function from Settings (step 16)
drop function if exists public.verify_with_elitmus();

-- 3. The stand-in list of eLitmus candidate emails
drop table if exists public.elitmus_candidates;

-- 4. The columns on profiles. This deletes who was verified and who consented, for good.
--    If a policy or view from steps 1–10 still uses is_verified, Postgres refuses to drop it
--    and this whole script rolls back: find that policy, remove the reference, and run again.
alter table public.profiles drop column if exists elitmus_consent;
alter table public.profiles drop column if exists is_verified;

commit;
