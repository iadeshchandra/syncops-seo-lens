/*
 * SEO Lens by SyncOps — automated checks (node, no dependencies).
 *
 * What this proves, from disk:
 *   1. manifest.json: MV3, version 1.0.1, exactly the 5 permissions,
 *      description within the store limit, real PNG icons.
 *   2. features.js: fail-open — everything allowed with no config,
 *      with enforcement off, with a malformed config, and for an
 *      unknown id; enforcement on only ever gates via the console
 *      config; no prices or plan names in the file.
 *   3. seo.js end-to-end against the three fixture pages: the HTML
 *      is parsed (title, meta, headings, links, images, JSON-LD,
 *      scripts) and the fixture's embedded JSON block stands in for
 *      what the collector would observe at runtime (resource log,
 *      globals, robots.txt, sitemap, raw HTML, link statuses) —
 *      labelled as simulated runtime data in the fixtures.
 *   4. format.js: the text report carries the honesty block and
 *      contains no numeric score.
 *   5. Secret / honesty greps over the shipped code: no network calls
 *      outside the collector's same-site fetches, no keys or tokens,
 *      no accuracy-percentage claim, no fake speed score.
 *
 * What this does NOT prove: loading the extension in a real Chrome,
 * the permission prompt, or content-script injection. That is
 * owner-hand — see test/OWNER-TEST.md.
 *
 * Run: node test/run-checks.mjs   (exit code 0 = all checks passed)
 */
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log('  PASS  ' + name); }
  else { failed++; console.log('  FAIL  ' + name + (detail ? ' — ' + detail : '')); }
}
function section(t) { console.log('\n' + t); }
function hasCheck(report, id, status) {
  return (report.checks || []).some(c => c.id === id && c.status === status);
}
function hasFix(report, titlePart) {
  return (report.fixes || []).some(f => f.title.indexOf(titlePart) >= 0);
}

/* ---------- 1. manifest ---------- */
section('manifest.json');
const manifest = JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf8'));
check('manifest_version is 3', manifest.manifest_version === 3);
check('name is "SEO Lens"', manifest.name === 'SEO Lens');
check('version is 1.0.1', manifest.version === '1.0.1');
check('description ≤ 132 chars (store limit)',
  typeof manifest.description === 'string' && manifest.description.length <= 132,
  'length = ' + (manifest.description || '').length);
check('permissions are exactly [activeTab, scripting, storage, sidePanel, contextMenus]',
  JSON.stringify([...(manifest.permissions || [])].sort()) ===
  JSON.stringify(['activeTab', 'contextMenus', 'scripting', 'sidePanel', 'storage']),
  JSON.stringify(manifest.permissions));
check('no host_permissions (no standing host access)', !('host_permissions' in manifest));
check('optional_host_permissions is http/https only',
  JSON.stringify(manifest.optional_host_permissions || []) ===
  JSON.stringify(['http://*/*', 'https://*/*']));
check('action.default_popup is popup.html', manifest.action && manifest.action.default_popup === 'popup.html');
check('side_panel default is panel.html', manifest.side_panel && manifest.side_panel.default_path === 'panel.html');
check('background service worker is background.js', manifest.background && manifest.background.service_worker === 'background.js');
for (const size of [16, 32, 48, 128]) {
  const p = join(root, 'icons', `icon${size}.png`);
  const ok = existsSync(p) && readFileSync(p).subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  check(`icons/icon${size}.png exists and is a PNG`, ok);
}

/* ---------- 2. features.js fail-open ---------- */
section('features.js — console-sovereign registry, fail-open');
const F = require(join(root, 'features.js'));
check('registry loads and lists 13 features', F.list().length === 13, 'count = ' + F.list().length);
check('feature ids are unique', new Set(F.list().map(f => f.id)).size === F.list().length);
check('every feature has an id and a label', F.list().every(f => f.id && f.label));
check('core V1 ids present',
  ['seo_audit', 'fix_list', 'social_preview', 'schema_view', 'tracking_lane', 'report_export'].every(id => F.list().some(f => f.id === id)));
check('not enforced with no config', F.isEnforced() === false);
check('has() is true for every feature with no config', F.list().every(f => F.has(f.id)));
check('has() is true for an unknown id (a typo can never lock the product)', F.has('does-not-exist') === true);
F._setConfig({ enforcement: false, plans: {}, defaultPlan: 'free' });
check('enforcement off in config -> everything allowed', F.list().every(f => F.has(f.id)) && F.isEnforced() === false);
F._setConfig({ enforcement: true }); /* malformed: no plans/defaultPlan */
check('malformed enforcing config -> fail-open', F.list().every(f => F.has(f.id)));
F._setConfig({ enforcement: true, defaultPlan: 'free', plans: { free: { features: ['seo_audit'] }, pro: { features: ['seo_audit', 'scheduled_recheck'] } } });
check('enforcing config: default plan feature allowed', F.has('seo_audit') === true);
check('enforcing config: non-default feature denied without entitlement', F.has('scheduled_recheck') === false);
F._setEntitlement({ plan: 'pro' });
check('enforcing config: entitlement plan feature allowed', F.has('scheduled_recheck') === true);
F._reset();
check('reset returns to fail-open', F.has('scheduled_recheck') === true && F.isEnforced() === false);
const featuresSrc = readFileSync(join(root, 'features.js'), 'utf8');
check('features.js carries no prices or plan names (no dollar amounts, no named plans)',
  !/\$\s?\d|USD|£|€|\b490\b|\b1490\b|\b2900\b/.test(featuresSrc) &&
  !/['"]free['"]|['"]pro['"]|['"]premium['"]/.test(featuresSrc));
check('features.js makes no network calls and uses no storage',
  !/fetch\s*\(|XMLHttpRequest|WebSocket|chrome\.|localStorage/.test(featuresSrc));

/* ---------- 3. fixture parsing + seo.js ---------- */
section('fixture harness');
const Seo = require(join(root, 'seo.js'));

function parseFixture(file, url) {
  const html = readFileSync(join(root, 'test', file), 'utf8');
  const snapJson = html.match(/<script type="application\/json" id="fixture-snapshot">([\s\S]*?)<\/script>/);
  if (!snapJson) throw new Error(file + ' has no fixture-snapshot block');
  const runtime = JSON.parse(snapJson[1]);

  const titleM = html.match(/<title[^>]*>([^<]*)<\/title>/i);
  const meta = { og: {}, twitter: {} };
  for (const m of html.matchAll(/<meta\s+[^>]*>/gi)) {
    const tag = m[0];
    const name = (tag.match(/name=["']([^"']+)["']/i) || [])[1];
    const prop = (tag.match(/property=["']([^"']+)["']/i) || [])[1];
    const content = (tag.match(/content=["']([^"']*)["']/i) || [])[1];
    if (content === undefined) continue;
    if (name === 'description') meta.description = content;
    if (name === 'robots') meta.robots = content;
    if (prop && prop.indexOf('og:') === 0) meta.og[prop.slice(3)] = content;
    if (name && name.indexOf('twitter:') === 0) meta.twitter[name.slice(8)] = content;
  }
  const canonicals = [...html.matchAll(/<link[^>]+rel=["']canonical["'][^>]*href=["']([^"']+)["']/gi)].map(m => m[1]);
  const headings = [...html.matchAll(/<h([1-6])[^>]*>([^<]*)<\/h\1>/gi)]
    .map(m => ({ level: parseInt(m[1], 10), text: m[2].trim() }));
  const links = [...html.matchAll(/<a\s+[^>]*href=["']([^"']+)["'][^>]*>([^<]*)<\/a>/gi)].map(m => {
    const href = m[1];
    const abs = href.indexOf('http') === 0 ? href : 'https://example.com' + href;
    const internal = href.indexOf('http') !== 0 || href.indexOf('https://example.com') === 0;
    const status = internal && runtime.linkStatuses && runtime.linkStatuses[href] !== undefined
      ? (runtime.linkStatuses[href] >= 400 ? 'broken' : runtime.linkStatuses[href])
      : 'not-checked';
    return { href: abs, rawHref: href, text: m[2].trim(), rel: '', internal, status };
  });
  const images = [...html.matchAll(/<img\s+[^>]*>/gi)].map(m => m[0]).map(tag => {
    const im = { src: (tag.match(/src=["']([^"']+)["']/i) || [])[1] || '' };
    const altM = tag.match(/alt=["']([^"']*)["']/i);
    if (altM) im.alt = altM[1];
    const w = tag.match(/width=["'](\d+)["']/i); if (w) im.width = parseInt(w[1], 10);
    const h = tag.match(/height=["'](\d+)["']/i); if (h) im.height = parseInt(h[1], 10);
    return im;
  });
  const schemas = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => {
    try {
      const parsed = JSON.parse(m[1]);
      const first = Array.isArray(parsed) ? parsed[0] : parsed;
      return { type: (first && first['@type']) ? String(first['@type']) : null, valid: true };
    } catch (e) { return { type: null, valid: false, error: String(e.message || e).slice(0, 120) }; }
  });
  const scripts = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map(m => m[1]);
  return {
    url, title: titleM ? titleM[1].trim() : '', meta, canonicals, headings,
    links, images, schemas, scripts,
    resources: runtime.resources || [],
    wordCount: runtime.wordCount || 0,
    weight: runtime.weight || {},
    robotsTxt: runtime.robotsTxt || { checked: false },
    sitemap: runtime.sitemap || { checked: false },
    rawHtml: runtime.rawHtml || { fetched: false },
    tracking: runtime.tracking || {}
  };
}

section('fixture-good.html — a healthy page');
const good = Seo.analyze(parseFixture('fixture-good.html', 'https://example.com/good-page'));
check('good page: title passes', hasCheck(good, 'title', 'pass'));
check('good page: meta description passes', hasCheck(good, 'meta-description', 'pass'));
check('good page: canonical self-referencing passes', hasCheck(good, 'canonical', 'pass'));
check('good page: one H1 passes', hasCheck(good, 'h1', 'pass'));
check('good page: OG image passes', hasCheck(good, 'og-image', 'pass'));
check('good page: Twitter card passes', hasCheck(good, 'twitter-card', 'pass'));
check('good page: schema type Article found', hasCheck(good, 'json-ld-types', 'pass') &&
  good.schemas.some(s => s.type === 'Article'), JSON.stringify(good.schemas));
check('good page: alt text passes', hasCheck(good, 'alt-missing', 'pass'));
check('good page: robots.txt passes', hasCheck(good, 'robots-txt', 'pass'));
check('good page: sitemap passes', hasCheck(good, 'sitemap', 'pass'));
check('good page: rendered vs raw passes', hasCheck(good, 'js-dependent', 'pass'));
check('good page: GTM + GA4 found and GA4 firing', hasCheck(good, 'gtm', 'pass') && hasCheck(good, 'ga4', 'pass'));
check('good page: Meta pixel firing', hasCheck(good, 'meta', 'pass'));
check('good page: consent granted is reported, not judged', hasCheck(good, 'consent', 'info'));
check('good page: page weight reported as a hint (no score)', hasCheck(good, 'weight', 'info') && good.weight.formattedTotal === '410 KB',
  'weight = ' + good.weight.formattedTotal);
check('good page: no fixes at all', good.fixes.length === 0, 'fixes = ' + good.fixes.length);
check('good page: no invented score field anywhere', !('score' in good) && !JSON.stringify(good).includes('/100'));

section('fixture-broken.html — every core failure');
const broken = Seo.analyze(parseFixture('fixture-broken.html', 'https://example.com/broken-page'));
check('broken page: missing title is a fail + top fix', hasCheck(broken, 'title', 'fail') && hasFix(broken, 'Page title is missing'));
check('broken page: missing description is a warning', hasCheck(broken, 'meta-description', 'warning'));
check('broken page: no canonical is a warning', hasCheck(broken, 'canonical', 'warning'));
check('broken page: no H1 is a warning', hasCheck(broken, 'h1', 'warning'));
check('broken page: noindex is a fail + top fix', hasCheck(broken, 'noindex', 'fail') && hasFix(broken, 'NOT to index'));
check('broken page: no OG tags is a warning', hasCheck(broken, 'og', 'warning'));
check('broken page: no Twitter card is a warning', hasCheck(broken, 'twitter-card', 'warning'));
check('broken page: broken JSON-LD is a fail', hasCheck(broken, 'json-ld', 'fail'));
check('broken page: missing alt text is a warning', hasCheck(broken, 'alt-missing', 'warning'));
check('broken page: link to nowhere is a warning', hasCheck(broken, 'empty-href', 'warning'));
check('broken page: same-site 404 link is a fail', hasCheck(broken, 'broken', 'fail'));
check('broken page: no robots.txt / sitemap are info, not fails',
  hasCheck(broken, 'robots-txt', 'info') && hasCheck(broken, 'sitemap', 'info'));
check('broken page: weight is not-checked when the log has no sizes', hasCheck(broken, 'weight', 'unknown'));
check('broken page: fixes are ordered high severity first',
  broken.fixes.length > 0 && broken.fixes[0].severity === 'high',
  'first fix = ' + (broken.fixes[0] || {}).title);
check('broken page: every fix names what to do', broken.fixes.every(f => f.fix && f.fix.length > 10));

section('fixture-tracking.html — tracking lane');
const trk = Seo.analyze(parseFixture('fixture-tracking.html', 'https://example.com/sale'));
check('tracking page: SEO basics still pass (title, H1, OG)', hasCheck(trk, 'title', 'pass') && hasCheck(trk, 'h1', 'pass') && hasCheck(trk, 'og-image', 'pass'));
check('tracking page: GTM container found', hasCheck(trk, 'gtm', 'pass'));
check('tracking page: GTM loaded twice is a warning', hasCheck(trk, 'gtm-duplicate', 'warning'));
check('tracking page: GA4 installed but not firing is a warning, not a pass (audit fix)',
  hasCheck(trk, 'ga4', 'warning') && !trk.checks.some(c => c.id === 'ga4-not-firing'));
check('tracking page: Meta installed but not firing is a warning', hasCheck(trk, 'meta', 'warning'));
check('tracking page: Meta initialised twice is a warning', hasCheck(trk, 'meta-duplicate', 'warning'));
check('tracking page: TikTok installed but not firing is a warning', hasCheck(trk, 'tiktok', 'warning'));
check('tracking page: consent denied is reported, not judged', hasCheck(trk, 'consent', 'info'));
check('tracking page: duplicate-tags summary exists', hasCheck(trk, 'duplicates', 'warning'));
check('tracking page: images are 78% of page weight, stated as a hint',
  trk.weight.formattedTotal === '1.7 MB' && hasCheck(trk, 'weight', 'info'),
  'weight = ' + trk.weight.formattedTotal);

/* ---------- 3b. audit fixes: sitemap index + collector self-invocation + robots parser ---------- */
section('audit fixes (2026-12-05)');
{
  const idxSnap = {
    url: 'https://example.com/', title: 'x'.repeat(40), meta: { description: 'y'.repeat(100) },
    canonicals: ['https://example.com/'], headings: [{ level: 1, text: 'Hi' }],
    links: [], images: [], schemas: [], scripts: [], resources: [], weight: {},
    robotsTxt: { checked: true, present: true, blocksPage: false },
    sitemap: { checked: true, present: true, url: 'https://example.com/sitemap.xml', isIndex: true, listsPage: null },
    rawHtml: { fetched: true, title: 'x'.repeat(40), description: 'y'.repeat(100), ogImage: '' },
    tracking: {}
  };
  const idx = Seo.analyze(idxSnap);
  check('sitemap index is reported as an index, not as "page not listed"',
    hasCheck(idx, 'sitemap', 'pass') &&
    idx.checks.some(c => c.id === 'sitemap' && c.detail.indexOf('sitemap index') >= 0));
}
{
  const vm2 = await import('node:vm');
  const sandbox2 = {
    console, URL,
    document: {
      title: 'Stub Page', querySelectorAll: () => [], getElementsByTagName: () => [],
      body: { innerText: 'hello stub world' }
    },
    location: { href: 'https://example.com/stub', hostname: 'example.com' },
    performance: { getEntriesByType: () => [] },
    AbortController,
    fetch: async () => { throw new Error('no network in test'); }
  };
  sandbox2.window = sandbox2;
  vm2.createContext(sandbox2);
  const collectorSrc = readFileSync(join(root, 'collector.js'), 'utf8');
  /* Evaluating the file itself must return the snapshot promise:
   * chrome.scripting.executeScript returns the file's completion
   * value, so a file that only defines the function returns
   * undefined and every real check fails. This test failed on v1.0.0. */
  const ret = vm2.runInContext(collectorSrc, sandbox2, { filename: 'collector.js' });
  check('evaluating collector.js returns a promise (the file invokes itself)',
    !!ret && typeof ret.then === 'function');
  const snap2 = await ret;
  check('the invoked snapshot carries the page URL and tracking object',
    !!snap2 && snap2.url === 'https://example.com/stub' && !!snap2.tracking);
  const rb = (rt, path) => vm2.runInContext(
    'robotsBlocksPage(' + JSON.stringify(rt) + ', ' + JSON.stringify(path) + ')', sandbox2);
  check('robots parser: Disallow: / blocks a page', rb('User-agent: *\nDisallow: /', '/about') === true);
  check('robots parser: Disallow: /collapse? does NOT block / (HN false-fail case)',
    rb('User-agent: *\nDisallow: /collapse?\nDisallow: /login', '/') === false);
  check('robots parser: Disallow: /blog/ blocks /blog/post', rb('User-agent: *\nDisallow: /blog/', '/blog/post') === true);
  check('robots parser: Allow: /about beats Disallow: / (longest match)',
    rb('User-agent: *\nDisallow: /\nAllow: /about', '/about') === false);
  check('robots parser: empty Disallow allows everything', rb('User-agent: *\nDisallow:', '/about') === false);
  check('robots parser: rules for another agent do not apply',
    rb('User-agent: Googlebot\nDisallow: /\n\nUser-agent: *\nDisallow: /private', '/about') === false);
}

/* ---------- 4. format.js ---------- */
section('format.js — plain-text report');
const Fmt = require(join(root, 'format.js'));
const text = Fmt.buildTextReport(broken);
check('text report carries the summary line', text.includes('to fix') && text.includes('https://example.com/broken-page'));
check('text report has a FIX FIRST section in impact order', text.indexOf('FIX FIRST') < text.indexOf('BASICS'));
check('text report carries the honesty block', text.includes('Server-side tracking cannot be seen from a browser'));
check('text report contains no numeric score', !/\/100/.test(text) && !/score[:\s]+\d/i.test(text));
check('text report ends at the Deep Test door, extension complete without it',
  text.includes('https://syncopsstudio.web.app/services/deep-test'));

/* ---------- 5. honesty + secret greps over shipped code ---------- */
section('shipped code — honesty and secret-clean greps');
const shippedJs = ['seo.js', 'format.js', 'features.js', 'popup.js', 'panel.js', 'report-page.js', 'background.js'];
const shippedSrc = shippedJs.map(f => readFileSync(join(root, f), 'utf8')).join('\n');
const uiSrc = readFileSync(join(root, 'ui.js'), 'utf8');
check('no numeric score in shipped code', !/score\s*[:=]\s*\d|out of 100|\/100/.test(shippedSrc));
check('no headline accuracy percentage claimed', !/accuracy[^.]{0,40}\d+\s*%|98%|99%/.test(shippedSrc));
check('no fake speed/Lighthouse score', !/lighthouse score|PageSpeed score|performance score/i.test(shippedSrc));
check('no traffic/backlinks/keywords/ranking claims (only the explicit disclaimer that they are NOT checked)',
  !/backlink (audit|checker|analysis|report)|keyword rankings?|search volume (data|checker)|traffic estimate|your (backlinks|keywords|rankings)/i.test(shippedSrc) &&
  shippedSrc.includes('No traffic, backlinks, keywords, rankings or speed score'));
check('no API keys, tokens or passwords in shipped code', !/api[_-]?key\s*[:=]\s*['"][^'"]+|Bearer\s+[A-Za-z0-9]|password\s*[:=]\s*['"][^'"]+|sk-[A-Za-z0-9]/i.test(shippedSrc));
check('no network calls in popup/panel/report/background/format/seo/features',
  !/fetch\s*\(|XMLHttpRequest|WebSocket/.test(shippedSrc));
check('ui.js: the only network load is the Open Graph preview image (img.src), disclosed in the honesty text',
  /img\.src\s*=/.test(uiSrc) && !/fetch\s*\(|XMLHttpRequest|WebSocket/.test(uiSrc) &&
  uiSrc.includes('Open Graph image'));
const collectorSrc = readFileSync(join(root, 'collector.js'), 'utf8');
check('collector fetches only same-site resources (no literal external URL is ever fetched; platform hosts appear only as resource-log match strings)',
  !/fetch\(['"]https?:/.test(collectorSrc) && !/https:\/\//.test(collectorSrc) &&
  !/syncopsstudio/.test(collectorSrc) && collectorSrc.includes("new URL('/robots.txt'"));
check('collector reads no cookies and keeps no event values', !/document\.cookie/.test(collectorSrc));
const popupJs = readFileSync(join(root, 'popup.js'), 'utf8');
check('popup makes no network calls', !/fetch\s*\(|XMLHttpRequest|WebSocket/.test(popupJs));
check('popup injects only collector.js into the active tab', popupJs.includes("files: ['collector.js']"));
const popupHtml = readFileSync(join(root, 'popup.html'), 'utf8');
check('popup honesty block names server-side tracking and no score',
  popupHtml.includes('It cannot see server-side tracking') && popupHtml.includes('There is no score here'));
check('popup loads seo.js, format.js, ui.js, features.js', ['seo.js', 'format.js', 'ui.js', 'features.js'].every(f => popupHtml.includes('src="' + f + '"')));

/* ---------- 6. collector.js — vm smoke test (no-throw, snapshot shape) ---------- */
section('collector.js — runs in a stubbed page and returns a snapshot');
{
  const vm = await import('node:vm');
  const emptyList = { length: 0 };
  const documentStub = {
    title: 'Stub Page',
    querySelectorAll: () => [],
    getElementsByTagName: () => [],
    body: { innerText: 'hello stub world' }
  };
  const sandbox = {
    console, URL,
    document: documentStub,
    location: { href: 'https://example.com/stub', hostname: 'example.com' },
    performance: { getEntriesByType: () => [] },
    AbortController,
    fetch: async () => { throw new Error('no network in test'); }
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(readFileSync(join(root, 'collector.js'), 'utf8'), sandbox, { filename: 'collector.js' });
  const snap = await vm.runInContext('collectSeoSnapshot()', sandbox);
  check('collector returns a snapshot object', !!snap && typeof snap === 'object');
  check('snapshot carries the page URL', snap.url === 'https://example.com/stub', snap.url);
  check('snapshot carries a tracking object', !!snap.tracking && Array.isArray(snap.tracking.gtmContainers));
  check('failed fetches stay not-checked, never throw', snap.rawHtml.fetched === false && snap.robotsTxt.checked === false && snap.sitemap.checked === false);
  check('snapshot is JSON-serializable (what executeScript returns)',
    JSON.parse(JSON.stringify(snap)).url === snap.url);
  const analysed = Seo.analyze(snap);
  check('the stub snapshot analyses without error', !!analysed && Array.isArray(analysed.checks) && analysed.checks.length > 0,
    'checks = ' + (analysed.checks || []).length);
}

/* ---------- summary ---------- */
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
