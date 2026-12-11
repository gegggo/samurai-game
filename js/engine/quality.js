'use strict';
// Qualitaetsprofil (Phase 3): eine Stelle fuer Stufe, Budget und DPR-Grenze.
// Es schaltet nichts von selbst um; Renderer/3D lesen die Werte. So gibt es
// keine sichtbaren Wechsel waehrend des Spiels.
(function () {
  const Q = {
    version: '0.1.0', tier: 'mid', dprCap: 2, shadows: true,
    budget: { draw: 180, tri: 260000, heapMB: 120 }
  };

  function profile() {
    return { tier: Q.tier, dprCap: Q.dprCap, shadows: Q.shadows, budget: Object.assign({}, Q.budget) };
  }

  Q.detect = function () {
    const ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
    const mobile = /iPhone|iPad|iPod|Android/i.test(ua);
    const cores = (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 0;
    const mem = (typeof navigator !== 'undefined' && navigator.deviceMemory) || 0;
    const small = Math.min((typeof screen !== 'undefined' && screen.width) || 0, (typeof screen !== 'undefined' && screen.height) || 0) < 520;
    let tier = (mem && mem <= 2) || (cores && cores <= 2) ? 'low' : (mobile || small ? 'mid' : 'high');
    if (tier === 'mid' && !mobile && !small) tier = 'high';
    Q.set(tier);
    return profile();
  };

  Q.set = function (tier) {
    if (['low', 'mid', 'high'].indexOf(tier) < 0) return false;
    Q.tier = tier;
    Q.dprCap = tier === 'low' ? 1.5 : 2;
    Q.shadows = tier !== 'low';
    Q.budget = tier === 'low'
      ? { draw: 120, tri: 180000, heapMB: 90 }
      : tier === 'mid' ? { draw: 180, tri: 260000, heapMB: 120 }
        : { draw: 240, tri: 340000, heapMB: 160 };
    return true;
  };

  // Budgetvergleich fuer Diagnose/Tests. Fehlende Werte werden uebersprungen.
  Q.within = function (stats) {
    const s = stats || {};
    const over = [];
    if (Number.isFinite(s.draw) && s.draw > Q.budget.draw) over.push('draw');
    if (Number.isFinite(s.tri) && s.tri > Q.budget.tri) over.push('tri');
    if (Number.isFinite(s.heapMB) && s.heapMB > Q.budget.heapMB) over.push('heap');
    return { ok: over.length === 0, over: over };
  };

  Q.profile = profile;
  Q.stats = profile;
  Q.detect();
  SW.Quality = Q;
})();
