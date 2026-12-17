'use strict';
// Quest-System (Phase 5b). Namensraum SW.Quests. Gespeichert wird nur der Status je Quest (aktiv/erledigt, Entscheidung).
// Fortschritt wird aus der Welt abgeleitet (Gegner besiegt, Schrein erweckt, Beutel-Inhalt), damit nichts doppelt gespeichert wird.
// Braucht SW.Menus.h (menus.js). SW.Shop, SW.Combat, SW.Shrines werden erst zur Laufzeit benutzt.
SW.Quests = (function () {
  const D = SW.Data, Q = { st: {}, ch: {}, seen: {}, ev: {}, legacy: false }, T = (k, n) => SW.t(k, n);
  // 0.99.62 (Phase 11): Freischaltung. Neue Quests erscheinen nicht mehr alle am
  // Anfang. Eine Quest wird ueber ein Gespraech mit dem Geber freigeschaltet
  // (Q.seen), optional zusaetzlich/per Daten ueber Region (unlock.region in
  // SW.UI.seen), Ereignis (unlock.event in Q.ev) oder Voraussetzungen (req).
  // Alte Spielstaende ohne seen-Feld gelten als voll freigeschaltet (legacy),
  // damit bereits sichtbare/erledigte Quests erhalten bleiben.
  const get = id => D.quests.find(q => q.id === id) || null;
  Q.get = get;
  const npc = id => SW.Shop.npcs.find(n => n.id === id) || null;
  // Auch fuer noch nicht gespawnte oder fehlende Questgeber: kein Absturz im Menue.
  const giverRole = id => {
    const n = npc(id) || (D.npcs || []).find(x => x.id === id);
    return (n && n.role) || 'elder';
  };
  const tone = n => {
    const score = SW.Karma.v * .5 + (SW.Relations ? SW.Relations.get(n && n.id) : 0);
    return score >= 30 ? 'pos' : score <= -30 ? 'neg' : 'neu';
  };
  const spot = id => SW.Combat.spot(id);
  const banner = t => { if (SW.UI) SW.UI.banner(t); };

  Q.refuses = npcId => SW.Karma.v <= -30 || (!!npcId && !!SW.Relations && SW.Relations.get(npcId) <= -30); // Globaler oder persoenlicher Vertrauensverlust
  Q.storyOpen = q => !q.req || !q.req.done || Q.st[q.req.done] === 'done';
  Q.reqOk = function (q) {
    const r = q.req || {};
    return Q.storyOpen(q) && (!r.level || SW.Char.level >= r.level) && (r.karma === undefined || SW.Karma.v >= r.karma);
  };
  Q.have = q => q.obj.type === 'have' ? (SW.Inv.bag[q.obj.item] || 0) : 0;
  Q.met = function (q) {
    const o = q.obj;
    if (o.type === 'kill') { const s = spot(o.spot); return !!(s && s.dead); }
    if (o.type === 'shrine') return SW.Shrines.isOn(o.shrine);
    if (o.type === 'have') return Q.have(q) >= o.n;
    if (o.type === 'inscriptions') return !!(SW.Inscriptions && SW.Inscriptions.count() >= o.n);
    if (o.type === 'gate') return !!(SW.Inscriptions && SW.Inscriptions.isGateOpened());
    if (o.type === 'seals') return !!(SW.Seals && SW.Seals.count() >= o.n);
    if (o.type === 'altar') return !!(SW.Seals && SW.Seals.isDeposited());
    return false;
  };
  Q.unlocked = function (q) {
    if (!q) return false;
    if (Q.legacy) return true;
    if (Q.seen[q.giver]) return true;
    const u = q.unlock || {};
    if (u.talk && Q.seen[u.talk]) return true;
    if (u.region !== undefined && u.region !== null && SW.UI && SW.UI.seen && SW.UI.seen.has(Number(u.region))) return true;
    if (u.event && Q.ev[u.event]) return true;
    return false;
  };
  Q.talk = function (npcId) {
    if (!npcId) return false;
    if (Q.seen[npcId]) return false;
    Q.seen[npcId] = 1;
    if (SW.Save && SW.Save.touch) SW.Save.touch();
    return true;
  };
  Q.noteEvent = function (id) {
    if (!id || Q.ev[id]) return false;
    Q.ev[id] = 1;
    if (SW.Save && SW.Save.touch) SW.Save.touch();
    return true;
  };
  // Sichtbar in der normalen Questliste: laufende/abschliessbare/erledigte Quests
  // und freigeschaltete Angebote. Versteckte Quests (q.hidden) stehen nicht in
  // der normalen Liste; Questmarker setzt Q.mark erst nach der Freischaltung.
  Q.visible = function (q) {
    if (!q) return false;
    const s = Q.status(q.id);
    if (q.hidden) return s === 'done'; // versteckte Quests erst nach Abschluss in der normalen Liste
    if (s === 'done' || s === 'active' || s === 'ready') return true;
    if (s !== 'avail') return false;
    return Q.unlocked(q);
  };
  Q.status = function (id) {
    const q = get(id); if (!q) return 'locked';
    const s = Q.st[id];
    if (s === 'done') return 'done';
    if (s === 'active') return Q.met(q) ? 'ready' : 'active';
    return Q.reqOk(q) ? 'avail' : 'locked';
  };
  Q.accept = function (id) {
    const q = get(id); if (!q || Q.status(id) !== 'avail' || (Q.refuses(q.giver) && q.category !== 'main')) return false;
    Q.st[id] = 'active'; SW.Save.touch(); banner(T('q_new', T('qn_' + id))); return true;
  };
  Q.rewText = function (r) {
    // Choice-Quests besitzen absichtlich kein q.rew auf Quest-Ebene.
    r = r && typeof r === 'object' ? r : {};
    const p = [];
    if (r.coins) p.push(r.coins + ' ' + T('coins'));
    if (r.xp) p.push(r.xp + ' XP');
    if (r.ess) p.push(r.ess + ' ' + T('ess'));
    if (r.karma) p.push('Karma ' + (r.karma > 0 ? '+' : '') + r.karma);
    if (r.item) p.push(T('it_' + r.item));
    return p.join(' · ');
  };
  Q.objText = function (q) {
    const o = q.obj;
    if (o.type === 'inscriptions') return T('qo_' + q.id) + ' (' + Math.min(SW.Inscriptions ? SW.Inscriptions.count() : 0, o.n) + '/' + o.n + ')';
    if (o.type === 'seals') return T('qo_' + q.id) + ' (' + Math.min(SW.Seals ? SW.Seals.count() : 0, o.n) + '/' + o.n + ')';
    return T('qo_' + q.id) + (o.type === 'have' ? ' (' + Math.min(Q.have(q), o.n) + '/' + o.n + ')' : '');
  };
  // Abschluss: Gegenstände abgeben, jedes System bekommt nur seinen Teil (Münzen, XP, Essence, Karma)
  Q.complete = function (id, choice) {
    const q = get(id); if (!q || Q.status(id) !== 'ready') return false;
    let rew = q.rew || {}, ch = null;
    if (q.choice) { ch = q.choice.find(c => c.id === choice); if (!ch) return false; rew = ch.rew; }
    if (q.obj.type === 'have' && !SW.Inv.remove(q.obj.item, q.obj.n)) return false;
    let lv = [], vt = '';
    if (rew.coins) SW.Inv.addCoins(rew.coins);
    if (rew.xp) lv = SW.Char.addXp(rew.xp);
    if (rew.ess) SW.Essence.add(rew.ess);
    if (rew.item && !SW.Inv.owned(rew.item)) SW.Inv.add(rew.item, 1);
    const rematch = { main_final: 'e_warden', postgame_warden: 'e_monk', postgame_monk: 'e_oni' }[id];
    if (rematch) { const b = spot(rematch); if (b) b.dead = false; }
    if (rew.karma) SW.Karma.add('quest_' + id, rew.karma);
    if (SW.Relations) SW.Relations.add(q.giver, (Number(rew.karma) || 1) * 2);
    Q.st[id] = 'done'; if (ch) Q.ch[id] = ch.id;
    // Spezialskills (sm_s3, sw_s2, km_s3) haengen an genau diesen drei Quests. Nur der
    // einmalige Abschluss setzt das Flag; Q.complete lehnt jeden zweiten Aufruf ab.
    if (SW.Skills && SW.Skills.markSpecialQuest) SW.Skills.markSpecialQuest(id);
    if (id === 'elder2' && SW.World.buildVillageFence) SW.World.buildVillageFence();
    if (id === 'main_glyphs' && SW.Inscriptions) SW.Inscriptions.unlockGate();
    if (SW.Village) vt = SW.Village.update(true);
    if (SW.Audio) SW.Audio.play('quest');
    SW.Save.touch();
    banner(T('q_done', T('qn_' + id)) + (lv.length ? ' ' + lv.join(' ') : '') + (vt ? ' · ' + vt : ''));
    return true;
  };
  // Marker über NPCs: 2 = Abgabe bereit, 1 = neue Quest, 0 = nichts
  Q.mark = function (npcId) {
    let best = 0;
    for (let i = 0; i < D.quests.length; i++) {
      const q = D.quests[i]; if (q.giver !== npcId) continue;
      const s = Q.status(q.id);
      if (s === 'ready') return 2;
      if (s === 'avail' && !q.hidden && Q.unlocked(q) && (!Q.refuses(q.giver) || q.category === 'main')) best = 1;
    }
    return best;
  };
  // Zielpunkte für Minimap und Karte
  Q.targets = function () {
    const out = [];
    D.quests.forEach(q => {
      const s = Q.status(q.id);
      if (s === 'ready') { const n = npc(q.giver); if (n && SW.Shop.on(n)) out.push({ x: n.x, y: n.y }); }
      else if (s === 'active') {
        const o = q.obj, t = q.id === 'main_final' && SW.Seals && SW.Seals.isOpen() ? SW.Seals.portal : o.type === 'kill' ? spot(o.spot) : o.type === 'shrine' ? SW.Shrines.get(o.shrine) : null;
        if (t) out.push({ x: t.x, y: t.y });
        if (o.type === 'seals' && SW.Seals) SW.Seals.targets().forEach(p => out.push(p));
        if (o.type === 'altar' && SW.Seals) out.push({ x: SW.Seals.altar.x, y: SW.Seals.altar.y });
      }
    });
    return out;
  };
  Q.dump = () => ({ st: Object.assign({}, Q.st), ch: Object.assign({}, Q.ch),
    seen: Object.assign({}, Q.seen), ev: Object.assign({}, Q.ev), legacy: !!Q.legacy,
    ins: SW.Inscriptions ? SW.Inscriptions.dump() : null, seals: SW.Seals ? SW.Seals.dump() : null });
  Q.load = function (d) {
    if (!d || typeof d !== 'object') return;
    const st = d.st || {}, ch = d.ch || {};
    Q.seen = {}; Q.ev = {}; Q.legacy = false;
    if (d.seen && typeof d.seen === 'object' && !Array.isArray(d.seen)) Object.keys(d.seen).forEach(k => { if (d.seen[k]) Q.seen[k] = 1; });
    else if (d.legacy) Q.legacy = true;
    else if (Object.keys(st).length || Object.keys(ch).length) Q.legacy = true; // alter Spielstand ohne seen-Feld
    if (d.ev && typeof d.ev === 'object' && !Array.isArray(d.ev)) Object.keys(d.ev).forEach(k => { if (d.ev[k]) Q.ev[k] = 1; });
    if (d.legacy === true) Q.legacy = true;
    D.quests.forEach(q => {
      if (st[q.id] === 'active' || st[q.id] === 'done') Q.st[q.id] = st[q.id];
      if (q.choice && typeof ch[q.id] === 'string' && q.choice.some(c => c.id === ch[q.id])) Q.ch[q.id] = ch[q.id];
    });
    if (SW.Inscriptions) SW.Inscriptions.load(d.ins);
    if (SW.Seals) SW.Seals.load(d.seals);
    if (Q.st.elder2 === 'done' && SW.World.buildVillageFence) SW.World.buildVillageFence();
    if (SW.Village) SW.Village.update(false);
  };

  // ---------- Dialog ----------
  const H = SW.Menus.h, el = H.el, add = H.add, btn = H.btn;
  let root, body, titleEl, cur = null, view = null;
  function ensure() {
    if (root) return;
    root = el('div'); root.id = 'dlg';
    const head = el('div', 'shop-h'); titleEl = el('h3');
    add(head, titleEl, btn(T('close'), '', () => Q.close()));
    body = el('div'); body.id = 'dlg-body';
    add(root, head, body); document.body.appendChild(root);
  }
  const go = v => { view = v; render(); };
  const after = key => { if (SW.Dialog && SW.Dialog.has(key)) { const n = cur; Q.close(); SW.Dialog.play(key, n); } else go(null); }; // Story-Szene nach Annehmen/Abschluss, sonst zurück ins Menü
  const needText = q => {
    const r = q.req || [], p = [];
    if (r.level) p.push(T('lvl') + ' ' + r.level);
    if (r.karma !== undefined) p.push('Karma ' + r.karma);
    return p.join(', ');
  };
  function detail(id) {
    const q = get(id), s = Q.status(id);
    add(body, el('h3', '', T('qn_' + id)), el('div', 'dlgtext', T(s === 'ready' ? 'qdone_' + id : 'qd_' + id)));
    add(body, el('div', 'dim', T('q_goal') + ': ' + Q.objText(q)));
    const hasReward = !!(q.rew && (q.rew.coins || q.rew.xp || q.rew.ess || q.rew.karma || q.rew.item));
    if (s === 'avail') {
      if (q.choice) { add(body, el('div', 'dim', T('q_choose'))); q.choice.forEach(ch => add(body, el('div', 'dim', Q.rewText(ch.rew)))); }
      else if (hasReward) add(body, el('div', 'ok', T('q_reward') + ': ' + Q.rewText(q.rew)));
      add(body, add(el('div', 'row'), btn(T('q_accept'), 'pri', () => { Q.accept(id); after(id + ':accept'); }), btn(T('q_back'), '', () => go(null))));
    } else if (s === 'ready') {
      if (q.choice) {
        add(body, el('div', 'dim', T('q_choose')));
        q.choice.forEach(c => add(body, add(el('div', 'row card'), btn(T('qc_' + id + '_' + c.id), 'pri', () => { Q.complete(id, c.id); after(id + ':done'); }), el('span', 'dim', Q.rewText(c.rew)))));
      } else {
        if (hasReward) add(body, el('div', 'ok', T('q_reward') + ': ' + Q.rewText(q.rew)));
        add(body, btn(T('q_complete'), 'pri', () => { Q.complete(id); after(id + ':done'); }));
      }
      add(body, btn(T('q_back'), '', () => go(null)));
    } else add(body, btn(T('q_back'), '', () => go(null)));
  }
  function render() {
    if (!cur) return;
    titleEl.textContent = T('npc_' + cur.role); body.innerHTML = '';
    if (view) { detail(view); return; }
    add(body, el('div', 'dlgtext', T('dl_' + cur.role + '_' + tone(cur))));
    if (cur.role === 'master') add(body, btn(T('master_scrolls'), '', () => { const master = cur; Q.close(); SW.Shop.openMaster(master); }));
    // 0.99.0: Quest-Angebote stehen VOR den Dorfbauprojekten.
    const mine = D.quests.filter(q => q.giver === cur.id);
    let refused = false;
    mine.forEach(q => {
      const s = Q.status(q.id);
      if (s === 'ready') add(body, btn(T('q_report') + ': ' + T('qn_' + q.id), 'pri', () => go(q.id)));
      else if (s === 'avail') { if (Q.refuses(q.giver) && q.category !== 'main') refused = true; else add(body, btn(T('q_offer') + ': ' + T('qn_' + q.id), '', () => go(q.id))); }
      else if (s === 'active') add(body, el('div', 'dim', T('qn_' + q.id) + ' – ' + Q.objText(q)));
      else if (Q.storyOpen(q) && !Q.refuses(q.giver)) add(body, el('div', 'dim', T('qn_' + q.id) + ' – ' + T('q_locked') + ': ' + needText(q)));
    });
    if (refused) add(body, el('div', 'no', T('q_refuse')));
    // Erst danach die Bauprojekte; village.js blendet gesperrte Projekte selbst aus.
    if (cur.id === 'n_elder' && SW.Village) SW.Village.dialog(body, render);
  }
  Q.open = function (n, skipScene) {
    if (!n || SW.paused || SW.Combat.active) return false;
    Q.talk(n.id); // Gespraech schaltet die Quests dieses Gebers frei
    const sc = !skipScene && SW.Dialog && SW.Dialog.find(n); if (sc) { SW.Dialog.play(sc, n, () => Q.open(n, true)); return true; } // Story-Szene beim ersten Ansprechen
    ensure(); cur = n; view = null;
    if (SW.Engine && SW.Engine.pause) SW.Engine.pause('quests'); SW.Input.reset(); root.classList.add('open'); render(); return true;
  };
  Q.close = function () {
    if (!cur) return;
    cur = null; view = null; if (root) root.classList.remove('open');
    if (SW.Engine && SW.Engine.resume) SW.Engine.resume('quests'); SW.Input.reset(); SW.Save.touch();
  };

  // ---------- Quest-Menü (Zelda-Stil: Liste links, Details rechts) ----------
  let qsel = null, qfilter = 'all';
  SW.Menus.quests = function (p) {
    const root2 = H.page(p, T('tab_quests')), rank = { ready: 0, active: 1, avail: 2, done: 3 };
    // Neue Hauptquests erhalten in data/quests.json category: 'main'; ohne Angabe gelten sie als Nebenquest.
    const questType = q => q.category === 'main' ? 'main' : 'side';
    const all = D.quests.filter(q => rank[Q.status(q.id)] !== undefined && Q.visible(q)).sort((a, b) => rank[Q.status(a.id)] - rank[Q.status(b.id)] || a.id.localeCompare(b.id));
    const filters = [['all','Alle'],['main','Hauptquests'],['side','Nebenquests'],['open','Offen'],['done','Abgeschlossen']];
    const filterBar = el('div','row quest-filters');
    filters.forEach(([key,label]) => add(filterBar,btn(label,qfilter===key?'pri':'',()=>{qfilter=key;SW.UI.refresh();})));
    add(root2,filterBar);
    // Erste Schritte (0.71.6): drei Ziele, die sich selbst abhaken, bis alle erledigt sind.
    const steps = [
      ['start_talk', !!(SW.Dialog && SW.Dialog.journal().some(e => /elder/.test(e.id)))],
      ['start_wood', !!(SW.Inv && (SW.Inv.bag.wood || 0) > 0)],
      ['start_shrine', !!(SW.Shrines && SW.Shrines.list.some(s => SW.Shrines.isOn(s.id)))]
    ];
    if (steps.some(s => !s[1])) {
      const card = el('div','card');
      add(card, el('h3','',T('start_title')));
      steps.forEach(s => add(card, el('div', s[1] ? 'ok' : 'dim', (s[1] ? '✓ ' : '• ') + T(s[0]))));
      add(root2, card);
    }
    add(root2, btn(T('glyph_book') + ' (' + (SW.Inscriptions ? SW.Inscriptions.count() : 0) + '/' + (SW.Inscriptions ? SW.Inscriptions.total() : 0) + ')', '', () => SW.Inscriptions && SW.Inscriptions.openBook()));
    const completion = Q.completionStats(), progress = el('div','card');
    add(progress,el('h3','',T('completion_title')+' · '+completion.percent+'%'));
    completion.rows.forEach(r=>add(progress,el('div','dim',T('completion_'+r.id)+': '+r.done+'/'+r.total)));
    add(root2,progress);
    const shown = all.filter(q => qfilter==='all' || qfilter===questType(q) || (qfilter==='open' && Q.status(q.id)!=='done') || (qfilter==='done' && Q.status(q.id)==='done'));
    if (!shown.length) add(root2, el('div', 'dim', T('q_none')));
    else {
      if (!shown.some(q => q.id === qsel)) qsel = shown[0].id;
      const lay = el('div', 'qlay'), list = el('div', 'qlist'), det = el('div', 'qdet card');
      shown.forEach(q => {
        const s = Q.status(q.id), b = el('button', 'btn qrow' + (q.id === qsel ? ' on' : '') + (s === 'done' ? ' qdone' : ''));
        add(b, el('b', '', (s === 'ready' ? '❢ ' : '') + T('qn_' + q.id)), el('div', 'qsub', T('qs_' + s) + ' · ' + T('npc_' + giverRole(q.giver))));
        b.onclick = () => { qsel = q.id; SW.UI.refresh(); };
        add(list, b);
      });
      const q = get(qsel), s = Q.status(qsel);
      add(det, el('h3', '', T('qn_' + qsel)), el('div', 'chip', T('qs_' + s)), el('div', 'dlgtext', T('qd_' + qsel)));
      add(det, el('div', '', T('q_goal') + ': ' + Q.objText(q)), el('div', 'dim', T('q_from') + ': ' + T('npc_' + giverRole(q.giver))));
      if (q.category === 'main') add(det, el('div', 'chip', T('q_story')));
      const rewards = q.choice ? q.choice.map(c => Q.rewText(c.rew)).filter(Boolean).join('  /  ') : Q.rewText(q.rew);
      if (rewards) add(det, el('div', 'ok', T('q_reward') + ': ' + rewards));
      if (s === 'done' && Q.ch[qsel]) add(det, el('div', 'dim', T('qc_' + qsel + '_' + Q.ch[qsel])));
      add(lay, list, det); add(root2, lay);
    }
    if (SW.Village) add(root2, SW.Village.card());
  };
  // Gesamtfortschritt fuer das Postgame-Menue.
  Q.completionStats = function () {
    const rows = [
      { id: 'quests', total: D.quests.length, done: D.quests.filter(q => Q.st[q.id] === 'done').length },
      { id: 'shrines', total: SW.Shrines.list.length, done: SW.Shrines.on.size },
      { id: 'scrolls', total: D.scrolls.length, done: D.scrolls.filter(s => SW.Skills.scr[s.id] === 2).length },
      { id: 'bosses', total: SW.Combat.spots.filter(s => D.enemies[s.type] && D.enemies[s.type].phases).length,
        done: SW.Combat.spots.filter(s => D.enemies[s.type] && D.enemies[s.type].phases && s.dead).length },
      { id: 'gear', total: 2, done: (SW.Inv.owned('blade_heaven') ? 1 : 0) + (SW.Inv.owned('armor_celestial') ? 1 : 0) }
    ];
    const total = rows.reduce((n, r) => n + r.total, 0);
    const done = rows.reduce((n, r) => n + r.done, 0);
    return { percent: total ? Math.floor(done / total * 100) : 100, rows };
  };

  return Q;
})();

Object.assign(SW.TEXT.en, {
  start_title: 'Getting started',
  start_talk: 'Talk to the elder in the village',
  start_wood: 'Chop wood from a tree',
  start_shrine: 'Activate a shrine'
});
