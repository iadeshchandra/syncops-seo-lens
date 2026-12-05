/*
 * SEO Lens by SyncOps — report formatter (v1.0.1).
 *
 * Pure functions over the report object from seo.js: a plain-text
 * report (copy / share) and a one-line summary. No DOM, no chrome
 * API, no network — runs in Node tests as well as in the extension.
 *
 * The text report carries the honesty block verbatim: what the audit
 * can and cannot see. It never contains a numeric score.
 */
(function (global) {
  'use strict';

  var STATUS_LABEL = { pass: 'PASS', warning: 'CHECK', fail: 'FIX', info: 'NOTE', unknown: 'NOT CHECKED' };

  function summaryLine(report) {
    var c = report.counts || {};
    return 'SEO Lens check — ' + (report.url || '') + ' — ' +
      (c.fail || 0) + ' to fix, ' + (c.warning || 0) + ' to check, ' +
      (c.pass || 0) + ' passing, ' + (c.unknown || 0) + ' not checked.';
  }

  function buildTextReport(report) {
    var lines = [];
    lines.push('SEO LENS — PAGE CHECK');
    lines.push('Generated with SEO Lens by SyncOps — ' + (report.checkedAt || ''));
    lines.push('Page: ' + (report.url || ''));
    lines.push('');
    lines.push(summaryLine(report));
    lines.push('');
    if (report.fixes && report.fixes.length) {
      lines.push('FIX FIRST — in order of impact');
      report.fixes.forEach(function (f, i) {
        lines.push((i + 1) + '. [' + f.severity.toUpperCase() + '] ' + f.title);
        if (f.what) lines.push('   What this means: ' + f.what);
        lines.push('   What to do: ' + f.fix);
      });
      lines.push('');
    } else {
      lines.push('FIX FIRST');
      lines.push('Nothing to fix was found on this page. Checks marked "not checked" were skipped, not passed.');
      lines.push('');
    }
    var sections = {};
    (report.checks || []).forEach(function (c) {
      (sections[c.section] = sections[c.section] || []).push(c);
    });
    Object.keys(sections).forEach(function (section) {
      lines.push(section.toUpperCase());
      sections[section].forEach(function (c) {
        lines.push('[' + (STATUS_LABEL[c.status] || c.status.toUpperCase()) + '] ' + c.title);
        if (c.detail) lines.push('    ' + c.detail);
        if (c.fix) lines.push('    Fix: ' + c.fix);
      });
      lines.push('');
    });
    if (report.tracking) {
      var t = report.tracking;
      lines.push('TRACKING — AT A GLANCE');
      lines.push('GTM: ' + (t.gtmContainers.length ? t.gtmContainers.join(', ') : 'not found'));
      lines.push('GA4: ' + (t.ga4Ids.length ? t.ga4Ids.join(', ') : 'not found'));
      lines.push('Meta pixel: ' + (t.metaIds.length ? t.metaIds.join(', ') : 'not found'));
      lines.push('TikTok pixel: ' + (t.tiktokIds.length ? t.tiktokIds.join(', ') : 'not found'));
      lines.push('Pinterest tag: ' + (t.pinterestIds.length ? t.pinterestIds.join(', ') : 'not found'));
      lines.push('Consent Mode: ' + (t.consentState || 'unknown'));
      lines.push('');
    }
    lines.push('WHAT THIS CHECK CAN AND CANNOT SEE');
    (report.limitations || []).forEach(function (l) { lines.push('- ' + l); });
    lines.push('');
    lines.push('This is a browser-side check of one page. Server-side tracking cannot be seen from a browser.');
    lines.push('Want the server-side half verified? SyncOps Studio offers a paid Deep Test: https://syncopsstudio.web.app/services/deep-test');
    return lines.join('\n');
  }

  var api = { buildTextReport: buildTextReport, summaryLine: summaryLine };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.SyncOpsSeoReport = api;
})(typeof window !== 'undefined' ? window : this);
