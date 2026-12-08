'use strict';
// Jahreszeiten (0.79): je 9 Spieltage eine Jahreszeit, ein Jahr = 36 Tage. Abgeleitet aus
// SW.Time.day, steckt also schon im Spielstand. Wirkt auf Bodenfarben (2D-Palette und
// Terrain-Material in 3D) und auf die Wetterverteilung; keine Spiellogik, keine Kollision.
SW.Seasons = (function () {
  const KEYS = ['spring', 'summer', 'autumn', 'winter'];
  const DAYS = 9;
  // Farbmultiplikator fuer Gras, Wald und Bambus (PAL 0-2).
  const TINT = { spring: [.98, 1.07, .94], summer: [1, 1, 1], autumn: [1.16, .95, .7], winter: [.84, .9, .98] };
  // Wetterneigung je Jahreszeit, Reihenfolge wie SW.Weather.KINDS
  // (clear, cloudy, rain, storm, fog, snow, ash, petals).
  const ODDS = {
    spring: [.26, .2, .24, .05, .07, .02, 0, .16],
    summer: [.4, .16, .14, .05, .05, 0, .02, .04],
    autumn: [.18, .26, .26, .08, .1, .01, .02, .09],
    winter: [.16, .24, .1, .07, .1, .28, .01, .04]
  };
  const V = { _last: '' };
  const day = () => (SW.Time && Number.isFinite(SW.Time.day)) ? SW.Time.day : 0;
  V.DAYS = DAYS;
  V.index = () => Math.floor(day() / DAYS) % 4;
  V.key = () => KEYS[V.index()];
  V.all = () => KEYS.slice();
  V.name = () => SW.t('season_' + V.key());
  V.tint = () => TINT[V.key()] || [1, 1, 1];
  V.odds = k => ODDS[k] || null;
  // Biomtabelle des Wetters mit der Jahreszeit mischen (gleiche Gewichte, neu normiert).
  V.weatherOdds = function (odds) {
    const s = ODDS[V.key()];
    if (!s || !odds) return odds;
    const out = new Array(odds.length); let sum = 0;
    for (let i = 0; i < odds.length; i++) { out[i] = (odds[i] + (s[i] || 0)) * .5; sum += out[i]; }
    if (!(sum > 0)) return odds;
    for (let i = 0; i < out.length; i++) out[i] /= sum;
    return out;
  };
  // Wechsel einmal pro Frame pruefen: Banner + Autosave. Das Wetter zieht selbst nach.
  V.update = function () {
    const k = V.key();
    if (k === V._last) return k;
    const first = !V._last; V._last = k;
    if (!first) {
      if (SW.UI && SW.UI.banner) SW.UI.banner(SW.t('season_changed', V.name()));
      if (SW.Save && SW.Save.touch) SW.Save.touch();
    }
    return k;
  };
  V.dump = () => ({ key: V.key(), day: day() });
  V.load = function () { V._last = V.key(); };
  const en = SW.TEXT.en, de = (SW.TEXT.de = SW.TEXT.de || {});
  const E = { season_spring: 'Spring', season_summer: 'Summer', season_autumn: 'Autumn', season_winter: 'Winter', season_changed: '{n} begins' };
  const D = { season_spring: 'Frühling', season_summer: 'Sommer', season_autumn: 'Herbst', season_winter: 'Winter', season_changed: '{n} beginnt' };
  for (const k in E) { if (!en[k]) en[k] = E[k]; if (!de[k]) de[k] = D[k]; }
  return V;
})();
