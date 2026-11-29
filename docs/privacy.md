# Privacy and context handling — engineering status

This file describes implemented behavior and remaining work. It is not the public Privacy Policy.
Legal drafts in `docs/legal/` still require attorney and founder approval.

## Implemented now

- The Electron main process owns network requests; sandboxed renderers have no Node or network
  access.
- The desktop sends the selected snippet, a follow-up question, or a Chat message only after the
  local secret scanner (`app/src/core/secretFilter.ts`) runs. Known keys, tokens, private-key
  headers, database URLs with passwords, and password-style assignments hard-block transmission.
  Suspect high-entropy values in an explanation request require an explicit confirmation; Chat
  and lesson questions have no confirmation step, so any finding stops the message.
- Raw selected code is used for the model request but is not included in the learning event sent
  to the persistence API. Synced learning records contain metadata such as timestamp, local date,
  timezone, level, line count, language, source app, outcome, project, and concept.
- Billing analytics are restricted to enumerated lifecycle events, plan/interval identifiers,
  seat counts, and aggregate usage. Source code, repository contents, prompts, explanations, and
  invitation tokens are not written to analytics or billing audit metadata.
- Real-provider endpoints require a valid server-side bearer session. The mock provider remains
  available without an account for local development. `/api/v1/reviews` now matches comprehension:
  session or sealed trial when a cloud provider is configured, plus a 120,000 character context cap.
- Desktop account tokens are persisted only through Electron `safeStorage`. If OS-backed
  encryption is unavailable, account mode fails closed and local-only use remains available.
- Sign-out revokes the current server token. Opaque sessions expire after 30 days. Account
  deletion removes server records and sessions, then clears local learning and closes widgets.
- `.env`, private keys, build output, dependencies, and common credential files are excluded from
  version control. The committed secret-filter tests contain fake key patterns only.
- Feedback (`marketing/src/app/feedback/route.ts`) stores the rating, the message (control
  characters stripped), the source, an optional email, page and app version. It stores no IP and
  no IP hash (`site_feedback.ip_hash` is nullable and is no longer written; rows written before
  this change still hold one until someone clears the column). The rate limit (5
  sends per 10 minutes) keys an in-memory map in each server instance on a SHA-256 of the client
  IP (`hashIp`); that key is never stored or sent, and it lasts until the instance restarts or the
  map passes 5,000 keys. The server and the desktop app send no analytics event for a feedback send;
  on the website, if the visitor pressed Allow on the analytics bar, `FeedbackWidget` records one
  Mixpanel `feedback_submitted` event with the star rating.
- "Remind me tomorrow to test what I learned" (`app/src/main/testReminder.ts`): an unticked box
  under the first explanation of the user's own code. Ticked, the local store keeps the lesson id
  and a due time (10:00 the next day); main shows one OS notification on this computer when it is
  due (or at the next launch after), and clicking it opens that lesson's quiz in the companion.
  The reminder sends nothing; the quiz sends what Test me always sends. Settings › Sound & alerts
  turns it off, and Erase everything removes it.

## Not implemented or not verified

- Full per-repository consent and a preview of the exact complete payload are not implemented in
  the desktop selection flow. The current consent screen appears only when the secret scan finds a
  suspect value.
- The desktop does not index repositories in the background and currently has no repository
  disconnect UI because repository indexing is not a beta feature.
- Supabase RLS, deletion cascades, managed encryption, and User A/User B isolation have been
  reviewed in migrations but not proven against a staging project in this run.
- Provider retention and model-training promises depend on the selected provider contract and
  deployment settings; they must be verified before public legal copy makes those claims.
- The desktop app has no analytics SDK. Its build has no PostHog, Mixpanel or other analytics
  client, and `productEvent` (`app/src/core/productEvents.ts`) does nothing. What it does send
  about setup is listed below (setup progress, off by default from 0.1.45, with a switch to turn it
  on; two once-only messages, `window_shown` and the optional `heard_from` answer, are sent with
  that switch off too). The
  website's Mixpanel tracking is described on unvibe.site/privacy. Incident-response
  alerting is still not configured.
- Without an account, each cloud explanation and the launch usage check carry a random install ID
  (`app/src/main/backend.ts` `aiAuthHeaders`), the OS family (`mac`/`win`) and the app version.
  The server stores, per hashed install ID: when the app first started, its OS family and starting
  version (set once), explanation counts, and the first time it explained the setup sample, its
  own code, and again on a later day in its first week (`return`). Signed in, the app sends only
  the session token.
- Sealed trial builds also send write-once setup progress to `POST /api/v1/trial/progress`
  (`app/src/main/progress.ts`): setup finished, Accessibility asked and allowed (Mac), signed in
  (UTC day only), level question answered, and the launch-at-login question shown and accepted
  (`app/src/main/main.ts`, `askLaunchAtLogin`). One timestamp per step, no code, file names, email
  or IP. Settings, Privacy & Data, "Send setup progress" turns these on (off by default from 0.1.45;
  updating switches existing installs off once; 0.1.44's switch reads "Send anonymous setup
  progress" and starts on); it does not
  cover the rows above, which come from requests the app makes anyway. Both are described on
  unvibe.site/privacy and in `app/PRIVACY.md`.
- From 0.1.52, sealed trial builds send one more write-once step on the same route, `window_shown`,
  with "Send setup progress" on or off: the companion window was revealed and is still visible 3 s
  later (`noteWindowShown` in `app/src/main/progress.ts`, called from `createCompanion` in
  `app/src/main/windows.ts`). It carries the step name with the install ID, OS family and app
  version; the server keeps only the step and its arrival time, in `trial_activation`, whose
  app-reported rows are deleted after 180 days by a monthly manual run (no cron yet;
  `web/supabase/migrations/20261025120000_trial_funnel.sql`). It tells an install a person opened
  apart from an automatic one.
- If you type an answer to the optional first-run question "Where did you hear about Unvibe?" and
  press Continue, it is sent once to Unvibe with this install's random ID, even with setup progress
  off, and kept with the anonymous install record for 12 months after the install started, with any
  email address or phone number in it removed; leave it blank and nothing is sent. (Step
  `heard_from` on the same route, sealed trial builds only, up to 200 characters, stored in
  `trial_installs.heard_from`, cleared by the daily `trial-heard-from-12-months` pg_cron job, never
  on the stats page, in a log line or in analytics.)

## Required before inviting external beta users

Run the staging RLS/deletion matrix, verify provider data-use settings, add the complete context
preview and consent record if repository context is enabled, and have the public Terms and Privacy
Policy approved. Do not describe the product as local-only: filtered selected code is transmitted
to the configured backend/model provider for cloud explanations.
