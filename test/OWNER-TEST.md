# SEO Lens v1.0.0 — Owner test sheet

For the owner, in his own Chrome. Nothing here needs a terminal.

## 1. Load the extension (2 minutes)

1. Open Chrome → `chrome://extensions` → turn on **Developer mode**
   (top right).
2. Click **Load unpacked** and choose the `syncops-seo-lens` folder
   (the one with `manifest.json` at its root).
3. Pin SEO Lens to the toolbar if it is not already there.

## 2. Check a healthy page (2 minutes)

1. Open https://syncopsstudio.web.app (or any real site).
2. Click the SEO Lens icon → **Check this page**.
3. Expect: a Fix-first list (ideally short), the Google + social
   previews, and the Tracking lane naming the tags the page runs.
4. Click **Copy report** — paste it into a note and check it reads
   like plain words, with the honesty block at the end.
5. Click **Open printable report** → **Print / save as PDF** — check
   the PDF looks like a report you could send a client.

## 3. Check a broken page (2 minutes)

1. Open any page you know is thin (a bare page, a test page, an old
   blog post).
2. Click **Check this page**.
3. Expect: the missing title / description / H1 named as fixes, in
   order of impact, each with what it means and what to do.
4. Expect NO number anywhere — no 0–100 score, no speed score.

## 4. Check the side panel (1 minute)

1. Right-click any page → **Check this page with SEO Lens by SyncOps**.
2. Expect: the side panel opens with the same check.

## 5. What to tell Muse

- Anything that looks wrong, fake, or confusing — exact words from
  the screen.
- Anything that should be added or removed before the store listing
  goes in.
- If everything looks right: "SEO Lens V1 looks good — push it",
  and Muse handles the GitHub push + release from the main chat
  (announce-wait-fire: the approval card is announced first and fired
  only while you are watching).

## What the automated tests already proved (94 checks, all green)

- Manifest: MV3, v1.0.0, exactly the 5 permissions, real PNG icons.
- Features: fail-open — everything free with no console config.
- The analyzer against three fixture pages: a healthy page (0 fixes),
  a broken page (every core failure named, fixes in impact order), and
  a tracking page (GTM loaded twice, Meta initialised twice, GA4 and
  pixels installed but not firing, consent denied reported not judged).
- The text report: honesty block present, no numeric score.
- Secret/honesty greps: no keys, no network calls outside the
  collector's same-site fetches, no accuracy percentage, no fake
  speed score.
- The collector runs in a stubbed page and returns a JSON snapshot
  without throwing, even when every fetch fails.

What the tests do NOT prove: the real Chrome permission prompt and
content-script injection — that is what this sheet is for.
