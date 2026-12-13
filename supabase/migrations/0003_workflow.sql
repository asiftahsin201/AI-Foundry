-- 0003: the agreed workflow, intake fields, decisions, settings, benefits v2,
-- notifications and audit trail. Implements docs/REQUIREMENTS.md §2–§7.
--
-- Run AFTER 0001 and 0002, in the Supabase SQL editor (paste the whole file,
-- then Run). Safe on a database that already holds starter test data: old
-- statuses are mapped (triage → assessing, delivered → live, rejected →
-- declined) and old benefits are converted. Then run `npm run seed -- --reset`.
--
-- Design notes (so the team can explain them):
-- * Security lives here. Row Level Security (RLS) decides who reads what; the
--   trigger enforce_request_rules() blocks moves the workflow does not allow,
--   so the rules hold even if someone bypasses the web app.
-- * Every status change is written to status_history by a trigger, with the
--   note passed in through the transaction setting app.status_note.
-- * Decisions (accept, ask for details, decline, defer, duplicate, redirect,
--   advice given) go through record_decision(), which writes the decision and
--   its reason FIRST; the trigger refuses an outcome without a reason.
-- * Stage labels, benefit categories, criteria weights, priority bands, the
--   waiting threshold and the £-per-hour assumption are settings tables that
--   only the project manager can edit.
-- TEST DATA ONLY.

-- =====================================================================
-- 1. Role helpers
-- =====================================================================
create or replace function public.is_project_manager() returns boolean
language sql stable as $$
  select public.current_role_is(array['project_manager']::public.app_role[]);
$$;

create or replace function public.is_engineer() returns boolean
language sql stable as $$
  select public.current_role_is(array['engineer']::public.app_role[]);
$$;

-- =====================================================================
-- 2. Profiles: employee ID and SU team (for "Create a staff account")
-- =====================================================================
alter table public.profiles
  add column employee_id text check (char_length(employee_id) <= 20),
  add column su_team text check (
    su_team in (
      'Advice Service', 'Student Voice and Representation', 'Clubs and Societies',
      'Volunteering', 'Events and Welcome', 'Marketing and Communications',
      'Membership and Elections', 'Commercial (Shop and Bar)', 'Finance',
      'HR and Operations', 'Other'
    )
  );

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  v_team text := new.raw_user_meta_data ->> 'su_team';
begin
  if v_team not in (
    'Advice Service', 'Student Voice and Representation', 'Clubs and Societies',
    'Volunteering', 'Events and Welcome', 'Marketing and Communications',
    'Membership and Elections', 'Commercial (Shop and Bar)', 'Finance',
    'HR and Operations', 'Other'
  ) then
    v_team := null;
  end if;
  -- New accounts are always requesters; only an administrator changes roles.
  insert into public.profiles (id, full_name, employee_id, su_team)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    left(nullif(trim(new.raw_user_meta_data ->> 'employee_id'), ''), 20),
    v_team
  );
  return new;
end;
$$;

-- Users may edit their own name, employee ID and team, never their role.
create function public.prevent_role_change()
returns trigger
language plpgsql
as $$
begin
  -- auth.uid() is null for the seed script and the Supabase Table Editor.
  if new.role is distinct from old.role and auth.uid() is not null then
    raise exception 'Only an administrator can change a role.';
  end if;
  return new;
end;
$$;

create trigger profiles_prevent_role_change
  before update on public.profiles
  for each row execute function public.prevent_role_change();

create policy "profiles: update own details"
  on public.profiles for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- Everyone may see the names of Foundry staff (shown next to decisions).
create policy "profiles: foundry staff names are visible"
  on public.profiles for select to authenticated
  using (role <> 'requester');

-- =====================================================================
-- 3. Settings tables (only the project manager can change them)
-- =====================================================================
create table public.criteria (
  key text primary key check (key in (
    'strategic_alignment', 'benefit_potential', 'complexity',
    'resource_requirements', 'speed_to_value'
  )),
  label text not null check (char_length(label) between 2 and 60),
  guidance text not null check (char_length(guidance) <= 300),
  weight smallint not null default 1 check (weight between 0 and 5),
  sort_order smallint not null default 0
);

insert into public.criteria (key, label, guidance, weight, sort_order) values
  ('strategic_alignment', 'Strategic alignment', 'Supports the PID objectives, for example removing spreadsheets or manual re-keying. 5 = strongly.', 1, 1),
  ('benefit_potential', 'Benefit potential', 'Staff time saved and how often the task repeats. 5 = large, frequent saving.', 2, 2),
  ('complexity', 'Complexity', 'Fewer systems and less data risk. 5 = simplest.', 1, 3),
  ('resource_requirements', 'Resource requirements', 'Engineer days, plus business time to test. 5 = needs the least.', 1, 4),
  ('speed_to_value', 'Speed to value', 'How soon staff feel the benefit. 5 = within weeks.', 2, 5);

create table public.priority_bands (
  key text primary key check (key in ('high', 'medium', 'low')),
  label text not null,
  min_score numeric(6, 2) not null check (min_score >= 0)
);

insert into public.priority_bands (key, label, min_score) values
  ('high', 'High', 28), ('medium', 'Medium', 18), ('low', 'Low', 0);

create table public.benefit_categories (
  key text primary key check (key ~ '^[a-z_]{2,30}$'),
  label text not null check (char_length(label) between 2 and 40),
  sort_order smallint not null default 0,
  active boolean not null default true
);

insert into public.benefit_categories (key, label, sort_order) values
  ('efficiency', 'Efficiency', 1), ('financial', 'Financial', 2),
  ('service', 'Service', 3), ('risk', 'Risk reduction', 4),
  ('data', 'Data', 5), ('strategic', 'Strategic', 6);

-- Labels and the plain-words help the requester sees for each status.
-- The status keys are fixed (the workflow depends on them); labels are not.
create table public.stages (
  key text primary key,
  label text not null check (char_length(label) between 2 and 40),
  help text not null check (char_length(help) <= 300),
  sort_order smallint not null
);

insert into public.stages (key, label, help, sort_order) values
  ('submitted', 'Submitted', 'We have your idea. The AI Foundry will look at it soon.', 1),
  ('needs_details', 'Needs your reply', 'The AI Foundry has asked you a question. Reply so they can carry on.', 2),
  ('assessing', 'Being assessed', 'The AI Foundry is scoping your idea with you and scoring it against its five criteria.', 3),
  ('declined', 'Not taken forward', 'The AI Foundry has decided not to take this forward. The reason is shown below.', 4),
  ('deferred', 'On hold', 'The AI Foundry will look at this again later. The reason and review date are shown below.', 5),
  ('duplicate', 'Already requested', 'Someone has already asked for this. Follow the original request instead.', 6),
  ('redirected', 'Passed to another team', 'Another team is better placed to help. The team is named below.', 7),
  ('advice_given', 'Solved with advice', 'This can be solved without building anything. The advice is shown below.', 8),
  ('backlog', 'Accepted', 'Your idea has been accepted and is waiting for an engineer.', 9),
  ('in_progress', 'Being built', 'An AI Foundry engineer is building a solution.', 10),
  ('business_testing', 'Being tested', 'The solution is ready and the business owner is testing it.', 11),
  ('live', 'Live', 'The solution is in use. The AI Foundry will check what it has saved.', 12),
  ('measuring', 'Measuring benefits', 'The AI Foundry is measuring the benefits the solution delivers.', 13),
  ('closed', 'Complete', 'This request is complete and its benefits have been recorded.', 14);

create table public.app_settings (
  id boolean primary key default true check (id),
  waiting_threshold_days integer not null default 7 check (waiting_threshold_days between 1 and 90),
  gbp_per_hour numeric(8, 2) not null default 20 check (gbp_per_hour > 0),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id)
);
insert into public.app_settings default values;

alter table public.criteria enable row level security;
alter table public.priority_bands enable row level security;
alter table public.benefit_categories enable row level security;
alter table public.stages enable row level security;
alter table public.app_settings enable row level security;

create policy "criteria: signed-in users read" on public.criteria for select to authenticated using (true);
create policy "criteria: PM edits" on public.criteria for update to authenticated
  using (public.is_project_manager()) with check (public.is_project_manager());

create policy "bands: signed-in users read" on public.priority_bands for select to authenticated using (true);
create policy "bands: PM edits" on public.priority_bands for update to authenticated
  using (public.is_project_manager()) with check (public.is_project_manager());

create policy "categories: signed-in users read" on public.benefit_categories for select to authenticated using (true);
create policy "categories: PM adds" on public.benefit_categories for insert to authenticated
  with check (public.is_project_manager());
create policy "categories: PM edits" on public.benefit_categories for update to authenticated
  using (public.is_project_manager()) with check (public.is_project_manager());

create policy "stages: signed-in users read" on public.stages for select to authenticated using (true);
create policy "stages: PM edits" on public.stages for update to authenticated
  using (public.is_project_manager()) with check (public.is_project_manager());

create policy "app settings: signed-in users read" on public.app_settings for select to authenticated using (true);
create policy "app settings: PM edits" on public.app_settings for update to authenticated
  using (public.is_project_manager()) with check (public.is_project_manager());

-- =====================================================================
-- 4. Statuses: from the 0001 enum to checked text (new workflow)
-- =====================================================================
-- Objects that depend on the old enum must go first.
drop function public.change_request_status(bigint, public.request_status, text);
drop policy "requests: anyone signed in can submit their own" on public.requests;
drop policy "requests: requester sees own, foundry sees all" on public.requests;
drop policy "requests: foundry can update" on public.requests;

alter table public.requests alter column status drop default;
alter table public.requests alter column status type text using (
  case status::text
    when 'triage' then 'assessing'
    when 'delivered' then 'live'
    when 'rejected' then 'declined'
    else status::text
  end
);
alter table public.requests alter column status set default 'submitted';
alter table public.requests add constraint requests_status_check check (status in (
  'submitted', 'needs_details', 'assessing', 'declined', 'deferred', 'duplicate',
  'redirected', 'advice_given', 'backlog', 'in_progress', 'business_testing',
  'live', 'measuring', 'closed'
));

alter table public.status_history alter column from_status type text using (
  case from_status::text
    when 'triage' then 'assessing' when 'delivered' then 'live'
    when 'rejected' then 'declined' else from_status::text
  end
);
alter table public.status_history alter column to_status type text using (
  case to_status::text
    when 'triage' then 'assessing' when 'delivered' then 'live'
    when 'rejected' then 'declined' else to_status::text
  end
);
alter table public.status_history alter column note type text;
alter table public.status_history drop constraint if exists status_history_note_check;
alter table public.status_history add constraint status_history_note_check check (char_length(note) <= 2000);

drop type public.request_status;

-- =====================================================================
-- 5. Requests: reference, intake fields, assessment and delivery fields
-- =====================================================================
alter table public.requests
  -- One reference for life (rule 1). Generated from the id, so it never changes.
  add column reference text generated always as (
    'AF-' || case when id < 1000 then lpad(id::text, 3, '0') else id::text end
  ) stored,
  add column frequency text check (frequency in ('daily', 'weekly', 'monthly', 'termly', 'yearly')),
  add column people_count integer check (people_count between 1 and 10000),
  add column minutes_each numeric(8, 1) check (minutes_each > 0 and minutes_each <= 100000),
  add column tools_used text check (char_length(tools_used) <= 1000),
  add column personal_data text not null default 'not_sure' check (personal_data in ('yes', 'no', 'not_sure')),
  add column financial_data text not null default 'not_sure' check (financial_data in ('yes', 'no', 'not_sure')),
  add column urgency text check (char_length(urgency) <= 500),
  add column attachment_name text check (char_length(attachment_name) <= 200),
  add column sensitive boolean not null default false,
  add column category text references public.benefit_categories (key),
  add column business_owner text check (char_length(business_owner) <= 120),
  add column business_owner_tested boolean not null default false,
  add column dpia_completed boolean not null default false,
  add column engineer_id uuid references public.profiles (id),
  add column duplicate_of bigint references public.requests (id),
  add column redirected_to text check (char_length(redirected_to) <= 120),
  add column deferred_until date,
  add column hackathon_name text check (char_length(hackathon_name) <= 120),
  add column status_changed_at timestamptz not null default now();

create unique index requests_reference_idx on public.requests (reference);
create index requests_engineer_idx on public.requests (engineer_id);

update public.requests r
set status_changed_at = coalesce(
  (select max(h.changed_at) from public.status_history h where h.request_id = r.id),
  r.updated_at
);

-- Who may read a request (used by every child table below):
--   the requester; the project manager; other Foundry roles unless the
--   request is sensitive; the assigned engineer even when it is sensitive.
create policy "requests: who can read"
  on public.requests for select to authenticated
  using (
    requester_id = auth.uid()
    or public.is_project_manager()
    or (not sensitive and public.can_view_all())
    or (sensitive and engineer_id = auth.uid())
  );

-- Staff submit their own requests, always as "submitted". Only the project
-- manager can enter hackathon opportunities.
create policy "requests: staff submit their own"
  on public.requests for insert to authenticated
  with check (
    requester_id = auth.uid()
    and status = 'submitted'
    and engineer_id is null
    and duplicate_of is null
    and not dpia_completed
    and not business_owner_tested
    and (source = 'front_door' or public.is_project_manager())
  );

-- PM updates any request; an engineer only the ones allocated to them.
-- Which status moves are allowed is checked by enforce_request_rules().
create policy "requests: PM or allocated engineer updates"
  on public.requests for update to authenticated
  using (public.is_project_manager() or (public.is_engineer() and engineer_id = auth.uid()))
  with check (public.is_project_manager() or (public.is_engineer() and engineer_id = auth.uid()));

-- =====================================================================
-- 6. Decisions, messages (needs details), internal notes
-- =====================================================================
create table public.decisions (
  id bigint generated always as identity primary key,
  request_id bigint not null references public.requests (id) on delete cascade,
  decision text not null check (decision in (
    'accept', 'needs_details', 'decline', 'defer', 'duplicate', 'redirect', 'advice_given'
  )),
  reason text check (char_length(reason) <= 2000),
  decided_by uuid references public.profiles (id) default auth.uid(),
  decided_at timestamptz not null default now(),
  -- A reason is required for everything except accept (rule 2).
  constraint decisions_reason_required check (
    decision = 'accept' or char_length(trim(coalesce(reason, ''))) >= 5
  )
);
create index decisions_request_idx on public.decisions (request_id);

create table public.request_messages (
  id bigint generated always as identity primary key,
  request_id bigint not null references public.requests (id) on delete cascade,
  author_id uuid references public.profiles (id) default auth.uid(),
  kind text not null default 'question' check (kind in ('question', 'reply')),
  body text not null check (char_length(trim(body)) between 2 and 2000),
  created_at timestamptz not null default now()
);
create index request_messages_request_idx on public.request_messages (request_id);

-- Feasibility advice and technical progress (Foundry only, never the requester).
create table public.request_notes (
  id bigint generated always as identity primary key,
  request_id bigint not null references public.requests (id) on delete cascade,
  author_id uuid references public.profiles (id) default auth.uid(),
  kind text not null check (kind in ('feasibility', 'progress')),
  body text not null check (char_length(trim(body)) between 2 and 2000),
  created_at timestamptz not null default now()
);
create index request_notes_request_idx on public.request_notes (request_id);

alter table public.decisions enable row level security;
alter table public.request_messages enable row level security;
alter table public.request_notes enable row level security;

-- "exists (select ... from requests)" runs with the reader's own RLS, so a
-- child row is visible exactly when its request is.
create policy "decisions: readable with the request"
  on public.decisions for select to authenticated
  using (exists (select 1 from public.requests r where r.id = request_id));
create policy "decisions: PM records"
  on public.decisions for insert to authenticated
  with check (public.is_project_manager() and decided_by = auth.uid());

create policy "messages: readable with the request"
  on public.request_messages for select to authenticated
  using (exists (select 1 from public.requests r where r.id = request_id));
create policy "messages: PM asks questions"
  on public.request_messages for insert to authenticated
  with check (public.is_project_manager() and author_id = auth.uid() and kind = 'question');

create policy "notes: Foundry delivery roles read"
  on public.request_notes for select to authenticated
  using (
    public.can_manage()
    and exists (select 1 from public.requests r where r.id = request_id)
  );
create policy "notes: Foundry delivery roles write"
  on public.request_notes for insert to authenticated
  with check (
    public.can_manage() and author_id = auth.uid()
    and exists (select 1 from public.requests r where r.id = request_id)
  );

-- Backfill decisions for starter data so old outcomes keep their reasons.
insert into public.decisions (request_id, decision, reason, decided_by, decided_at)
select h.request_id,
       case h.to_status when 'backlog' then 'accept' else 'decline' end,
       case when h.to_status = 'backlog' then h.note
            else coalesce(nullif(trim(h.note), ''), 'Reason recorded before decisions were tracked.') end,
       h.changed_by, h.changed_at
from public.status_history h
where h.to_status in ('backlog', 'declined')
  and h.from_status is not null;  -- skip the automatic "Request submitted" rows

-- =====================================================================
-- 7. History: who can read, and the old child-table policies
-- =====================================================================
drop policy "history: requester own, foundry all" on public.status_history;
drop policy "history: foundry inserts" on public.status_history;
create policy "history: readable with the request"
  on public.status_history for select to authenticated
  using (exists (select 1 from public.requests r where r.id = request_id));
-- No insert policy: only the trigger below (security definer) writes history.

-- =====================================================================
-- 8. Triage scores: weighted total, rationale, simpler-answer check
-- =====================================================================
drop policy "triage: foundry reads" on public.triage_scores;
drop policy "triage: foundry writes" on public.triage_scores;
drop policy "triage: foundry updates" on public.triage_scores;

alter table public.triage_scores drop column total;
alter table public.triage_scores rename column notes to rationale;
alter table public.triage_scores
  add column weighted_total numeric(6, 2) not null default 0,
  add column max_total numeric(6, 2) not null default 35,
  add column simpler_answer_checked boolean not null default false,
  add column simpler_answer_note text check (char_length(simpler_answer_note) <= 1000);
alter table public.triage_scores drop constraint if exists triage_scores_notes_check;
alter table public.triage_scores add constraint triage_scores_rationale_check check (char_length(rationale) <= 2000);

-- Weighted sum using the weights in force when the score was saved (kept as
-- a snapshot so later weight changes do not silently re-rank old decisions).
create function public.compute_weighted_total()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  w record;
  v_total numeric := 0;
  v_max numeric := 0;
begin
  for w in select key, weight from public.criteria loop
    v_total := v_total + w.weight * case w.key
      when 'strategic_alignment' then new.strategic_alignment
      when 'benefit_potential' then new.benefit_potential
      when 'complexity' then new.complexity
      when 'resource_requirements' then new.resource_requirements
      when 'speed_to_value' then new.speed_to_value
      else 0 end;
    v_max := v_max + 5 * w.weight;
  end loop;
  new.weighted_total := v_total;
  new.max_total := v_max;
  return new;
end;
$$;

create trigger triage_scores_weighted_total
  before insert or update on public.triage_scores
  for each row execute function public.compute_weighted_total();

update public.triage_scores set scored_at = scored_at; -- fills weighted_total for old rows

create function public.priority_band(p_total numeric)
returns text
language sql stable
as $$
  select key from public.priority_bands
  where min_score <= p_total
  order by min_score desc
  limit 1;
$$;

-- Scores are for the Foundry only (requesters see decisions, not scores).
-- The panel sees scores except on sensitive requests (RLS on requests).
create policy "triage: Foundry reads with the request"
  on public.triage_scores for select to authenticated
  using (public.can_view_all() and exists (select 1 from public.requests r where r.id = request_id));
create policy "triage: PM scores"
  on public.triage_scores for insert to authenticated
  with check (public.is_project_manager());
create policy "triage: PM rescores"
  on public.triage_scores for update to authenticated
  using (public.is_project_manager()) with check (public.is_project_manager());

-- =====================================================================
-- 9. Benefits v2: estimated | actual, unit, baseline method, recorded date
-- =====================================================================
drop view public.benefit_totals;
drop policy "benefits: requester own, foundry all" on public.benefits;
drop policy "benefits: foundry inserts" on public.benefits;
drop policy "benefits: foundry deletes" on public.benefits;

alter table public.benefits add column benefit_type text not null default 'estimated'
  check (benefit_type in ('estimated', 'actual'));
update public.benefits set benefit_type = case when is_realised then 'actual' else 'estimated' end;
alter table public.benefits drop column is_realised;

alter table public.benefits alter column unit drop default;
alter table public.benefits alter column unit type text using (
  case unit::text when 'hours' then 'hours_per_year' when 'gbp' then 'gbp_per_year' else 'text' end
);
alter table public.benefits alter column unit set default 'hours_per_year';
alter table public.benefits add constraint benefits_unit_check
  check (unit in ('hours_per_year', 'gbp_per_year', 'text'));

alter table public.benefits alter column amount drop not null;
alter table public.benefits drop constraint if exists benefits_amount_check;
update public.benefits set amount = null where unit = 'text';
-- Text-only benefits have no amount, so they can never be added into totals.
alter table public.benefits add constraint benefits_amount_matches_unit check (
  (unit = 'text' and amount is null)
  or (unit <> 'text' and amount is not null and amount >= 0)
);

alter table public.benefits alter column category type text using category::text;
alter table public.benefits add constraint benefits_category_fkey
  foreign key (category) references public.benefit_categories (key);

alter table public.benefits
  add column baseline_method text check (char_length(baseline_method) <= 500),
  add column recorded_at date not null default current_date;

drop type public.benefit_category;
drop type public.benefit_unit;

create policy "benefits: readable with the request"
  on public.benefits for select to authenticated
  using (exists (select 1 from public.requests r where r.id = request_id));
create policy "benefits: PM records"
  on public.benefits for insert to authenticated
  with check (public.is_project_manager());
create policy "benefits: PM corrects"
  on public.benefits for update to authenticated
  using (public.is_project_manager()) with check (public.is_project_manager());
create policy "benefits: PM deletes"
  on public.benefits for delete to authenticated
  using (public.is_project_manager());

-- Totals for dashboards. These views run with the owner's rights so totals
-- include sensitive requests, but they expose sums only (no titles or text)
-- and return nothing unless the reader is a Foundry role. Duplicates are
-- excluded and estimated/actual are never added together.
create view public.benefit_totals as
select b.category, b.benefit_type, b.unit,
       sum(b.amount) as total,
       count(*) as entries
from public.benefits b
join public.requests r on r.id = b.request_id
where r.status <> 'duplicate' and public.can_view_all()
group by b.category, b.benefit_type, b.unit;

create view public.benefit_totals_by_team as
select r.business_area as su_team, b.benefit_type, b.unit,
       sum(b.amount) as total,
       count(*) as entries
from public.benefits b
join public.requests r on r.id = b.request_id
where r.status <> 'duplicate' and public.can_view_all()
group by r.business_area, b.benefit_type, b.unit;

create view public.benefit_rolling as
select m.month, m.benefit_type, m.unit, m.total,
       sum(m.total) over (partition by m.benefit_type, m.unit order by m.month) as running_total
from (
  select date_trunc('month', b.recorded_at)::date as month, b.benefit_type, b.unit, sum(b.amount) as total
  from public.benefits b
  join public.requests r on r.id = b.request_id
  where r.status <> 'duplicate' and b.unit <> 'text' and public.can_view_all()
  group by 1, 2, 3
) m;

revoke all on public.benefit_totals, public.benefit_totals_by_team, public.benefit_rolling from anon;

-- =====================================================================
-- 10. Notifications (in-app; rule 8)
-- =====================================================================
create table public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  request_id bigint references public.requests (id) on delete cascade,
  kind text not null check (kind in ('received', 'decision', 'needs_details', 'delivered', 'reminder', 'reply', 'update')),
  message text not null check (char_length(message) <= 600),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;
create policy "notifications: read own" on public.notifications for select to authenticated
  using (user_id = auth.uid());
create policy "notifications: mark own as read" on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
-- No insert policy: only the security-definer functions below create them.

create function public.notify(p_user uuid, p_request bigint, p_kind text, p_message text)
returns void
language sql
security definer set search_path = ''
as $$
  insert into public.notifications (user_id, request_id, kind, message)
  values (p_user, p_request, p_kind, left(p_message, 600));
$$;
revoke execute on function public.notify(uuid, bigint, text, text) from public, anon, authenticated;

-- =====================================================================
-- 11. Workflow rules (rules 1–6) enforced in the database
-- =====================================================================
create function public.is_allowed_transition(p_from text, p_to text)
returns boolean
language sql immutable
as $$
  select (p_from, p_to) in (
    ('submitted', 'assessing'), ('submitted', 'needs_details'), ('submitted', 'backlog'),
    ('submitted', 'declined'), ('submitted', 'deferred'), ('submitted', 'duplicate'),
    ('submitted', 'redirected'), ('submitted', 'advice_given'),
    ('needs_details', 'submitted'), ('needs_details', 'assessing'), ('needs_details', 'declined'),
    ('needs_details', 'deferred'), ('needs_details', 'duplicate'), ('needs_details', 'redirected'),
    ('needs_details', 'advice_given'),
    ('assessing', 'needs_details'), ('assessing', 'backlog'), ('assessing', 'declined'),
    ('assessing', 'deferred'), ('assessing', 'duplicate'), ('assessing', 'redirected'),
    ('assessing', 'advice_given'),
    ('deferred', 'assessing'),
    ('backlog', 'in_progress'), ('backlog', 'deferred'), ('backlog', 'declined'),
    ('in_progress', 'business_testing'), ('in_progress', 'backlog'),
    ('in_progress', 'deferred'), ('in_progress', 'declined'),
    ('business_testing', 'live'), ('business_testing', 'in_progress'),
    ('live', 'measuring'),
    ('measuring', 'closed')
  );
$$;

create function public.enforce_request_rules()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_delivery boolean;
begin
  if new.status is not distinct from old.status then
    return new;
  end if;

  if not public.is_allowed_transition(old.status, new.status) then
    raise exception 'A request cannot move from "%" to "%".', old.status, new.status;
  end if;

  -- Who may make the move (skipped for the seed script / admin, uid null).
  if v_uid is not null then
    v_delivery := (old.status, new.status) in (
      ('backlog', 'in_progress'), ('in_progress', 'business_testing'), ('in_progress', 'backlog'),
      ('business_testing', 'live'), ('business_testing', 'in_progress'),
      ('live', 'measuring'), ('measuring', 'closed')
    );
    if old.status = 'needs_details' and new.status = 'submitted' then
      if v_uid <> new.requester_id and not public.is_project_manager() then
        raise exception 'Only the requester can reply to this request.';
      end if;
    elsif v_delivery then
      if not (public.is_project_manager() or (public.is_engineer() and new.engineer_id = v_uid)) then
        raise exception 'Only the project manager or the allocated engineer can move delivery stages.';
      end if;
    elsif not public.is_project_manager() then
      raise exception 'Only the Digital Project Manager can record decisions.';
    end if;
  end if;

  -- Rule 5: personal or financial data needs a DPIA before work starts.
  if new.status = 'in_progress'
     and (new.personal_data <> 'no' or new.financial_data <> 'no')
     and not new.dpia_completed then
    raise exception 'Tick "DPIA completed" first: this request involves personal or financial data (or nobody is sure yet).';
  end if;

  -- Rule 4: a named business owner who has confirmed testing before live.
  if new.status = 'live'
     and (char_length(trim(coalesce(new.business_owner, ''))) = 0 or not new.business_owner_tested) then
    raise exception 'Name the business owner and confirm they have tested the solution before it goes live.';
  end if;

  -- Rule 2: outcomes need a decision with a reason, recorded in this same
  -- transaction (record_decision() inserts it first; now() is the same
  -- timestamp for the whole transaction).
  if new.status in ('needs_details', 'declined', 'deferred', 'duplicate', 'redirected', 'advice_given')
     and not exists (
       select 1 from public.decisions d
       where d.request_id = new.id and d.decided_at = now() and d.decision <> 'accept'
     ) then
    raise exception 'Record a decision with a reason before moving to "%".', new.status;
  end if;
  if new.status = 'duplicate' and (new.duplicate_of is null or new.duplicate_of = new.id) then
    raise exception 'Choose the original request this duplicates.';
  end if;
  if new.status = 'redirected' and char_length(trim(coalesce(new.redirected_to, ''))) = 0 then
    raise exception 'Name the team the request was passed to.';
  end if;
  if new.status = 'deferred' and new.deferred_until is null then
    raise exception 'Give a date to review the deferred request.';
  end if;

  new.status_changed_at := now();
  new.updated_at := now();
  return new;
end;
$$;

create trigger requests_enforce_rules
  before update on public.requests
  for each row execute function public.enforce_request_rules();

-- Write every status change to the history and tell the requester.
create function public.log_status_change()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  v_note text := nullif(trim(current_setting('app.status_note', true)), '');
  v_label text;
  v_kind text;
begin
  if new.status is not distinct from old.status then
    return null;
  end if;

  insert into public.status_history (request_id, from_status, to_status, note, changed_by)
  values (new.id, old.status, new.status, left(v_note, 2000), auth.uid());

  select label into v_label from public.stages where key = new.status;
  v_kind := case
    when new.status = 'needs_details' then 'needs_details'
    when new.status in ('backlog', 'declined', 'deferred', 'duplicate', 'redirected', 'advice_given') then 'decision'
    when new.status = 'live' then 'delivered'
    when new.status = 'submitted' then null  -- the requester replied themselves
    else 'update'
  end;

  if v_kind is not null then
    perform public.notify(
      new.requester_id, new.id, v_kind,
      new.reference || ' "' || new.title || '" is now: ' || coalesce(v_label, new.status)
        || coalesce('. ' || v_note, '')
    );
  end if;
  return null;
end;
$$;

create trigger requests_log_status_change
  after update of status on public.requests
  for each row execute function public.log_status_change();

-- "We received your idea" (rule 8).
create function public.notify_request_received()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  perform public.notify(
    new.requester_id, new.id, 'received',
    'We received your idea ' || new.reference || ' "' || new.title
      || '". The AI Foundry will review it and you can follow it under My requests.'
  );
  return null;
end;
$$;

create trigger requests_notify_received
  after insert on public.requests
  for each row execute function public.notify_request_received();

-- =====================================================================
-- 12. Actions the app calls (RPC)
-- =====================================================================

-- Record a decision and move the request in one step (PM only).
create function public.record_decision(
  p_request_id bigint,
  p_decision text,
  p_reason text default null,
  p_deferred_until date default null,
  p_duplicate_of bigint default null,
  p_redirected_to text default null
)
returns void
language plpgsql
security invoker
as $$
declare
  v_to text;
  v_reason text := nullif(trim(coalesce(p_reason, '')), '');
begin
  if not public.is_project_manager() then
    raise exception 'Only the Digital Project Manager can record decisions.';
  end if;

  v_to := case p_decision
    when 'accept' then 'backlog'
    when 'needs_details' then 'needs_details'
    when 'decline' then 'declined'
    when 'defer' then 'deferred'
    when 'duplicate' then 'duplicate'
    when 'redirect' then 'redirected'
    when 'advice_given' then 'advice_given'
  end;
  if v_to is null then
    raise exception 'Unknown decision "%".', p_decision;
  end if;
  if p_decision <> 'accept' and char_length(coalesce(v_reason, '')) < 5 then
    raise exception 'Give a reason (at least 5 characters). The requester will see it.';
  end if;
  if p_decision = 'accept' and not exists (
    select 1 from public.triage_scores t
    where t.request_id = p_request_id and t.simpler_answer_checked
  ) then
    raise exception 'Score the request and complete the "simpler answer" check before accepting it.';
  end if;
  if p_decision = 'duplicate' and not exists (
    select 1 from public.requests o where o.id = p_duplicate_of and o.id <> p_request_id
  ) then
    raise exception 'Choose the original request this duplicates.';
  end if;

  insert into public.decisions (request_id, decision, reason, decided_by)
  values (p_request_id, p_decision, v_reason, auth.uid());

  if p_decision = 'needs_details' then
    insert into public.request_messages (request_id, author_id, kind, body)
    values (p_request_id, auth.uid(), 'question', v_reason);
  end if;

  perform set_config(
    'app.status_note',
    coalesce(v_reason, 'Accepted into the backlog.')
      || case when p_decision = 'defer' and p_deferred_until is not null
              then ' Review on ' || to_char(p_deferred_until, 'DD Mon YYYY') || '.' else '' end,
    true
  );

  update public.requests
  set status = v_to,
      deferred_until = case when v_to = 'deferred' then p_deferred_until else deferred_until end,
      duplicate_of = case when v_to = 'duplicate' then p_duplicate_of else duplicate_of end,
      redirected_to = case when v_to = 'redirected' then nullif(trim(p_redirected_to), '') else redirected_to end
  where id = p_request_id;
  if not found then
    raise exception 'Request not found.';
  end if;
end;
$$;

-- Move through assessment and delivery stages (PM, or the allocated
-- engineer for delivery moves). Gates are checked by the trigger.
create function public.move_request(p_request_id bigint, p_to text, p_note text default null)
returns void
language plpgsql
security invoker
as $$
begin
  if p_to not in ('assessing', 'backlog', 'in_progress', 'business_testing', 'live', 'measuring', 'closed') then
    raise exception 'Use a decision to move a request to "%".', p_to;
  end if;
  perform set_config('app.status_note', coalesce(nullif(trim(p_note), ''), ''), true);
  update public.requests set status = p_to where id = p_request_id;
  if not found then
    raise exception 'Request not found, or you cannot change it.';
  end if;
end;
$$;

-- The requester answers a "needs details" question. Same reference; the
-- request goes back into the review queue as submitted.
create function public.reply_to_request(p_request_id bigint, p_body text)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  r public.requests;
  pm record;
begin
  select * into r from public.requests where id = p_request_id;
  if r.id is null or r.requester_id is distinct from auth.uid() then
    raise exception 'Request not found.';
  end if;
  if r.status <> 'needs_details' then
    raise exception 'This request is not waiting for a reply.';
  end if;
  if char_length(trim(coalesce(p_body, ''))) < 2 then
    raise exception 'Write your reply first.';
  end if;

  insert into public.request_messages (request_id, author_id, kind, body)
  values (p_request_id, auth.uid(), 'reply', left(trim(p_body), 2000));

  perform set_config('app.status_note', 'The requester replied with more details.', true);
  update public.requests set status = 'submitted' where id = p_request_id;

  for pm in select id from public.profiles where role = 'project_manager' loop
    perform public.notify(pm.id, r.id, 'reply', r.reference || ' "' || r.title || '": the requester has replied.');
  end loop;
end;
$$;

-- Reminders for requests waiting on the requester too long (rule 3).
-- At most one reminder per request per day. Returns how many were sent.
create function public.send_waiting_reminders()
returns integer
language plpgsql
security definer set search_path = ''
as $$
declare
  v_days integer;
  r record;
  v_count integer := 0;
begin
  if not public.is_project_manager() then
    raise exception 'Only the Digital Project Manager can send reminders.';
  end if;
  select waiting_threshold_days into v_days from public.app_settings;
  for r in
    select q.* from public.requests q
    where q.status = 'needs_details'
      and q.status_changed_at < now() - make_interval(days => v_days)
      and not exists (
        select 1 from public.notifications n
        where n.request_id = q.id and n.kind = 'reminder' and n.created_at > now() - interval '1 day'
      )
  loop
    perform public.notify(
      r.requester_id, r.id, 'reminder',
      'Reminder: ' || r.reference || ' "' || r.title || '" has been waiting for your reply for '
        || extract(day from now() - r.status_changed_at)::int || ' days.'
    );
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

-- Pipeline rows for every Foundry role, including the panel. Sensitive
-- requests are counted but their title is hidden from anyone who may not
-- read them, so the panel sees totals without the detail (§2).
create function public.pipeline_overview()
returns table (
  id bigint, reference text, title text, status text, su_team text, category text,
  source text, weighted_total numeric, max_total numeric, priority text,
  engineer_id uuid, engineer_name text, sensitive boolean, restricted boolean,
  created_at timestamptz, status_changed_at timestamptz
)
language sql
stable
security definer set search_path = ''
as $$
  select r.id, r.reference,
         case when v.can_read then r.title else 'Confidential request' end,
         r.status, r.business_area, r.category, r.source::text,
         t.weighted_total, t.max_total, public.priority_band(t.weighted_total),
         r.engineer_id, p.full_name, r.sensitive, not v.can_read,
         r.created_at, r.status_changed_at
  from public.requests r
  cross join lateral (
    select (not r.sensitive or public.is_project_manager() or r.engineer_id = auth.uid()) as can_read
  ) v
  left join public.triage_scores t on t.request_id = r.id
  left join public.profiles p on p.id = r.engineer_id
  where public.can_view_all();
$$;

-- Duplicate hint on the intake form: up to 3 existing, non-sensitive
-- requests whose titles share words with what is being typed.
create function public.similar_requests(p_title text)
returns table (id bigint, reference text, title text, status text)
language sql
stable
security definer set search_path = ''
as $$
  with words as (
    select distinct w
    from regexp_split_to_table(lower(coalesce(p_title, '')), '[^a-z0-9]+') as w
    where char_length(w) >= 4
      and w not in ('with', 'from', 'that', 'this', 'have', 'into', 'more', 'less',
                    'make', 'automatic', 'automate', 'automated', 'better', 'faster', 'easier', 'request', 'requests')
  ),
  scored as (
    select r.id, r.reference, r.title, r.status,
           (select count(*) from words where lower(r.title) like '%' || words.w || '%') as hits
    from public.requests r
    where not r.sensitive and r.status <> 'duplicate' and auth.uid() is not null
  )
  select id, reference, title, status from scored
  where hits > 0
  order by hits desc, id desc
  limit 3;
$$;

-- =====================================================================
-- 13. Audit trail: who changed what and when (§9)
-- =====================================================================
create table public.audit_log (
  id bigint generated always as identity primary key,
  table_name text not null,
  row_id text,
  action text not null,
  changed_by uuid,
  changed_at timestamptz not null default now(),
  changes jsonb
);
alter table public.audit_log enable row level security;
create policy "audit: PM reads" on public.audit_log for select to authenticated
  using (public.is_project_manager());

create function public.write_audit()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  v_new jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  v_old jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  v_changes jsonb;
begin
  if tg_op = 'UPDATE' then
    select jsonb_object_agg(n.key, jsonb_build_object('from', v_old -> n.key, 'to', n.value))
    into v_changes
    from jsonb_each(v_new) n
    where v_old -> n.key is distinct from n.value and n.key not in ('updated_at', 'status_changed_at');
    if v_changes is null then
      return null;
    end if;
  else
    v_changes := coalesce(v_new, v_old);
  end if;
  insert into public.audit_log (table_name, row_id, action, changed_by, changes)
  values (tg_table_name, coalesce(v_new ->> 'id', v_old ->> 'id', v_new ->> 'key', v_new ->> 'request_id'),
          lower(tg_op), auth.uid(), v_changes);
  return null;
end;
$$;

create trigger audit_requests after insert or update or delete on public.requests
  for each row execute function public.write_audit();
create trigger audit_triage after insert or update or delete on public.triage_scores
  for each row execute function public.write_audit();
create trigger audit_benefits after insert or update or delete on public.benefits
  for each row execute function public.write_audit();
create trigger audit_decisions after insert on public.decisions
  for each row execute function public.write_audit();
create trigger audit_criteria after update on public.criteria
  for each row execute function public.write_audit();
create trigger audit_bands after update on public.priority_bands
  for each row execute function public.write_audit();
create trigger audit_app_settings after update on public.app_settings
  for each row execute function public.write_audit();
create trigger audit_stages after update on public.stages
  for each row execute function public.write_audit();
create trigger audit_categories after insert or update on public.benefit_categories
  for each row execute function public.write_audit();
