-- One more campaign label, 'thanks' (BOSS ledger 662: the first-open panel after a download click; unvibe-growth's
-- funnel step "saw install help" in boss-handoff requests/unvibe-site/20261129-0316-unvibe-growth-install-help-step.md).
--
-- Why: the panel shown after a download click links its step-by-step help, /help/apple-could-not-verify and
-- /help/windows-protected-your-pc, with ?utm_source=thanks. Those pages are already counted per page (0016); the label
-- tells a load from the panel apart from one that came from search. Totals only, same privacy shape as 0013-0016.
--
-- APPLY THIS MIGRATION BEFORE MERGING THE SITE THAT SENDS 'thanks': without the row, every record_site_load call
-- carrying it is refused by the foreign key, so those help-page loads go uncounted until it is applied. Other
-- sources keep counting either way.
--
-- Rollback (only if no site_load_days, site_load_hours, site_load_pages, download_days or download_hours row references it):
--   delete from public.site_load_sources where source = 'thanks';

insert into public.site_load_sources (source) values
  ('thanks')
on conflict (source) do nothing;
