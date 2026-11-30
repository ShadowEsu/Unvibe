# Dependency license report

Generated 2026-07-11 from the installed `node_modules` of `app/` and `web/` (direct + transitive).
Regenerate with the license-scan commands in the repo history, or a tool like `license-checker`.

## Summary by license type
| License | Count | Restrictive? |
|---|---|---|
| MIT | ~93 | No |
| ISC | 6 | No |
| Apache-2.0 | 5 | No (permissive; patent grant) |
| BSD-3-Clause | 4 | No |
| BSD-2-Clause | 3 | No |
| CC-BY-4.0 | 1 | No (attribution only; build-time data) |
| 0BSD | 1 | No |
| MIT OR CC0-1.0 | 1 | No |

## Notable non-MIT/ISC dependencies
| Package | License | Notes |
|---|---|---|
| typescript | Apache-2.0 | Dev/build only |
| @swc/counter, @swc/helpers | Apache-2.0 | Transitive (Next.js) |
| sumchecker | Apache-2.0 | Transitive (electron download) |
| caniuse-lite | CC-BY-4.0 | Build-time browser data; **attribution required** if redistributed |
| extract-zip, http-cache-semantics, webidl-conversions | BSD-2-Clause | Transitive |
| global-agent, roarr, source-map-js, sprintf-js | BSD-3-Clause | Transitive |
| tslib | 0BSD | Transitive |
| type-fest | MIT OR CC0-1.0 | Transitive |

## Findings
- **No copyleft licenses** (no GPL / AGPL / LGPL / MPL / EPL / SSPL) were found in the dependency tree.
- All licenses are permissive and compatible with a proprietary, closed-source distribution.
- **Action item:** if the app ever redistributes `caniuse-lite` data verbatim, include CC-BY-4.0
  attribution. Bundled build output does not typically trigger this, but confirm before release.
- **Action item:** ship a `THIRD-PARTY-NOTICES` file with the packaged app (aggregate the license
  texts). Recommended generator: `npx license-checker --production --files ./THIRD-PARTY`.

## Images and media
Every photo or illustration we ship that we didn't make ourselves, with its source and licence. Add a row before adding one.

| File | Where it's used | Source | Licence |
|---|---|---|---|
| `marketing/public/hero/golden-gate-band-1600.webp`, `-800.webp` | The photo band on /beta, /releases, /resources, /build and the 404 page | "Golden Gate Bridge at Purple sunset", Umer Sayyam, 2015: https://commons.wikimedia.org/wiki/File:Golden_Gate_Bridge_at_Purple_sunset.jpg (from https://unsplash.com/photos/SHP1t8EduMY) | CC0 1.0 (public domain dedication). Commons has reviewed the licence ("Files from external sources with reviewed licenses"). No credit required |
| `marketing/public/badges/*` (7 files; source and date of each in `marketing/public/badges/BADGES.md`) | Footer "Listed on" on every page and /listed-on | Each directory's own listing badge, copied unchanged on 2026-10-28 from smolstartup.com, toolindex.net (2), launchbuff.com, and vibecoding.app (2026-11-06); the DevRove and AI Tool Discovery SVGs (70 KB and 2.5 MB) rasterized to WebP at 2x with no other change | Badges each directory offers listed products to display, linking back to the listing. No separate licence stated; remove one if its directory asks |
| `marketing/public/sponsors/mongodb-logo.svg` | The startup-programs list on the homepage, /investors and /about (MongoDB for Startups) | MongoDB's horizontal logo (leaf and wordmark, slate blue), the file MongoDB serves on its brand resources page, https://www.mongodb.com/company/newsroom/brand-resources (https://webimages.mongodb.com/_com_assets/cms/kuyjf3vea2hg34taa-horizontal_default_slate_blue.svg), downloaded unmodified on 2026-10-28 (sha256 9f5435c8be18a834b2c2f8c4c03f117a997646c660fd6f28e3b6869a1bc2fcc1) | MongoDB trademark, used under the MongoDB Trademark Standards for Use (https://www.mongodb.com/legal/trademark-usage-guidelines) and the brand resources page rules: never edited, recoloured or reconfigured (leaf included), "MongoDB®" at first use, nothing that suggests sponsorship, endorsement or affiliation, and smaller than Unvibe's own mark. No file licence on the page restricts commercial use. The other nine programs are named in plain text only (Security ruling, 28 Oct 2026): PostHog's brand files are PolyForm Strict, GitLab's guidelines refuse logo use on websites, Google asks first for sponsorship and partnership uses, OpenAI requires co-branding approval, Linear forbids combining its files with other graphics, and the rest have no published permission. Text notices: "GitLab™" at first use with GitLab's trademark line, and Salesforce's trademark line |
| `marketing/public/d/bg/hero-bubbles-*` (4 files) and the link cards drawn on it in `marketing/public/og/`, including the per-page title cards (`PAGE_CARDS` in `marketing/src/lib/pageMeta.ts`, rendered by Marketing to Design's template with each page's own title, the Vibe mark and the site's Playfair Display and Inter, SIL OFL 1.1; sources in boss-handoff `agents/sol/sol-images/og.noindex`) | The homepage hero background and the link previews | "Bubbles on seawater", Tim Marshall: https://commons.wikimedia.org/wiki/File:Bubbles_on_seawater_(Unsplash_mxPgL7cG_QQ).jpg (from https://unsplash.com/photos/mxPgL7cG_QQ), blurred and mapped to the site's violets; treatment in `marketing/public/d/bg/PROVENANCE.md` | CC0 (public domain dedication), per Commons. No credit required |

Made by us, no third-party source:
- `marketing/public/hero/dusk-field.webp`, `dusk-field-800.webp` (site background, the unsubscribe page, /activate) and `app/src/renderer/{companion,widget}/dusk-field.webp` (app window backdrop): CSS gradients in the site palette, rendered to WebP. No photo is involved.
- The link cards in `marketing/public/og/`, drawn by Design from the app's own screenshots and the site's fonts and gradient.
- The homepage demo `marketing/public/videos/unvibe-demo-v1-36f2e404.mp4`, its posters (`-poster.webp`, `-poster-720.webp`) and captions (`.en.vtt`), cut by Marketing (provenance: `~/marketing-work/unvibe-devpost/out/unvibe-site-v1-provenance.txt`). Picture: "existing real Unvibe 0.1.43 Python, SQL, React and Change Brief recordings, played at 1x" plus real app screenshots (0.1.44 History and Windows panels, the 2026-10-27 product gallery); "No generated product imagery." Music: "MUSIC ONLY. Original instrumental synthesis from ~/marketing-work/music/bed.py, unvibe-pulse preset, 112 BPM, seed 31. No samples, third-party track or sound effects." Fonts in the frames: Bricolage Grotesque, Instrument Serif, Inter (SIL Open Font License 1.1). Rendered with Remotion under its free licence for individuals and small companies (https://www.remotion.dev/docs/license/pricing, rechecked 2026-10-28).

Removed on 2026-10-27: a Golden Gate photo watermarked by its photographer, used without a licence, plus everything derived from it: two blurred backgrounds, `unvibe-social-preview-v6.png`, the app backdrops, a copy on the API's `/activate/` path, and eight unlinked app screenshots in `marketing/public/product/` that showed it as the window backdrop. The press screenshots in `marketing/public/press/site/` were re-shot from the fixed site, and the home demo video and its posters keep their frames with the backdrop behind the panel swapped for the colour field. Never ship an image whose source and licence aren't in this table.

This report is informational and not a legal opinion. Have counsel confirm before launch.
