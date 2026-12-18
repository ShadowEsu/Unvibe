-- One more campaign label, 'fydemy' (BOSS ledger 699: Fydemy's coffee collab for Unvibe, whose partner link is
-- https://unvibe.site/beta?utm_source=fydemy&utm_medium=partner&utm_campaign=coffee-2612).
--
-- Why: Fydemy asked for the link's conversion numbers on 18 Jan. Without the row, loads and download clicks from the link
-- count as 'other', mixed with every unlisted label. Totals only, same privacy shape as 0013-0017.
--
-- APPLY THIS MIGRATION BEFORE MERGING THE SITE THAT COUNTS 'fydemy': without the row, every record_site_load and
-- record_download call carrying it is refused by the foreign key, so those loads go uncounted until it is applied.
-- Other sources keep counting either way.
--
-- Rollback (only if no site_load_days, site_load_hours, site_load_pages, download_days or download_hours row references it):
--   delete from public.site_load_sources where source = 'fydemy';

insert into public.site_load_sources (source) values
  ('fydemy')
on conflict (source) do nothing;
