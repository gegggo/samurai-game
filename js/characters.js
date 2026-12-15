'use strict';
// Charakter-Persistenz (0.99.38, PR 2): Position und Aufenthalt der NPCs.
// Eine Quelle fuer 2D, 3D, Shops und Dialoge ist SW.Shop.npcs. Dieses Modul
// speichert nur Werte, die dort schon leben, und stellt sie nach dem Laden
// vorsichtig wieder her. Alte Spielstaende ohne Feld bleiben unveraendert.
SW.Characters = (function () {
  const C = { version: 1 };
  const npcs = () => (SW.Shop && Array.isArray(SW.Shop.npcs)) ? SW.Shop.npcs : [];
  const num = v => (typeof v === 'number' && isFinite(v)) ? v : null;
  const round = v => Math.round(v * 100) / 100;

  C.dump = function () {
    const out = [];
    for (const n of npcs()) {
      if (!n || typeof n.id !== 'string' || !isFinite(n.x) || !isFinite(n.y)) continue;
      out.push({ id: n.id, x: round(n.x), y: round(n.y), in: n.in ? 1 : 0 });
    }
    return { v: 1, npc: out };
  };

  function insideOk(n, x, y) {
    const s = n.home && n.home.s;
    if (!s) return false;
    if (x <= s.x + .35 || x >= s.x + s.w - .35 || y <= s.y + .35 || y >= s.y + s.h - .35) return false;
    // Nicht in Moebel oder den Tuerkanal laden; dieselbe Pruefung wie beim Laufen.
    if (SW.Shop && typeof SW.Shop.roomFree === 'function') return SW.Shop.roomFree(s, x, y, .3);
    return true;
  }
  function outsideOk(n, x, y) {
    if (x < 2 || y < 2 || x > SW.CFG.W - 2 || y > SW.CFG.H - 2) return false;
    // Volle Standortpruefung: Wasser, Objekte, Hauskoerper und andere NPCs.
    if (SW.Shop && typeof SW.Shop.spotOk === 'function') return SW.Shop.spotOk(x, y, n);
    const W = SW.World;
    return !(W && W.solidAt && W.solidAt(x, y));
  }

  // Nachsichtig: unbekannte IDs, alte Formate und ungueltige Punkte werden
  // uebersprungen. Der Rest des Spielstands laedt weiter.
  C.load = function (d) {
    try {
      if (!d || typeof d !== 'object' || !Array.isArray(d.npc)) return false;
      const by = {}, list = npcs();
      for (const n of list) if (n && n.id) by[n.id] = n;
      let used = 0;
      for (const s of d.npc) {
        if (!s || typeof s.id !== 'string') continue;
        const n = by[s.id]; if (!n) continue;
        const x = num(+s.x), y = num(+s.y);
        if (x === null || y === null) continue;
        const inside = !!s.in;
        if (inside ? !insideOk(n, x, y) : !outsideOk(n, x, y)) continue;
        n.x = x; n.y = y; n.in = inside; n.mode = inside ? 'in' : 'out';
        n.path = null; n.pathInside = null; n.stuck = 0;
        used++;
      }
      return used > 0;
    } catch (e) { return false; }
  };
  return C;
})();
