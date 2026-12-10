'use strict';
// MOVED: Koordinaten Weltumbau (tools/move_content.py)
// Dorf-Wiederaufbau Hinode (Phase 5c). Namensraum SW.Village.
// Stufe wird nur aus dem Quest-Status abgeleitet (nichts Neues im Spielstand, alte Spielstände bleiben gültig).
// 0 besetzt | 1 befreit (elder1) | 2 Erste Hilfe (elder4) | 3 Häuser repariert (elder5) | 4 Schmiede (elder6) | 5 vollständig (+ elder2 Zaun)
// Sichtbar: beschädigte Häuser (s.dmg), zurückgekehrte Dorfbewohner (Shop.npcs mit amb), Schmiedeglut (render.js).
SW.Village = (function () {
  const W = SW.World, V = { stage: 0, built: {} }, T = (k, n) => SW.t(k, n);
  const done = id => !!(SW.Quests && SW.Quests.st[id] === 'done');
  V.calc = () => !done('elder1') ? 0 : !done('elder4') ? 1 : !done('elder5') ? 2 : !done('elder6') ? 3 : !done('elder2') ? 4 : 5;
  // Zurückgekehrte Bewohner: erscheinen ab Stufe at
  const FOLK = [
    { id: 'v_1', at: 2, x: 882.5, y: 1177.5, robe: '#8a6a4a', hat: '#4a3a2a' },
    { id: 'v_2', at: 3, x: 893.5, y: 1178.5, robe: '#4a6a7a', hat: '#c8b070' },
    { id: 'v_3', at: 5, x: 875.5, y: 1179.5, robe: '#7a4a5a', hat: '#2a2a30' }
  ];
  const houses = () => W.S.filter(s => s.grp === 'hinode'); // die 8 Dorfhäuser (Gruppen-ID `grp`, Phase 20: kein Index mehr)

  // Freiwillige Dorfprojekte: Materialien werden abgegeben und die Bauten bleiben sichtbar.
  const PROJECTS = [
    { id: 'storehouse', stage: 1, cost: { wood: 8, stone: 4 }, type: 'hut', dx: -28, dy: 1, w: 4, h: 4 },
    { id: 'watchtower', stage: 3, cost: { wood: 10, stone: 8, iron: 3 }, type: 'tower', dx: 22, dy: -12, w: 2, h: 2 },
    { id: 'north_fence', stage: 5, cost: { wood: 12, iron: 3 }, type: 'fence', dx: -25, dy: -18, w: 50, h: 1 }
  ];
  const project = id => PROJECTS.find(p => p.id === id);
  const canPay = p => Object.keys(p.cost).every(k => (SW.Inv.bag[k] || 0) >= p.cost[k]);
  const costText = p => Object.keys(p.cost).map(k => p.cost[k] + ' ' + T('it_' + k)).join(' · ');
  V.projects = () => PROJECTS.map(p => ({ id: p.id, built: !!V.built[p.id], unlocked: V.stage >= p.stage, affordable: canPay(p), cost: Object.assign({}, p.cost) }));
  V.applyProjects = function () {
    const center = W.CEN[0];
    PROJECTS.forEach(p => {
      if (!V.built[p.id] || !center || !W.addProjectStructure) return;
      W.addProjectStructure('village_' + p.id, p.type, center[0] + p.dx, center[1] + p.dy, p.w, p.h);
    });
  };
  V.build = function (id) {
    const p = project(id);
    if (!p || V.built[id] || V.stage < p.stage || !canPay(p)) return false;
    const center = W.CEN[0];
    if (!center || !W.addProjectStructure) return false;
    const removed = [];
    for (const k of Object.keys(p.cost)) {
      if (!SW.Inv.remove(k, p.cost[k])) {
        removed.forEach(x => SW.Inv.add(x.id, x.n));
        return false;
      }
      removed.push({ id: k, n: p.cost[k] });
    }
    const s = W.addProjectStructure('village_' + p.id, p.type, center[0] + p.dx, center[1] + p.dy, p.w, p.h);
    if (!s) {
      removed.forEach(x => SW.Inv.add(x.id, x.n));
      return false;
    }
    V.built[id] = 1;
    if (SW.Karma) SW.Karma.add('village_project_' + id, 2);
    if (SW.Relations) SW.Relations.add('n_elder', 8);
    SW.Save.touch();
    if (SW.UI) SW.UI.banner(T('vp_built', T('vp_' + id)));
    return true;
  };
  V.dump = () => ({ built: Object.keys(V.built).filter(id => V.built[id]) });
  V.load = function (data) {
    const next = {};
    if (data && Array.isArray(data.built)) data.built.forEach(id => { if (project(id)) next[id] = 1; });
    Object.keys(V.built).forEach(id => { if (!next[id] && W.removeProjectStructure) W.removeProjectStructure('village_' + id); });
    V.built = next;
    V.applyProjects();
  };
  // 0.99.0: Bauprojekte erst zeigen, wenn sie freigeschaltet sind. Abgeschlossene
  // Projekte bleiben sichtbar und sind als abgeschlossen markiert. Gesperrte gar nicht.
  V.dialog = function (root, refresh) {
    const H = SW.Menus.h, el = H.el, add = H.add, btn = H.btn;
    const shown = PROJECTS.filter(p => V.built[p.id] || V.stage >= p.stage);
    if (!shown.length) return;
    add(root, el('h4', '', T('vp_title')));
    shown.forEach(p => {
      const done = !!V.built[p.id];
      const row = el('div', 'row card');
      const status = done ? T('vp_done') : T('vp_need') + ': ' + costText(p);
      add(row, el('b', '', T('vp_' + p.id)), el('span', done ? 'ok' : 'dim', status));
      if (!done) add(row, btn(T('vp_build'), 'pri', () => { if (V.build(p.id) && refresh) refresh(); }, !canPay(p)));
      add(root, row);
    });
    if (shown.every(p => V.built[p.id])) add(root, el('div', 'ok', T('vp_all_done')));
  };
  // 0.12.0 Phase 10: Peak Village (Karst) und Sakura-Hain, Stufe nur aus Quest-Status: Häuser beschädigt bis Abschluss, Bewohner kehren zurück
  const SIDE = [{ id: 'peak', houses: () => W.S.filter(s => s.grp === 'peak'), q1: 'karst1', q2: 'karst2', folk: { id: 'v_p1', x: 2822, y: 1930, robe: '#6a7a5a', hat: '#a89a6a' } },
    { id: 'sakura', houses: () => W.S.filter(s => s.grp === 'sakura'), q1: 'sakura1', q2: 'sakura2', folk: { id: 'v_s1', x: 4330, y: 1496, robe: '#d890aa', hat: '#f4d8e2' } }];
  V.side = id => { const d = SIDE.find(x => x.id === id); return done(d.q2) ? 2 : done(d.q1) ? 1 : 0; };
  function applySide() {
    SIDE.forEach(d => {
      const st = V.side(d.id); d.houses().forEach(s => { s.dmg = st < 2; });
      if (st >= 1 && !SW.Shop.npcs.some(n => n.id === d.folk.id)) { const p = SW.Shop.free(d.folk.x, d.folk.y); SW.Shop.npcs.push({ id: d.folk.id, role: 'villager', q: false, amb: true, x: p.x, y: p.y, robe: d.folk.robe, hat: d.folk.hat }); }
    });
  }
  function apply() {
    applySide();
    const fixed = V.stage >= 5 ? 8 : V.stage >= 3 ? 4 : 0;
    houses().forEach((s, i) => { s.dmg = i >= fixed; });
    FOLK.forEach(f => {
      if (V.stage < f.at || SW.Shop.npcs.some(n => n.id === f.id)) return;
      const p = SW.Shop.free(f.x, f.y);
      SW.Shop.npcs.push({ id: f.id, role: 'villager', q: false, amb: true, x: p.x, y: p.y, robe: f.robe, hat: f.hat });
    });
  }
  // announce = true: Text der neuen Stufe zurückgeben (für das Banner)
  V.update = function (announce) {
    const old = V.stage; V.stage = V.calc(); apply(); V.applyProjects();
    return announce && V.stage > old ? T('vg_up', T('vg_' + V.stage)) : '';
  };
  V.card = function () {
    const H = SW.Menus.h, el = H.el, add = H.add, c = el('div', 'card');
    add(c, add(el('div', 'row'), el('b', '', T('vg_title')), el('span', 'chip', T('vg_' + V.stage))));
    add(c, el('div', 'dim', V.stage >= 5 ? T('vg_done') : T('vg_next') + ': ' + T('vgn_' + V.stage)));
    SIDE.forEach(d => add(c, el('div', 'dim', T('vgs_' + d.id) + ': ' + T('vgs_' + V.side(d.id)))));
    add(c, el('div', 'dim', T('vp_progress', PROJECTS.filter(p => V.built[p.id]).length)));
    return c;
  };
  Object.assign(SW.TEXT.en, {
    vgs_peak: 'Peak Village', vgs_sakura: 'Sakura Grove', vgs_0: 'Damaged', vgs_1: 'Recovering', vgs_2: 'Restored',
    vp_title: 'Village projects', vp_storehouse: 'Build a storehouse', vp_watchtower: 'Build a watchtower',
    vp_north_fence: 'Reinforce the north fence', vp_build: 'Build', vp_done: 'Completed',
    vp_locked: 'Unlocks after more village repairs', vp_need: 'Materials', vp_all_done: 'All village projects are complete.', vp_progress: 'Projects completed: {n} of 3',
    vp_built: '{n} completed. The village has changed.'
  });
  Object.assign(SW.TEXT.de, {
    vgs_peak: 'Bergdorf', vgs_sakura: 'Sakura-Hain', vgs_0: 'Beschädigt', vgs_1: 'Erholt sich', vgs_2: 'Wiederhergestellt',
    vp_title: 'Dorfprojekte', vp_storehouse: 'Lagerhaus bauen', vp_watchtower: 'Wachturm bauen',
    vp_north_fence: 'Nördlichen Zaun verstärken', vp_build: 'Bauen', vp_done: 'Abgeschlossen',
    vp_locked: 'Wird nach weiteren Reparaturen freigeschaltet', vp_need: 'Materialien', vp_all_done: 'Alle Dorfprojekte sind abgeschlossen.', vp_progress: 'Abgeschlossene Projekte: {n} von 3',
    vp_built: '{n} abgeschlossen. Das Dorf hat sich verändert.'
  });
  V.update(false);
  return V;
})();
