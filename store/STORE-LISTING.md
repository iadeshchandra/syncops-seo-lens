# SEO Lens — Chrome Web Store listing pack (v1.0.1, submission-ready draft)

Prepared for the owner's store submission. **Not submitted.** Publishing
needs the owner's $5 one-time Chrome Web Store developer registration on
his own Google account — that step is his, and nothing in this pack has
been uploaded anywhere.

## 1. Title (dashboard "Title" field)

> **SEO Lens — SEO & Tracking Checker**

Keyword-first: it leads with the phrases users type, carries the product
name, and ends with the two checks that separate this tool from a
presence-only helper. No platform brand names in the title — no implied
endorsement, no keyword stuffing.

## 2. Summary (dashboard "Summary" field — 125 of 132 characters)

> One click shows what search and social see on this page, plus whether its tracking really fires — read locally, nothing sent.

This is also the text the manifest description carries.

## 3. Detailed description (dashboard "Description" field)

> See what search, social and your own tracking actually see — in plain words.
>
> SEO Lens by SyncOps does one job: it checks the page you are viewing
> and tells you, in plain words, what to fix first. Open any page, click
> Check this page, and it inspects that page in your own browser — the
> title, meta description, headings, canonical and robots signals, the
> Open Graph and social cards, the structured data, the images and links,
> whether the page can be indexed, and whether its tracking tags are
> actually firing.
>
> WHAT THE CHECK SHOWS
>
> The basics, with the evidence. Title and meta description with
> lengths, and whether they are likely to be cut off in search results.
> Headings — one clear H1, levels in order. Canonical — self-referencing,
> missing, or pointing elsewhere. Whether the page tells search engines
> not to index it, and whether robots.txt or the sitemap help or block it.
>
> How the page looks when shared. A Google search preview and one social
> card preview built from the page's real title, description and Open
> Graph tags — the Google preview falls back to the page title and meta
> description when Open Graph tags are missing — so you can see the
> missing image or the cut-off headline before your visitors do.
>
> Structured data, readable. JSON-LD blocks are shown by type and
> validated — a broken block is reported as broken, not silently ignored.
>
> Images and links. Which images have no alt text, which have no
> width/height attributes, which links go nowhere, and which same-site
> links return an error. Cross-site links are listed, never fetched.
>
> Rendered vs raw. The check fetches the page's raw HTML as a crawler
> receives it and compares it with what the browser shows after
> JavaScript. If the title or description only exists after JavaScript
> runs, it says so — because some crawlers read raw HTML only.
>
> THE TRACKING LANE — WHAT NOBODY ELSE CHECKS
>
> The same check also answers whether the page's tracking works: Google
> Tag Manager containers, GA4 measurement IDs and whether GA4 actually
> fired, Meta, TikTok and Pinterest pixels and whether each fired,
> duplicate installs that double-count conversions, dataLayer presence,
> and Consent Mode state, reported as seen and never judged. A tag that
> is installed but never fires is reported as present but not running —
> never counted as working.
>
> WHAT IT HONESTLY CANNOT SEE
>
> This is a browser-side check of one page. Server-side tracking happens
> away from the browser and cannot be verified from a page. It cannot see
> tags inside cross-origin iframes, and it does not check traffic,
> backlinks, keywords or rankings — it cannot see them, and it does not
> pretend to. There is no score here: every finding is pass, fix, check,
> note or not-checked, with the evidence shown. If you want the
> server-side half verified properly, SyncOps Studio offers a separate
> paid Deep Test service on its website. The extension is complete and
> fully functional without it. There are no referral codes and no
> affiliate links anywhere in this extension or in its reports.
>
> PROOF YOU CAN KEEP
>
> Copy the report as plain text, or open the printable report and save
> it as a PDF to send to a client or attach to a Deep Test order. The
> report lists the fixes in order of impact, with what each one means
> and what to do about it.
>
> PRIVACY — READ LOCALLY, SENT NOWHERE (ONE EXCEPTION)
>
> The extension reads the page you ask it to check, locally, in your
> browser, at the moment you click. It transmits nothing to any server:
> there is no server, no analytics and no account. To judge them, it
> also fetches the checked site's own robots.txt, sitemap.xml and raw
> HTML, and HEAD-checks that site's own links — all to the site you are
> checking, never to SyncOps. One exception: the social preview loads
> the page's Open Graph image from wherever it is hosted, so that image
> host sees one image request — that is the only network load outside
> the same-site fetches. The last check is kept in your browser's
> session storage so the report page and side panel can show it, and is
> cleared when the browser closes. You can verify all of this yourself:
> the package makes no network calls of its own beyond those same-site
> fetches and the Open Graph image load, and the permission list below
> is complete.
>
> PERMISSIONS, IN PLAIN WORDS
>
> activeTab — temporary access to the one tab you are viewing, only after
> you open the extension and click Check this page. No standing access
> to any site.
>
> scripting — runs the read-only inspection in that tab when you click.
> It changes nothing on the page.
>
> storage — keeps the last check in session storage so the report page
> and side panel can show it, cleared when the browser closes.
>
> sidePanel — the workspace panel. It opens only when you ask it to; it
> never opens by itself.
>
> contextMenus — adds a single right-click entry, "Check this page".
>
> Optional site access — the extension holds no standing access to any
> website.
>
> FREE, FROM SYNCOPS STUDIO
>
> SEO Lens by SyncOps is free: no account, and no feature locked behind
> a payment. It is built by SyncOps Studio, a tracking and analytics
> practice. If you choose to buy a service from the studio's website,
> SyncOps Studio — not Google — is the seller.
>
> Support and the full permission list: https://syncopsstudio.web.app

## 4. Category, language, audience

- **Category:** Developer Tools (fallback: Productivity)
- **Language:** English
- **Audience:** marketers, store owners and small-business owners who
  need to know what search and social see on their page — and whether
  its tracking works — before trusting its numbers.

## 5. Single-purpose statement (dashboard field)

> SEO Lens by SyncOps has one purpose: to help the user understand the
> page they are viewing — what search engines and social platforms see
> on it, what to fix first, and whether its tracking tags are actually
> firing. Every feature serves that single check: the plain-words fix
> list, the search and social previews, the schema reader, the
> rendered-vs-raw comparison, the same-site link check, the page-weight
> hint, the tracking lane, and the copy/printable report are steps and
> outputs of the same check. The extension reads the current page
> locally in the user's browser, only when the user asks, and transmits
> nothing.

## 6. Per-permission justifications (dashboard wording)

| Permission | Justification |
|---|---|
| `activeTab` | Temporary access to the one tab the user is viewing, only after the user opens the popup and clicks "Check this page". No standing access to any site. |
| `scripting` | One user-triggered use: inject the read-only collector into the active tab for a single-page check. Nothing is modified on any page, and no remote code is ever fetched or run. |
| `storage` | One local-only use: `chrome.storage.session` holds the last check so the report page and side panel can show it; cleared when the browser closes. No sync, nothing transmitted, ever. |
| `sidePanel` | The workspace lives in the side panel at the user's request: it opens only when the user clicks the right-click "Check this page" entry. It never opens automatically. |
| `contextMenus` | Adds a single right-click entry, "Check this page", which opens the side-panel workspace for the page the user right-clicked. No other menu items, no background reading of pages. |
| Host access — `optional_host_permissions` (http/https) | No host permission is held by default. Declared as optional only, so the extension holds no standing access to any site; no feature in V1 requests host access. |

No `host_permissions` are requested in the manifest. No `webRequest`,
no `tabs`, no `cookies`. The background service worker only wires the
side panel and the context-menu entry — it holds no state and makes no
network calls.

## 7. Privacy Practices declarations

**Privacy policy URL:** https://syncopsstudio.web.app/privacy/seo-lens
(the page must carry the v1.0.1 text in
`store/PRIVACY-POLICY.md` before submission).

**Data types handled** (the extension reads these locally to run the
check; under the User Data Policy, local-only handling is still
handling, so they are declared — none of it is transmitted off the
device):

| Dashboard data type | Declared? | What it is here |
|---|---|---|
| Website content | **Yes** | The checked page's title, meta tags, headings, links, images, scripts, page globals and resource-log entries, read locally at the moment the user clicks Check, to identify SEO and tracking findings. |
| Web history | **Yes** | The URL of a page the user chooses to check becomes part of that check's result. No browsing history is browsed or recorded beyond pages the user explicitly checks. |
| User activity | No | Not read. |
| Personally identifiable information | No | The check never asks for or reads identity data. |
| Health / financial / authentication / personal communications / location / other | No | Not read, not handled. |

**The three data-use certifications (certify all three):**

1. I do not sell user data to third parties.
2. I do not use or transfer user data for purposes unrelated to my
   item's single purpose.
3. I do not use or transfer user data to determine creditworthiness or
   for lending purposes.

**Transfer statement:** user data is not transferred to any third
party — with one exception, it is not transferred anywhere. Everything
the extension reads is processed in the user's browser; the last check
remains in session storage until the browser closes. The exception is
the social preview: it loads the page's Open Graph image from its host,
so that host sees one image request for the image itself.

## 8. Asset checklist (all captures pending the owner's Chrome sitting)

Store icon 128 px: in the package (`icons/icon128.png`).

| # | Asset | Spec | Shot content | Status |
|---|---|---|---|---|
| S1 | Screenshot 1 | 1280×800 | Fix-first list on a real page — the core action and its result. | Pending owner capture |
| S2 | Screenshot 2 | 1280×800 | Social card preview — Google snippet + OG card side by side. | Pending owner capture |
| S3 | Screenshot 3 | 1280×800 | Tracking lane — a pixel found and firing, one present but not running. | Pending owner capture |
| S4 | Screenshot 4 | 1280×800 | Printable report — saved as PDF. | Pending owner capture |
| T1 | Small promo tile | 440×280 | The magnifier mark + product name on the brand ground. | Pending creation |
| M1 | Marquee promo tile | 1400×560 | Wide brand banner: mark, name, one-line promise. | Pending creation |

Screenshot rules: exactly 1280×800, taken from the owner's Chrome with
the submitted build loaded; sample/fixture data wherever a real store's
IDs would otherwise show; no real client data on screen.

## 9. The publishing step (owner-hand, not done here)

1. Register a Chrome Web Store developer account on the owner's Google
   account: **$5 one-time registration fee** (Google's charge, paid by
   the owner on Google's page — never through chat).
2. Zip the extension folder (manifest.json at the zip root, alongside
   all shipped files and `icons/`).
3. Work through the dashboard fields above in order.
4. Review typically takes a few days.

**Status: listing pack drafted for v1.0.1; developer registration and
submission are the owner's steps, deliberately not started.**
