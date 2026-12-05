/*
 * SEO Lens by SyncOps — page snapshot collector (v1.0.1).
 *
 * Runs in the page's MAIN world, injected with chrome.scripting when
 * the user clicks "Check this page". It reads the live page and returns
 * a plain JSON snapshot for seo.js. It changes nothing on the page.
 *
 * What it fetches — all to the site being checked, never to SyncOps:
 *   1. The page's own raw HTML (same URL), so the analyzer can compare
 *      what a crawler receives with what the browser shows after JS.
 *      Its response headers also carry the X-Robots-Tag, if any.
 *   2. This site's /robots.txt and /sitemap.xml (same origin only).
 *   3. HEAD requests for same-site links only (max 20, 4s each), to
 *      judge broken links. Cross-site links are never fetched.
 * If any fetch fails (sign-in wall, blocked, offline), that part of the
 * snapshot is marked not-checked — never guessed.
 *
 * No storage, no cookies read, no values from event parameters kept.
 * The function is async; chrome.scripting returns its resolved value.
 */
/* ---------- robots.txt parsing (longest-match rule, *-groups only) ----------
 * The old check tested whether the file contained the literal text
 * "Disallow: <page path>" — so "Disallow: /collapse?" wrongly marked
 * the homepage "/" as blocked (proven on news.ycombinator.com).
 * This parses User-agent groups and Disallow/Allow patterns properly:
 * "*" and "$" wildcards, and the longest matching rule wins. */
function robotsBlocksPage(rtText, path) {
  var lines = (rtText || '').split(/\r?\n/);
  var groups = [], cur = null;
  lines.forEach(function (raw) {
    var line = raw.split('#')[0].trim();
    if (!line) return;
    var m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
    if (!m) return;
    var key = m[1].toLowerCase(), val = m[2].trim();
    if (key === 'user-agent') {
      if (!cur || cur.sawRule) { cur = { agents: [], rules: [], sawRule: false }; groups.push(cur); }
      cur.agents.push(val);
    } else if (key === 'disallow' || key === 'allow') {
      if (!cur) { cur = { agents: ['*'], rules: [], sawRule: false }; groups.push(cur); }
      cur.sawRule = true;
      cur.rules.push({ type: key, pattern: val });
    }
  });
  function patternToRegex(p) {
    var re = '^';
    for (var i = 0; i < p.length; i++) {
      var c = p[i];
      if (c === '*') re += '.*';
      else if (c === '$' && i === p.length - 1) re += '$';
      else re += c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }
    return new RegExp(re);
  }
  var bestLen = -1, blocked = false;
  groups.forEach(function (g) {
    if (g.agents.indexOf('*') < 0) return;
    g.rules.forEach(function (r) {
      if (r.pattern === '') return; /* Disallow: (empty) = allow all */
      if (patternToRegex(r.pattern).test(path)) {
        var plen = r.pattern.replace(/\*/g, '').length;
        if (plen > bestLen || (plen === bestLen && r.type === 'allow')) { bestLen = plen; blocked = r.type === 'disallow'; }
      }
    });
  });
  return blocked;
}

async function collectSeoSnapshot() {
  'use strict';
  var doc = document;
  var win = window;
  var pageUrl = location.href;
  var pageHost = location.hostname;

  function toArray(x) { try { return Array.prototype.slice.call(x || []); } catch (e) { return []; } }
  function uniq(a) {
    var seen = {}, out = [];
    (a || []).forEach(function (v) { if (v && !seen[v]) { seen[v] = 1; out.push(v); } });
    return out;
  }
  function absUrl(u) {
    try { return new URL(u, pageUrl).href; } catch (e) { return ''; }
  }
  function timeoutFetch(url, opts, ms) {
    var ctrl = null;
    try { ctrl = new AbortController(); } catch (e) { /* older browser */ }
    var p = fetch(url, Object.assign({}, opts || {}, ctrl ? { signal: ctrl.signal } : {}));
    if (!ctrl) return p;
    var t = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, ms || 4000);
    return p.then(function (r) { clearTimeout(t); return r; }, function (e) { clearTimeout(t); throw e; });
  }

  /* ---------- meta ---------- */
  var meta = { og: {}, twitter: {} };
  toArray(doc.querySelectorAll('meta')).forEach(function (m) {
    var name = (m.getAttribute('name') || '').toLowerCase();
    var prop = (m.getAttribute('property') || '').toLowerCase();
    var content = m.getAttribute('content') || '';
    if (!content) return;
    if (name === 'description') meta.description = content;
    if (name === 'robots') meta.robots = content;
    if (name === 'viewport') meta.viewport = content;
    if (prop.indexOf('og:') === 0) meta.og[prop.slice(3)] = content;
    if (name.indexOf('twitter:') === 0) meta.twitter[name.slice(8)] = content;
  });

  var canonicals = toArray(doc.querySelectorAll('link[rel="canonical"]'))
    .map(function (l) { return l.getAttribute('href') || ''; })
    .filter(Boolean).map(absUrl);

  var headings = toArray(doc.querySelectorAll('h1,h2,h3,h4,h5,h6')).map(function (h) {
    return { level: parseInt(h.tagName.slice(1), 10), text: (h.textContent || '').trim().slice(0, 200) };
  });

  var links = toArray(doc.querySelectorAll('a[href]')).map(function (a) {
    var href = a.getAttribute('href') || '';
    var abs = absUrl(href);
    var host = '';
    try { host = new URL(abs).hostname; } catch (e) {}
    return {
      href: abs || href, rawHref: href, text: (a.textContent || '').trim().slice(0, 120),
      rel: (a.getAttribute('rel') || '').toLowerCase(),
      internal: !!abs && host === pageHost, status: 'not-checked'
    };
  });

  var images = toArray(doc.querySelectorAll('img')).map(function (im) {
    var entry = { src: im.getAttribute('src') || im.currentSrc || '' };
    if (im.hasAttribute('alt')) entry.alt = im.getAttribute('alt') || '';
    if (im.getAttribute('width')) entry.width = parseInt(im.getAttribute('width'), 10) || null;
    if (im.getAttribute('height')) entry.height = parseInt(im.getAttribute('height'), 10) || null;
    if (im.naturalWidth) entry.naturalWidth = im.naturalWidth;
    if (im.naturalHeight) entry.naturalHeight = im.naturalHeight;
    return entry;
  });

  var schemas = toArray(doc.querySelectorAll('script[type="application/ld+json"]')).map(function (s) {
    try {
      var parsed = JSON.parse(s.textContent || '');
      var first = Array.isArray(parsed) ? parsed[0] : parsed;
      return { type: (first && first['@type']) ? String(first['@type']) : null, valid: true };
    } catch (e) {
      return { type: null, valid: false, error: 'JSON-LD could not be parsed: ' + String(e.message || e).slice(0, 120) };
    }
  });

  var scriptSrcs = toArray(doc.getElementsByTagName('script'))
    .map(function (s) { return s.src || ''; }).filter(Boolean);

  /* ---------- resources + weight (from the page's own log) ---------- */
  var resources = [];
  var totalBytes = 0, imageBytes = 0, scriptBytes = 0, thirdPartyBytes = 0;
  var sawSize = false;
  try {
    toArray(win.performance && win.performance.getEntriesByType ? win.performance.getEntriesByType('resource') : []).forEach(function (e) {
      if (!e || !e.name) return;
      resources.push({ name: String(e.name), initiatorType: String(e.initiatorType || '') });
      var size = typeof e.transferSize === 'number' ? e.transferSize : 0;
      if (size > 0) {
        sawSize = true;
        totalBytes += size;
        var host = '';
        try { host = new URL(e.name).hostname; } catch (err) {}
        if (e.initiatorType === 'img') imageBytes += size;
        if (e.initiatorType === 'script') scriptBytes += size;
        if (host && host !== pageHost) thirdPartyBytes += size;
      }
    });
  } catch (e) { /* resource log unavailable */ }

  /* ---------- tracking globals (Pixel Lens patterns) ---------- */
  var dl = win.dataLayer;
  var dlArray = Array.isArray(dl) ? dl : [];
  var dlEvents = [];
  dlArray.forEach(function (entry) {
    if (entry && typeof entry === 'object' && typeof entry.event === 'string') dlEvents.push(entry.event);
    if (Array.isArray(entry) && entry[0] === 'event' && typeof entry[1] === 'string') dlEvents.push(entry[1]);
  });
  var gtmContainers = [];
  try {
    var gtm = win.google_tag_manager || {};
    Object.keys(gtm).forEach(function (k) { if (/^GTM-[A-Z0-9]+$/.test(k)) gtmContainers.push(k); });
  } catch (e) {}
  scriptSrcs.forEach(function (src) {
    var m = src.match(/[?&]id=(GTM-[A-Z0-9]+)/);
    if (m) gtmContainers.push(m[1]);
  });
  gtmContainers = uniq(gtmContainers);
  var gtmLoadCount = scriptSrcs.filter(function (s) { return s.indexOf('googletagmanager.com/gtm.js') >= 0; }).length;

  var ga4Ids = [], adsIds = [];
  dlArray.forEach(function (entry) {
    if (Array.isArray(entry) && entry[0] === 'config' && typeof entry[1] === 'string') {
      if (/^G-[A-Z0-9]+$/.test(entry[1])) ga4Ids.push(entry[1]);
      if (/^AW-[0-9]+$/.test(entry[1])) adsIds.push(entry[1]);
    }
  });
  resources.forEach(function (r) {
    var m = r.name.match(/\/g\/collect\?[^#]*[?&]tid=(G-[A-Z0-9]+)/);
    if (m) ga4Ids.push(m[1]);
  });
  var ga4Fired = resources.some(function (r) {
    return r.name.indexOf('google-analytics.com/g/collect') >= 0 || r.name.indexOf('googletagmanager.com/g/collect') >= 0;
  });

  function queueCalls(q, limit) {
    var out = [];
    try {
      var arr = Array.isArray(q) ? q : (q && Array.isArray(q.queue) ? q.queue : []);
      arr.slice(0, limit || 50).forEach(function (c) {
        if (Array.isArray(c)) out.push(c.map(function (v) { return typeof v === 'string' ? v : (v && typeof v === 'object' ? '[object]' : String(v)); }));
      });
    } catch (e) {}
    return out;
  }
  var fbqCalls = queueCalls(win.fbq);
  var metaIds = uniq(fbqCalls.filter(function (c) { return c[0] === 'init'; }).map(function (c) { return c[1]; }));
  var metaEvents = uniq(fbqCalls.filter(function (c) { return c[0] === 'track'; }).map(function (c) { return c[1]; }));
  var metaFired = resources.some(function (r) { return r.name.indexOf('facebook.com/tr') >= 0; });

  var ttq = win.ttq || {};
  var ttIds = [];
  try { if (ttq._i) Object.keys(ttq._i).forEach(function (k) { ttIds.push(k); }); } catch (e) {}
  scriptSrcs.forEach(function (s) { var m = s.match(/sdkid=([A-Za-z0-9]+)/); if (m) ttIds.push(m[1]); });
  var ttFired = resources.some(function (r) { return r.name.indexOf('analytics.tiktok.com') >= 0; });

  var pinCalls = queueCalls(win.pintrk);
  var pinIds = uniq(pinCalls.filter(function (c) { return c[0] === 'load'; }).map(function (c) { return c[1]; }));
  var pinFired = resources.some(function (r) { return r.name.indexOf('ct.pinterest.com') >= 0 || r.name.indexOf('pinimg.com') >= 0; });

  /* Consent Mode: read the page's own consent signals, never guess. */
  var consent = { state: 'unknown', detail: '' };
  try {
    var gcs = [];
    dlArray.forEach(function (entry) {
      if (Array.isArray(entry) && entry[0] === 'consent' && entry[1] === 'default' && entry[2]) {
        Object.keys(entry[2]).forEach(function (k) { gcs.push(k + '=' + entry[2][k]); });
      }
      if (entry && typeof entry === 'object' && entry[0] === 'consent') gcs.push('consent-call');
    });
    var adStorage = null, analyticsStorage = null;
    dlArray.forEach(function (entry) {
      if (Array.isArray(entry) && entry[0] === 'consent' && entry[2]) {
        if (entry[2].ad_storage) adStorage = entry[2].ad_storage;
        if (entry[2].analytics_storage) analyticsStorage = entry[2].analytics_storage;
      }
    });
    if (adStorage || analyticsStorage) {
      if (adStorage === 'granted' && analyticsStorage === 'granted') consent.state = 'granted';
      else if (adStorage === 'denied' && analyticsStorage === 'denied') consent.state = 'denied';
      else consent.state = 'mixed';
      consent.detail = 'ad_storage=' + (adStorage || '?') + ', analytics_storage=' + (analyticsStorage || '?') +
        (gcs.length ? '; ' + gcs.slice(0, 6).join(', ') : '');
    } else if (win.OneTrust || win.Cookiebot || win.__tcfapi || win.didomiState) {
      consent.state = 'unknown';
      consent.detail = 'A consent tool is present, but no Consent Mode values were seen in the dataLayer.';
    }
  } catch (e) { /* consent unreadable */ }

  var wordCount = 0;
  try { wordCount = ((doc.body && doc.body.innerText) || '').trim().split(/\s+/).filter(Boolean).length; } catch (e) {}

  var snap = {
    url: pageUrl, title: doc.title || '', meta: meta,
    canonicals: canonicals, headings: headings, links: links, images: images,
    schemas: schemas, scripts: scriptSrcs,
    resources: resources.map(function (r) { return r.name; }),
    wordCount: wordCount,
    weight: sawSize ? { totalBytes: totalBytes, imageBytes: imageBytes, scriptBytes: scriptBytes, thirdPartyBytes: thirdPartyBytes } : {},
    tracking: {
      gtmContainers: gtmContainers, gtmLoadCount: gtmLoadCount,
      ga4Ids: uniq(ga4Ids), adsIds: uniq(adsIds), ga4Fired: ga4Fired,
      meta: { ids: metaIds, initCount: fbqCalls.filter(function (c) { return c[0] === 'init'; }).length, events: metaEvents, fired: metaFired },
      tiktok: { ids: uniq(ttIds), fired: ttFired },
      pinterest: { ids: pinIds, fired: pinFired },
      dataLayerPresent: Array.isArray(dl), dataLayerEvents: uniq(dlEvents),
      consent: consent
    },
    robotsTxt: { checked: false, present: false },
    sitemap: { checked: false, present: false },
    rawHtml: { fetched: false }
  };

  /* ---------- same-site fetches (raw HTML, robots.txt, sitemap) ---------- */
  try {
    var rawResp = await timeoutFetch(pageUrl, { credentials: 'same-origin' }, 5000);
    if (rawResp && rawResp.ok) {
      var rawText = await rawResp.text();
      var titleM = rawText.match(/<title[^>]*>([^<]*)<\/title>/i);
      var descM = rawText.match(/<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)["']/i) ||
        rawText.match(/<meta[^>]+content=["']([^"']*)["'][^>]*name=["']description["']/i);
      var ogImgM = rawText.match(/<meta[^>]+property=["']og:image["'][^>]*content=["']([^"']*)["']/i) ||
        rawText.match(/<meta[^>]+content=["']([^"']*)["'][^>]*property=["']og:image["']/i);
      snap.rawHtml = {
        fetched: true,
        title: titleM ? titleM[1].trim() : '',
        description: descM ? descM[1].trim() : '',
        ogImage: ogImgM ? ogImgM[1].trim() : '',
        xRobotsTag: (rawResp.headers && rawResp.headers.get) ? (rawResp.headers.get('x-robots-tag') || '') : ''
      };
    }
  } catch (e) { /* raw fetch unavailable — stays not-checked */ }

  try {
    var rtResp = await timeoutFetch(new URL('/robots.txt', pageUrl).href, {}, 4000);
    if (rtResp && rtResp.ok) {
      var rtText = await rtResp.text();
      var path = new URL(pageUrl).pathname;
      snap.robotsTxt = { checked: true, present: true, blocksPage: robotsBlocksPage(rtText, path) };
    } else if (rtResp) {
      snap.robotsTxt = { checked: true, present: false };
    }
  } catch (e) { /* stays not-checked */ }

  try {
    var smUrl = null;
    try {
      var rtAgain = await timeoutFetch(new URL('/robots.txt', pageUrl).href, {}, 4000);
      if (rtAgain && rtAgain.ok) {
        var t = await rtAgain.text();
        var smM = t.match(/Sitemap:\s*(\S+)/i);
        if (smM) smUrl = smM[1].trim();
      }
    } catch (e) {}
    if (!smUrl) smUrl = new URL('/sitemap.xml', pageUrl).href;
    var smResp = await timeoutFetch(smUrl, {}, 4000);
    if (smResp && smResp.ok) {
      var smText = await smResp.text();
      /* A sitemap index lists other sitemaps, not pages — it cannot
       * say whether this page is listed, so report that as unknown. */
      var isIndex = smText.indexOf('<sitemapindex') >= 0;
      snap.sitemap = { checked: true, present: true, url: smUrl, isIndex: isIndex, listsPage: isIndex ? null : (smText.indexOf(pageUrl) >= 0 ? true : (smText.indexOf('<loc>') >= 0 ? false : null)) };
    } else if (smResp) {
      snap.sitemap = { checked: true, present: false };
    }
  } catch (e) { /* stays not-checked */ }

  /* ---------- same-site link checks (capped, best effort) ---------- */
  try {
    var sameSite = links.filter(function (l) { return l.internal && l.href && l.href.indexOf('http') === 0; }).slice(0, 20);
    var results = await Promise.all(sameSite.map(function (l) {
      return timeoutFetch(l.href, { method: 'HEAD', credentials: 'same-origin' }, 4000)
        .then(function (r) { return { href: l.href, status: r.status }; })
        .catch(function () { return { href: l.href, status: 'error' }; });
    }));
    results.forEach(function (r) {
      var link = links.find(function (l) { return l.href === r.href; });
      if (!link) return;
      /* A fetch that failed, or a HEAD the server refuses (405), was
       * never actually judged — mark it not-checked, never broken. */
      if (r.status === 'error' || r.status === 405) link.status = 'not-checked';
      else if (r.status >= 400) link.status = 'broken';
      else link.status = r.status;
    });
  } catch (e) { /* link checks stay not-checked */ }

  return snap;
}

/* The file is injected with chrome.scripting: this call is the
 * result executeScript returns. Without it the popup receives
 * undefined and every check reports "returned nothing". */
collectSeoSnapshot();
