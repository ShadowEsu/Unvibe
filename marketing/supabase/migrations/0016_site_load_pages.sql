-- Page loads per Pacific day by page and campaign label (ledger 653, site idea 3: "count visits per page and where
-- they came from, as a day and a number only").
--
-- Why: the day and hour totals (0013, 0015) say how many pages were loaded and which utm_source brought them, but
-- not which page, so no page can be ranked and every site change is a guess (Mixpanel sees only visitors who press
-- Allow: 4 page views in 7 days).
--
-- Privacy shape, same as 0013-0015: totals only, no visitor ID, IP address, user agent, referrer, query string or
-- per-request row; the day comes from the server. The page is one of the site's own public pages, sent only when the
-- address is exactly on the list in marketing/src/lib/countedPages.json (the sitemap plus the page routes, minus the
-- private pages, which are never counted); any other address is stored as 'other', so a mistyped or made-up address
-- is never kept. The column's check allows only that shape. Days only, no hour: the hour tables already match a
-- burst to an upload, and a page by hour by source would slice small numbers thinner than they can bear.
--
-- record_site_load gains p_page and writes the day row, the hour row and the page row in one call. APPLY THIS
-- MIGRATION BEFORE MERGING THE SITE THAT POSTS p_page: main deploys on merge, and a deployment posting p_page against
-- a database without this function gets PostgREST 404 PGRST202 on every call, so every page-load count is lost until
-- it is applied. The three-parameter version from 0015 stays so the deployment running before the merge keeps
-- counting; it can be dropped once that deployment is gone:
--   drop function if exists public.record_site_load(date, smallint, text);
--
-- Rollback (additive only; nothing else reads site_load_pages). Merge a revert of the site change first, then:
--   drop function if exists public.record_site_load(date, smallint, text, text);
--   drop table if exists public.site_load_pages;
--
-- Read (service role or the SQL editor), the last 7 Pacific days by page, with the campaign labels that brought them:
--   select page, sum(n) as loads,
--          string_agg(source || ' ' || n, ', ' order by n desc) filter (where source <> 'none') as labels
--   from (select page, source, sum(count) as n from public.site_load_pages
--         where day > (now() at time zone 'America/Los_Angeles')::date - 7 group by page, source) s
--   group by page order by loads desc;

create table if not exists public.site_load_pages (
  day    date   not null,
  page   text   not null check (page = 'other' or page ~ '^/[a-z0-9/-]{0,120}$'),
  source text   not null references public.site_load_sources (source),
  count  bigint not null default 0 check (count >= 0),
  primary key (day, page, source)
);

alter table public.site_load_pages enable row level security;

create or replace function public.record_site_load(p_day date, p_hour smallint, p_page text, p_source text)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  if p_day is null or p_hour is null or p_page is null or p_source is null or p_hour < 0 or p_hour > 23 then
    raise exception 'invalid site load';
  end if;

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
end;
$$;

revoke all on table public.site_load_pages from public, anon, authenticated;
revoke all on function public.record_site_load(date, smallint, text, text) from public, anon, authenticated;
grant select, insert, update on table public.site_load_pages to service_role;
grant execute on function public.record_site_load(date, smallint, text, text) to service_role;
