-- AI Foundry prototype: initial schema
-- Run this once in the Supabase SQL editor (or with `supabase db push`).
-- TEST DATA ONLY: never store real LSBU staff or request data here.

-- ---------- Types ----------
create type app_role as enum ('requester', 'engineer', 'project_manager', 'panel');
create type request_status as enum (
  'submitted', 'triage', 'backlog', 'in_progress',
  'delivered', 'measuring', 'closed', 'rejected'
);
create type request_source as enum ('front_door', 'hackathon');
create type benefit_category as enum (
  'efficiency', 'financial', 'service', 'risk', 'data', 'strategic'
);
create type benefit_unit as enum ('hours', 'gbp', 'other');

-- ---------- Profiles (one per signed-in user) ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  role app_role not null default 'requester',
  created_at timestamptz not null default now()
);

-- Every new user starts as a requester. Roles are changed by an admin
-- (the seed script, or the Table Editor), never by the user themselves.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Role helpers used by the security policies below.
create function public.current_role_is(roles app_role[])
returns boolean
language sql
stable
security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = any (roles)
  );
$$;

create function public.can_view_all() returns boolean
language sql stable as $$
  select public.current_role_is(array['engineer', 'project_manager', 'panel']::public.app_role[]);
$$;

create function public.can_manage() returns boolean
language sql stable as $$
  select public.current_role_is(array['engineer', 'project_manager']::public.app_role[]);
$$;

-- ---------- Requests (the Digital Front Door intake) ----------
create table public.requests (
  id bigint generated always as identity primary key,
  title text not null check (char_length(title) between 5 and 120),
  description text not null check (char_length(description) between 20 and 2000),
  business_area text not null check (
    business_area in ('Estates', 'IT', 'Legal', 'Procurement', 'HR', 'Finance', 'Other')
  ),
  source request_source not null default 'front_door',
  current_process text check (char_length(current_process) <= 1000),
  expected_benefit text check (char_length(expected_benefit) <= 1000),
  requester_id uuid not null default auth.uid() references public.profiles (id),
  status request_status not null default 'submitted',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index requests_status_idx on public.requests (status);
create index requests_requester_idx on public.requests (requester_id);

-- ---------- Triage scores (one per request) ----------
-- Each criterion: 1 = least favourable, 5 = most favourable.
create table public.triage_scores (
  request_id bigint primary key references public.requests (id) on delete cascade,
  strategic_alignment smallint not null check (strategic_alignment between 1 and 5),
  benefit_potential smallint not null check (benefit_potential between 1 and 5),
  complexity smallint not null check (complexity between 1 and 5),
  resource_requirements smallint not null check (resource_requirements between 1 and 5),
  speed_to_value smallint not null check (speed_to_value between 1 and 5),
  total smallint generated always as (
    strategic_alignment + benefit_potential + complexity
    + resource_requirements + speed_to_value
  ) stored,
  notes text check (char_length(notes) <= 1000),
  scored_by uuid not null default auth.uid() references public.profiles (id),
  scored_at timestamptz not null default now()
);

-- ---------- Status history (the audit trail the requester sees) ----------
create table public.status_history (
  id bigint generated always as identity primary key,
  request_id bigint not null references public.requests (id) on delete cascade,
  from_status request_status,
  to_status request_status not null,
  note text check (char_length(note) <= 500),
  changed_by uuid references public.profiles (id),
  changed_at timestamptz not null default now()
);

create index status_history_request_idx on public.status_history (request_id);

-- Log the first "submitted" entry automatically.
create function public.log_request_created()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.status_history (request_id, from_status, to_status, note, changed_by)
  values (new.id, null, new.status, 'Request submitted', new.requester_id);
  return new;
end;
$$;

create trigger on_request_created
  after insert on public.requests
  for each row execute function public.log_request_created();

-- Change status and record it in one step. Runs with the caller's
-- permissions, so the security policies still apply.
create function public.change_request_status(
  p_request_id bigint,
  p_to request_status,
  p_note text default null
)
returns void
language plpgsql
security invoker
as $$
declare
  v_from public.request_status;
begin
  if not public.can_manage() then
    raise exception 'Only the AI Foundry team can change status';
  end if;

  select status into v_from from public.requests where id = p_request_id;
  if v_from is null then
    raise exception 'Request % not found', p_request_id;
  end if;
  if v_from = p_to then
    return;
  end if;

  update public.requests
    set status = p_to, updated_at = now()
    where id = p_request_id;

  insert into public.status_history (request_id, from_status, to_status, note, changed_by)
    values (p_request_id, v_from, p_to, nullif(trim(p_note), ''), auth.uid());
end;
$$;

-- ---------- Benefits ----------
create table public.benefits (
  id bigint generated always as identity primary key,
  request_id bigint not null references public.requests (id) on delete cascade,
  category benefit_category not null,
  description text not null check (char_length(description) between 3 and 300),
  amount numeric(12, 2) not null check (amount >= 0),
  unit benefit_unit not null default 'hours',
  is_realised boolean not null default false,
  recorded_by uuid not null default auth.uid() references public.profiles (id),
  created_at timestamptz not null default now()
);

create index benefits_request_idx on public.benefits (request_id);

-- Rolling totals by category for the governance dashboard.
create view public.benefit_totals
with (security_invoker = true) as
select
  category,
  unit,
  sum(amount) filter (where is_realised) as realised,
  sum(amount) filter (where not is_realised) as estimated,
  count(*) as entries
from public.benefits
group by category, unit;

-- ---------- Row Level Security ----------
alter table public.profiles enable row level security;
alter table public.requests enable row level security;
alter table public.triage_scores enable row level security;
alter table public.status_history enable row level security;
alter table public.benefits enable row level security;

-- Profiles: see your own; Foundry roles can see everyone's name and role.
create policy "profiles: read own or all for foundry"
  on public.profiles for select to authenticated
  using (id = auth.uid() or public.can_view_all());

-- Requests
create policy "requests: requester sees own, foundry sees all"
  on public.requests for select to authenticated
  using (requester_id = auth.uid() or public.can_view_all());

create policy "requests: anyone signed in can submit their own"
  on public.requests for insert to authenticated
  with check (requester_id = auth.uid() and status = 'submitted');

create policy "requests: foundry can update"
  on public.requests for update to authenticated
  using (public.can_manage())
  with check (public.can_manage());

-- Triage scores: Foundry only (requesters see the status, not the scores).
create policy "triage: foundry reads"
  on public.triage_scores for select to authenticated
  using (public.can_view_all());

create policy "triage: foundry writes"
  on public.triage_scores for insert to authenticated
  with check (public.can_manage());

create policy "triage: foundry updates"
  on public.triage_scores for update to authenticated
  using (public.can_manage())
  with check (public.can_manage());

-- Status history: the requester can see the history of their own requests.
create policy "history: requester own, foundry all"
  on public.status_history for select to authenticated
  using (
    public.can_view_all()
    or exists (
      select 1 from public.requests r
      where r.id = request_id and r.requester_id = auth.uid()
    )
  );

create policy "history: foundry inserts"
  on public.status_history for insert to authenticated
  with check (public.can_manage());

-- Benefits
create policy "benefits: requester own, foundry all"
  on public.benefits for select to authenticated
  using (
    public.can_view_all()
    or exists (
      select 1 from public.requests r
      where r.id = request_id and r.requester_id = auth.uid()
    )
  );

create policy "benefits: foundry inserts"
  on public.benefits for insert to authenticated
  with check (public.can_manage());

create policy "benefits: foundry deletes"
  on public.benefits for delete to authenticated
  using (public.can_manage());
