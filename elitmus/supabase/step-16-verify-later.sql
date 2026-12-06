-- Step 16: "Verify with eLitmus" from Settings.
-- Run once in Supabase → SQL Editor, AFTER step-11-12.sql.
-- Lets people who skipped verification at onboarding (or whose email was added to
-- elitmus_candidates later) give consent and get checked again.

-- Users can't update is_verified or read elitmus_candidates themselves,
-- so this function is the only way in. Calling it IS the consent (the button says so).
-- The email must be confirmed: otherwise someone could sign up with a known
-- candidate's email they don't own and claim the badge.
create function public.verify_with_elitmus()
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  verified boolean;
begin
  select exists (
    select 1
    from auth.users u
    join public.elitmus_candidates c on lower(c.email) = lower(u.email)
    where u.id = auth.uid() and u.email_confirmed_at is not null
  ) into verified;

  update public.profiles
  set elitmus_consent = true,
      is_verified = verified
  where id = auth.uid();

  if not found then
    raise exception 'Create your profile first' using errcode = 'P0001';
  end if;

  return verified;
end;
$$;

revoke execute on function public.verify_with_elitmus() from public, anon;
grant execute on function public.verify_with_elitmus() to authenticated;
