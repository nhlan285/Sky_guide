# Current state

## 2027-01-01 — Live data, season stage, wardrobe of real pictures, 32 instruments

Branch `feature/season-stage`. Plan and the owner's six decisions: [UPGRADE_2027](plan/UPGRADE_2027.md). The owner approved the
release into `develop` and `main` in advance, each once the checks pass.

What changed:
- `data/live/` is a new layer next to the pinned releases, built by `scripts/live/sync.mjs` from the npm package `skygame-data`
  and the Sky Wiki. `.github/workflows/data-sync.yml` runs it every day, checks the result and publishes it, or stops and opens
  an issue: [DATA_SYNC](plan/DATA_SYNC.md). `check.yml` runs lint, types, tests and build on every pull request.
- `/seasons/:origin` is the season stage: emblems on an arc, spirits on the horizon, their items in a tray.
- `/items` uses the same tray on the live data. Links with the older filters are translated by name. `/items/:id` is unchanged
  except for its wardrobe button.
- `/wardrobe` dresses a figure in cut-outs of real item pictures, front and back. The earlier editor, its saved outfits and its
  share links live on at `/wardrobe/classic`; old links are sent there.
- `/music` plays 32 instruments and 12 calls, all synthesised by this project. Nothing comes from the game's files.
- `api/asset` asks Oracle for a picture that R2 does not hold, once the `OCI_*` settings exist.

Waiting for the owner: the four `R2_*` secrets on GitHub (until then the daily run updates words and prices, and new pictures
wait), an Oracle account with its five `OCI_*` settings, and sending the second letter in [TGC_FOLLOW_UP](TGC_FOLLOW_UP.md).

Known limits:
- 108 of 878 wearable items have no cut-out and show beside the figure.
- Hair, hats and outfits seen from behind are a guess made from the front picture, and the page says so.
- Nobody has compared the synthesised sounds with the game by ear.
- `src/features/items/preferences.ts` is no longer used by the app; its test still is.

Not checked: Safari, a real phone, a screen reader.

## 2026-12-26 — Faster item icons

Branch `feature/spirit-trees`. The owner approved the release on 2026-12-26. The Vercel preview needs a login, so on 2026-12-29
the owner chose to merge into `develop` and `main` without that check and to measure on production instead.

Cause, measured on production: 20 icons took 1.4 to 2.1 s, while 20 cached static files took 0.2 to 0.45 s.
- Each icon first asked a function in `iad1` (US) for a signed address: about 0.3 s.
- The browser then opened new connections to R2, which only speaks HTTP/1.1, so about six pictures at a time: about 0.4 s each.
- The signed address changed every time, so nothing could be kept for the next visitor.

What changed:
- `api/asset/[...path].ts` answers with the picture and lets Vercel keep it for 30 days and a browser for one day.
- `vercel.json` runs functions in `hkg1`. A stored picture answered in 116 ms from Vietnam, too fast for a bucket in the US.
- `@aws-sdk/s3-request-presigner` is no longer needed and is removed.
- How to withdraw a cached picture: [delivery on the website](ITEM_ASSETS.md#delivery-on-the-website).

Measured on production on 2026-12-29, release `55085df`, 20 icons at a time from Vietnam:

| Case | Before | After |
|---|---|---|
| First request for a picture since the release | 1.7 to 2.1 s | 0.7 to 2.5 s |
| Vercel already has the picture | the same | 0.12 to 0.17 s |
| The browser already has the picture | not measured | about 0.05 s, nothing downloaded |

All 1,274 icon files answered 200 and matched the image store byte for byte. Functions answer from `hkg1`.
Not checked: Safari, a real phone, visitors far from Hong Kong.

## 2026-12-26 — Icons outside, pictures inside

Branch `feature/spirit-trees`. The owner asked for one kind of outer image, the in-game icon, and approved the release on
2026-12-26: into `develop`, then `main`, each once the Vercel build passes.

What changed:
- `data/public/sky-item-icons-v1-3cb99790b5fc/` labels the Wiki files already in the image store: which one is an item's icon and
  which one shows the item. 1,695 of 1,808 items have an icon. `pnpm import:icons` rebuilds it byte for byte.
- Cards on `/items`, every spirit tree and `/spirits` show the icon. `/items/:id` opens with the picture of the item, shows the
  icon next to the name, and lists worn pictures and other views below. Icons no longer appear among the pictures.
- The 113 items without an icon show a plain category mark. None of them has a picture either.
- `/items` and the spirit pages no longer load the 2 MB image index; the labels take its place.

Rules to keep:
- Labels come from K17's `icon` and `previewUrl` fields, never from image size, transparency or order.
- `data/wiki-assets/icon-overrides.json` holds the pairs checked by hand and six pictures filed under the wrong item. Only clear
  pairs belong there; an unclear item stays without an icon.
- No image was downloaded or uploaded. 302 icons and 158 pictures that were already on the image server appear for the first
  time. Their rights stay `unknown`, like every other item image. The owner's decision of 2026-12-24 covered the images on
  show then; the approval of 2026-12-26 names these new ones as well.

Before this change 786 of the labelled items showed a picture outside, 207 their icon, and 702 an empty frame.

Checked on 2026-12-26:
- 559/560 tests; the one failure needs `pwsh`. Lint, types, catalogue and build pass. The labels are a separate 397 kB chunk
  (94 kB gzip) that the entry script does not load.
- Every pair matched by hand, by picture or by file name was looked at. Every newly used file answers on the image server.
- Chromium: `/items`, item pages, a spirit tree and `/traveling-spirits` at 1280 px; two item pages at 375 px.

Not checked: Safari, a real phone, a screen reader.

## 2026-12-26 — Spirit trees with a candle count

Branch `feature/spirit-trees`, cut from `develop` `70facc4`. The owner approved its release on 2026-12-26:
into `develop`, then `main`, each once the Vercel build passes.

What changed:
- Data: `data/public/sky-spirit-trees-v1-bd29139e92f9/` holds 218 spirits, 338 trees and 3,714 places on them, from K15 (MIT).
  `pnpm import:trees` rebuilds it byte for byte. Every item belongs to exactly one spirit.
- `/spirits` is a directory: search by spirit, season or item name, filter by season, realm and group.
- `/spirits/:id` shows the tree. Tapping an item adds it and everything below it. Items can be marked as owned. Marks stay on
  the device under `sky-guide-spirit-marks`. Below the tree: each price, past visits and the source.
- `/traveling-spirits` shows the tree of the current, announced or latest visitor, with a list of every spirit that returned.
  Spirit names on that page, `/events`, `/archive`, `/leaks` and `/hub` open the spirit.
- `/items/:id` names the spirit that has the item, its price, and the price of the whole way up to it.

Rules to keep:
- Two kinds of tree. `branches` opens item by item, so a pick brings its path. `tiers` (realm spirits, guides, seasons since
  Migration) opens by friendship; the source does not mark where a tier ends, so only picked items are counted there.
- `priceCorrections` in `src/data/spiritTrees/trees.ts` holds the one price that two other sources contradict: the Ceasing
  Commodore cape, 70 candles instead of 20. The item catalogue still says 20; both pages explain the difference.
- Spirits that never returned have in-season prices only. The two guides of Gratitude and Lightseekers have no tree in K15.
- The old ten-item sample page is deleted. Its data stays (`sourceSamples.ts`, `reviewed-samples.json`): tests compare the
  new Pointing Candlemaker tree with it.

Checked on 2026-12-26:
- Totals against K17: equal, except five Gratitude trees where K17 leaves out in-season hearts, and the corrected cape.
- 536/537 in the parallel run without `postgresTransactionKernel`; the one failure needs `pwsh`. Lint, types, catalogue and
  build pass. The trees are a separate 795 kB chunk (43 kB gzip) that the entry script does not load.
- Chromium: no label covers another on any of the 218 trees at 360, 1000 and 1280 px, in Vietnamese; also in English at 360 px.
  All three skies, text contrast at least 6:1.

Not checked: Safari, a real phone, a screen reader.

## 2026-12-26 — UI upgrade ("One horizon")

Branch `feature/ui-horizon`, cut from `develop` `b0f89ca`. The owner approved its release on 2026-12-26:
into `develop`, then `main`, each once the Vercel build passes.

What changed:
- Inner pages: one sky band and hill line on top, solid ground below. Reading pages use a rule between parts, not stacked
  panels; `/events` keeps its panels. Sunset has its own surfaces, which pass the calendar colour checks.
- `/hub` opens with today: 24-hour landscape, shard, season, Traveling Spirit, then news, item search with category links,
  and three doors (wardrobe, music, media). Heights are reserved, so nothing below moves while today's part loads.
- `/traveling-spirits` opens with a countdown and a path of visits: past, here, announced, and one dashed estimate.
  The data comes from `visitPath` in `src/data/schedule/travelingSpirits.ts`; below 768 px the path is vertical.
- `/items`: Vietnamese and unaccented category search, category buttons, six columns on desktop and two on phones. Back
  returns to the opened card. The detail page shows price and wardrobe action beside the image.
- `/music`: notes first, settings after. `/leaks`: no empty "approved" card. `/spirits`: plain names, no search for one sample.
- `/events` on phones: a strip keeps the chosen day on screen. `/wardrobe` on phones: sticky preview, share panel below.
- Menu group for pages that had no link; visible VI/EN switch. On the landing page, Music replaces Maps, which has no page.

Decided against: spirit trails on item rows, a news ledger, new fonts, and category drawings in place of missing item images
(a test forbids them).

Checked on 2026-12-26:
- 517/518 in the parallel run plus `postgresTransactionKernel` 14/14 alone; the one failure needs `pwsh`. Lint, types,
  catalogue (1808) and build pass. Entry script 377.05 kB (121.5 kB gzip), against 376.17 kB before the upgrade.
- Chromium at 360, 768 and 1280 px: 13 routes, both languages, no sideways scroll and no uncaught errors. All three skies on
  the main pages. Text contrast is at least 4.5:1 in 104 measured pairs; keyboard focus stays clear of the sticky parts.
- Hub load, with today's part delayed by 1.2 s: no movement from 320 to 1280 px on normal days. On 31 December three events
  run at once and English text still moves the page by about 26 px on phones and near 900 px.

Not checked: Safari, a real phone, a screen reader.

## 2026-12-24 — Release and month calendar

- Release: `develop` `c252004` was merged into `main` as `7784037` (PR 14) at the owner's request. Production serves it.
  This replaces the older instruction to keep `main` at `8b371de`, which is still the rollback point.
- Month calendar, branch `feature/sky-month-calendar`: `/events` opens with a 24-hour landscape (the visitor's own day
  and night, shards placed by time) and a month grid from July 2019 to three months ahead. Seasons, events, spirit visits
  and bonuses are bars; days carry their shard. Choosing a day explains it and sets `?day=YYYY-MM-DD`, which can be shared.
- Grid days are Sky days, midnight to midnight in Los Angeles. Clock times follow the chosen zone.
- The estimated Traveling Spirit window is dashed and labelled as an estimate. Bonuses with equal dates share one bar.
- Calendar maths is in `src/data/schedule/month.ts`. The four period colours pass colour-blind and contrast checks in
  both themes; check them again before changing one.
- Checks on this branch: 515/516 in the parallel run plus `postgresTransactionKernel` 14/14 alone; the one failure needs
  `pwsh`. Lint, types, catalogue and build pass. Viewed in Chromium at 1280, 768 and 360 px, light and night themes,
  Vietnamese and English. Not checked: Safari, a real phone, a screen reader, the sunset theme.

Released on 2026-12-24: PR 15 into `develop` (`b0f89ca`), PR 16 into `main` (`a04348c`). Production serves it.

## 2026-12-24 — Sky calendar and knowledge archive

Merged into `develop` from `feature/sky-event-archive`, which was cut from `eab410c`, then released with PR 14.
The 2026-10-09 handoff below still describes everything else.

- Pages: `/events` (live calendar, shards, recurring activities), `/traveling-spirits` (current, next, estimate,
  history), `/archive` (seasons, events, bonuses and visits since 2019), `/leaks` (approved news only).
- Data: static and pinned. K15 archive cross-checked against K17, two K06 monthly posts transcribed by hand.
- Intake: `pnpm intel:collect` and `pnpm intel:review`. Tested with synthetic messages only, never against real
  Discord or Instagram accounts. The published list is empty.
- Checks: 506/507 in the parallel run plus `postgresTransactionKernel` 14/14 alone. The one failure is
  `managementApiTransport.test.mjs`, which needs `pwsh`; this machine does not have it. Lint, types, catalogue and build pass.
- Viewed on 2026-12-24 in the desktop app's browser (Chromium) at 1280 px and 360 px, light and night themes,
  Vietnamese and English: no horizontal overflow and no console errors. Filters, keyboard, time zone and the covered
  leak card were exercised, the last with fake records that were removed. Not checked: Safari, a real phone, a screen
  reader, the sunset theme.
- Upkeep: nothing refreshes by itself. New monthly posts go into `src/data/events/official-editions.json`; new
  archive data needs a new pin in `scripts/import-archive.mjs`. After January 7, 2027 the calendar has no running
  season or event until one of those is updated.

The owner still has to create the Discord bot and Meta
app described in [INTEL_RUNBOOK](INTEL_RUNBOOK.md).

# Handoff — 2026-10-09

## Task / authority / branch
Master run OPEN; bounded visible V1 progressed while R1 stays OPEN.
Branch codex/master-plan-execution. Checkpoint parent/current implementation HEAD
13d8c005e3ccf79aa97f2557558bde0311d5ca7d verified on origin; resolve current HEAD
and compare remote after this handoff commit. Develop previously8e60468288efbb728007ce4bd33b4500e357c9b1;
normal integration of verified news milestone authorized next. Main must remain
8b371de6a2b852e3175a55b5f8de2b9cc11d8b54.
Master docs/plan/IMPLEMENTATION_PLAN.md; active docs/plan/PRODUCT_V1_EXECUTION.md;
native docs/plan/POSTGRES_PROVIDER_SELECTION.md. Repo AGENTS absent; user rules1–47.
Direct takeover authorizes non-destructive Free/$0 work, milestone commit/push and
history-preserving develop integration after verification. No main/production,
paid/trial resources, new principal/credentials/privileges, rights inference or
weakened acceptance gates. Don't confuse bounded pilots with whole roadmap DONE.

## Completed visible milestones / decisions
- Analytics2.0.1 root once; public pathname-only SPA pageviews, no query/hash/private
  paths/custom events/local collection; no-referrer. Existing sky-guide/dyland1
  Hobby active, trialnull, Analytics already enabled; no paid/account changes.
  User dashboard login confirmed. Actual Preview53 pageviews/1visitor,13 paths:
  /hub14,/wardrobe7,/spirits6,/events4,/items4,/music4,/items/tsa-cosmetic-1011 3,
  /media3,/traveling-spirits3,/news2,/1,/about1,/items/tsa-cosmetic-81 1. No query/
  hash paths. Raw POST capture unavailable/OPEN; Production not tested/deployed.
- Wardrobe14933c1: six exact K15 IDs (cape6/1011/1012,mask4,hair5/10), own illustrative
  SVG, replacement/preserved slots/save/reload/share/unsupported/mobile accepted.
  Consumed URL intent fix preserves saved outfit. Full art/calibration/coverage OPEN.
- Spirit73f09b5:10 nodes/9 edges, R4+L4 unique5C/4H/1AC/six prerequisites/C1 unknown;
  TS#1152024-06-06/#122020-06-25 distinct, date-only/ends/timezone/tree unknown.
  Source projections fixed actual Preview failure from excluded knowledge imports;
  raw corpus stays excluded. Filters/clear/360px Preview accepted. Canonical FK OPEN.
- Music8641a35/634bc84: original15-note3×5, gesture AudioContext/8 bounded voices,
  mouse/key/touch/volume/mute/stop/blur/unmount cleanup; sourced Harp81/Piano227
  both original-tone fallback, no game timbre claim. Actual browser voice pipeline
  accepted; physical speaker recording unavailable. Full R5 samples/storage OPEN.
- Media9474401: shared original poster-first, explicit generation/playback; real
  WebM75.2kB480x480/2.953s and WAV88.2kB/2s observed; one active selected sample,
  no autoplay/gallery fetch, cleanup/abort/rights-withheld/360px accepted. R4 actual
  game relations/R2 publishing/rights remain OPEN.
- Route recoveryb2887e0: genuine missing old Spirit and then Media chunks on updated
  alias; explicit reload restored page. Second case focused page-title. No injected
  failure/auto loop/storage deletion; use immutable Preview for ordinary QA.
- Eventsa822000: official TGC October article published2026-10-02; three date ranges
  and two explicit interview starts. LA17:30 → HCM07:30Oct28/08:30Nov4, UTC00:30/
  01:30; date-only ranges unchanged, unknown ends retained. Source/filter/empty/
  keyboard/vi-en Preview accepted. K06 monthly child capability documented;
  Helpshift-only manual news input unchanged. No live clock/recurrence/countdown/
  canonical import. Exact360px QA OPEN (browser ignored override; actual541/1265px
  no overflow). Snapshot124094B/hashd3b2cbf1ac01fc0d4a41a72d7abeb9c67882a7f7f3b12a6419aae197a0b9fa73 on E:.
- Newscb26b7a/13d8c00: /news two reviewed metadata samples (monthly announcement,
  historical Hotfix34.4/PlayStation/iOS), type/title/version/platform filters,
  empty/clear recovery, source links/publisher/manual freshness/own short summary.
  Heading release date distinct from article date; publication/update instants,
  upstream revision/canonical IDs null. No latest/current-availability claim,
  article body/media/new fetch/provider/DB. Exact13d8c00 Preview READY:
  https://sky-guide-pvv65xkv9-dyland1.vercel.app/news. Actual browser Hub→News→Events→
  Hub, IOS/type/conflict-empty/clear, keyboard Tab/Enter, vi/en source/date/unknowns
  PASS; locale restoredvi;541px no overflow; current-host console clean. /news
  dashboard ingestion2 views confirmed. Whole live/canonical P3-H07 remains OPEN.

## Modified areas / validation / failure retained
Events/news source projections/evidence/models/UI, App/Hub/styles/translations,
analytics public route privacy and source/filter tests; phase/master/handoff.
Nine focused source/time/filter/privacy tests and lint/typecheck/catalog1808/build
PASS13d8c00. Full486 PASSa822000. New default full489:488PASS/1FAIL in existing
postgresTransactionKernel.test.mjs:170 abort assertion (30ms deadlines); raw failure
retained. Isolated same kernel14/14PASS. Full489/0fail/0skip with original assertions
and --test-concurrency=4 PASS81787.9912ms. No kernel/test/timeout edits. Kernel can
reject before dispatch/listener attachment; load-sensitive test assumption is
suspected, not proven specific failing mode. Default harness stability remains OPEN.
Usual React Router use-client/build-size warnings unchanged; no checks disabled.
Raw logs/screenshots/corpora NOT Git: E:/SkyGuideAssets/research/event-manual-2026-10-09/
(news-full-tests.log, kernel-focused.log, news-full-tests-concurrency4.log,
news-feed-build.log, events-preview.jpg, news-preview.jpg, news-feed-preview.jpg,
analytics-pages-preview.jpg). Earlier receipts on E: postgres rehearsal/durable roots.

## Native R1 last verified evidence / blockers
Hosted sky-guide-dev/tpbydviuknovimroeodm/Dyland'sOrg/SupabaseFree:85tables/40functions/
323triggers/201policies/16migrations, empty except3singletons. CLI role removed;
32 original roles/26memberships/10settings exact. K15PASS16479.254ms/30000;39callbacks/
978checks/6negative ROLLBACK PASS; true HTTP A/B/observer172177/172176/172175 and
blocking9096ms PASS. All fixture/tempSETROLE same outer ROLLBACK; no hosted mutation
this continuation. Exactly2 approved PG17.11 isolated local containers source/
restore6ff3fa7; immutable IDs/image/E mounts in environment.json, networknone,
noports/1CPU/768MiB each/2GiB task budget. Three old socket directories preserved.
Native16migrations/durable/crash137(notOOM)/dump→restore85/199/body/ACL/history PASS;
CAS5→6 winner/loser, distinct231/245/238 and actual BLock blocked byA[231],5 corruption
checks PASS; source203 vs restore199 intentionally pre-CAS backup. Extra archived
revision7 vs current8 probe rejected intentionally and rolled back exact85/203.
Corrected current-release/archived-SHA probe prepared but NOT successfully RUN:
2026-10-09 read-only readiness still LinuxEngine pipe absent. No new restart/repair/
SQL. Leased wire/ACK-loss/SDK/Auth/hosted backup/schema down gates OPEN; no R1 close.

## Exact next / quota checkpoint
Usage just verified:5-hour96%used (4%remaining), weekly73%used (27%remaining), credits0.
Checkpoint/push immediately; do not spend reset credit or compact to restore quota.
Active phase compacted to current scope; native automatic context compaction used
previously, no pretend manual /compact. Goal tool retains older blocked status and
cannot be resumed by status tool; do not claim master complete/background progress.
1. Verify task branch/current HEAD/status and execution/develop/main remote SHA.
2. After usage permits, resume bounded acceptance gaps: exact360px only if browser
   capability actually works, raw Analytics POST only if documented capture exists.
   Don't replay unchanged unavailable APIs or default failure without diagnosis.
3. If Docker becomes ready, read existing provider plan/E guard/probe, verify both
   exact approved containers and baseline before the already prepared native probe.
   Otherwise keep R1 OPEN and audit independent source-ready roadmap work. Sheets/
   Compose/live feed/push/canonical/media expansion need their dependencies/contracts,
   not automatic promotion from bounded pilots. No new repair/infrastructure/rights.
