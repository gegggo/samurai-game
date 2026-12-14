'use strict';
// Figuren-Varianten ohne neues GLB (Phase 5).
// Farbe, Kopfbedeckung, Schulter, Ruecken und Waffe kommen aus data/characters.json
// und werden zur Laufzeit an die vorhandene Rig-Figur gehaengt.
//
//   SW.RigVariants.style(kind, seed)      -> { kind, tint, parts, scale }
//   SW.RigVariants.apply(root, style)     -> true|false  (fair-safe ohne THREE)
//   SW.RigVariants.clear(root)            -> entfernt Aufsaetze, stellt Farben zurueck
//   SW.RigVariants.playerLook(equipment)  -> Stil aus Ruestung/Waffe
//   SW.RigVariants.palette2d(kind, seed)  -> { robe, hat, trim } fuer den 2D-Fallback
//
// Kein Skelettumbau, keine neuen Dateien, keine Bibliothek. Material wird je Figur
// geklont, damit nicht alle NPCs dieselbe Farbe bekommen.
SW.RigVariants = (function () {
  const R = { version: '0.99.30' };
  const DEFAULT = { tint: '#9a8a72', parts: [], scale: 1 };
  const BONE = { head: /head|neck/i, torso: /chest|spine/i, waist: /hips|pelvis/i, hand: /hand|wrist/i, back: /chest|spine/i };
  const data = () => (typeof SW !== 'undefined' && SW.Data && SW.Data.characters) ? SW.Data.characters : null;

  function hash(a, b) {
    let n = (Math.imul((a | 0) ^ 0x9e3779b9, 374761393) + Math.imul((b | 0) + 1, 668265263)) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177); n ^= n >>> 16;
    return (n >>> 0) / 4294967296;
  }
  function strHash(s) {
    let n = 2166136261;
    for (let i = 0; i < String(s).length; i++) { n ^= String(s).charCodeAt(i); n = Math.imul(n, 16777619); }
    return n >>> 0;
  }
  function roleOf(kind, D) {
    const k = String(kind || 'npc');
    if (D && D.roles && D.roles[k]) return k;
    if (D && D.enemies && D.enemies[k]) return k;
    if (/oni/.test(k)) return 'oni';
    if (/elite/.test(k)) return 'elite';
    if (/shadow/.test(k)) return 'shadow';
    if (/samurai|armored/.test(k)) return 'samurai';
    if (/ronin/.test(k)) return 'ronin';
    if (/bandit/.test(k)) return 'bandit';
    if (/warden/.test(k)) return 'warden';
    if (D && D.roles && D.roles.npc) return 'npc';
    return 'villager';
  }
  function pick(list, seed) {
    if (!Array.isArray(list) || !list.length) return null;
    return list[Math.floor(hash(strHash(seed), list.length) * list.length) % list.length];
  }

  R.style = function (kind, seed) {
    const D = data() || {}, key = roleOf(kind, D);
    const base = (D.roles && D.roles[key]) || (D.enemies && D.enemies[key]) || DEFAULT;
    const s = seed === undefined ? 0 : seed;
    const tint = base.tint || DEFAULT.tint;
    const parts = [];
    const src = Array.isArray(base.parts) ? base.parts : [];
    for (let i = 0; i < src.length; i++) {
      const p = src[i];
      if (!p || !p.kind) continue;
      // Etwa jede dritte Figur laesst einen Aufsatz weg: keine Einheitsfigur.
      if (src.length > 1 && hash(strHash(key) + i, strHash(s) + i) < .28) continue;
      parts.push({ slot: p.slot || 'head', kind: p.kind, color: p.color || '#6a5a42' });
    }
    if (!parts.length && hash(strHash(key), strHash(s)) > .5) {
      const v = pick(['hat', 'kasa', 'hood'], s + ':' + key);
      if (v) parts.push({ slot: 'head', kind: v, color: v === 'kasa' ? '#b0a074' : '#5a4a3a' });
    }
    const baseScale = isFinite(base.scale) ? base.scale : 1;
    // Kleine Koerpervariation, fest je Art und Saat.
    const scale = Math.round((baseScale * (.96 + hash(strHash(key) + 7, strHash(s)) * .08)) * 1000) / 1000;
    return { kind: key, tint: tint, parts: parts, scale: scale };
  };

  // ---- Three.js-Aufsaetze ----------------------------------------------
  const G = () => (typeof window !== 'undefined' ? window.THREE : null);
  function mat(T, color) {
    const M = T.MeshLambertMaterial || T.MeshBasicMaterial;
    return new M({ color: color });
  }
  function geom(T, kind) {
    switch (kind) {
      case 'kasa': return new (T.ConeGeometry)(.34, .16, 10);
      case 'hat': return new (T.CylinderGeometry)(.2, .24, .07, 10);
      case 'hood': return new (T.SphereGeometry)(.17, 8, 6);
      case 'helmet': return new (T.SphereGeometry)(.17, 8, 6);
      case 'sash': return new (T.BoxGeometry)(.34, .07, .22);
      case 'shoulder': return new (T.BoxGeometry)(.42, .09, .2);
      case 'scabbard': return new (T.BoxGeometry)(.045, .72, .045);
      case 'pack': return new (T.BoxGeometry)(.3, .34, .16);
      case 'staff': return new (T.CylinderGeometry)(.022, .022, .9, 6);
      case 'horns': return new (T.ConeGeometry)(.05, .16, 6);
      default: return new (T.BoxGeometry)(.16, .08, .16);
    }
  }
  function offsetFor(kind) {
    switch (kind) {
      case 'kasa': return [0, .13, 0];
      case 'hat': return [0, .15, 0];
      case 'hood': return [0, .03, -.02];
      case 'helmet': return [0, .04, 0];
      case 'sash': return [0, 0, 0];
      case 'shoulder': return [0, .02, 0];
      case 'scabbard': return [.1, -.3, -.05];
      case 'pack': return [0, -.06, -.16];
      case 'staff': return [0, -.1, .04];
      case 'horns': return [0, .12, 0];
      default: return [0, 0, 0];
    }
  }
  function findBone(root, slot) {
    const re = BONE[slot] || BONE.head;
    let hit = null;
    try {
      root.traverse(o => { if (!hit && o.isBone && re.test(String(o.name || ''))) hit = o; });
    } catch (e) { /* kein Baum */ }
    return hit;
  }
  function baseNode(root) {
    if (!root || !root.children) return root;
    // Rig3D verpackt die Figur in eine Gruppe mit Skalierung und dreht das Kind.
    return root.children[0] || root;
  }

  R.apply = function (root, style) {
    if (!root || typeof root.traverse !== 'function') return false;
    const T = G();
    if (!T) return false;
    const st = style || R.style('npc', 0);
    R.clear(root);
    try {
      const tint = new (T.Color)(st.tint || '#ffffff');
      root.traverse(o => {
        if (!o.isMesh || !o.material) return;
        const list = Array.isArray(o.material) ? o.material : [o.material];
        const out = list.map(m => {
          if (!m) return m;
          const c = m.clone ? m.clone() : m;
          if (c.color) {
            if (!c.userData) c.userData = {};
            if (c.userData.swBase === undefined) c.userData.swBase = c.color.getHex();
            c.color.lerp(tint, .55);
            c.needsUpdate = true;
          }
          return c;
        });
        o.material = Array.isArray(o.material) ? out : out[0];
      });
      const anchor = baseNode(root), made = [];
      for (let i = 0; i < st.parts.length; i++) {
        const p = st.parts[i], slot = p.slot || 'head';
        const bone = findBone(root, slot);
        const g = geom(T, p.kind);
        const mesh = new (T.Mesh)(g, mat(T, p.color || '#6a5a42'));
        mesh.castShadow = true; mesh.receiveShadow = true;
        const off = offsetFor(p.kind);
        const sc = isFinite(st.scale) ? st.scale : 1;
        if (bone) {
          mesh.position.set(off[0] * sc, off[1] * sc, off[2] * sc);
          bone.add(mesh);
          mesh.userData.swAttachedBone = true;
        } else {
          const h = (data() && data().slotHeight && data().slotHeight[slot]) || 1.5;
          mesh.position.set(off[0], h + off[1], off[2]);
          mesh.rotation.z = p.kind === 'scabbard' ? .2 : 0;
          anchor.add(mesh);
        }
        made.push(mesh);
      }
      if (!root.userData) root.userData = {};
      root.userData.swParts = made;
      root.userData.swVariant = st;
      if (isFinite(st.scale) && st.scale > 0) {
        const base = root.userData.rigScale || 1;
        root.scale.setScalar(base * st.scale);
      }
      return true;
    } catch (e) {
      R.clear(root);
      return false;
    }
  };

  R.clear = function (root) {
    if (!root || typeof root.traverse !== 'function') return false;
    const made = (root.userData && root.userData.swParts) || [];
    for (const m of made) {
      try {
        if (m.parent) m.parent.remove(m);
        if (m.geometry && m.geometry.dispose) m.geometry.dispose();
        if (m.material && m.material.dispose) m.material.dispose();
      } catch (e) { /* schon weg */ }
    }
    try {
      root.traverse(o => {
        if (!o.isMesh || !o.material) return;
        const list = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of list) {
          if (m && m.userData && m.userData.swBase !== undefined && m.color) {
            m.color.setHex(m.userData.swBase);
            m.needsUpdate = true;
            delete m.userData.swBase;
          }
        }
      });
    } catch (e) { /* egal */ }
    if (root.userData) { root.userData.swParts = null; root.userData.swVariant = null; }
    if (root.userData && root.userData.rigScale) root.scale.setScalar(root.userData.rigScale);
    return true;
  };

  // Ausruestung -> Stil. Unbekannte IDs fallen auf Farbe und Slot zurueck.
  R.playerLook = function (eq) {
    const D = data() || {}, sets = D.playerSets || {};
    const e = eq || {};
    let key = '';
    for (const id of [e.head, e.armor, e.main, e.body]) {
      if (id && sets[id]) { key = id; break; }
    }
    if (!key) {
      if (/heaven|celestial/i.test(String(e.main || '') + String(e.armor || '') + String(e.head || ''))) key = 'celestial';
      else if (e.head) key = 'helm';
      else if (e.armor) key = 'armor';
      else key = 'cloth';
    }
    const base = sets[key] || sets.cloth || DEFAULT;
    return { kind: 'player', key: key, tint: base.tint || DEFAULT.tint, parts: (base.parts || []).slice(), scale: base.scale || 1 };
  };

  // 2D: nur Farben, keine Geometrie. Der Koordinator kann damit Robe und Hut faerben.
  R.palette2d = function (kind, seed) {
    const st = R.style(kind, seed), head = st.parts.find(p => p.slot === 'head');
    return { robe: st.tint, hat: head ? head.color : st.tint, trim: st.parts.length ? st.parts[0].color : st.tint };
  };

  return R;
})();
