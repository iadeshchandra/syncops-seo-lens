/*
 * SEO Lens by SyncOps — feature registry + entitlement reader (v1.0.0).
 *
 * Same contract as Pixel Lens (CONSOLE-SYSTEM-SPEC-2026-12-05.md):
 * the console is the only source of truth for plans, prices and
 * feature control; this file knows NOTHING about plans. It carries
 * only the stable IDs of the features the product ships, plus a
 * reader that answers one question — has(id) — by resolving, in
 * order: the local license entitlement, the console config cache,
 * DEFAULT TRUE.
 *
 * Fail-open is absolute: no config, a malformed config, enforcement
 * absent or off, an unknown feature id — every one of those answers
 * TRUE. Nothing in this file can lock the free product. There is no
 * network code, no storage and no chrome API here.
 *
 * One IIFE, a SyncOpsFeatures global, and module.exports for Node —
 * the same house style as Pixel Lens features.js.
 */
(function (global) {
  'use strict';

  var FEATURES = [
    { id: 'seo_audit',       label: 'Single-page SEO audit' },
    { id: 'fix_list',        label: 'Plain-words fix list, ordered by impact' },
    { id: 'social_preview',  label: 'Search + social previews (Google, X, Facebook, LinkedIn)' },
    { id: 'schema_view',     label: 'Schema / JSON-LD reader with copy' },
    { id: 'tracking_lane',   label: 'Tracking lane (GTM, GA4, pixels, consent)' },
    { id: 'rendered_raw',    label: 'Rendered vs raw HTML check' },
    { id: 'link_check',      label: 'Same-site broken-link check' },
    { id: 'page_weight',     label: 'Page-weight hints (no speed score)' },
    { id: 'report_export',   label: 'Copy / printable report export' },
    { id: 'side_panel',      label: 'Side-panel workspace' },
    { id: 'history',         label: 'Local audit history (future — continuity)' },
    { id: 'scheduled_recheck', label: 'Scheduled re-checks (future — continuity)' },
    { id: 'client_workspaces', label: 'Multi-client workspaces (future — continuity)' }
  ];

  var byId = {};
  FEATURES.forEach(function (f) { byId[f.id] = f; });

  var config = null;
  var entitlement = null;

  function configIsUsable() {
    if (!config || typeof config !== 'object' || Array.isArray(config)) return false;
    if (config.enforcement !== true) return true;
    if (!config.plans || typeof config.plans !== 'object' || Array.isArray(config.plans)) return false;
    if (typeof config.defaultPlan !== 'string') return false;
    var dp = config.plans[config.defaultPlan];
    if (!dp || !Array.isArray(dp.features)) return false;
    return true;
  }

  function planIncludes(planName, id) {
    if (!configIsUsable() || typeof planName !== 'string') return false;
    var plan = config.plans[planName];
    if (!plan || !Array.isArray(plan.features)) return false;
    return plan.features.indexOf(id) >= 0;
  }

  function has(id) {
    if (!byId[id]) return true;
    if (!configIsUsable()) return true;
    if (config.enforcement !== true) return true;
    if (planIncludes(config.defaultPlan, id)) return true;
    if (entitlement && typeof entitlement === 'object' &&
        planIncludes(entitlement.plan, id)) return true;
    return false;
  }

  function isEnforced() {
    return configIsUsable() && config.enforcement === true;
  }

  function list() {
    return FEATURES.map(function (f) { return { id: f.id, label: f.label }; });
  }

  function _setConfig(obj) { config = obj; }
  function _setEntitlement(obj) { entitlement = obj; }
  function _reset() { config = null; entitlement = null; }

  var api = {
    has: has, list: list, isEnforced: isEnforced,
    _setConfig: _setConfig, _setEntitlement: _setEntitlement, _reset: _reset
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.SyncOpsFeatures = api;
})(typeof window !== 'undefined' ? window : this);
