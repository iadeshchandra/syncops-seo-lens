/* SEO Lens — printable report page (v1.0.0). Reads the last audit from session storage; nothing is sent anywhere. */
'use strict';

function $(id) { return document.getElementById(id); }
var lastReport = null;

document.addEventListener('DOMContentLoaded', function () {
  $('printBtn').addEventListener('click', function () { window.print(); });
  $('copyBtn').addEventListener('click', async function () {
    if (!lastReport) return;
    try {
      await navigator.clipboard.writeText(window.SyncOpsSeoReport.buildTextReport(lastReport));
      $('status').textContent = 'Report copied — paste it anywhere.';
    } catch (e) { $('status').textContent = 'Copy failed in this browser.'; }
  });
  try {
    chrome.storage.session.get('seoLensLastReport', function (res) {
      if (res && res.seoLensLastReport) {
        lastReport = res.seoLensLastReport;
        $('metaLine').textContent = lastReport.url + ' — checked ' + (lastReport.checkedAt || '');
        window.SyncOpsSeoUi.renderReport($('reportRoot'), lastReport);
      } else {
        $('status').textContent = 'No check has been run yet in this browser session. Open the SEO Lens popup, click "Check this page", then open this report again.';
      }
    });
  } catch (e) {
    $('status').textContent = 'Session storage is unavailable, so the report cannot be loaded here.';
  }
});
