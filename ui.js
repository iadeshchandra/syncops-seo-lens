/*
 * SEO Lens by SyncOps — shared UI renderer (v1.0.1).
 *
 * renderReport(container, report) builds the results view used by the
 * popup and the side panel. All page-derived text is set with
 * textContent, never innerHTML — a page's title or meta text must
 * never become markup in the extension.
 */
(function (global) {
  'use strict';

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }
  var STATUS_WORD = { pass: 'Pass', warning: 'Check', fail: 'Fix', info: 'Note', unknown: 'Not checked' };

  function statusChip(status) {
    var s = el('span', 'chip chip-' + status, STATUS_WORD[status] || status);
    return s;
  }

  function renderSocial(container, social) {
    var wrap = el('div', 'social-previews');
    wrap.appendChild(el('h3', 'sub-title', 'How this page looks when shared'));

    var g = el('div', 'preview google-preview');
    g.appendChild(el('div', 'g-url', social.url));
    g.appendChild(el('div', 'g-title', social.title || '(no title)'));
    g.appendChild(el('div', 'g-desc', social.description || '(no meta description — search will pick its own snippet text)'));
    wrap.appendChild(g);
    var gNote = el('p', 'q-note', 'Google preview — title and description as found on the page. Truncation depends on the device and the search query, so this is a guide, not a guarantee.');
    wrap.appendChild(gNote);

    var card = el('div', 'preview og-card');
    if (social.image) {
      var img = document.createElement('img');
      img.src = social.image; img.alt = ''; img.className = 'og-img';
      img.onerror = function () { img.replaceWith(el('div', 'og-noimg', 'Preview image could not be loaded from this URL.')); };
      card.appendChild(img);
    } else {
      card.appendChild(el('div', 'og-noimg', 'No preview image — add an og:image (1200×630 is the usual size).'));
    }
    var body = el('div', 'og-body');
    body.appendChild(el('div', 'og-site', social.siteName || new URL(social.url).hostname));
    body.appendChild(el('div', 'og-title', social.title || '(no title)'));
    body.appendChild(el('div', 'og-desc', social.description || '(no description)'));
    card.appendChild(body);
    wrap.appendChild(card);
    wrap.appendChild(el('p', 'q-note', 'Social card preview — Facebook, LinkedIn, WhatsApp and Slack use these Open Graph tags. X uses its own card tags when present, otherwise these.'));
    container.appendChild(wrap);
  }

  function renderReport(container, report) {
    container.innerHTML = '';
    var c = report.counts || {};

    var sum = el('div', 'summary');
    sum.appendChild(el('p', 'summary-line',
      (c.fail || 0) + ' to fix · ' + (c.warning || 0) + ' to check · ' + (c.pass || 0) + ' passing · ' + (c.unknown || 0) + ' not checked'));
    sum.appendChild(el('p', 'host', report.url || ''));
    container.appendChild(sum);

    var fixSec = el('section', null);
    fixSec.appendChild(el('h2', 'group-title', 'Fix first'));
    if (report.fixes && report.fixes.length) {
      var ol = el('ol', 'fix-list');
      report.fixes.forEach(function (f) {
        var li = el('li', 'fix-item fix-' + f.severity);
        li.appendChild(el('strong', null, f.title));
        if (f.what) li.appendChild(el('p', null, f.what));
        li.appendChild(el('p', 'fix-do', 'Do this: ' + f.fix));
        ol.appendChild(li);
      });
      fixSec.appendChild(ol);
    } else {
      fixSec.appendChild(el('p', 'q-note', 'Nothing to fix was found on this page. Items marked "Not checked" were skipped, not passed.'));
    }
    container.appendChild(fixSec);

    renderSocial(container, report.social || {});

    var bySection = {};
    (report.checks || []).forEach(function (chk) {
      (bySection[chk.section] = bySection[chk.section] || []).push(chk);
    });
    Object.keys(bySection).forEach(function (section) {
      var sec = el('section', null);
      sec.appendChild(el('h2', 'group-title', section));
      bySection[section].forEach(function (chk) {
        var row = el('div', 'row');
        var head = el('div', 'row-head');
        head.appendChild(statusChip(chk.status));
        head.appendChild(el('span', 'row-title', chk.title));
        row.appendChild(head);
        if (chk.detail) row.appendChild(el('p', 'row-detail', chk.detail));
        if (chk.fix) row.appendChild(el('p', 'row-fix', 'Fix: ' + chk.fix));
        sec.appendChild(row);
      });
      container.appendChild(sec);
    });

    var t = report.tracking || {};
    var tr = el('section', null);
    tr.appendChild(el('h2', 'group-title', 'Tracking — at a glance'));
    var rows = [
      ['Google Tag Manager', t.gtmContainers && t.gtmContainers.length ? t.gtmContainers.join(', ') : 'Not found'],
      ['GA4', t.ga4Ids && t.ga4Ids.length ? t.ga4Ids.join(', ') : 'Not found'],
      ['Meta pixel', t.metaIds && t.metaIds.length ? t.metaIds.join(', ') : 'Not found'],
      ['TikTok pixel', t.tiktokIds && t.tiktokIds.length ? t.tiktokIds.join(', ') : 'Not found'],
      ['Pinterest tag', t.pinterestIds && t.pinterestIds.length ? t.pinterestIds.join(', ') : 'Not found'],
      ['Consent Mode', t.consentState || 'unknown']
    ];
    rows.forEach(function (r) {
      var d = el('div', 'kv');
      d.appendChild(el('span', 'kv-k', r[0]));
      d.appendChild(el('span', 'kv-v', r[1]));
      tr.appendChild(d);
    });
    tr.appendChild(el('p', 'q-note', 'A tag listed here was seen on the page. Whether it is actually firing is in the Tracking checks above — installed is not the same as working.'));
    container.appendChild(tr);

    var lim = el('section', 'honesty');
    lim.appendChild(el('h2', null, 'What this check can and cannot see'));
    (report.limitations || []).forEach(function (l) { lim.appendChild(el('p', null, l)); });
    lim.appendChild(el('p', null, 'Everything runs locally — nothing about your browsing is collected or sent anywhere, except the social preview above, which loads the page’s Open Graph image from its host so you can see it. This check also fetches this site’s own robots.txt, sitemap.xml and raw HTML, and HEAD-checks same-site links, to judge them. Cross-site links are never fetched.'));
    container.appendChild(lim);
  }

  global.SyncOpsSeoUi = { renderReport: renderReport };
})(typeof window !== 'undefined' ? window : this);
