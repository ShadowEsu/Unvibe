-- Per-day load counts by referrer host, in-app browser and bot flag (BOSS ledger 679: "so 'none' splits into real
-- sources"; growth: add page so search traffic can be split per page, and track referrer on download clicks).
-- The site's middleware reads the Referer header and user-agent on every counted load and posts one increment here
-- alongside the existing source/page counters (siteLoads.ts). Same privacy shape as 0013-0017: totals only, no
-- visitor ID, IP address, full user-agent, full referrer URL, query string or per-request row. The referrer host
-- is mapped to a closed allowlist (like site_load_sources); the browser tag and bot flag are derived server-side.
--
-- APPLY THIS MIGRATION BEFORE MERGING THE SITE THAT POSTS VISIBILITY DATA: without these tables and functions,
-- every record_site_load / record_download call carrying the new parameters gets PostgREST 404 PGRST202, so every
-- count is lost. The previous-arity versions from 0016 and 0015 stay so the deployment running before the merge
-- keeps counting:
--   drop function if exists public.record_site_load(date, smallint, text, text);
--   drop function if exists public.record_download(date, smallint, text, text);
--
-- Rollback (additive only; nothing else reads these yet):
--   drop function if exists public.record_site_load(date, smallint, text, text, text, text, boolean);
--   drop function if exists public.record_download(date, smallint, text, text, text, text, boolean);
--   drop table if exists public.site_load_visibility;
--   drop table if exists public.download_visibility;
--   drop table if exists public.site_load_referrers;
--   drop table if exists public.site_load_browsers;

-- Closed allowlist: referrer hosts we recognise. Anything else maps to 'other'; no referrer maps to 'direct'.
create table if not exists public.site_load_referrers (
  referrer text primary key check (referrer ~ '^[a-z0-9]{1,40}$')
);

insert into public.site_load_referrers (referrer) values
  ('direct'), ('other'),
  -- Search engines
  ('google'), ('bing'), ('duckduckgo'), ('yahoo'), ('baidu'), ('yandex'), ('ecosia'),
  -- Social / content
  ('instagram'), ('youtube'), ('linkedin'), ('x'), ('facebook'), ('threads'), ('tiktok'),
  ('reddit'), ('pinterest'), ('whatsapp'), ('telegram'), ('discord'), ('mastodon'),
  -- Developer
  ('github'), ('stackoverflow'), ('medium'), ('devto'), ('hackernews'), ('producthunt')
on conflict (referrer) do nothing;

-- Closed allowlist: in-app browser webview markers detected from user-agent.
create table if not exists public.site_load_browsers (
  browser text primary key check (browser ~ '^[a-z]{1,20}$')
);

insert into public.site_load_browsers (browser) values
  ('normal'), ('instagram'), ('youtube'), ('linkedin'), ('x'), ('facebook'), ('tiktok')
on conflict (browser) do nothing;

-- Per-day page-load counts by (page, referrer, browser, bot). Growth asked for page so search traffic can be
-- split per /explain page vs /. The page allowlist is the same as site_load_pages (countedPages.json, else 'other').
create table if not exists public.site_load_visibility (
  day      date    not null,
  page     text    not null check (page = 'other' or page ~ '^/[a-z0-9/-]{0,120}$'),
  referrer text    not null references public.site_load_referrers (referrer),
  browser  text    not null references public.site_load_browsers (browser),
  is_bot   boolean not null default false,
  count    bigint  not null default 1 check (count >= 0),
  primary key (day, page, referrer, browser, is_bot)
);

-- Per-day download-click counts by (asset, referrer, browser, bot). Growth asked for referrer on downloads so an
-- Instagram visitor who clicks download is visible in the click count even without utm_source.
create table if not exists public.download_visibility (
  day      date    not null,
  asset    text    not null check (asset in ('mac', 'mac_intel', 'windows')),
  referrer text    not null references public.site_load_referrers (referrer),
  browser  text    not null references public.site_load_browsers (browser),
  is_bot   boolean not null default false,
  count    bigint  not null default 1 check (count >= 0),
  primary key (day, asset, referrer, browser, is_bot)
);

alter table public.site_load_referrers enable row level security;
alter table public.site_load_browsers enable row level security;
alter table public.site_load_visibility enable row level security;
alter table public.download_visibility enable row level security;

-- Extended record_site_load: writes the existing day/hour/page rows AND the new visibility row.
create or replace function public.record_site_load(
  p_day      date,
  p_hour     smallint,
  p_page     text,
  p_source   text,
  p_referrer text,
  p_browser  text,
  p_is_bot   boolean
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  if p_day is null or p_hour is null or p_page is null or p_source is null
    or p_referrer is null or p_browser is null or p_is_bot is null
    or p_hour < 0 or p_hour > 23 then
    raise exception 'invalid site load';
  end if;

  -- Existing counters (unchanged from 0016).
  insert into public.site_load_days as d (day, source, count)
  values (p_day, p_source, 1)
  on conflict (day, source) do update
    set count = d.count + 1;

  insert into public.site_load_hours as h (day, hour, source, count)
  values (p_day, p_hour, p_source, 1)
  on conflict (day, hour, source) do update
    set count = h.count + 1;

  insert into public.site_load_pages as p (day, page, source, count)
  values (p_day, p_page, p_source, 1)
  on conflict (day, page, source) do update
    set count = p.count + 1;

  -- New visibility counter.
  insert into public.site_load_visibility as v (day, page, referrer, browser, is_bot, count)
  values (p_day, p_page, p_referrer, p_browser, p_is_bot, 1)
  on conflict (day, page, referrer, browser, is_bot) do update
    set count = v.count + 1;
end;
$$;

-- Extended record_download: writes the existing day/hour rows AND the new visibility row.
create or replace function public.record_download(
  p_day      date,
  p_hour     smallint,
  p_asset    text,
  p_source   text,
  p_referrer text,
  p_browser  text,
  p_is_bot   boolean
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  if p_day is null or p_hour is null or p_source is null or p_asset is null
    or p_referrer is null or p_browser is null or p_is_bot is null
    or p_asset not in ('mac', 'mac_intel', 'windows')
    or p_hour < 0 or p_hour > 23 then
    raise exception 'invalid download';
  end if;

  -- Existing counters (unchanged from 0015).
  insert into public.download_days as d (day, asset, source, count)
  values (p_day, p_asset, p_source, 1)
  on conflict (day, asset, source) do update
    set count = d.count + 1;

  insert into public.download_hours as h (day, hour, asset, source, count)
  values (p_day, p_hour, p_asset, p_source, 1)
  on conflict (day, hour, asset, source) do update
    set count = h.count + 1;

  -- New visibility counter.
  insert into public.download_visibility as v (day, asset, referrer, browser, is_bot, count)
  values (p_day, p_asset, p_referrer, p_browser, p_is_bot, 1)
  on conflict (day, asset, referrer, browser, is_bot) do update
    set count = v.count + 1;
end;
$$;

revoke all on table public.site_load_referrers from public, anon, authenticated;
revoke all on table public.site_load_browsers from public, anon, authenticated;
revoke all on table public.site_load_visibility from public, anon, authenticated;
revoke all on table public.download_visibility from public, anon, authenticated;
revoke all on function public.record_site_load(date, smallint, text, text, text, text, boolean)
  from public, anon, authenticated;
revoke all on function public.record_download(date, smallint, text, text, text, text, boolean)
  from public, anon, authenticated;
grant select on table public.site_load_referrers to service_role;
grant select on table public.site_load_browsers to service_role;
grant select, insert, update on table public.site_load_visibility to service_role;
grant select, insert, update on table public.download_visibility to service_role;
grant execute on function public.record_site_load(date, smallint, text, text, text, text, boolean)
  to service_role;
grant execute on function public.record_download(date, smallint, text, text, text, text, boolean)
  to service_role;
