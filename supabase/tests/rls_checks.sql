-- Security and workflow checks for the AI Foundry database.
--
-- How to run: after the three migrations and `npm run seed`, paste this whole
-- file into Supabase > SQL Editor and press Run. The result lists each check
-- with PASS or FAIL.
--
-- It changes no data: every attempt to change something runs inside a block
-- that is always undone, whether the attempt was allowed or not.
--
-- How it works: for each check we act as one of the fictional demo users, by
-- setting the same values Supabase sets for a signed-in user and switching to
-- the "authenticated" role. Row Level Security then applies exactly as it does
-- in the app.

reset role;
drop table if exists pg_temp.rls_results;
drop table if exists pg_temp.ctx;

create temp table rls_results (n serial, check_name text, result text);
grant insert, select on rls_results to authenticated, anon;
grant usage on sequence rls_results_n_seq to authenticated, anon;

-- Ids we need, looked up while we still have full rights.
create temp table ctx as
select
  (select id from auth.users where email = 'requester@aifoundry.test')  as req1,
  (select id from auth.users where email = 'requester2@aifoundry.test') as req2,
  (select id from auth.users where email = 'engineer@aifoundry.test')   as eng,
  (select id from auth.users where email = 'engineer2@aifoundry.test')  as eng2,
  (select id from auth.users where email = 'pm@aifoundry.test')         as pm,
  (select id from auth.users where email = 'panel@aifoundry.test')      as panel,
  (select id from public.requests where title = 'Draft replies for advisers to check' order by id limit 1) as sensitive_id,
  (select r.id from public.requests r join auth.users u on u.id = r.requester_id
     where u.email = 'requester@aifoundry.test' order by r.id limit 1) as req1_request,
  (select id from public.requests where status = 'assessing' order by id limit 1) as assessing_id,
  (select coalesce(sum(b.amount), 0) from public.benefits b join public.requests r on r.id = b.request_id
     where r.status <> 'duplicate' and b.benefit_type = 'estimated' and b.unit = 'hours_per_year') as expected_est_hours;
grant select on ctx to authenticated, anon;

insert into rls_results (check_name, result)
select 'Seed data present (run npm run seed first)',
       case when req1 is not null and req2 is not null and eng2 is not null and pm is not null and panel is not null
                 and sensitive_id is not null and assessing_id is not null then 'PASS' else 'FAIL' end
from ctx;

-- Act as a demo user for the statements that follow (undo with: reset role).
create function pg_temp.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', p_user::text, false);
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, false);
  set role authenticated;
end $$;

-- Try a change and always undo it. PASS when the database refused it
-- (an error, or no rows changed); FAIL when it was allowed.
create function pg_temp.expect_blocked(p_name text, p_sql text) returns void language plpgsql as $$
declare
  n bigint;
begin
  begin
    execute p_sql;
    get diagnostics n = row_count;
    raise exception 'undo:%', n;
  exception when others then
    insert into rls_results (check_name, result)
    values (p_name, case when sqlerrm like 'undo:%' and sqlerrm <> 'undo:0' then 'FAIL' else 'PASS' end);
  end;
end $$;

-- A read check: PASS when the query returns true.
create function pg_temp.expect_true(p_name text, p_sql text) returns void language plpgsql as $$
declare
  ok boolean;
begin
  execute p_sql into ok;
  insert into rls_results (check_name, result) values (p_name, case when ok then 'PASS' else 'FAIL' end);
exception when others then
  insert into rls_results (check_name, result) values (p_name, 'FAIL (' || sqlerrm || ')');
end $$;

---------------------------------------------------------------------------
-- Requester (Sam, requester2)
---------------------------------------------------------------------------
select pg_temp.act_as(req2) from ctx;

select pg_temp.expect_true('Requester sees only their own requests',
  'select count(*) > 0 and count(*) filter (where requester_id <> auth.uid()) = 0 from public.requests');
select pg_temp.expect_true('Requester cannot read another requester''s request',
  'select not exists (select 1 from public.requests where id = (select req1_request from ctx))');
select pg_temp.expect_true('Requester cannot read any scores',
  'select count(*) = 0 from public.triage_scores');
select pg_temp.expect_true('Requester cannot read internal notes',
  'select count(*) = 0 from public.request_notes');
select pg_temp.expect_true('Requester gets no benefit totals',
  'select count(*) = 0 from public.benefit_totals()');
select pg_temp.expect_true('Requester gets no pipeline overview',
  'select count(*) = 0 from public.pipeline_overview()');
select pg_temp.expect_blocked('Requester cannot change the status of their own request',
  'update public.requests set status = ''live'' where requester_id = auth.uid()');
select pg_temp.expect_blocked('Requester cannot make themself a Project Manager',
  'update public.profiles set role = ''project_manager'' where id = auth.uid()');
select pg_temp.expect_blocked('New requests must start as Submitted',
  'insert into public.requests (title, description, business_area, requester_id, status)
   values (''Skip the queue'', ''Trying to skip the queue on purpose.'', ''Volunteering'', auth.uid(), ''live'')');
select pg_temp.expect_blocked('Requester cannot add a benefit',
  'insert into public.benefits (request_id, category, description, benefit_type, unit, amount)
   select id, ''efficiency'', ''Made up'', ''actual'', ''hours_per_year'', 999 from public.requests limit 1');
reset role;

---------------------------------------------------------------------------
-- Sensitive request: who can open it
---------------------------------------------------------------------------
select pg_temp.act_as(req1) from ctx;
select pg_temp.expect_true('Sensitive: the requester can open it',
  'select exists (select 1 from public.requests where id = (select sensitive_id from ctx))');
reset role;

select pg_temp.act_as(pm) from ctx;
select pg_temp.expect_true('Sensitive: the Project Manager can open it',
  'select exists (select 1 from public.requests where id = (select sensitive_id from ctx))');
reset role;

select pg_temp.act_as(eng) from ctx;
select pg_temp.expect_true('Sensitive: the assigned engineer can open it',
  'select exists (select 1 from public.requests where id = (select sensitive_id from ctx))');
reset role;

select pg_temp.act_as(eng2) from ctx;
select pg_temp.expect_true('Sensitive: another engineer cannot open it',
  'select not exists (select 1 from public.requests where id = (select sensitive_id from ctx))');
reset role;

select pg_temp.act_as(panel) from ctx;
select pg_temp.expect_true('Sensitive: the panel cannot open it',
  'select not exists (select 1 from public.requests where id = (select sensitive_id from ctx))');
select pg_temp.expect_true('Sensitive: the panel sees it counted, with the title hidden',
  'select exists (select 1 from public.pipeline_overview()
                  where id = (select sensitive_id from ctx) and title = ''Confidential request'' and restricted)');
select pg_temp.expect_blocked('Panel is read-only',
  'update public.requests set title = ''Changed by the panel''');
reset role;

---------------------------------------------------------------------------
-- Workflow rules
---------------------------------------------------------------------------
select pg_temp.act_as(eng2) from ctx;
select pg_temp.expect_blocked('Only the Project Manager records decisions',
  'select public.record_decision((select assessing_id from ctx), ''decline'', ''Not something we can do now.'')');
reset role;

select pg_temp.act_as(pm) from ctx;
select pg_temp.expect_blocked('Decline needs a reason',
  'select public.record_decision((select assessing_id from ctx), ''decline'', '''')');
select pg_temp.expect_blocked('Personal data: cannot start building before the DPIA',
  'select public.move_request((select sensitive_id from ctx), ''in_progress'', null)');
select pg_temp.expect_blocked('Status cannot jump straight to Live',
  'select public.move_request((select assessing_id from ctx), ''live'', null)');
select pg_temp.expect_true('Benefit totals leave out duplicates',
  'select coalesce((select sum(total) from public.benefit_totals()
                    where benefit_type = ''estimated'' and unit = ''hours_per_year''), 0)
          = (select expected_est_hours from ctx)');
select pg_temp.expect_true('Project Manager can read the audit trail',
  'select count(*) > 0 from public.audit_log');
reset role;

select pg_temp.act_as(eng) from ctx;
select pg_temp.expect_true('Engineers cannot read the audit trail',
  'select count(*) = 0 from public.audit_log');
reset role;

---------------------------------------------------------------------------
-- Not signed in
---------------------------------------------------------------------------
select set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claims', '', false);
set role anon;
do $$
begin
  if exists (select 1 from public.requests) then
    insert into rls_results (check_name, result) values ('Signed-out visitors see no requests', 'FAIL');
  else
    insert into rls_results (check_name, result) values ('Signed-out visitors see no requests', 'PASS');
  end if;
exception when others then
  -- "permission denied" also means they cannot see anything.
  insert into rls_results (check_name, result) values ('Signed-out visitors see no requests', 'PASS');
end $$;
do $$
begin
  perform * from public.pipeline_overview();
  insert into rls_results (check_name, result) values ('Signed-out visitors cannot call Foundry functions', 'FAIL');
exception when insufficient_privilege then
  insert into rls_results (check_name, result) values ('Signed-out visitors cannot call Foundry functions', 'PASS');
end $$;
reset role;

select n as "#", check_name as "Check", result as "Result" from rls_results order by n;
