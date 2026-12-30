-- Step 17: Razorpay payments (replaces the demo checkout).
-- Run once in Supabase → SQL Editor, AFTER step-13-premium.sql.

-- The demo functions must go: any logged-in user could call activate_demo_premium()
-- and get Premium without paying. Premium is now a one-time 30-day purchase that
-- never renews by itself, so there is nothing to cancel either.
drop function if exists public.activate_demo_premium();
drop function if exists public.cancel_premium();

-- One row per Razorpay order, created by our server before checkout opens.
create table public.payments (
  order_id text primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  amount_paise integer not null check (amount_paise > 0),
  status text not null default 'created' check (status in ('created', 'paid')),
  payment_id text unique,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index payments_user_id_idx on public.payments (user_id);

alter table public.payments enable row level security;

-- Users can read their own payments and change nothing. Only the server's secret key can write.
revoke all on public.payments from anon, authenticated;
grant select on public.payments to authenticated;
grant select, insert on public.payments to service_role;

create policy "Read own payments"
  on public.payments for select
  to authenticated
  using (user_id = auth.uid());

-- Marks an order as paid and adds 30 days of Premium, in one transaction.
-- The browser and the webhook both report the same payment, and Razorpay can send a webhook
-- more than once. The status check makes sure only the first report adds days.
-- Returns true if Premium was added now, false if this order was already handled.
create function public.apply_razorpay_payment(p_order_id text, p_payment_id text, p_amount_paise integer)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  v_order public.payments;
begin
  -- "for update" makes a second call for the same order wait until the first one finishes
  select * into v_order from public.payments where order_id = p_order_id for update;
  if not found then
    raise exception 'Unknown order' using errcode = 'P0002';
  end if;
  if v_order.amount_paise <> p_amount_paise then
    raise exception 'Amount does not match the order' using errcode = 'P0001';
  end if;
  if v_order.status = 'paid' then
    return false;
  end if;

  update public.payments
  set status = 'paid', payment_id = p_payment_id, paid_at = now()
  where order_id = p_order_id;

  insert into public.subscriptions (user_id, premium_until)
  values (v_order.user_id, now() + interval '30 days')
  on conflict (user_id) do update
    set premium_until = greatest(public.subscriptions.premium_until, now()) + interval '30 days',
        updated_at = now();
  return true;
end;
$$;

revoke execute on function public.apply_razorpay_payment(text, text, integer) from public, anon, authenticated;
grant execute on function public.apply_razorpay_payment(text, text, integer) to service_role;
