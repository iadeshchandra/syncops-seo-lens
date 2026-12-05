# Privacy Policy — SEO Lens by SyncOps

Last updated: 5 December 2026

SEO Lens by SyncOps is a Chrome extension built by SyncOps Studio. It
checks the search, social and tracking state of a web page at the user's
request. This policy explains exactly what the extension reads, what it
stores, and what it never does.

## What the extension reads

When you click "Check this page", the extension reads the page you are
viewing — its title, meta tags, headings, canonical and robots signals,
Open Graph and social tags, structured data, images, links, scripts, the
page globals its tracking libraries set, and the entries in the page's
own resource log — to identify what search and social see on the page
and whether its tracking tags are firing.

To judge them, it also fetches the checked site's own robots.txt,
sitemap.xml and raw HTML, and HEAD-checks that site's own links. Those
fetches go to the site you are checking, never to SyncOps Studio, and
cross-site links are never fetched.

The social preview loads the page's Open Graph image from wherever it
is hosted, so that image host sees one image request for the image
itself. That is the only network load outside the same-site fetches
above.

All of this reading happens **locally, in your browser, at the moment
you ask for it**. The extension reads no page you have not asked it to
check.

## What the extension stores — on your device only

- **The last check.** The most recent check result is kept in your
  browser's session storage so the printable report page and the side
  panel can show it. Session storage is cleared when the browser closes.
- **Nothing else.** There is no history, no account, no settings stored
  by this extension in v1.0.1.

## What the extension never does

- It **transmits nothing to any server**. The extension has no server,
  makes no network calls except the same-site fetches described above
  and the Open Graph image load for the social preview, and contains
  no analytics or tracking of its own.
- It **never sells** user data, and never shares it with any third
  party — there is no transfer of any kind beyond the Open Graph
  image load described above.
- It never uses data for purposes unrelated to the check, and never for
  creditworthiness or lending purposes.
- It never browses or records your browsing history — the only URL it
  reads is the page you ask it to check, and that URL is part of that
  check's result. It never reads your identity, your cookies, your
  passwords, or the contents of pages you have not asked it to check.

## Contact

SyncOps Studio — https://syncopsstudio.web.app

---

## Limited Use statement (for the Chrome Web Store dashboard)

SEO Lens by SyncOps reads the page the user asks it to check, locally
in the user's browser, and transmits nothing to any server. The one
exception is the social preview, which loads the page's Open Graph
image from its host. User data is not sold, not shared with any third
party beyond that image load, not used for purposes unrelated to the
extension's single purpose (checking the page the user is viewing), and
not used to determine creditworthiness or for lending purposes.
