'use strict';
// Tagesablaeufe der NPCs (Phase 5). Rein rechnend: niemand wird hier bewegt.
// Der Koordinator liest state()/step() und setzt Position und Animation selbst.
//
//   SW.Schedules.state(npc[, hour[, day]])
//     -> { activity:'work'|'eat'|'sleep'|'wander'|'talk'|'patrol',
//          anchor:{x,y}, radius, inside, covered, speed, role, hour }
//   SW.Schedules.step(npc[, dt[, hour]])  -> { dx, dy, moving, ...state }
//   SW.Schedules.roleOf(npc)             -> Rollenname aus data/schedules.json
//   SW.Schedules.coverage()              -> 24 Eintraege der Standardrolle (Pruefung)
//
// Daten: data/schedules.json (Rollen, Gruppen, Stundenfenster, Ankerpunkte).
// Nur SW.Data, SW.Time und SW.Weather werden gelesen. Kein DOM, kein Three.js.
SW.Schedules = (function () {
  const S = { version: '0.99.30' };
  const ACT = ['work', 'eat', 'sleep', 'wander', 'talk', 'patrol', 'shelter'];
  const WET = { rain: 'cover', storm: 'inside', snow: 'cover', ash: 'cover' };

  function hash(a, b, c) {
    let n = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1442695041)) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177); n ^= n >>> 16;
    return (n >>> 0) / 4294967296;
  }
  function idHash(id) {
    const s = String(id == null ? '' : id);
    let n = 2166136261;
    for (let i = 0; i < s.length; i++) { n ^= s.charCodeAt(i); n = Math.imul(n, 16777619); }
    return n >>> 0;
  }
  const data = () => (typeof SW !== 'undefined' && SW.Data && SW.Data.schedules) ? SW.Data.schedules : null;
  const now = () => (typeof SW !== 'undefined' && SW.Time) ? SW.Time : null;
  const hourOf = h => {
    if (typeof h === 'number' && isFinite(h)) return ((h % 24) + 24) % 24;
    const t = now();
    return t && isFinite(t.h) ? t.h : 8;
  };
  const dayOf = d => (typeof d === 'number' && isFinite(d)) ? Math.floor(d)
    : (now() && isFinite(now().day) ? now().day : 0);

  S.roleOf = function (npc) {
    const r = npc && npc.role ? String(npc.role) : '';
    if (!r) return 'villager';
    const D = data();
    if (D && D.roles && D.roles[r]) return r;
    if (D && D.roles) {
      for (const k in D.roles) {
        if (k === r) return k;
        if (/_warden$/.test(r) && D.roles[k] && D.roles[k].group === 'guard') return k;
      }
    }
    return r;
  };

  // Standard <- Gruppe <- Rolle. Fehlende Felder erben nach unten.
  function template(role) {
    const D = data() || {};
    const out = Object.assign({}, D.default || {});
    const roleDef = (D.roles && D.roles[role]) || {};
    const group = roleDef.group && D.groups ? D.groups[roleDef.group] : null;
    if (group) merge(out, group);
    merge(out, roleDef);
    if (!Array.isArray(out.hours) || !out.hours.length) out.hours = [['sleep', 22, 6], ['work', 7, 18], ['wander', 18, 22]];
    if (!out.speed) out.speed = {};
    if (!out.anchor) out.anchor = {};
    return out;
  }
  function merge(a, b) {
    for (const k in b) {
      if (k === 'speed' || k === 'anchor') {
        a[k] = Object.assign({}, a[k] || {}, b[k] || {});
      } else if (b[k] !== undefined) a[k] = b[k];
    }
    return a;
  }

  function activityAt(hours, h) {
    for (let i = 0; i < hours.length; i++) {
      const row = hours[i], a = Number(row[1]), b = Number(row[2]), act = String(row[0]);
      if (!isFinite(a) || !isFinite(b)) continue;
      if (a === b) continue;
      const hit = a < b ? (h >= a && h < b) : (h >= a || h < b);
      if (hit && ACT.indexOf(act) >= 0) return act;
    }
    return 'wander';
  }

  function weatherKind() {
    try {
      const W = typeof SW !== 'undefined' && SW.Weather;
      if (W && typeof W.kind === 'string') return W.kind;
      if (W && W.current && typeof W.current.kind === 'string') return W.current.kind;
    } catch (e) { /* Wetter optional */ }
    return 'clear';
  }

  S.state = function (npc, hour, day) {
    const n = npc || {};
    const h = hourOf(hour), d = dayOf(day);
    const role = S.roleOf(n);
    const t = template(role);
    let activity = activityAt(t.hours, h);
    const insideHome = !!(n.home && (n.home.inside || n.home.s));
    let inside = activity === 'sleep' || (activity === 'eat' && (t.eatInside === true || t.indoorWork === true && !!n.home));
    // Regen, Sturm und Schnee: Arbeit im Freien wird zur Deckung, sonst geht der NPC hinein.
    const wk = weatherKind(), wrule = t.weather && t.weather[wk];
    let covered = false;
    if (wrule) {
      if (wrule === 'inside' && insideHome) inside = true;
      else if (activity === 'work' && !t.indoorWork) { covered = true; activity = 'shelter'; }
      else if (wrule === 'cover') covered = true;
    }
    // Nachts schlafen alle, auch wenn ein Rollenfenster noch Arbeit sagt.
    if ((h >= 23 || h < 4) && activity !== 'sleep') { activity = 'sleep'; inside = insideHome; covered = false; }

    const anchors = (t.anchor && t.anchor[activity]) || [[0, 0, .6]];
    const ix = Math.floor(hash(idHash(n.id), d + 1, activity.charCodeAt(0) + activity.length * 7) * anchors.length) % anchors.length;
    const a = anchors[ix] || [0, 0, 0];
    const rad = isFinite(a[2]) ? a[2] : .6;
    const jx = (hash(idHash(n.id), d + 11, h | 0) - .5) * .5 * rad;
    const jz = (hash(idHash(n.id), d + 23, h | 0) - .5) * .5 * rad;
    const bx = isFinite(n.x) ? n.x : 0, by = isFinite(n.y) ? n.y : 0;
    const anchor = { x: bx + (isFinite(a[0]) ? a[0] : 0) + jx, y: by + (isFinite(a[1]) ? a[1] : 0) + jz };
    let speed = (t.speed && isFinite(t.speed[activity])) ? t.speed[activity] : .6;
    if (covered || inside) speed = 0;
    return { activity: activity, anchor: anchor, radius: rad, inside: inside, covered: covered,
      speed: Math.max(0, speed), role: role, hour: h, day: d, wet: wk };
  };

  S.step = function (npc, dt, hour) {
    const st = S.state(npc, hour);
    let target = st.anchor;
    if (st.inside && npc && npc.home) {
      const hi = npc.home.inside || (npc.home.s ? { x: npc.home.s.x + npc.home.s.w / 2, y: npc.home.s.y + npc.home.s.h / 2 } : null);
      if (hi && isFinite(hi.x) && isFinite(hi.y)) target = hi;
    }
    const d = isFinite(dt) && dt > 0 ? Math.min(dt, .25) : 0;
    const x = isFinite(npc && npc.x) ? npc.x : 0, y = isFinite(npc && npc.y) ? npc.y : 0;
    let dx = target.x - x, dy = target.y - y;
    const dist = Math.hypot(dx, dy), max = st.speed * d;
    let moving = false;
    if (max > 0 && dist > 1e-3) {
      const k = Math.min(max, dist);
      dx = dx / dist * k; dy = dy / dist * k;
      moving = k > 1e-3;
    } else { dx = 0; dy = 0; }
    return { dx: dx, dy: dy, moving: moving, dist: dist, activity: st.activity,
      inside: st.inside, covered: st.covered, speed: st.speed, anchor: st.anchor, role: st.role };
  };

  // Pruefhilfe: 24 Stunden der Rolle, ohne Weltzustand.
  S.summary = function (npc, day) {
    const out = [];
    for (let h = 0; h < 24; h++) {
      const st = S.state(npc || { id: 'probe', role: 'villager', x: 0, y: 0 }, h + .5, day || 0);
      out.push({ hour: h, activity: st.activity, inside: st.inside, covered: st.covered });
    }
    return out;
  };
  S.coverage = function () {
    const sum = S.summary({ id: 'coverage', role: 'villager', x: 0, y: 0 }, 0), c = {};
    for (const s of sum) c[s.activity] = (c[s.activity] || 0) + 1;
    return { hours: sum, counts: c, activities: ACT.slice() };
  };
  // Nur fuer Anzeige und Tests: keine Spiellogik.
  S.activities = function () { return ACT.slice(); };
  return S;
})();
