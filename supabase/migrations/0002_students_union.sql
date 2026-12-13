-- Focus the prototype on Students' Union staff.
-- Replaces the university business areas with Students' Union teams.
-- Run after 0001 (also safe if you already ran 0001 and seeded old data:
-- any old area is moved to 'Other'; then run `npm run seed -- --reset`).
-- Keep this list in step with SU_TEAMS in src/lib/types.ts.

alter table public.requests drop constraint if exists requests_business_area_check;

update public.requests
set business_area = 'Other'
where business_area not in (
  'Advice Service', 'Student Voice and Representation', 'Clubs and Societies',
  'Volunteering', 'Events and Welcome', 'Marketing and Communications',
  'Membership and Elections', 'Commercial (Shop and Bar)', 'Finance',
  'HR and Operations', 'Other'
);

alter table public.requests add constraint requests_business_area_check check (
  business_area in (
    'Advice Service', 'Student Voice and Representation', 'Clubs and Societies',
    'Volunteering', 'Events and Welcome', 'Marketing and Communications',
    'Membership and Elections', 'Commercial (Shop and Bar)', 'Finance',
    'HR and Operations', 'Other'
  )
);

comment on column public.requests.business_area is
  'The Students'' Union team the request comes from';
