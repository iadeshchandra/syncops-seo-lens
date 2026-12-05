/*
 * SEO Lens by SyncOps — popup (v1.0.1).
 *
 * One user gesture, one audit: inject collector.js into the active
 * tab (MAIN world), analyse the returned snapshot with seo.js, render
 * with ui.js, and keep the last report in storage.session for the
 * printable report page and the side panel.
 *
 * No network calls from this file. The only outbound link is the
 * Deep Test CTA, opened on click. No browsing data is collected or
 * sent anywhere.
 */
'use strict';

var lastReport = null;

function $(id) { return document.getElementById(id); }
function setStatus(msg, isError) {
  var s = $('status');
  s.textContent = msg || '';
  s.classList.toggle('error', !!isError);
}

async function runCheck() {
  setStatus('Checking this page…');
  $('results').hidden = true;
  try {
    var tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    var tab = tabs && tabs[0];
    if (!tab || !tab.id) { setStatus('No active tab to check.', true); return; }
    if (!tab.url || !/^https?:\/\//.test(tab.url)) {
      setStatus('This page cannot be checked — open a real website (http or https) and try again.', true);
      return;
    }
    $('hostLine').textContent = tab.url;
    var injected = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['collector.js']
    });
    var snapshot = injected && injected[0] && injected[0].result;
    if (!snapshot || typeof snapshot !== 'object') {
      setStatus('The check returned nothing — the page may have blocked it. Try reloading the page.', true);
      return;
    }
    lastReport = window.SyncOpsSeo.analyze(snapshot);
    window.SyncOpsSeoUi.renderReport($('reportRoot'), lastReport);
    try {
      await chrome.storage.session.set({ seoLensLastReport: lastReport });
    } catch (e) { /* session storage unavailable — report page will say so */ }
    $('results').hidden = false;
    var c = lastReport.counts;
    setStatus((c.fail || 0) + ' to fix, ' + (c.warning || 0) + ' to check. The full list is below, in order of impact.');
  } catch (e) {
    setStatus('Check failed: ' + (e && e.message ? e.message : 'unknown error'), true);
  }
}

document.addEventListener('DOMContentLoaded', function () {
  try {
    var manifest = chrome.runtime.getManifest();
    $('versionText').textContent = 'v' + manifest.version;
  } catch (e) { /* manifest unreadable */ }
  chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
    if (tabs && tabs[0] && tabs[0].url) $('hostLine').textContent = tabs[0].url;
  });
  $('checkBtn').addEventListener('click', runCheck);
  $('copyBtn').addEventListener('click', async function () {
    if (!lastReport) return;
    try {
      await navigator.clipboard.writeText(window.SyncOpsSeoReport.buildTextReport(lastReport));
      setStatus('Report copied — paste it anywhere.');
    } catch (e) {
      setStatus('Copy failed — use the printable report instead.', true);
    }
  });
  $('reportBtn').addEventListener('click', function () {
    chrome.tabs.create({ url: chrome.runtime.getURL('report.html') });
  });
  $('ctaBtn').addEventListener('click', function () {
    chrome.tabs.create({ url: 'https://syncopsstudio.web.app/services/deep-test' });
  });
  $('servicesLink').addEventListener('click', function (ev) {
    ev.preventDefault();
    chrome.tabs.create({ url: 'https://syncopsstudio.web.app/services' });
  });
  $('updatesLink').addEventListener('click', function (ev) {
    ev.preventDefault();
    /* The /extensions/seo-lens page does not exist yet (SyncOps chat
     * builds it) — until then, updates live on the GitHub releases
     * page, which is live today. (Audit 2026-12-05: the old link led
     * to the site's generic homepage shell.) */
    chrome.tabs.create({ url: 'https://github.com/iadeshchandra/syncops-seo-lens/releases' });
  });
});
