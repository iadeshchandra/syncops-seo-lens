/* SEO Lens by SyncOps — side panel (v1.0.1). Same check as the popup, wider view. */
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
    if (!tab || !tab.id || !tab.url || !/^https?:\/\//.test(tab.url)) {
      setStatus('This page cannot be checked — open a real website (http or https) and try again.', true);
      return;
    }
    var injected = await chrome.scripting.executeScript({
      target: { tabId: tab.id }, files: ['collector.js']
    });
    var snapshot = injected && injected[0] && injected[0].result;
    if (!snapshot || typeof snapshot !== 'object') {
      setStatus('The check returned nothing — try reloading the page.', true);
      return;
    }
    lastReport = window.SyncOpsSeo.analyze(snapshot);
    window.SyncOpsSeoUi.renderReport($('reportRoot'), lastReport);
    try { await chrome.storage.session.set({ seoLensLastReport: lastReport }); } catch (e) {}
    $('results').hidden = false;
    var c = lastReport.counts;
    setStatus((c.fail || 0) + ' to fix, ' + (c.warning || 0) + ' to check.');
  } catch (e) {
    setStatus('Check failed: ' + (e && e.message ? e.message : 'unknown error'), true);
  }
}

document.addEventListener('DOMContentLoaded', function () {
  $('checkBtn').addEventListener('click', runCheck);
  $('copyBtn').addEventListener('click', async function () {
    if (!lastReport) return;
    try {
      await navigator.clipboard.writeText(window.SyncOpsSeoReport.buildTextReport(lastReport));
      setStatus('Report copied — paste it anywhere.');
    } catch (e) { setStatus('Copy failed — use the printable report instead.', true); }
  });
  $('reportBtn').addEventListener('click', function () {
    chrome.tabs.create({ url: chrome.runtime.getURL('report.html') });
  });
  /* If a check was already run from the popup, show it here. */
  try {
    chrome.storage.session.get('seoLensLastReport', function (res) {
      if (res && res.seoLensLastReport) {
        lastReport = res.seoLensLastReport;
        window.SyncOpsSeoUi.renderReport($('reportRoot'), lastReport);
        $('results').hidden = false;
        setStatus('Showing the last check from this browser session.');
      }
    });
  } catch (e) { /* session storage unavailable */ }
});
