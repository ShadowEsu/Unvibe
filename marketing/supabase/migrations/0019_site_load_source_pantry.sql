-- One more campaign label, 'pantry' (BOSS ledger 699: the QR code printed for Fydemy's coffee collab for Unvibe opens
-- https://unvibe.site/?utm_source=pantry).
--
-- Why: Fydemy asked for the link's conversion numbers on 18 Jan. Without the row, loads and download clicks from the QR
-- count as 'other', mixed with every unlisted label. Totals only, same privacy shape as 0013-0018.
--
-- APPLY THIS MIGRATION BEFORE MERGING THE SITE THAT COUNTS 'pantry': without the row, every record_site_load and
-- record_download call carrying it is refused by the foreign key, so those loads go uncounted until it is applied.
-- Other sources keep counting either way.
--
-- Rollback (only if no site_load_days, site_load_hours, site_load_pages, download_days or download_hours row references it):
--   delete from public.site_load_sources where source = 'pantry';

insert into public.site_load_sources (source) values
  ('pantry')
on conflict (source) do nothing;
