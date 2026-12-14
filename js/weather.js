'use strict';
// Wetter (0.76): Wetterlage je Tag und Biom, dazu Umgebungspartikel (Regen, Schnee, Blueten,
// Asche) fuer die 3D-Welt und ein leichter 2D-Regen/Schnee fuer den Pixel-Stil.
// Keine Spiellogik: gelesen werden nur SW.Time (Tag/Stunde), SW.World (Kacheln, Regionen)
// und SW.Visual. Three.js wird nur benutzt, wenn es geladen ist.
SW.Weather = (function () {
  const KINDS = ['clear', 'cloudy', 'rain', 'storm', 'fog', 'snow', 'ash', 'petals'];
  // Startwerte, damit ein Bild auch ohne update() etwas Sinnvolles bekommt.
  const S = { kind: 'clear', want: 0, int: 0, wind: 0, reg: -1, day: -1, biome: 'temperate', t: 0, save: null, flash: 0, lt: 0, cover: 0 };
  const TAU = 6.283185307;

  // ---- deterministische Zufaelle je (Tag, Region) -----------------------
  function hash(a, b, c) {
    let n = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1442695041)) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177); n ^= n >>> 16;
    return (n >>> 0) / 4294967296;
  }
  const Wd = () => (typeof SW !== 'undefined' ? SW.World : null) || null;
  function regionAt(x, y) {
    const w = Wd();
    if (!w || !w.regionAt) return 0;
    try { return w.regionAt(Math.floor(x), Math.floor(y)) | 0; } catch (e) { return 0; }
  }
  function tileAt(x, y) {
    const w = Wd();
    if (!w || !w.t) return -1;
    try { return w.t(Math.floor(x), Math.floor(y)); } catch (e) { return -1; }
  }
  // Biom aus Region und Kachel: Schnee, Asche, Blueten, Kueste oder gemaessigt/trocken.
  function biomeAt(reg, x, y) {
    const w = Wd(), T = (w && w.T) || {};
    const t = tileAt(x, y);
    if (t === T.SNOW || reg === 12 || reg === 16 || reg === 22) return 'snow';
    if (t === T.ASH || t === T.LAVA || reg === 13) return 'ash';
    if (reg === 17) return 'petals';
    if (t === T.WATER || t === T.SEA || t === T.DEEP || reg === 15 || reg === 4) return 'coast';
    if (t === T.DUNE || reg === 14) return 'dry';
    return 'temperate';
  }
  // Gewichtete Tabelle je Biom. Reihenfolge = KINDS.
  const ODDS = {
    temperate: [.30, .24, .22, .06, .08, .03, 0, .07],
    snow: [.10, .18, .02, .05, .10, .55, 0, 0],
    ash: [.15, .20, .03, .06, .11, 0, .45, 0],
    petals: [.24, .14, .09, .03, .05, 0, 0, .45],
    coast: [.28, .20, .30, .08, .12, .02, 0, 0],
    dry: [.50, .22, .08, .04, .06, 0, .05, .05]
  };
  function pick(biome, day, reg) {
    const base = ODDS[biome] || ODDS.temperate;
    // Jahreszeit mischt mit: Winter bringt Schnee, Herbst Regen, Fruehling Blueten.
    const odds = (SW.Seasons && SW.Seasons.weatherOdds) ? SW.Seasons.weatherOdds(base) : base, r = hash(day, reg + 7, 913);
    let a = 0;
    for (let i = 0; i < KINDS.length; i++) { a += odds[i]; if (r < a) return { kind: KINDS[i], i }; }
    return { kind: 'clear', i: 0 };
  }
  function strength(kind, day, reg) {
    const r = hash(day, reg + 31, 77);
    if (kind === 'clear') return 0;
    if (kind === 'fog') return .45 + r * .5;
    if (kind === 'cloudy') return .25 + r * .35;
    return .35 + r * .65;
  }

  // ---- Zustand ----------------------------------------------------------
  function roll(day, reg) {
    const b = biomeAt(reg, lastX, lastY);
    const p = pick(b, day, reg);
    S.biome = b; S.reg = reg; S.day = day; S.kind = p.kind; S.want = strength(p.kind, day, reg);
    S.wind = (hash(day, reg + 3, 5) - .5) * (p.kind === 'storm' ? 1.8 : 1);
  }
  let lastX = 0, lastY = 0, scan = 0, lastDay = -1;

  // ---- API --------------------------------------------------------------
  const V = {};
  V.KINDS = KINDS;
  V.kind = () => S.kind;
  V.intensity = () => S.int;
  V.wind = () => S.wind;
  V.biome = () => S.biome;
  V.update = function (dt) {
    dt = Math.max(0, Math.min(.5, +dt || 0));
    const p = (typeof SW !== 'undefined') ? SW.Player : null;
    if (p) { lastX = p.x; lastY = p.y; }
    const day = (SW.Time && Number.isFinite(SW.Time.day)) ? SW.Time.day : 0;
    scan += dt;
    if (day !== lastDay || scan > 1.6) {
      scan = 0; lastDay = day;
      const reg = regionAt(lastX, lastY);
      if (day !== S.day || reg !== S.reg) roll(day, reg);
      else S.biome = biomeAt(reg, lastX, lastY);
    }
    // Weich ein- und ausblenden, damit ein Wetterwechsel nicht springt.
    S.t += dt;
    S.int += (S.want - S.int) * (1 - Math.exp(-dt * 1.6));
    if (S.int < .002) S.int = 0;
    // Sturmblitze: nur Anzeige, kein Schaden, keine Spiellogik.
    if (S.kind === 'storm' && S.int > .3) {
      S.lt -= dt;
      if (S.lt <= 0) { S.flash = 1; S.lt = 2.5 + hash(S.day, Math.floor(S.t), 41) * 6; }
    }
    if (S.flash > 0) S.flash = Math.max(0, S.flash - dt * 3.2);
    // Schneedecke als Hinweis (0..1): Anzeige und Gelaendefarbe koennen ihn lesen,
    // die Kollision bleibt unveraendert.
    S.cover = Math.max(0, Math.min(1, S.cover + ((S.kind === 'snow' && S.int > .25) ? dt * .012 : -dt * .005)));
    if (V.group) stepParticles(dt);
    if (V.twod) step2D(dt);
    return S.kind;
  };
  // Werte fuer die Szene: Nebel, Licht, Wolken, nasse Oberflaeche.
  const MODS = {
    clear: { fogMul: 1.2, lightMul: 1, wet: 0, clouds: 0 },
    cloudy: { fogMul: 1, lightMul: .78, wet: 0, clouds: .75 },
    rain: { fogMul: .82, lightMul: .66, wet: 1, clouds: .9 },
    storm: { fogMul: .62, lightMul: .5, wet: 1, clouds: 1 },
    fog: { fogMul: .45, lightMul: .82, wet: .3, clouds: .8 },
    snow: { fogMul: .72, lightMul: .86, wet: 0, clouds: .85 },
    ash: { fogMul: .55, lightMul: .6, wet: 0, clouds: .9 },
    petals: { fogMul: 1.05, lightMul: .98, wet: 0, clouds: .2 }
  };
  V.mod = function () {
    const m = MODS[S.kind] || MODS.clear, k = S.int;
    // Bei schwachem Wetter ruecken die Werte wieder Richtung klar.
    return {
      fogMul: 1 + (m.fogMul - 1) * k,
      lightMul: 1 + (m.lightMul - 1) * k,
      wet: m.wet * k, clouds: m.clouds * k,
      kind: S.kind, intensity: k
    };
  };
  V.name = () => SW.t('weather_' + S.kind);
  // Alle Wetterwerte in einem Aufruf (UI, Tests, Effekte).
  V.state = function () {
    const m = V.mod();
    return {
      kind: S.kind, biome: S.biome, intensity: Math.round(S.int * 100) / 100,
      wind: Math.round(S.wind * 100) / 100, wet: Math.round(m.wet * 100) / 100,
      fogMul: Math.round(m.fogMul * 100) / 100, lightMul: Math.round(m.lightMul * 100) / 100,
      lightning: Math.round(S.flash * 100) / 100, snowCover: Math.round(S.cover * 100) / 100,
      day: S.day, reg: S.reg
    };
  };
  V.lightning = () => S.flash;
  V.snowCover = () => S.cover;
  V.wet = () => V.mod().wet;
  V.fogMul = () => V.mod().fogMul;
  // Ein Tageswechsel meldet sich einmal, damit die UI es anzeigen kann.
  V.notice = function () {
    const key = S.day + ':' + S.reg + ':' + S.kind;
    if (!V._seen) V._seen = {};
    if (V._seen[key]) return null;
    V._seen[key] = 1;
    return S.kind === 'clear' ? null : S.kind;
  };

  // ---- 3D-Partikel ------------------------------------------------------
  // Ein Points-System je Wetterart. Alle Punkte leben in einem Wuerfel um den Spieler
  // und werden wiederverwendet: keine neuen Objekte pro Frame.
  const BOX = 24, TOP = 17;
  function dotTexture(THREE, streak) {
    const s = 32, c = document.createElement('canvas'); c.width = streak ? 8 : s; c.height = s;
    const g = c.getContext('2d');
    if (streak) {
      const gr = g.createLinearGradient(0, 0, 0, s);
      gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.35, 'rgba(220,235,255,.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(2, 0, 4, s);
    } else {
      const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.55, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(s / 2, s / 2, s / 2, 0, TAU); g.fill();
    }
    const tx = new THREE.CanvasTexture(c);
    tx.needsUpdate = true;
    return tx;
  }
  // Art -> Anzahl, Farbe, Groesse, Streifen?
  const SYS = {
    rain: { n: 620, color: 0xa8c4e0, size: 12, streak: true, op: .55 },
    snow: { n: 520, color: 0xffffff, size: 5, streak: false, op: .85 },
    ash: { n: 420, color: 0xb0a49a, size: 4, streak: false, op: .6 },
    petals: { n: 460, color: 0xffb9cd, size: 5, streak: false, op: .9 },
    storm: { n: 900, color: 0x9ab8d8, size: 10, streak: true, op: .5 },
    fog: { n: 180, color: 0xd8dfe4, size: 30, streak: false, op: .16 }
  };
  const KINDS3 = ['rain', 'storm', 'snow', 'ash', 'petals', 'fog'];
  V.attach = function (scene, THREE) {
    if (!scene || !THREE || !THREE.BufferGeometry) return null;
    if (V.group) return V.group;
    const group = new THREE.Group();
    group.name = 'weather';
    V.systems = {};
    for (const k of KINDS3) {
      const cfg = SYS[k], n = cfg.n;
      const pos = new Float32Array(n * 3), arr = new Float32Array(n * 2); // arr: Tempo, Phase
      for (let i = 0; i < n; i++) {
        pos[i * 3] = (Math.random() - .5) * BOX * 2;
        pos[i * 3 + 1] = Math.random() * TOP;
        pos[i * 3 + 2] = (Math.random() - .5) * BOX * 2;
        arr[i * 2] = .6 + Math.random() * .8; arr[i * 2 + 1] = Math.random() * TAU;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const m = new THREE.PointsMaterial({
        color: cfg.color, size: cfg.size, map: dotTexture(THREE, cfg.streak),
        transparent: true, opacity: cfg.op, depthWrite: false, sizeAttenuation: false
      });
      const p = new THREE.Points(g, m);
      p.frustumCulled = false; p.visible = false;
      group.add(p);
      V.systems[k] = { points: p, pos, arr, n, cfg };
    }
    V.group = group; V.THREE = THREE;
    scene.add(group);
    return group;
  };
  function activeSys() {
    if (!V.systems) return null;
    const k = KINDS3.indexOf(S.kind) >= 0 ? S.kind : null;
    return k ? { key: k, sys: V.systems[k] } : null;
  }
  let px0 = 0, py0 = 0, h0 = 0, t3 = 0;
  function stepParticles(dt) {
    const a = activeSys();
    for (const k of KINDS3) {
      const s = V.systems[k];
      if (!s) continue;
      s.points.visible = !!a && a.key === k && S.int > .02;
    }
    if (!a) return;
    t3 += dt;
    const sys = a.sys, pos = sys.pos, arr = sys.arr, n = sys.n, p = sys.points, cfg = sys.cfg;
    const wind = S.wind * 4.2, k = S.int, key = a.key;
    const isRain = key === 'rain' || key === 'storm', isSnow = key === 'snow', isPetal = key === 'petals', isFog = key === 'fog';
    const fall = isRain ? 22 : isSnow ? 1.6 : isPetal ? 1.1 : isFog ? .25 : 1.3;
    for (let i = 0; i < n; i++) {
      const o = i * 3, sp = arr[i * 2], ph = arr[i * 2 + 1];
      if (isFog) {
        pos[o] += Math.sin(t3 * .3 + ph) * .12 * dt * 60 * .016;
        pos[o + 2] += Math.cos(t3 * .22 + ph) * .1 * dt * 60 * .016;
        pos[o + 1] += Math.sin(t3 * .5 + ph) * .02;
      } else {
        pos[o + 1] -= fall * sp * dt;
        pos[o] += (wind * .12 + (isPetal ? Math.sin(t3 * 1.3 + ph) * .5 : isSnow ? Math.sin(t3 * .9 + ph) * .22 : 0)) * dt;
        pos[o + 2] += (isPetal ? Math.cos(t3 * 1.1 + ph) * .45 : isSnow ? Math.cos(t3 * .7 + ph) * .18 : 0) * dt;
      }
      // Ausserhalb des Wuerfels um den Spieler: oben neu einsetzen (kein Nachschub noetig).
      if (pos[o + 1] < -2 || Math.abs(pos[o]) > BOX || Math.abs(pos[o + 2]) > BOX) {
        pos[o] = (Math.random() - .5) * BOX * 2;
        pos[o + 1] = TOP * (.55 + Math.random() * .45);
        pos[o + 2] = (Math.random() - .5) * BOX * 2;
      }
    }
    p.material.opacity = cfg.op * Math.min(1, k * 1.6);
    p.geometry.attributes.position.needsUpdate = true;
  }
  // Position des Partikelwuerfels folgt dem Spieler (auch in der Hoehe).
  V.frame3D = function (dt, camera, px, py, heightAt) {
    if (!V.group) return;
    px0 = +px || 0; py0 = +py || 0;
    h0 = (typeof heightAt === 'function') ? (+heightAt(px0, py0) || 0) : 0;
    V.group.position.set(px0, h0, py0);
    if (camera && camera.position) {
      // Etwas nach vorn schieben, damit vor der Kamera genug Partikel liegen.
      V.group.position.set(px0, h0, py0);
    }
    if (dt > 0) { /* Bewegung laeuft in update() */ }
  };
  V.detach = function () {
    if (V.group) {
      V.group.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          if (o.material.map) o.material.map.dispose();
          o.material.dispose();
        }
      });
      if (V.group.parent) V.group.parent.remove(V.group);
    }
    V.group = null; V.systems = null;
  };

  // ---- 2D-Regen/Schnee (Pixel-Stil) -------------------------------------
  const N2 = 160, p2 = new Float32Array(N2 * 4); // x, y, Tempo, Groesse
  let init2 = false;
  function reset2(i, h) {
    p2[i * 4] = Math.random(); p2[i * 4 + 1] = -Math.random() * .3;
    p2[i * 4 + 2] = .4 + Math.random() * .9; p2[i * 4 + 3] = h || 1.4;
  }
  V.draw2D = function (c, w, h, dt) {
    if (!c || !w || !h) return;
    if (typeof SW === 'undefined' || !SW.Visual || !SW.Visual.isPixel) return;
    // Auch ueber der 3D-Welt zeichnen: dort liegt das 2D-Canvas als HUD-Schicht darueber.
    if (!SW.Visual.isPixel() && !(SW.World3D && SW.World3D.active && SW.World3D.active())) return;
    const k = S.kind, on = (k === 'rain' || k === 'storm' || k === 'snow' || k === 'petals') && S.int > .05;
    if (!on) return;
    if (!init2) { for (let i = 0; i < N2; i++) reset2(i); init2 = true; }
    const snow = k === 'snow', petal = k === 'petals', rain = !snow && !petal;
    const n = Math.floor(N2 * Math.min(1, S.int * 1.4) * (rain ? 1 : .8));
    c.save();
    c.fillStyle = petal ? 'rgba(255,183,205,.85)' : snow ? 'rgba(255,255,255,.85)' : 'rgba(190,215,240,.6)';
    if (rain) { c.strokeStyle = c.fillStyle; c.lineWidth = Math.max(1, w / 900); }
    for (let i = 0; i < n; i++) {
      const o = i * 4, sp = p2[o + 2];
      p2[o + 1] += (rain ? 1.9 : petal ? .35 : .22) * sp * dt;
      p2[o] += (S.wind * .06 + (petal ? Math.sin(p2[o + 1] * 9 + i) * .02 : 0)) * dt;
      if (p2[o + 1] > 1.05) reset2(i);
      if (p2[o] < -.02) p2[o] = 1.02; else if (p2[o] > 1.02) p2[o] = -.02;
      const x = p2[o] * w, y = p2[o + 1] * h;
      if (rain) { c.beginPath(); c.moveTo(x, y); c.lineTo(x - S.wind * 4, y + 9 * sp); c.stroke(); }
      else c.fillRect(x, y, p2[o + 3] * (petal ? 2 : 1.6), p2[o + 3] * (petal ? 1.4 : 1.6));
    }
    c.restore();
  };

  // ---- Speichern --------------------------------------------------------
  V.save = () => ({ kind: S.kind, int: Math.round(S.int * 100) / 100, wind: S.wind, day: S.day, cover: Math.round(S.cover * 100) / 100 });
  V.load = function (d) {
    if (!d || typeof d !== 'object') return;
    if (KINDS.indexOf(d.kind) >= 0) S.kind = d.kind;
    if (Number.isFinite(d.int)) { S.int = Math.max(0, Math.min(1, d.int)); S.want = S.int; }
    if (Number.isFinite(d.wind)) S.wind = Math.max(-1.5, Math.min(1.5, d.wind));
    if (Number.isFinite(d.day)) S.day = d.day; else S.day = -1;
    if (Number.isFinite(d.cover)) S.cover = Math.max(0, Math.min(1, d.cover));
  };

  // ---- Texte ------------------------------------------------------------
  if (typeof SW !== 'undefined' && SW.TEXT) {
    const en = SW.TEXT.en || (SW.TEXT.en = {});
    Object.assign(en, {
      weather_clear: 'Clear', weather_cloudy: 'Cloudy', weather_rain: 'Rain', weather_storm: 'Storm',
      weather_fog: 'Fog', weather_snow: 'Snowfall', weather_ash: 'Ashfall', weather_petals: 'Blossom drift',
      weather_change: 'Weather: {n}'
    });
    const de = SW.TEXT.de || (SW.TEXT.de = {});
    Object.assign(de, {
      weather_clear: 'Klar', weather_cloudy: 'Wolkig', weather_rain: 'Regen', weather_storm: 'Sturm',
      weather_fog: 'Nebel', weather_snow: 'Schneefall', weather_ash: 'Ascheregen', weather_petals: 'Blütenflug',
      weather_change: 'Wetter: {n}'
    });
  }
  return V;
})();
