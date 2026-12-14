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
  // 0.99.36: Ein Schluessel wird nur einmal gesetzt - die erste Datei in data/index.json
  // gewinnt. Vorher ueberschrieb Object.assign spaetere Daten: characters.json fuehrt
  // eine eigene Sicht-Tabelle "enemies" (Farbe, Aufsaetze) und ersetzte damit die
  // Kampfwerte aus combat.json. Folge: Gegner hatten kein atk/gap und konnten nicht
  // mehr angreifen; der Kampf- und Todestest schlug fehl.
  // 0.99.37: Jede Datei bleibt zusaetzlich unveraendert unter ihrem Namen erhalten
  // (z. B. SW.Data.files['characters.json']). Ohne diese Dateisicht fehlten die
  // Bereiche characters, schedules und progression, weil ihre Dateien keine Huelle
  // haben und flach einsortiert wurden.
  const FILES = (SW.Data.files = SW.Data.files || {});
  const merge = (obj, file) => {
    FILES[file] = obj;
    Object.keys(obj).forEach(f => {
      if (Object.prototype.hasOwnProperty.call(SW.Data, f)) {
        (SW.dataConflicts = SW.dataConflicts || []).push(file + '.' + f);
        return;
      }
      SW.Data[f] = obj[f];
    });
  };
  try {
    if (SW.BUNDLE) {                                       // Normalfall: ein Buendel, kein XHR
      // Je Datei ihr Inhalt, wie beim Einzelabruf (Dateiname ist nur der Schluessel im Buendel).
      Object.keys(SW.BUNDLE).forEach(k => merge(SW.BUNDLE[k], /\.json$/.test(k) ? k : k + '.json'));
      SW.bundleOk = true; SW.BUNDLE = null;               // Huelle freigeben, die Daten leben in SW.Data weiter
    } else {
      get('data/index.json', 'sw_data_cache_v1:data/index.json').files.forEach(f => merge(get('data/' + f, 'sw_data_cache_v1:data/' + f), f));
    }
    // 0.99.37: Kampfwerte und Tagesplaene haben eine feste Quelle, unabhaengig von
    // der Reihenfolge in data/index.json. characters.json behaelt sein eigenes
    // enemies-Objekt (Aussehen) unter SW.Data.characters.enemies.
    const src = n => FILES[n] || null;
    const combat = src('combat.json'), sched = src('schedules.json');
    if (combat && combat.enemies) SW.Data.enemies = combat.enemies;
    if (sched && sched.roles) SW.Data.roles = sched.roles;
    // 0.99.37: Dateien ohne Huelle bekommen den Bereich, den ihre Module erwarten.
    // Vorhandene Schluessel werden nie ueberschrieben.
    const ALIAS = { 'characters.json': 'characters', 'schedules.json': 'schedules', 'progression.json': 'progression', 'buildings.json': 'buildings' };
    Object.keys(ALIAS).forEach(n => {
      const d = src(n);
      if (d && !Object.prototype.hasOwnProperty.call(SW.Data, ALIAS[n])) SW.Data[ALIAS[n]] = d;
    });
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
