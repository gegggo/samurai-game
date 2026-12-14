'use strict';
// Daten-Lader (Phase 20): fuellt SW.Data, bevor die Datenskripte laufen.
// Bevorzugt das Buendel data/bundle.js (ein Request, keine Rohkopien im Speicher).
// Nur wenn es fehlt: die einzelnen data/*.json per synchronem XHR.
(function () {
  SW.Data = SW.Data || {};
  const get = (u, key) => {
    const x = new XMLHttpRequest();
    try {
      x.open('GET', u + '?v=' + SW.version, false);
      x.send();
      if (x.status === 200) return JSON.parse(x.responseText);
    } catch (e) { /* offline oder Netzwerkfehler */ }
    try {
      const cached = localStorage.getItem(key);           // Altbestand aus frueheren Versionen
      if (cached) return JSON.parse(cached);
    } catch (e) { /* beschaedigter Cache wird nicht verwendet */ }
    throw new Error(u + ' (offline/cache unavailable)');
  };
  try {
    if (SW.BUNDLE) {                                       // Normalfall: ein Buendel, kein XHR
      // Je Datei ihr Inhalt, wie beim Einzelabruf (Dateiname ist nur der Schluessel im Buendel).
      Object.keys(SW.BUNDLE).forEach(k => Object.assign(SW.Data, SW.BUNDLE[k]));
      SW.bundleOk = true; SW.BUNDLE = null;               // Huelle freigeben, die Daten leben in SW.Data weiter
    } else {
      get('data/index.json', 'sw_data_cache_v1:data/index.json').files.forEach(f => Object.assign(SW.Data, get('data/' + f, 'sw_data_cache_v1:data/' + f)));
    }
    // 0.99.33: Dateien mit genau einem Huelle-Key (z. B. {"wildlife":{...}}) auspacken,
    // damit Module direkt SW.Data.wildlife.species lesen. Mehrschluessel-Dateien bleiben.
    Object.keys(SW.Data).forEach(k => {
      const v = SW.Data[k];
      if (v && typeof v === 'object' && !Array.isArray(v) && v[k] && Object.keys(v).length === 1) SW.Data[k] = v[k];
    });
    SW.dataOk = true;
  } catch (e) {
    SW.dataOk = false; SW.dataError = String(e && e.message || e);
    window.__e && window.__e.push('data: ' + SW.dataError);
    const l = document.getElementById('loading');
    if (l) l.textContent = 'Data error: ' + SW.dataError;
    throw e;
  }
})();
