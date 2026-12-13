-- 0004: security hardening after the Supabase security advisor review (13/12/2026).
--
-- 1. The three benefit-total VIEWS ran with their owner's rights, so the
--    advisor flagged them (security_definer_view). They needed those rights on
--    purpose: totals must include confidential requests (as sums only) even
--    for people who may not open those requests. We replace each view with a
--    FUNCTION of the same name that does the same job in the way Supabase
--    recommends: security definer, a fixed search_path, and a check inside
--    that only Foundry roles get any rows. Signed-out visitors cannot call them.
-- 2. Functions without a fixed search_path get one, so nobody can trick them
--    into using a look-alike table or function from another schema.
-- 3. Signed-out visitors (anon) can no longer call any of our functions, and
--    nobody can call the trigger functions directly (triggers still fire).

---------------------------------------------------------------------------
-- 1. Benefit totals: views → functions
---------------------------------------------------------------------------
drop view public.benefit_totals;
drop view public.benefit_totals_by_team;
drop view public.benefit_rolling;

-- Totals by category. Estimated and actual stay separate; duplicates excluded.
create function public.benefit_totals()
returns table (category text, benefit_type text, unit text, total numeric, entries bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select b.category, b.benefit_type, b.unit, sum(b.amount), count(*)
  from public.benefits b
  join public.requests r on r.id = b.request_id
  where r.status <> 'duplicate' and public.can_view_all()
  group by b.category, b.benefit_type, b.unit;
$$;

-- Totals by Students' Union team.
create function public.benefit_totals_by_team()
returns table (su_team text, benefit_type text, unit text, total numeric, entries bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select r.business_area, b.benefit_type, b.unit, sum(b.amount), count(*)
  from public.benefits b
  join public.requests r on r.id = b.request_id
  where r.status <> 'duplicate' and public.can_view_all()
  group by r.business_area, b.benefit_type, b.unit;
$$;

-- Month-by-month running totals (for reports; text-only benefits left out).
create function public.benefit_rolling()
returns table (month date, benefit_type text, unit text, total numeric, running_total numeric)
language sql
stable
security definer
set search_path = ''
as $$
  select m.month, m.benefit_type, m.unit, m.total,
         sum(m.total) over (partition by m.benefit_type, m.unit order by m.month)
  from (
    select date_trunc('month', b.recorded_at)::date as month, b.benefit_type, b.unit, sum(b.amount) as total
    from public.benefits b
    join public.requests r on r.id = b.request_id
    where r.status <> 'duplicate' and b.unit <> 'text' and public.can_view_all()
    group by 1, 2, 3
  ) m;
$$;

revoke execute on function public.benefit_totals(), public.benefit_totals_by_team(), public.benefit_rolling()
  from public, anon;
grant execute on function public.benefit_totals(), public.benefit_totals_by_team(), public.benefit_rolling()
  to authenticated;

---------------------------------------------------------------------------
-- 2. Fixed search_path on the remaining functions
---------------------------------------------------------------------------
alter function public.can_manage() set search_path = public, pg_temp;
alter function public.can_view_all() set search_path = public, pg_temp;
alter function public.is_project_manager() set search_path = public, pg_temp;
alter function public.is_engineer() set search_path = public, pg_temp;
alter function public.is_allowed_transition(text, text) set search_path = public, pg_temp;
alter function public.priority_band(numeric) set search_path = public, pg_temp;
alter function public.prevent_role_change() set search_path = public, pg_temp;
alter function public.record_decision(bigint, text, text, date, bigint, text) set search_path = public, pg_temp;
alter function public.move_request(bigint, text, text) set search_path = public, pg_temp;

---------------------------------------------------------------------------
-- 3. Who may call what
---------------------------------------------------------------------------
-- Trigger functions: only ever run by their triggers.
revoke execute on function
  public.compute_weighted_total(),
  public.enforce_request_rules(),
  public.handle_new_user(),
  public.log_request_created(),
  public.log_status_change(),
  public.notify_request_received(),
  public.write_audit(),
  public.prevent_role_change()
from public, anon, authenticated;

-- Functions the app calls when signed in: signed-in users only.
revoke execute on function
  public.current_role_is(public.app_role[]),
  public.can_manage(),
  public.can_view_all(),
  public.is_project_manager(),
  public.is_engineer(),
  public.is_allowed_transition(text, text),
  public.priority_band(numeric),
  public.record_decision(bigint, text, text, date, bigint, text),
  public.move_request(bigint, text, text),
  public.pipeline_overview(),
  public.reply_to_request(bigint, text),
  public.send_waiting_reminders(),
  public.similar_requests(text)
from public, anon;

grant execute on function
  public.current_role_is(public.app_role[]),
  public.can_manage(),
  public.can_view_all(),
  public.is_project_manager(),
  public.is_engineer(),
  public.is_allowed_transition(text, text),
  public.priority_band(numeric),
  public.record_decision(bigint, text, text, date, bigint, text),
  public.move_request(bigint, text, text),
  public.pipeline_overview(),
  public.reply_to_request(bigint, text),
  public.send_waiting_reminders(),
  public.similar_requests(text)
to authenticated;

-- Supabase's own "turn RLS on for new tables" event-trigger function, if the
-- project has it: nobody needs to call it directly.
do $$
begin
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
             where n.nspname = 'public' and p.proname = 'rls_auto_enable') then
    execute 'revoke execute on function public.rls_auto_enable() from public, anon, authenticated';
  end if;
end $$;
