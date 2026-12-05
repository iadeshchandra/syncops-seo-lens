# SEO Lens v1.0.0 — Claims-vs-Code Audit + Store-Readiness + Failure Modes
**Date:** 2026-12-05. **Auditor:** Muse (subagent, local only — no push, no release, no site/console touch).
**Scope:** the shipped v1.0.0 in `~/workspace/syncops-seo-lens/` against its public text
(`README.md`, `store/STORE-LISTING.md`, `store/PRIVACY-POLICY.md`, popup/panel/report copy).
**Shipped state before this audit:** MV3 v1.0.0, 94/94 tests green, source on GitHub at
commit 92c023c6, icons commit 0013923, release v1.0.0 live with ZIP 32,711 B
sha256 `cf53e33bedfa91e3c1647234f7e9bc08557d684f58760126063ac0edd7ea8e84`.
**After this audit:** 104/104 tests green. Shipped code changed → ZIP rebuilt locally:
**32,940 B, sha256 `8657c0b77884251d4c995205c61303fc183797debbdc6b0b78bb82f3dc4e17fb`**.
**The live v1.0.0 release still carries the old ZIP (32,711 B, cf53e33b…) until a v1.0.1
release is made. Do not mistake the local ZIP for the released one.**

Severity: **P0** = false claim / broken behavior a user would act on. **P1** = misleading /
overstated. **P2** = wording.

## 1. Findings fixed in this audit

### F-01 (P0) — The collector never returned its snapshot in real Chrome
- **Evidence:** `collector.js` defined `async function collectSeoSnapshot()` and ended
  with `return snap; }` — no invocation. `chrome.scripting.executeScript` returns the
  file's completion value, so `popup.js:36` / `panel.js:20` received `undefined` and
  showed "The check returned nothing — the page may have blocked it" on EVERY page.
  The test suite called the function directly in a vm (`test/run-checks.mjs:285`), so
  94/94 passed while the real path was broken. The owner test would have caught it.
- **Fix:** appended `collectSeoSnapshot();` to `collector.js` (with a comment explaining
  why). New test proves it: evaluating the file in a vm now returns a Promise that
  resolves to a snapshot with the page URL and tracking object.
- **Proof after fix:** `node test/run-checks.mjs` — new checks "evaluating collector.js
  returns a promise" and "the invoked snapshot carries the page URL" PASS; ZIP
  verified to end with the invocation.

### F-02 (P0) — robots.txt parser falsely failed pages as "blocked"
- **Evidence:** old `collector.js` tested whether robots.txt contained the literal text
  `"Disallow: <page path>"`. For the homepage `/`, that is the regex `/Disallow:\s*\//`,
  which matches `Disallow: /collapse?`. Proven live: `news.ycombinator.com/` — old
  parser returned `blocksPage = true`, so `seo.js` would emit a high-severity FAIL
  "robots.txt blocks this page" for a homepage that is not blocked at all.
  It also missed real blocks: `Disallow: /` alone (no path after it) and prefix rules
  like `Disallow: /blog/` never matched an exact page path.
- **Fix:** `robotsBlocksPage()` in `collector.js` — parses User-agent groups (`*` only),
  `*`/`$` wildcards, longest-match wins, `Allow` beats `Disallow` at equal length,
  empty `Disallow:` means allow. Six new tests, including the exact HN case.
- **Proof after fix:** real-site probe (see §3) — HN homepage `blocksPage=false`;
  `react.dev` and `syncopsstudio.web.app` also `false` (correct); unit tests PASS.

### F-03 (P1) — GA4 counted as "passing" when installed but not firing
- **Evidence:** `seo.js` (old) added a `pass` check "GA4 found: G-…" even when
  `ga4Fired` was false, plus a separate `ga4-not-firing` warning. The pass count
  therefore counted a tag that was not working — contradicting the shipped claim
  "A tag that is installed but never fires is reported as present but not running —
  never counted as working." Meta, TikTok and Pinterest already warned in this case.
- **Fix:** GA4 check is now `pass` only when a GA4 request was seen, else `warning`
  with the fix; the separate `ga4-not-firing` check is removed. Test updated.
- **Proof after fix:** real-site probe on `react.dev` (GA4 `G-B1E83PJ3RT` in the HTML,
  no resource log): `ga4: warning — GA4 is installed but no GA4 request was seen`;
  pass count fell 12 → 11. Good-page fixture (GA4 firing) still passes.

### F-04 (P1) — "Transmits nothing / no network calls" was false: the OG preview image
- **Evidence:** `ui.js` renders the social preview with `img.src = social.image` —
  the browser loads the page's Open Graph image from wherever it is hosted (often a
  CDN). That is a network load outside the collector's same-site fetches, and it
  contradicts: README "Nothing is sent anywhere"; `store/STORE-LISTING.md` §3 "It
  transmits nothing" and "the package ships with no network code beyond those
  same-site fetches"; `store/PRIVACY-POLICY.md` "makes no network calls except the
  same-site fetches"; `popup.html` honesty "nothing is sent anywhere"; `ui.js`
  honesty "nothing … is collected or sent anywhere"; the test claim "no network
  calls in … ui …". The Deep Test CTA / services links are user-initiated navigation,
  not data transmission, and were not part of this finding.
- **Fix (text, not code — loading the preview image IS the feature):** every one of
  those passages now discloses the single exception — "the social preview loads the
  page's Open Graph image from its host, so that image host sees one image request."
  Test updated to assert the exception explicitly instead of claiming zero network
  loads in `ui.js`.
- **Files edited:** `README.md`, `store/STORE-LISTING.md` (§3 privacy, §7 transfer),
  `store/PRIVACY-POLICY.md` (reads, never-does, Limited Use), `popup.html`, `ui.js`,
  `test/run-checks.mjs`.

### F-05 (P1) — Popup "check for updates" linked to a page that does not exist
- **Evidence:** `popup.js` opened `https://syncopsstudio.web.app/extensions/seo-lens`.
  Fetched live 2026-12-05: that URL serves the generic homepage shell (soft 404 —
  no SEO Lens content). A shipped "check for updates" link led nowhere useful.
  `/services/deep-test` was verified live in the same check (Essentials $490 present),
  so the Deep Test CTA is fine.
- **Fix:** the link now opens the GitHub releases page
  (`https://github.com/iadeshchandra/syncops-seo-lens/releases`), which is live today,
  with a comment to switch it back when the site page exists.

### F-06 (P1) — Feature labels promised things the UI does not do
- **Evidence:** `features.js` labelled `schema_view` "Schema / JSON-LD reader **with
  copy**" — no schema-copy control exists anywhere (`grep schema|copy` over
  `ui.js`, `popup.js`, `panel.js`, `popup.html`, `panel.html`: only whole-report copy).
  It labelled `social_preview` "Search + social previews (**Google, X, Facebook,
  LinkedIn**)" — `ui.js` renders one Google preview and one Open Graph card;
  `twitterCard` is collected but never rendered as a separate X preview.
- **Fix:** labels corrected to "Schema / JSON-LD reader" and "Search + social
  previews (Google snippet + Open Graph card)". Same wording tightened in `README.md`
  and `store/STORE-LISTING.md` §3.
- **Note:** these labels feed the console feature registry — the handoff pack
  (`site-handoff/seo-lens-seed-record.json`) carries the corrected labels.

### F-07 (P1) — Sitemap index was reported as "page not listed"
- **Evidence:** old `collector.js` set `listsPage=false` whenever the sitemap text
  contained `<loc>` but not the page URL. A sitemap *index* contains `<loc>` entries
  for other sitemaps, not pages, so any site using an index got a false warning
  "Sitemap found — but this page is not in it".
- **Fix:** collector detects `<sitemapindex`, sets `listsPage=null` + `isIndex=true`;
  `seo.js` reports it as an index that cannot say whether the page is listed.
  New test proves it.

### F-08 (P1) — Failed / refused link checks were reported as "broken"
- **Evidence:** old `collector.js` marked a link `broken` when the HEAD fetch threw
  (timeout, offline) or returned any status ≥ 400 — including 405 (HEAD not allowed),
  where the link may be perfectly live. `seo.js` then claimed "A broken link is only
  reported when the check actually fetched it" — untrue for those cases.
- **Fix:** fetch failure and 405 now leave the link `not-checked`; only a real
  HTTP ≥ 400 response is `broken`.

### F-09 (P1) — Privacy policy contradicted the store declaration on history
- **Evidence:** `store/PRIVACY-POLICY.md` said "It never reads your browsing history"
  while `store/STORE-LISTING.md` §7 (correctly) declares Web history: Yes — the URL
  of the checked page is part of the check's result.
- **Fix:** privacy text now says it never browses or records browsing history, and the
  only URL it reads is the page the user asks to check.

### F-10 (P1) — README status was stale after the release
- **Evidence:** local `README.md` said "release with the installable ZIP follows"
  after the v1.0.0 release had already shipped (tag v1.0.0, ZIP 32,711 B).
- **Fix:** status now states the release is live with its URL, and adds an audit note:
  audit fixes are staged locally for v1.0.1; the live release still carries the
  pre-audit ZIP. `test/OWNER-TEST.md` §5 was also stale ("push it" — already pushed);
  it now says to report findings for the v1.0.1 round.

### F-11 (P2, wording) — Headings and image dimensions overstated
- "Headings in document order" (`README.md`, `STORE-LISTING.md` §3): the analyzer
  checks H1 presence and level order but the UI never displays the headings list.
  Tightened to "headings (one clear H1, levels in order)".
- "Which images have no dimensions": the check reads HTML `width`/`height`
  attributes only (`seo.js`, `collector.js` records `naturalWidth` but the analyzer
  ignores it). Tightened to "width/height attributes" in both files. Known
  over-flag (see §4): modern sites size images with CSS, so this warning fires
  often — it is labelled a layout hint in the code, and that is honest.

### F-12 (P2, wording) — Host-permission justification
- `STORE-LISTING.md` §6 justified `optional_host_permissions` as "declared so the
  manifest matches the Pixel Lens pattern". Reworded to the honest reason: declared
  as optional only; no V1 feature requests host access; the extension holds no
  standing access to any site.

## 2. Claims checked and PROVEN TRUE (sample — every public claim was read)
- Manifest: MV3, v1.0.0, exactly 5 permissions (`activeTab, scripting, storage,
  sidePanel, contextMenus`), description 125/132 chars, icons 16/32/48/128 present
  and valid PNGs, no `host_permissions`, no `webRequest`/`tabs`/`cookies`.
- Summary "125 of 132 characters": verified 125 chars.
- "No score": no 0–100 anywhere in shipped code (grep test); counts are
  pass/warning/fail/info/unknown only.
- "No traffic, backlinks, keywords, rankings": none in code; limitations list says so.
- "No fake Lighthouse / speed score": page weight is resource-log bytes with the
  cached/cross-origin caveat, labelled a hint.
- "No accuracy percentage": none claimed anywhere.
- "Free, no account, no feature locked": `features.js` fail-open proven by tests
  (no config, enforcement off, malformed config, unknown id → all `true`).
- "Reads only the page you ask it to check": injection is user-triggered from the
  popup/panel/right-click; `background.js` makes no network calls and holds no state.
- "Cross-site links are listed, never fetched": collector fetches same-site only.
- "No cookies read, no event values kept": grep-verified in `collector.js`.
- "Deep Test — from $490": verified live on `/services/deep-test` (Essentials $490).
- "JSON-LD shown by type and validated": types listed in the check title; broken
  blocks fail with the parse error. (Copy of a single block does not exist — see F-06.)
- Store listing §8 asset checklist: store icon present; all 6 screenshot/promo
  assets correctly marked pending owner capture/creation.
- Privacy: session storage only, cleared on browser close (`chrome.storage.session`);
  no history/account/settings stored in v1.0.0.

## 3. Real-site probes (analyzer on real HTML, 2026-12-05)
Method (`/tmp/probe.mjs`, kept out of the shipped folder): fetched each page's raw
HTML + robots.txt + sitemap.xml with curl/Node fetch, HEAD-checked same-site links
(max 20), built the snapshot the collector would build, ran `Seo.analyze`.
Honest limits of the probe, stated in the harness: no browser resource log, so
tracking "fired" verdicts and page weight are NOT representative here; rendered ==
raw by construction, so rendered-vs-raw cannot be probed this way — it needs a
live DOM.

| Site | Shape | Result |
|---|---|---|
| `react.dev` | JS-heavy docs, 252 KB HTML | 11 pass / 7 warn / 0 fail. Real findings: title "React" (5 chars), desc 260 chars, 2× H1, 40 images without width/height attrs, GA4 `G-B1E83PJ3RT` found. After fix F-03, GA4 is a warning, not a pass. robots.txt `Disallow:` (empty) → not blocked. No sitemap at /sitemap.xml (404, no Sitemap: line) → info, correct. |
| `example.com` | Thin, no tags, 577 B | 2 pass / 6 warn / 0 fail. Missing desc, canonical, H1, OG, Twitter card — all correctly warned. No robots.txt/sitemap → info. Broken-link check correctly `unknown` (no same-site links to check). No tags found anywhere — correct. |
| `news.ycombinator.com` | Thin, server-rendered | 3 pass / 9 warn / 1 fail. Old parser would have FAILED the homepage ("robots.txt blocks this page") — new parser correctly `blocksPage=false` (F-02). 2 images, both missing alt — correctly warned. 31 no-text links — correctly warned. Second run: 2 item links returned 503 and were flagged broken — see §4 rate-limit note. |
| `syncopsstudio.web.app` | Own site, real tags | 14 pass / 1 warn / 0 fail. Only fix: title 64 chars ("may be cut off"). Schema found: Organization, WebSite, ProfessionalService. Sitemap lists the page. dataLayer present. (GA4/GTM IDs not in the served HTML shell — the live site loads tags client-side; the probe's static HTML cannot see them, which is a probe limit, not a product finding.) |

## 4. Store-readiness + failure modes
**Manifest / listing / privacy:** all checks in §2 pass after fixes. Single-purpose
statement is accurate and matches `features.js`. Per-permission justifications match
the code (see F-12 for the one rewording). Privacy declarations match the corrected
text (Web history: Yes — checked-page URL only; Website content: Yes — local only).
**Assets:** store icon 128 px exists (`icons/icon128.png`). Screenshots S1–S4 and
promo tiles T1/M1 are all still pending — they need the owner's Chrome sitting with
the submitted build; nothing was fabricated. **Do not submit before the owner test.**
**Proven failure modes (evidence in §3 and code):**
1. **Restricted pages** (`chrome://`, Chrome Web Store, `file://`): `popup.js`/`panel.js`
   refuse non-http(s) URLs with "This page cannot be checked" — handled, honest.
   Content-script injection itself can also be refused by Chrome on restricted pages;
   the catch shows "Check failed: …" — handled.
2. **Sign-in walls / blocked fetches:** raw HTML, robots.txt, sitemap and link checks
   all degrade to `not-checked`, never guessed (`collector.js` try/catch per fetch).
3. **HEAD-refusing servers (405) and timeouts:** now `not-checked` (F-08), not broken.
4. **Rate-limited sites:** the collector fires up to 20 parallel HEADs and ignores
   `robots.txt` crawl-delay. HN returned 503 for 2 item links on the second probe run
   (0 on the first) — a site that throttles can make live links look broken at check
   time. Recorded as a known limitation, not fixed in this round: a fix would cap
   concurrency and honour crawl-delay.
5. **CSS-sized images:** the dimensions check reads HTML attributes only, so modern
   sites flag many images (react.dev: 40). Labelled a layout hint in the code.
6. **CSP:** MV3 `chrome.scripting` injection is not subject to the page's CSP, so the
   collector runs on CSP-heavy pages; the page's own fetch calls are same-origin.
7. **No-tag pages:** every tracking lane check degrades to `info` ("No … found") —
   never a fail. Proven on example.com and HN.
8. **Consent tools the check does not recognise:** `consent.state` stays `unknown`
   with an explanatory note; OneTrust/Cookiebot/`__tcfapi`/Didomi presence is noted
   without guessing a state.
9. **OG image load:** the preview fetches the OG image from its host (F-04) — now
   disclosed everywhere instead of denied.

**Still open (not fixed here):** the crawl-delay/parallel-HEAD limitation (§4.4);
owner Chrome test; screenshots + promo tiles; store submission; console record;
site page. None of these is a false claim in the shipped text anymore.

## 5. Tests after fixes
`node test/run-checks.mjs` → **104 passed, 0 failed** (was 94). Ten new checks:
collector self-invocation (2), robots parser incl. the HN case (6), sitemap index (1),
ui.js OG-image disclosure (1). GA4 test updated to the warning behaviour.

## 6. ZIP state
Rebuilt locally after the code fixes: `syncops-seo-lens-v1.0.0.zip`, **32,940 B,
sha256 `8657c0b77884251d4c995205c61303fc183797debbdc6b0b78bb82f3dc4e17fb`**,
22 files (same set as the release), `testzip` clean, manifest in-ZIP verified
(SEO Lens 1.0.0, 5 permissions), collector in-ZIP ends with the invocation.
**The live v1.0.0 release still carries the old ZIP (32,711 B, cf53e33b…).**
The fixed code ships only when a v1.0.1 release is made — that release was
deliberately NOT made here.

## 7. Handoff pack
`site-handoff/` in this folder (prepared only, not applied): `seo-lens-seed-record.json`
(console extension record + 13-feature registry, corrected labels), `SEO-LENS-PAGE-CONTENT-PACK.md`
(`/extensions/seo-lens` page copy), `PRIVACY-POLICY.md` (`/privacy/seo-lens` text).
Each file is marked as a handoff pack for the SyncOps chat.
