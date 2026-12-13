-- 692: Pro unlocked free for any signed-in user who has submitted app feedback.
-- Source of truth for the "feedback Pro" entitlement. The billing store checks this
-- table when resolving effectivePlan: a row here means plan = 'pro' (unless the user
-- already has 'teams', which is higher). No RLS read policy: only the service role reads.

begin;

create table if not exists feedback_pro_grants (
  user_id uuid primary key references auth.users(id) on delete cascade,
  granted_at timestamptz not null default now()
);

alter table feedback_pro_grants enable row level security;

-- Index not needed: primary key index covers the single-row lookup in overview().

comment on table feedback_pro_grants is
  'Row 692: users who submitted feedback and received permanent Pro.';

commit;
