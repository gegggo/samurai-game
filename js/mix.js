'use strict';
// Prozent-Mix (Phase 0.63e): wählt Einzel-Sprites pro Region nach Gewichten aus data/spritemix.json.
// Deterministisch über W.h(x, y, salt) -> gleiche Stelle zeigt immer dasselbe Sprite. Render fragt nur pick*().
SW.Mix = (function () {
  const W = SW.World, M = { cfg: (SW.Data && SW.Data.spritemix) || null, lists: null, wcache: {} };
  const GKEY = { [W.T.GRASS]: 'grass', [W.T.DIRT]: 'dirt', [W.T.SAND]: 'sand', [W.T.SNOW]: 'snow', [W.T.STONE]: 'stone' };
  // Diese Props liegen im Atlas faelschlich in "tree", sind aber Bodenflecken/Gebaeude/Objekte.
  // Nur aus der Baum-Auswahl entfernen; andere Sprite-Kategorien bleiben unveraendert.
  const TREE_EXCLUDE = new Set([
    's13_001', 's13_002', 's13_003', 's13_004', 's13_005', 's13_006', 's13_007', 's13_011', 's13_012', 's13_015', 's13_018', 's13_019', 's13_021', 's13_025', 's13_026', 's06_093', 's05_090', 's06_089', 's06_095', 's06_146', 's06_149', 's11_005', 's10_181', 's10_183', 's08_140', 's08_156', 's12_153', 's12_167', 's12_132', 's01_016', 's02_207', 's07_106', 's06_150', 's13_079'
  ]);
  function lists() { // cat|grp -> [id], erst wenn Manifest da ist
    if (M.lists) return M.lists; const R = SW.Render, man = R && R.sprites && R.sprites.man && R.sprites.man.sprites; if (!man) return null;
    M.lists = {}; Object.keys(man).forEach(id => { const e = man[id]; if (e.cat && e.grp && !(e.cat === 'tree' && TREE_EXCLUDE.has(id))) (M.lists[e.cat + '|' + e.grp] = M.lists[e.cat + '|' + e.grp] || []).push(id); });
    return M.lists;
  }
  function weights(kind, key, region) { // Region-Eintrag vor default; Summe 0 -> null
    if (!M.cfg) return null; const k = kind + '|' + key + '|' + region; if (k in M.wcache) return M.wcache[k];
    const r = (M.cfg.regions || {})[region] || {}, d = M.cfg.default || {};
    const pick = o => o && (kind === 'ground' ? (o.ground && o.ground[key]) : o[kind]);
    const w = pick(r) || pick(d) || null; return (M.wcache[k] = w && Object.keys(w).some(g => w[g] > 0) ? w : null);
  }
  M.pick = function (kind, key, region, x, y, salt, force) { // -> Sprite-ID oder null (Fallback alte Grafik)
    const L = lists(); if (!L) return null; const w = force ? { [force]: 1 } : weights(kind, key, region); if (!w) return null;
    const gs = Object.keys(w).filter(g => w[g] > 0 && L[kind + '|' + g]); if (!gs.length) return null;
    let tot = 0; gs.forEach(g => { tot += w[g]; }); let r = W.h(x, y, salt) * tot, grp = gs[gs.length - 1];
    for (const g of gs) { if (r < w[g]) { grp = g; break; } r -= w[g]; }
    const l = L[kind + '|' + grp]; return l[Math.floor(W.h(x, y, salt + 31) * l.length) % l.length];
  };
  M.ground = (type, region, x, y) => GKEY[type] ? M.pick('ground', GKEY[type], region, x, y, 401 + region) : null;
  M.tree = (region, x, y, snow) => M.pick('tree', '', region, x, y, 503 + region, snow ? 'snow' : null);
  M.house = (s, region) => M.pick('house', '', region, s.x, s.y, 607 + region, s.type === 'hut' ? 'thatch' : null);
  return M;
})();
