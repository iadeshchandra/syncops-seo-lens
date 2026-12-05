# SEO Lens by SyncOps — Chrome extension (v1.0.1)

**SEO + tracking in plain words.** One click shows what search and social
see on the page you are viewing — title, meta, headings, canonical, Open
Graph, schema, images, links, indexability — plus whether its tracking
actually fires (GTM, GA4, Meta / TikTok / Pinterest pixels, consent mode).
Every finding is pass, fix, check, note or not-checked, with the evidence
shown and the fix written in plain words, in order of impact.

There is **no score** here: no 0–100 number, no fake speed score, no
traffic, backlinks, keywords or rankings. Anything not observed is
reported as not checked, never guessed.

## Status

**Pushed to GitHub; v1.0.1 released 2026-12-05 —
https://github.com/iadeshchandra/syncops-seo-lens/releases/tag/v1.0.1
(ZIP 32,932 B). NOT submitted to the Chrome Web Store yet.** The public
repo is https://github.com/iadeshchandra/syncops-seo-lens (created empty
2026-12-05). Store submission, the console record and the site page are
separate, owner-hand steps — see `test/OWNER-TEST.md` and
`store/STORE-LISTING.md`.

**v1.0.1 fixes the v1.0.0 audit findings** — see
`AUDIT-V1.0.0-2026-12-05.md`. The claims-vs-code audit found and fixed
one blocking bug (the collector never returned its snapshot in real
Chrome, so the v1.0.0 ZIP showed "returned nothing" on every page)
plus false-claim and false-positive fixes. The code is now 104/104
checks green. The live v1.0.0 release carried the pre-audit ZIP; v1.0.1
replaces it.

## What V1 checks

- **Basics:** title + length/truncation guidance, meta description,
  canonical (self / missing / conflicting), headings (one clear H1,
  levels in order).
- **Indexability:** robots meta, X-Robots-Tag, robots.txt, sitemap
  (presence and whether this page is listed).
- **Social:** Open Graph card with a real visual preview (Google
  snippet + social card; the card is one shared preview, not one per
  network).
- **Schema:** JSON-LD readable, validated, types listed.
- **Images:** alt coverage, width/height attributes.
- **Links:** internal/external, follow/nofollow, empty links, links
  with no text, broken same-site links (HEAD-checked, capped at 20;
  cross-site links are listed, never fetched).
- **Rendered vs raw:** compares the raw HTML a crawler receives with
  what the browser shows after JavaScript.
- **Page weight:** bytes from the browser's resource log, as a hint —
  never a speed score.
- **Tracking lane:** GTM containers, GA4 IDs + whether GA4 fired, Meta /
  TikTok / Pinterest pixels + whether each fired, duplicate installs,
  dataLayer presence, Consent Mode state (reported, never judged).

## How it works

- `collector.js` runs in the page's MAIN world when you click
  **Check this page**. It reads the live page and returns a plain JSON
  snapshot. It also fetches **this site's own** robots.txt, sitemap.xml
  and raw HTML, and HEAD-checks same-site links — all to the site being
  checked, never to SyncOps. Anything a fetch cannot reach is marked
  not-checked.
- `seo.js` is a pure function (`analyze(snapshot) -> report`) — no DOM,
  no chrome API, no network — so the same code runs in the popup, the
  side panel, the report page and the Node tests.
- `ui.js` renders results (textContent only — page text never becomes
  markup). `format.js` builds the plain-text report for copy/print.
- `features.js` is the console-sovereign feature registry (same contract
  as Pixel Lens): IDs only, fail-open, enforcement off, no hardcoded
  plans or prices.
- `background.js` wires the side panel and one right-click entry.
  `report.html` is the printable report (Print / save as PDF).

## Permissions (5, same as Pixel Lens)

`activeTab`, `scripting`, `storage`, `sidePanel`, `contextMenus`.
No standing host access — host permissions exist only as
`optional_host_permissions` (http/https). No `host_permissions`, no
`webRequest`, no `tabs`, no `cookies`. Nothing is sent anywhere, with
one exception: the social preview loads the page's Open Graph image
from wherever it is hosted, so that image host sees one image request.
No server, no analytics, no account. The last audit lives in
`chrome.storage.session` so the report page and side panel can show it;
it clears when the browser closes.

## Tests

```
node test/run-checks.mjs
```

104 checks, no dependencies: manifest + icons, features fail-open,
`seo.js` end-to-end against three fixture pages (healthy, broken,
tracking), the text report, honesty/secret greps over the shipped
code, and a vm smoke test of `collector.js`. What the suite does NOT
prove: loading the extension in a real Chrome — that is owner-hand,
see `test/OWNER-TEST.md`.

## Install locally (load unpacked)

1. Open `chrome://extensions`, turn on Developer mode.
2. **Load unpacked** → choose this folder (`manifest.json` at the root).
3. Open any website, click the SEO Lens icon, click **Check this page**.

## Files

| File | Job |
|---|---|
| `manifest.json` | MV3 manifest, v1.0.1 |
| `seo.js` | Pure analyzer (the checks) |
| `collector.js` | Page snapshot, MAIN world |
| `features.js` | Feature registry, fail-open |
| `format.js` | Plain-text report builder |
| `ui.js` | Shared results renderer |
| `popup.html/css/js` | Quick check popup |
| `panel.html/css/js` | Side-panel workspace |
| `report.html/css`, `report-page.js` | Printable report (PDF via print) |
| `background.js` | Service worker, context menu |
| `icons/` | 16/32/48/128 PNG + generator |
| `test/` | Fixtures, `run-checks.mjs`, `OWNER-TEST.md` |
| `store/` | Store listing pack + privacy-policy text |

## Honesty, in one paragraph

This tool sees one page, in your browser, at the moment you click.
It cannot see server-side tracking, tags inside cross-origin iframes,
traffic, backlinks, keywords or rankings, and it says so on its face.
A tag that is installed but never fired is reported as present but not
running — never counted as working. Thresholds for title and description
length are display guidance, not Google rules. The social preview loads
the page's Open Graph image from its host so you can see it — that is
the one network load outside the same-site fetches. There is no accuracy
percentage anywhere, because no public ground-truth benchmark exists
for checkers like this.

Built by SyncOps Studio. The extension is complete and free without
any paid service; the Deep Test on syncopsstudio.web.app is a separate
paid service for the server-side half.
