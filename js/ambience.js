'use strict';
// Umgebungs-Audio (0.99.35): Region, Tageszeit und Wetter bestimmen eine Klangflaeche.
// Alle Toene kommen aus dem vorhandenen Synthesizer in js/audio.js - keine Dateien, kein Netz.
// Reine Auswahl-Logik in bedFor(); der Rest ist best-effort und darf nie einen Frame brechen.
SW.Ambience = (function () {
  const REGION_BED = [
    'village', 'bamboo', 'shrine', 'forest', 'water', 'peaks', 'ruins', 'camp',
    'cave', 'forest', 'garden', 'marsh', 'peaks', 'ash', 'desert', 'water',
    'peaks', 'forest', 'ruins', 'ruins', 'ruins', 'ruins', 'snow', 'peaks',
    'forest', 'bamboo', 'water', 'desert', 'forest', 'water', 'water', 'ash'
  ];
  // day/night: einzelne Klangereignisse. wind: Anteil zusaetzlicher Windbett-Ereignisse.
  const BEDS = {
    village: { day: ['bird', 'rustle'], night: ['insect', 'chime'], wind: .45 },
    forest: { day: ['bird', 'rustle'], night: ['insect', 'crow'], wind: .6 },
    bamboo: { day: ['rustle', 'bird'], night: ['insect', 'wind'], wind: .7 },
    shrine: { day: ['chime', 'bird'], night: ['chime', 'insect'], wind: .5 },
    peaks: { day: ['wind', 'crow'], night: ['wind', 'insect'], wind: 1 },
    cave: { day: ['drip', 'wind'], night: ['drip', 'insect'], wind: .25 },
    ruins: { day: ['crow', 'wind'], night: ['crow', 'insect'], wind: .8 },
    camp: { day: ['fire', 'crow'], night: ['fire', 'insect'], wind: .4 },
    water: { day: ['waves', 'bird'], night: ['waves', 'frog'], wind: .4 },
    garden: { day: ['chime', 'bird'], night: ['insect', 'chime'], wind: .35 },
    marsh: { day: ['frog', 'bird'], night: ['frog', 'insect'], wind: .5 },
    desert: { day: ['wind', 'insect'], night: ['wind', 'insect'], wind: .9 },
    ash: { day: ['wind', 'crow'], night: ['wind', 'crow'], wind: 1 },
    snow: { day: ['wind', 'crow'], night: ['wind', 'insect'], wind: 1 }
  };
  const S = { bed: '', want: '', region: 0, hour: 8, weather: '', muted: false, playing: false, t: 1.2, check: 0, plays: 0, night: false };

  const A = () => (typeof SW !== 'undefined' && SW.Audio) ? SW.Audio : null;
  function regionAt() {
    try {
      const P = SW.Player, W = SW.World;
      if (!P || !W || !W.regionAt) return 0;
      return W.regionAt(Math.floor(P.x), Math.floor(P.y)) | 0;
    } catch (e) { return 0; }
  }
  function hourNow() {
    try { const h = SW.Time && SW.Time.h; return Number.isFinite(h) ? h : 8; } catch (e) { return 8; }
  }
  function weatherNow() {
    try { return (SW.Weather && SW.Weather.kind) ? String(SW.Weather.kind()) : ''; } catch (e) { return ''; }
  }
  function isNight(h) { return h >= 20 || h < 5; }

  // Reine Auswahl: Region + Wetter -> Bett. Unbekannte Region faellt auf Wald zurueck.
  function bedFor(reg, hour, weather) {
    const base = REGION_BED[reg] || 'forest';
    const bed = BEDS[base] ? base : 'forest';
    if ((weather === 'storm' || weather === 'snow') && bed !== 'cave') return weather === 'snow' ? 'snow' : 'peaks';
    return bed;
  }

  function playEvent() {
    const a = A();
    if (!a || !a.texture) return false;
    if (a.sfxEnabled === false) return false;
    const set = BEDS[S.bed] || BEDS.forest;
    const list = S.night ? set.night : set.day;
    let name = list[(Math.random() * list.length) | 0];
    if (Math.random() < (set.wind || 0) * .4) name = 'wind';
    if (S.weather === 'rain' && Math.random() < .55) name = 'rain';
    if (S.weather === 'storm' && Math.random() < .35) name = 'thunder';
    try { const ok = a.texture(name, .8); if (ok) S.plays++; return !!ok; } catch (e) { return false; /* Audio darf den Frame nicht brechen */ }
  }

  function refresh() {
    S.region = regionAt();
    S.hour = hourNow();
    S.night = isNight(S.hour);
    S.weather = weatherNow();
    S.want = bedFor(S.region, S.hour, S.weather);
    if (S.want !== S.bed) { S.bed = S.want; S.t = .8 + Math.random() * 1.4; }
  }

  function tick(dt) {
    try {
      if (S.muted) return;
      if (typeof document !== 'undefined' && document.hidden) return;
      if (!(dt > 0)) return;
      S.check -= dt;
      if (S.check <= 0) { S.check = 1.5; refresh(); }
      S.t -= dt;
      if (S.t > 0) return;
      S.t = 1.8 + Math.random() * 2.6;
      S.playing = playEvent();
    } catch (e) { /* still bleiben */ }
  }

  function setMuted(v) {
    S.muted = !!v;
    if (S.muted) { S.playing = false; S.t = .4; }
  }
  function stop() { S.playing = false; S.t = .6; }
  function state() {
    return { bed: S.bed || bedFor(regionAt(), hourNow(), weatherNow()), region: S.region, hour: S.hour, night: S.night, weather: S.weather, muted: S.muted, playing: S.playing, plays: S.plays };
  }

  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stop();
      else { S.check = 0; S.t = .6; }
    });
  }
  // Startzustand setzen, damit state() auch ohne tick() stimmt.
  try { S.region = regionAt(); S.hour = hourNow(); S.night = isNight(S.hour); S.bed = bedFor(S.region, S.hour, weatherNow()); } catch (e) { S.bed = 'forest'; }
  return { tick, stop, setMuted, state, bedFor };
})();
