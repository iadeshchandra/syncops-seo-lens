/*
 * SEO Lens by SyncOps — page analyzer (v1.0.1).
 *
 * Pure function: analyze(snapshot) -> report. No DOM, no chrome API,
 * no network, no storage — so it runs identically in the popup, the
 * side panel, the report page, and the Node test suite. The snapshot
 * comes from collector.js, which reads the live page in its MAIN world.
 *
 * Honesty rules baked into this file (quality law — absolute):
 *  - No invented 0–100 score. Checks are pass / warning / fail / info /
 *    not-checked, each with the evidence that decided it.
 *  - Thresholds (title ~30–60 chars, description ~70–160) are labelled
 *    as display guidance — what search and social previews typically
 *    show — never as a Google rule.
 *  - Anything not observed is "not checked" or "unknown", never a pass
 *    and never a fail. Broken links are only judged for same-site links
 *    the collector could actually fetch; cross-site links are listed,
 *    not judged. robots.txt / sitemap are only judged when the collector
 *    could fetch them from the same site.
 *  - No traffic, backlinks, keywords, rankings or speed score exist in
 *    this file. Page weight is reported as bytes the browser's resource
 *    log actually saw, with the caveat that cached and cross-origin
 *    entries may report no size.
 *  - No headline accuracy percentage anywhere. There is no public
 *    ground-truth benchmark for checkers like this, so none is claimed.
 */
(function (global) {
  'use strict';

  var TITLE_MIN = 30, TITLE_MAX = 60;
  var DESC_MIN = 70, DESC_MAX = 160;

  function isStr(v) { return typeof v === 'string' && v.length > 0; }
  function len(v) { return isStr(v) ? v.trim().length : 0; }
  function uniq(a) {
    var seen = {}, out = [];
    (a || []).forEach(function (v) {
      if (v !== null && v !== undefined && v !== '' && !seen[v]) { seen[v] = 1; out.push(v); }
    });
    return out;
  }
  function countBy(a, fn) {
    var m = {};
    (a || []).forEach(function (v) { var k = fn(v); m[k] = (m[k] || 0) + 1; });
    return m;
  }
  function hostOf(url) {
    try { return new URL(url).hostname || ''; } catch (e) { return ''; }
  }
  function sameHost(url, pageHost) {
    var h = hostOf(url);
    return h !== '' && h === pageHost;
  }

  function analyze(snap) {
    snap = snap || {};
    var pageUrl = isStr(snap.url) ? snap.url : '';
    var pageHost = hostOf(pageUrl);
    var meta = snap.meta || {};
    var og = meta.og || {};
    var tw = meta.twitter || {};
    var headings = snap.headings || [];
    var links = snap.links || [];
    var images = snap.images || [];
    var scripts = snap.scripts || [];
    var resources = snap.resources || [];
    var tracking = snap.tracking || {};

    var checks = [];
    var fixes = [];

    function add(section, id, status, title, detail, fix, severity) {
      var c = { id: id, section: section, status: status, title: title, detail: detail || '' };
      if (fix) c.fix = fix;
      checks.push(c);
      if ((status === 'fail' || status === 'warning') && fix) {
        fixes.push({
          severity: severity || (status === 'fail' ? 'high' : 'medium'),
          section: section, title: title, what: detail || '', fix: fix
        });
      }
      return c;
    }

    /* ---------- 1. Title & meta description ---------- */
    var title = isStr(snap.title) ? snap.title.trim() : '';
    if (!title) {
      add('Basics', 'title', 'fail', 'Page title is missing',
        'This page has no <title>. Search results show the page URL or a guess instead, and the browser tab has no name.',
        'Add a <title> that names the page in plain words, about 30–60 characters.', 'high');
    } else if (len(title) < TITLE_MIN) {
      add('Basics', 'title', 'warning', 'Title is very short (' + len(title) + ' characters)',
        'Title: "' + title + '". Short titles are fine for a brand page, but a few more words usually say what the page is about.',
        'Consider adding what the page offers, keeping the whole title under about 60 characters.');
    } else if (len(title) > TITLE_MAX) {
      add('Basics', 'title', 'warning', 'Title may be cut off in search results (' + len(title) + ' characters)',
        'Title: "' + title + '". Search previews typically show about 60 characters; the rest is cut off with "…". This is display guidance, not a Google rule.',
        'Move the most important words to the front, aiming for about 60 characters or fewer.');
    } else {
      add('Basics', 'title', 'pass', 'Title is present (' + len(title) + ' characters)',
        'Title: "' + title + '".');
    }

    var desc = isStr(meta.description) ? meta.description.trim() : '';
    if (!desc) {
      add('Basics', 'meta-description', 'warning', 'Meta description is missing',
        'Search engines will pick their own snippet text from the page. A description does not change ranking — it changes whether people click.',
        'Write a 70–160 character summary of what this page gives the visitor.');
    } else if (len(desc) < DESC_MIN) {
      add('Basics', 'meta-description', 'warning', 'Meta description is short (' + len(desc) + ' characters)',
        'Description: "' + desc + '".',
        'Expand it toward 70–160 characters so the search snippet says something useful.');
    } else if (len(desc) > DESC_MAX) {
      add('Basics', 'meta-description', 'warning', 'Meta description may be cut off (' + len(desc) + ' characters)',
        'Search snippets typically show about 160 characters; the rest is cut off. This is display guidance, not a Google rule.',
        'Trim the description to about 160 characters, most important words first.');
    } else {
      add('Basics', 'meta-description', 'pass', 'Meta description is present (' + len(desc) + ' characters)',
        'Description: "' + desc + '".');
    }

    /* ---------- 2. Canonical ---------- */
    var canonicals = snap.canonicals || (isStr(snap.canonical) ? [snap.canonical] : []);
    if (canonicals.length === 0) {
      add('Basics', 'canonical', 'warning', 'No canonical tag',
        'Without a canonical, search engines choose the "main" version of this page themselves when similar URLs exist.',
        'Add one <link rel="canonical"> pointing at this page’s own URL.');
    } else if (canonicals.length > 1) {
      add('Basics', 'canonical', 'fail', 'More than one canonical tag (' + canonicals.length + ')',
        'Canonicals: ' + canonicals.join(', ') + '. Search engines may ignore conflicting canonicals.',
        'Keep exactly one canonical tag on the page.', 'high');
    } else if (canonicals[0] === pageUrl) {
      add('Basics', 'canonical', 'pass', 'Canonical points at this page itself', canonicals[0]);
    } else {
      add('Basics', 'canonical', 'warning', 'Canonical points at a different URL',
        'Canonical: ' + canonicals[0] + '. That may be intentional (this page is a copy of another page), or it may be a mistake — check it.',
        'If this is the main version of the page, point the canonical at this page’s own URL.');
    }

    /* ---------- 3. Headings ---------- */
    var h1s = headings.filter(function (h) { return h.level === 1; });
    var h1Text = h1s.map(function (h) { return (h.text || '').trim(); });
    if (h1s.length === 0) {
      add('Basics', 'h1', 'warning', 'No H1 heading on the page',
        'Headings tell readers and search engines what the page is about. A page with no H1 is harder to scan.',
        'Add one H1 that says what this page is about, in the visitor’s words.');
    } else if (h1s.length > 1) {
      add('Basics', 'h1', 'warning', 'More than one H1 (' + h1s.length + ')',
        'H1s: ' + h1Text.join(' | ') + '. Multiple H1s are allowed, but one clear main heading is the easiest to understand.',
        'Keep one H1 as the page’s main heading; use H2s for the sections below it.');
    } else if (!h1Text[0]) {
      add('Basics', 'h1', 'fail', 'H1 is empty',
        'The page has an H1 tag with no text in it.',
        'Put the page’s main heading text inside the H1.', 'high');
    } else {
      add('Basics', 'h1', 'pass', 'One H1: "' + h1Text[0] + '"', '');
    }
    var skipped = false, prev = 0;
    headings.forEach(function (h) {
      if (prev && h.level > prev + 1) skipped = true;
      prev = h.level;
    });
    if (skipped) {
      add('Basics', 'heading-order', 'warning', 'Heading levels skip a step (for example H1 then H3)',
        'Skipped levels make the page outline harder to follow for screen readers and search engines.',
        'Step headings down one level at a time: H1, then H2, then H3.', 'low');
    }
    var dupH = countBy(h1Text.filter(Boolean), function (t) { return t; });
    if (Object.keys(dupH).some(function (k) { return dupH[k] > 1; })) {
      add('Basics', 'heading-duplicate', 'warning', 'The same H1 text appears more than once',
        'Repeated H1 text makes pages look alike to search engines.',
        'Give each page its own H1 text.');
    }

    /* ---------- 4. Indexability ---------- */
    var robotsMeta = isStr(meta.robots) ? meta.robots.toLowerCase() : '';
    /* X-Robots-Tag can only come from the raw fetch's response headers,
     * so read it from rawHtml when the snapshot carries it there. */
    var rawEarly = snap.rawHtml || null;
    var xRobots = isStr(snap.xRobotsTag) ? snap.xRobotsTag.toLowerCase() :
      (rawEarly && isStr(rawEarly.xRobotsTag) ? rawEarly.xRobotsTag.toLowerCase() : '');
    var noindex = robotsMeta.indexOf('noindex') >= 0 || xRobots.indexOf('noindex') >= 0;
    if (noindex) {
      add('Indexability', 'noindex', 'fail', 'This page tells search engines NOT to index it',
        'Found "noindex" in ' + (robotsMeta.indexOf('noindex') >= 0 ? 'the robots meta tag' : 'the X-Robots-Tag header') + '. Google will not show this page in search results while that is set.',
        'If this page should appear in search, remove "noindex". If it should stay hidden, no action is needed.', 'high');
    } else {
      add('Indexability', 'noindex', 'pass', 'Page is indexable (no "noindex" found)',
        'Checked the robots meta tag' + (xRobots ? ' and the X-Robots-Tag header' : ' (no X-Robots-Tag header was seen on the raw fetch)') + '.');
    }
    if (robotsMeta.indexOf('nofollow') >= 0) {
      add('Indexability', 'nofollow', 'warning', 'Robots meta says "nofollow"',
        'Search engines are told not to follow the links on this page. That may be intentional on some pages.',
        'Remove "nofollow" from the robots meta tag if the page’s links should pass value on.');
    }
    var rt = snap.robotsTxt || {};
    if (rt.checked) {
      if (rt.present) {
        add('Indexability', 'robots-txt', 'pass', 'robots.txt exists',
          'Fetched ' + pageHost + '/robots.txt. ' + (rt.blocksPage ? 'It blocks this page — see the noindex-style warning above if that is not intended.' : 'It does not block this page.'));
        if (rt.blocksPage) {
          add('Indexability', 'robots-txt-blocks', 'fail', 'robots.txt blocks this page',
            'The site’s robots.txt disallows this page, so search engines are told not to crawl it.',
            'Remove the Disallow rule for this page if it should be crawled, or leave it if the block is intentional.', 'high');
        }
      } else {
        add('Indexability', 'robots-txt', 'info', 'No robots.txt found',
          'No robots.txt was returned for this site. That is fine for a small site — search engines crawl everything by default — but a robots.txt is where a sitemap is usually announced.',
          'Consider adding a robots.txt that points at the sitemap.');
      }
    } else {
      add('Indexability', 'robots-txt', 'unknown', 'robots.txt was not checked',
        'The collector could not fetch this site’s robots.txt (it may be blocked, or the check was not run). Nothing is assumed either way.');
    }
    var sm = snap.sitemap || {};
    if (sm.checked) {
      if (sm.present) {
        var inMap = sm.listsPage === true ? ' This page is listed in it.' :
          (sm.listsPage === false ? ' This page is NOT listed in it — search engines may still find it by links, but the sitemap is not helping.' :
          (sm.isIndex ? ' This is a sitemap index — it lists other sitemaps, not pages, so this check cannot tell whether the page is listed.' : ''));
        add('Indexability', 'sitemap', sm.listsPage === false ? 'warning' : 'pass',
          sm.present ? 'Sitemap found' + (sm.listsPage === false ? ' — but this page is not in it' : '') : 'Sitemap found',
          'Sitemap: ' + (sm.url || '') + '.' + inMap,
          sm.listsPage === false ? 'Add this page’s URL to the sitemap so search engines are told about it.' : undefined);
      } else {
        add('Indexability', 'sitemap', 'info', 'No sitemap found',
          'No sitemap.xml was returned for this site. Search engines can still find pages by following links.',
          'Consider adding a sitemap.xml listing the pages that should be found.');
      }
    } else {
      add('Indexability', 'sitemap', 'unknown', 'Sitemap was not checked',
        'The collector could not fetch this site’s sitemap.xml. Nothing is assumed either way.');
    }

    /* ---------- 5. Social / Open Graph ---------- */
    var ogTitle = isStr(og.title) ? og.title : '';
    var ogDesc = isStr(og.description) ? og.description : '';
    var ogImage = isStr(og.image) ? og.image : '';
    var ogUrl = isStr(og.url) ? og.url : '';
    if (!ogTitle && !ogDesc && !ogImage) {
      add('Social', 'og', 'warning', 'No Open Graph tags at all',
        'When this page is shared on Facebook, LinkedIn, WhatsApp or Slack, the preview is guessed from the page — often badly.',
        'Add og:title, og:description and og:image (1200×630 is the usual size).', 'medium');
    } else {
      if (!ogImage) {
        add('Social', 'og-image', 'fail', 'Open Graph image is missing',
          'Shares of this page will show no preview image, or a small guessed one.',
          'Add og:image pointing at a 1200×630 image for this page.', 'high');
      } else {
        add('Social', 'og-image', 'pass', 'Open Graph image is set', ogImage);
      }
      if (!ogTitle) {
        add('Social', 'og-title', 'warning', 'og:title is missing',
          'Shares will use the page title instead, which may not read well as a share headline.',
          'Add og:title with the headline you want shares to show.');
      } else if (ogTitle !== title) {
        add('Social', 'og-title', 'info', 'og:title differs from the page title',
          'og:title: "' + ogTitle + '". That is allowed — it lets the share headline differ from the search title.');
      } else {
        add('Social', 'og-title', 'pass', 'og:title is set', '"' + ogTitle + '"');
      }
      if (!ogDesc) {
        add('Social', 'og-description', 'warning', 'og:description is missing',
          'Shares will use the meta description or page text instead.',
          'Add og:description with a short share summary.');
      } else {
        add('Social', 'og-description', 'pass', 'og:description is set', '"' + ogDesc + '"');
      }
      if (ogUrl && ogUrl !== pageUrl) {
        add('Social', 'og-url', 'warning', 'og:url points at a different URL',
          'og:url: ' + ogUrl + '. Shares will point at that URL instead of this one.',
          'Point og:url at this page’s own URL unless the difference is intentional.');
      }
    }
    var twCard = isStr(tw.card) ? tw.card : '';
    if (!twCard) {
      add('Social', 'twitter-card', 'warning', 'No Twitter / X card tag',
        'X builds its preview from Open Graph when no twitter:card is set, so shares usually still work — but the card size is not controlled.',
        'Add twitter:card (usually "summary_large_image") plus twitter:title, twitter:description and twitter:image.');
    } else {
      add('Social', 'twitter-card', 'pass', 'Twitter / X card is set (' + twCard + ')',
        (isStr(tw.image) ? 'Image: ' + tw.image : 'No twitter:image — X will use the Open Graph image.'));
    }

    /* ---------- 6. Schema / JSON-LD ---------- */
    var schemas = snap.schemas || [];
    if (schemas.length === 0) {
      add('Schema', 'json-ld', 'info', 'No structured data (JSON-LD) found',
        'Structured data is optional — a page works without it — but it is how rich results (stars, FAQs, breadcrumbs) are earned.',
        'Consider adding JSON-LD for what this page is (Article, Product, FAQ, LocalBusiness, and so on).');
    } else {
      var bad = schemas.filter(function (s) { return !s.valid; });
      var types = uniq(schemas.filter(function (s) { return s.valid; }).map(function (s) { return s.type || '(no @type)'; }));
      if (bad.length > 0) {
        add('Schema', 'json-ld', 'fail', bad.length + ' JSON-LD block' + (bad.length > 1 ? 's' : '') + ' could not be read',
          (bad[0].error || 'Invalid JSON.') + ' A broken block is ignored by search engines.',
          'Fix the JSON in the broken <script type="application/ld+json"> block — check commas and quotes.', 'high');
      }
      if (types.length > 0) {
        add('Schema', 'json-ld-types', 'pass', 'Structured data found: ' + types.join(', '),
          schemas.filter(function (s) { return s.valid; }).length + ' valid JSON-LD block(s).');
      }
    }

    /* ---------- 7. Images ---------- */
    var noAlt = images.filter(function (im) { return !('alt' in im) || im.alt === null || im.alt === undefined; });
    var emptyAlt = images.filter(function (im) { return im.alt === ''; });
    var noDims = images.filter(function (im) { return !im.width || !im.height; });
    if (images.length === 0) {
      add('Images', 'images', 'info', 'No images on this page', 'Nothing to check for alt text or size.');
    } else {
      if (noAlt.length > 0) {
        add('Images', 'alt-missing', 'warning', noAlt.length + ' of ' + images.length + ' images have no alt text',
          'Missing alt: ' + noAlt.slice(0, 5).map(function (im) { return im.src || '(no src)'; }).join(', ') + (noAlt.length > 5 ? ' …' : ''),
          'Add alt text describing each image. Decorative images should use an empty alt="" on purpose — that is different from missing alt.', 'medium');
      } else {
        add('Images', 'alt-missing', 'pass', 'Every image has an alt attribute', images.length + ' image(s) checked.');
      }
      if (emptyAlt.length > 0) {
        add('Images', 'alt-empty', 'info', emptyAlt.length + ' image(s) use an empty alt=""',
          'Empty alt is correct for decorative images. Check these are decorative, not content images.',
          undefined);
      }
      if (noDims.length > 0) {
        add('Images', 'dimensions', 'warning', noDims.length + ' image(s) have no width/height in the HTML',
          'Without dimensions the page can shift while images load. This is a layout hint, not a ranking verdict.',
          'Add width and height attributes matching the displayed size.');
      }
    }

    /* ---------- 8. Links ---------- */
    var internal = links.filter(function (l) { return l.internal; });
    var external = links.filter(function (l) { return !l.internal; });
    var noText = links.filter(function (l) { return !(l.text || '').trim(); });
    /* rawHref is what the page actually wrote; href is absolutised by
     * the collector, so '#' alone would otherwise be lost. */
    var emptyHref = links.filter(function (l) {
      var raw = isStr(l.rawHref) ? l.rawHref.trim() : l.href;
      return !raw || raw === '#';
    });
    var nofollow = links.filter(function (l) { return (l.rel || '').toLowerCase().indexOf('nofollow') >= 0; });
    var broken = links.filter(function (l) { return l.status === 'broken'; });
    var linkChecked = links.filter(function (l) { return typeof l.status === 'number'; });
    var linkNotChecked = links.filter(function (l) { return l.status === 'not-checked'; });
    add('Links', 'link-counts', 'info', links.length + ' links: ' + internal.length + ' internal, ' + external.length + ' external' +
      (nofollow.length ? ', ' + nofollow.length + ' nofollow' : ''), '');
    if (emptyHref.length > 0) {
      add('Links', 'empty-href', 'warning', emptyHref.length + ' link(s) go nowhere (empty or "#" href)',
        'A link that goes nowhere confuses visitors and screen readers.',
        'Give each link a real destination, or use a button if it performs an action instead of navigating.', 'low');
    }
    if (noText.length > 0) {
      add('Links', 'link-text', 'warning', noText.length + ' link(s) have no text',
        'Links with no text are usually image links with no alt text — screen readers announce nothing for them.',
        'Add text or alt text so every link says where it goes.', 'low');
    }
    if (broken.length > 0) {
      add('Links', 'broken', 'fail', broken.length + ' same-site link(s) returned an error',
        'Broken: ' + broken.slice(0, 5).map(function (l) { return l.href + ' (' + l.status + ')'; }).join(', ') + (broken.length > 5 ? ' …' : ''),
        'Fix or remove the broken links. A broken link is only reported when the check actually fetched it.', 'high');
    } else if (linkChecked.length > 0) {
      add('Links', 'broken', 'pass', 'No broken same-site links found',
        linkChecked.length + ' same-site link(s) checked by fetching them; ' + linkNotChecked.length + ' link(s) were not checked (cross-site links are never fetched, and checks are capped so the audit stays fast).');
    } else {
      add('Links', 'broken', 'unknown', 'Broken links were not checked',
        'No same-site link could be fetched for checking. Cross-site links are never fetched. Nothing is assumed either way.');
    }

    /* ---------- 9. Rendered vs raw HTML ---------- */
    var raw = snap.rawHtml || null;
    if (raw && raw.fetched) {
      var rawTitle = isStr(raw.title) ? raw.title.trim() : '';
      var rawDesc = isStr(raw.description) ? raw.description.trim() : '';
      var rawOg = raw.ogImage ? true : false;
      var jsOnly = [];
      if (title && !rawTitle) jsOnly.push('the title');
      if (desc && !rawDesc) jsOnly.push('the meta description');
      if (ogImage && !rawOg) jsOnly.push('the Open Graph image');
      if (jsOnly.length > 0) {
        add('Rendered vs raw', 'js-dependent', 'warning', 'Some SEO content only exists after JavaScript runs: ' + jsOnly.join(', '),
          'The raw HTML a crawler receives does not contain ' + jsOnly.join(', ') + ', but the page in the browser does. Some crawlers run JavaScript; some read raw HTML only.',
          'Put the title, meta description and Open Graph tags in the page’s HTML itself, not only in JavaScript.', 'medium');
      } else {
        add('Rendered vs raw', 'js-dependent', 'pass', 'Title, description and Open Graph image are all in the raw HTML',
          'A crawler that reads raw HTML sees the same key tags as the browser.');
      }
    } else {
      add('Rendered vs raw', 'js-dependent', 'unknown', 'Raw HTML could not be fetched',
        'The page’s raw HTML could not be fetched for comparison (it may need a sign-in, or the fetch was blocked). The rendered-vs-raw check is skipped, not assumed.');
    }

    /* ---------- 10. Page weight (hints only — never a score) ---------- */
    var w = snap.weight || {};
    var totalBytes = typeof w.totalBytes === 'number' ? w.totalBytes : null;
    var imageBytes = typeof w.imageBytes === 'number' ? w.imageBytes : null;
    var scriptBytes = typeof w.scriptBytes === 'number' ? w.scriptBytes : null;
    var thirdPartyBytes = typeof w.thirdPartyBytes === 'number' ? w.thirdPartyBytes : null;
    function fmtBytes(b) {
      if (b === null || b === undefined) return 'unknown';
      if (b < 1024) return b + ' B';
      if (b < 1024 * 1024) return (b / 1024).toFixed(0) + ' KB';
      return (b / (1024 * 1024)).toFixed(1) + ' MB';
    }
    if (totalBytes === null) {
      add('Page weight', 'weight', 'unknown', 'Page weight could not be measured',
        'The browser’s resource log reported no sizes for this page (cached and cross-origin entries often report none). No weight is guessed.');
    } else {
      var detail = 'As the browser saw it: ' + fmtBytes(totalBytes) + ' total' +
        (imageBytes !== null ? ', ' + fmtBytes(imageBytes) + ' images' : '') +
        (scriptBytes !== null ? ', ' + fmtBytes(scriptBytes) + ' scripts' : '') +
        (thirdPartyBytes !== null ? ', ' + fmtBytes(thirdPartyBytes) + ' from other sites' : '') +
        '. This is a weight hint, not a speed score — it says nothing about how fast the page feels.';
      add('Page weight', 'weight', 'info', 'Page weight: ' + fmtBytes(totalBytes) +
        (imageBytes !== null && totalBytes > 0 ? ' (' + Math.round(imageBytes / totalBytes * 100) + '% images)' : ''), detail);
    }

    /* ---------- 11. Tracking lane (Pixel Lens patterns) ---------- */
    var tr = tracking;
    var gtmContainers = uniq(tr.gtmContainers || []);
    var ga4Ids = uniq(tr.ga4Ids || []);
    var adsIds = uniq(tr.adsIds || []);
    var metaIds = uniq((tr.meta || {}).ids || []);
    var tiktokIds = uniq((tr.tiktok || {}).ids || []);
    var pinIds = uniq((tr.pinterest || {}).ids || []);

    if (gtmContainers.length > 0) {
      add('Tracking', 'gtm', 'pass', 'Google Tag Manager found: ' + gtmContainers.join(', '), '');
      var gtmDup = (tr.gtmLoadCount || 0) > 1;
      if (gtmDup) {
        add('Tracking', 'gtm-duplicate', 'warning', 'The GTM container script loaded more than once',
          'Loading a container twice can double-fire its tags.',
          'Load the GTM container script exactly once on the page.', 'medium');
      }
    } else {
      add('Tracking', 'gtm', 'info', 'No Google Tag Manager container found',
        'The page may load tags directly instead of through GTM — that is a choice, not an error.');
    }
    if (ga4Ids.length > 0) {
      /* Installed is not working: a GA4 tag that never fires is a
       * warning, not a pass — Meta, TikTok and Pinterest already do
       * it this way. (Audit 2026-12-05: the old code passed GA4 here
       * and warned separately, so the pass count counted a tag that
       * was not working.) */
      if (tr.ga4Fired) {
        add('Tracking', 'ga4', 'pass', 'GA4 found: ' + ga4Ids.join(', '),
          'A GA4 request was seen in the resource log, so it is firing, not just installed.');
      } else {
        add('Tracking', 'ga4', 'warning', 'GA4 is installed but no GA4 request was seen',
          'GA4 found: ' + ga4Ids.join(', ') + '. A tag whose script sits on the page but never fires is reported as present but not running — never counted as working. It may be blocked, held by consent, or not yet fired.',
          'Check consent, ad blockers, and whether the tag is meant to fire on this page.', 'medium');
      }
    } else {
      add('Tracking', 'ga4', 'info', 'No GA4 measurement ID found',
        'No gtag config or GA4 request was seen. The page may use another analytics tool.');
    }
    if (adsIds.length > 0) {
      add('Tracking', 'google-ads', 'info', 'Google Ads ID found: ' + adsIds.join(', '), '');
    }
    var meta = tr.meta || {};
    if (metaIds.length > 0) {
      add('Tracking', 'meta', meta.fired ? 'pass' : 'warning', 'Meta pixel found: ' + metaIds.join(', '),
        meta.fired ? 'A Meta request was seen in the resource log, so the pixel is firing.' : 'Installed, but no Meta request was seen — present but not running.',
        meta.fired ? undefined : 'Check consent, ad blockers, and whether the pixel is meant to fire on this page.');
      if ((meta.initCount || 0) > 1) {
        add('Tracking', 'meta-duplicate', 'warning', 'The same Meta pixel was initialised more than once',
          'Initialised ' + meta.initCount + ' times with the same ID. Duplicate installs double-count conversions.',
          'Initialise each Meta pixel exactly once.', 'medium');
      }
      if (meta.events && meta.events.length) {
        add('Tracking', 'meta-events', 'info', 'Meta events seen: ' + meta.events.join(', '), '');
      }
    } else {
      add('Tracking', 'meta', 'info', 'No Meta pixel found', 'No fbq global, loader script or Meta request was seen.');
    }
    var tt = tr.tiktok || {};
    if (tiktokIds.length > 0) {
      add('Tracking', 'tiktok', tt.fired ? 'pass' : 'warning', 'TikTok pixel found: ' + tiktokIds.join(', '),
        tt.fired ? 'A TikTok request was seen in the resource log.' : 'Installed, but no TikTok request was seen — present but not running.',
        tt.fired ? undefined : 'Check consent, ad blockers, and whether the pixel is meant to fire on this page.');
    } else {
      add('Tracking', 'tiktok', 'info', 'No TikTok pixel found', '');
    }
    var pin = tr.pinterest || {};
    if (pinIds.length > 0) {
      add('Tracking', 'pinterest', pin.fired ? 'pass' : 'warning', 'Pinterest tag found: ' + pinIds.join(', '),
        pin.fired ? 'A Pinterest request was seen in the resource log.' : 'Installed, but no Pinterest request was seen — present but not running.',
        pin.fired ? undefined : 'Check consent, ad blockers, and whether the tag is meant to fire on this page.');
    } else {
      add('Tracking', 'pinterest', 'info', 'No Pinterest tag found', '');
    }
    if (tr.dataLayerPresent) {
      add('Tracking', 'datalayer', 'pass', 'dataLayer is present',
        (tr.dataLayerEvents || []).length + ' dataLayer event(s) seen: ' + (tr.dataLayerEvents || []).slice(0, 6).join(', ') + ((tr.dataLayerEvents || []).length > 6 ? ' …' : ''));
    } else {
      add('Tracking', 'datalayer', 'info', 'No dataLayer found',
        'The page does not use a dataLayer. Tags may be hard-coded instead.');
    }
    var consent = tr.consent || {};
    if (consent.state === 'granted' || consent.state === 'denied' || consent.state === 'mixed') {
      add('Tracking', 'consent', 'info', 'Consent Mode state: ' + consent.state,
        consent.detail || 'Read from the consent signals on this page. A denied state with cookieless pings is legal by design — it is reported as seen, not judged.');
    } else {
      add('Tracking', 'consent', 'unknown', 'Consent Mode state was not seen',
        'No consent signals were found on this page. The page may use a consent tool this check does not recognise, or none at all.');
    }
    var dupTags = [];
    if ((meta.initCount || 0) > 1) dupTags.push('Meta pixel initialised ' + meta.initCount + ' times');
    if ((tr.gtmLoadCount || 0) > 1) dupTags.push('GTM container loaded ' + tr.gtmLoadCount + ' times');
    if (ga4Ids.length > 1) dupTags.push('Multiple GA4 IDs on one page (' + ga4Ids.join(', ') + ') — may be intentional for two properties; check it is not an accident');
    if (dupTags.length > 0) {
      add('Tracking', 'duplicates', 'warning', 'Possible duplicate tags: ' + dupTags.join('; '), '',
        'Remove the duplicate install so each event is counted once.', 'medium');
    }

    /* ---------- counts, fix order, summary ---------- */
    var counts = { pass: 0, warning: 0, fail: 0, info: 0, unknown: 0 };
    checks.forEach(function (c) { if (counts[c.status] !== undefined) counts[c.status]++; });
    var sevRank = { high: 0, medium: 1, low: 2 };
    fixes.sort(function (a, b) { return sevRank[a.severity] - sevRank[b.severity]; });

    var social = {
      title: ogTitle || title, description: ogDesc || desc, image: ogImage || null,
      url: ogUrl || pageUrl, siteName: isStr(og.siteName) ? og.siteName : '',
      twitterCard: twCard || '', twitterTitle: isStr(tw.title) ? tw.title : ogTitle || title,
      twitterDescription: isStr(tw.description) ? tw.description : ogDesc || desc,
      twitterImage: isStr(tw.image) ? tw.image : ogImage || null
    };

    return {
      version: '1.0.1',
      url: pageUrl, host: pageHost, checkedAt: new Date().toISOString(),
      title: title, description: desc,
      wordCount: typeof snap.wordCount === 'number' ? snap.wordCount : null,
      headings: headings, links: links, images: images,
      schemas: schemas.map(function (s) { return { type: s.type || null, valid: !!s.valid, error: s.error || null }; }),
      social: social,
      tracking: {
        gtmContainers: gtmContainers, ga4Ids: ga4Ids, adsIds: adsIds,
        metaIds: metaIds, tiktokIds: tiktokIds, pinterestIds: pinIds,
        dataLayerPresent: !!tr.dataLayerPresent, consentState: consent.state || 'unknown'
      },
      weight: {
        totalBytes: totalBytes, imageBytes: imageBytes, scriptBytes: scriptBytes,
        thirdPartyBytes: thirdPartyBytes, formattedTotal: fmtBytes(totalBytes)
      },
      checks: checks, fixes: fixes, counts: counts,
      limitations: [
        'One page only. Other pages on this site were not checked.',
        'Server-side tracking (Conversions API and similar) happens away from the browser and cannot be seen from here.',
        'Tags inside cross-origin iframes cannot be seen.',
        'Broken links are only judged for same-site links the audit could fetch; cross-site links are listed, not judged.',
        'Page weight comes from the browser resource log; cached and cross-origin entries may report no size.',
        'No traffic, backlinks, keywords or rankings are checked — this tool cannot see them, and it does not pretend to.'
      ]
    };
  }

  var api = { analyze: analyze, TITLE_MIN: TITLE_MIN, TITLE_MAX: TITLE_MAX, DESC_MIN: DESC_MIN, DESC_MAX: DESC_MAX };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.SyncOpsSeo = api;
})(typeof window !== 'undefined' ? window : this);
