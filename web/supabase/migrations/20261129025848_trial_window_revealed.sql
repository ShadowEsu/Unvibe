-- window_revealed: one more app-reported activation kind (ledger 662). The app sends it once through
-- POST /api/v1/trial/progress when its first main window is revealed at all (before window_shown's 3 s),
-- from sealed trial builds whether or not "Send setup progress" is on, and only after the launch usage
-- check has created the install row. Like every step it carries the step name with the random install
-- ID, the system and the app version the launch usage check already sends; the server keeps only
-- (install_key, kind, at). With window_shown it splits launches into: no reveal (the process ended
-- before its first paint), revealed but not shown (closed or minimized within 3 s), and shown. Same
-- retention as the other app-reported kinds (180 days).
--
-- Until this runs, the route answers 503 for the kind (the app retries next launch); an older web
-- deploy without the kind answers 400 (the app does not ask again).
--
-- Roll back: re-add the constraint without 'window_revealed' (rows with that kind must be deleted first).

begin;

-- Exactly one kind check, named trial_activation_kind_check (as 20261113070000 left it); anything else
-- stops the transaction so an old check under another name cannot survive next to the new one.
do $$
begin
  if (select count(*) from pg_constraint
      where conrelid = 'public.trial_activation'::regclass and contype = 'c'
        and pg_get_constraintdef(oid) like '%kind%') <> 1
     or not exists (select 1 from pg_constraint
      where conrelid = 'public.trial_activation'::regclass and contype = 'c'
        and conname = 'trial_activation_kind_check') then
    raise exception 'expected exactly one kind check on public.trial_activation, named trial_activation_kind_check';
  end if;
end
$$;

alter table public.trial_activation drop constraint if exists trial_activation_kind_check;
alter table public.trial_activation add constraint trial_activation_kind_check
  check (kind in (
    'sample', 'code',
    'onboarded', 'accessibility', 'signed_in', 'return',
    'accessibility_asked', 'level_answered', 'login_prompt_shown', 'login_prompt_accepted',
    'window_shown', 'window_revealed'
  ));

commit;
