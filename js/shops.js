'use strict';
// Händler, Schmied, Interaktion (Phase 4b). Namensraum SW.Shop. Zahlungsmittel: nur Münzen (+ Ressourcen beim Schmied).
// Braucht inventory.js (SW.Inv) und menus.js (SW.Menus.h).
SW.Shop = (function () {
  const D = SW.Data, W = SW.World, I = SW.Inv, TAU = 6.2832, T = (k, n) => SW.t(k, n);
  const S = { npcs: [], cur: null, tab: 'buy', RANGE: 2.3 };
  const it = id => D.itemMap[id];

  function free(x, y) {
    for (let r = 0; r < 40; r++) {
      const n = r ? r * 8 : 1;
      for (let a = 0; a < n; a++) {
        const g = a / n * TAU, px = Math.floor(x + Math.cos(g) * r), py = Math.floor(y + Math.sin(g) * r);
        if (!W.solid(px, py) && !W.solid(px + 1, py) && !W.solid(px, py + 1) && !W.solid(px - 1, py)) return { x: px + .5, y: py + .5 };
      }
    }
    return { x, y };
  }
  S.free = free;
  D.npcs.forEach(n => { if (n.role === 'herb') return; const p = free(n.x, n.y); S.npcs.push({ id: n.id, role: n.role, amb: !!n.amb, q: !!n.q, night: !!n.night, gone: n.gone, kmin: n.kmin, rmin: n.rmin, x: p.x, y: p.y, robe: n.robe, hat: n.hat }); });

  // Karma wirkt auf Preise: guter Ruf = Rabatt, schlechter Ruf = Aufschlag; bei sehr schlechtem Ruf verweigern Kräuter- und Allgemeinhändler
  const KM = { revered: .8, honored: .9, neutral: 1, distrusted: 1.2, despised: 1.35 };
  S.mul = () => {
    const relation = S.cur && SW.Relations ? SW.Relations.get(S.cur.id) : 0;
    const personal = relation >= 60 ? .9 : relation >= 25 ? .95 : relation <= -60 ? 1.15 : relation <= -25 ? 1.08 : 1;
    return (KM[SW.Karma.rank()] || 1) * personal;
  };
  S.price = id => { const p = D.price(id); return p > 0 ? Math.max(1, Math.round(p * S.mul())) : 0; };
  S.refuses = role => (SW.Karma.rank() === 'despised' && (role === 'herb' || role === 'general' || role === 'armor')) || !!(S.cur && S.cur.role === role && SW.Relations && SW.Relations.get(S.cur.id) <= -70);
  S.list = role => {
    const stock = (D.stock[role] || []).slice();
    if (role === 'general') stock.push(...(D.stock.herb || []));
    return stock.concat((D.stockK[role] || []).filter(e => SW.Karma.v >= e.k).map(e => e.id));
  }; // Allgemeiner Händler führt auch Kräuter

  // ---------- Geschäftslogik (ohne Oberfläche, testbar) ----------
  S.buy = function (id, amount) {
    const list = S.cur ? S.list(S.cur.role) : [].concat(...Object.keys(D.stock).map(S.list));
    if (S.cur && S.refuses(S.cur.role)) return false;
    const p = S.price(id), have = I.bag[id] || 0, item = it(id);
    amount = Math.floor(Number(amount) || 1);
    const singlePurchase = !!(item && (item.type === 'weapon' || (S.cur && S.cur.role === 'armor' && item.type === 'armor')));
    if (singlePurchase && I.owned(id)) return false;
    amount = Math.min(amount, singlePurchase ? 1 : I.MAXSTACK - have, p > 0 ? Math.floor(I.coins / p) : 0);
    if (!it(id) || p <= 0 || list.indexOf(id) < 0 || amount < 1) return false;
    if (!I.spend(p * amount)) return false;
    return I.add(id, amount);
  };
  S.buyMax = id => S.buy(id, Math.min(I.MAXSTACK - (I.bag[id] || 0), Math.floor(I.coins / Math.max(1, S.price(id)))));
  S.sell = function (id, amount) {
    if (S.cur && S.refuses(S.cur.role)) return false;
    const v = D.sellPrice(id);
    amount = Math.min(Math.floor(Number(amount) || 1), I.bag[id] || 0);
    if (!v || amount < 1) return false; // nicht verkäuflich (Legendäres) oder nicht im Beutel; Ausgerüstetes bleibt sicher
    I.remove(id, amount); I.addCoins(v * amount); return true;
  };
  S.sellAll = id => S.sell(id, I.bag[id] || 0);
  const repairFactor = { common: 2, uncommon: 2, rare: 3, epic: 4 };
  S.repairTargets = function () {
    const out = [];
    D.slots.forEach(slot => {
      const id = I.eq[slot], max = id && I.DUR[it(id).rar] || 0, current = I.durOf(slot);
      if (max && current !== null && current < max) out.push({ id, slot, current, max, key: 'eq:' + slot });
    });
    Object.keys(I.dur).forEach(id => {
      const max = I.DUR[it(id).rar] || 0;
      (I.dur[id] || []).forEach((current, index) => {
        if (max && current < max) out.push({ id, index, current, max, key: 'bag:' + id + ':' + index });
      });
    });
    return out;
  };
  S.repairCost = target => {
    const missing = target.max - target.current, factor = repairFactor[it(target.id).rar] || 2;
    return { coins: Math.ceil(missing * factor * (D.priceFactor || 1)), iron: Math.max(1, Math.ceil(missing / 20)) };
  };
  S.canRepair = function (target) {
    if (!target) return false;
    const cost = S.repairCost(target);
    return I.coins >= cost.coins && (I.bag.iron || 0) >= cost.iron;
  };
  S.repair = function (target) {
    if (!target || !S.canRepair(target)) return false;
    const cost = S.repairCost(target);
    if (!I.spend(cost.coins)) return false;
    if (!I.remove('iron', cost.iron)) { I.addCoins(cost.coins); return false; }
    const ok = I.repair(target.id, target.index, target.slot);
    if (!ok) { I.addCoins(cost.coins); I.add('iron', cost.iron); return false; }
    return true;
  };
  S.upgradable = id => it(id) && (it(id).type === 'weapon' || it(id).type === 'armor') && I.owned(id);
  S.canUpgrade = function (id) {
    if (!S.upgradable(id)) return false;
    const l = I.lvl(id); if (l >= D.upMax) return false;
    const c = D.upCost(id, l); return I.coins >= c.coins && (I.bag.iron || 0) >= c.iron;
  };
  S.upgrade = function (id) {
    if (!S.canUpgrade(id)) return false;
    const l = I.lvl(id), c = D.upCost(id, l);
    I.spend(c.coins); I.remove('iron', c.iron); I.up[id] = l + 1; SW.Save.touch(); return true;
  };
  S.recipePrice = r => Math.round(r.coins * (D.priceFactor || 1));
  S.craftMax = function (r) {
    const coinMax = S.recipePrice(r) > 0 ? Math.floor(I.coins / S.recipePrice(r)) : I.MAXSTACK;
    const resourceMax = Object.keys(r.res).reduce((m, k) => r.res[k] > 0 ? Math.min(m, Math.floor((I.bag[k] || 0) / r.res[k])) : m, I.MAXSTACK);
    if (it(r.id) && it(r.id).type === 'weapon' && I.owned(r.id)) return 0;
    return Math.max(0, Math.min(coinMax, resourceMax, it(r.id) && it(r.id).type === 'weapon' ? 1 : I.MAXSTACK - (I.bag[r.id] || 0)));
  };
  S.canCraft = function (r, amount) { return S.craftMax(r) >= (amount || 1); };
  S.craft = function (r, amount) {
    amount = Math.floor(Number(amount) || 1);
    if (amount < 1 || !S.canCraft(r, amount)) return false;
    I.spend(S.recipePrice(r) * amount); for (const k in r.res) I.remove(k, r.res[k] * amount);
    return I.add(r.id, amount);
  };
  S.on = n => (!n.night || SW.Time.period() === 'night') && (n.kmin === undefined || SW.Karma.v >= n.kmin) && (n.rmin === undefined || !SW.Relations || SW.Relations.get(n.id) >= n.rmin) && !(n.gone && SW.Quests && SW.Quests.st[n.gone] === 'done'); // Nacht-NPCs nur nachts; gone = weg nach Quest
  S.near = function (p) {
    let best = null, bd = S.RANGE;
    S.npcs.forEach(n => { if (n.amb || !S.on(n)) return; const d = Math.hypot(n.x - p.x, n.y - p.y); if (d < bd) { bd = d; best = n; } });
    return best;
  };

  // ---------- Oberfläche ----------
  const H = SW.Menus.h, el = H.el, add = H.add, btn = H.btn;
  let root, body, tabsEl, titleEl, coinsEl, act;
  function ensure() {
    if (root) return;
    root = el('div'); root.id = 'shop';
    const head = el('div', 'shop-h');
    titleEl = el('h3'); coinsEl = el('span', 'chip');
    const close = btn(T('close'), '', () => S.close());
    add(head, titleEl, coinsEl, close);
    tabsEl = el('div', 'row shop-t'); body = el('div'); body.id = 'shop-body';
    add(root, head, tabsEl, body); document.body.appendChild(root);
  }
  const tabsFor = role => role === 'smith' ? ['upgrade', 'repair', 'craft'] : role === 'master' ? [] : ['buy', 'sell'];
  const costTxt = o => Object.keys(o).map(k => o[k] + ' ' + T('it_' + k)).join(', ');
  const itemIcon = id => {
    if (id.indexOf('seal_gem_') === 0) {
      const gem = el('span', 'shop-item-glyph', '◆');
      gem.style.color = ({ ruby: '#e64b58', emerald: '#55d68a', onyx: '#a5a9b5', sapphire: '#62b8f2', amethyst: '#c18aff' })[id.slice(9)] || '#e6d8ff';
      return gem;
    }
    const img = document.createElement('img');
    img.className = 'shop-item-icon'; img.src = 'assets/images/items/icons/' + id + '.png';
    img.alt = I.name(id); img.loading = 'lazy';
    img.onerror = () => {
      const d = it(id), fallback = el('span', 'shop-item-glyph', d && d.type === 'weapon' ? '⚔' : d && d.type === 'armor' ? '🛡' : '◆');
      img.replaceWith(fallback);
    };
    return img;
  };
  const nameChip = id => { const wrap = el('span', 'shop-item-name'); add(wrap, itemIcon(id), el('span', 'chip r_' + it(id).rar, I.name(id))); return wrap; };
  const info = id => el('span', 'dim shop-item-description', I.fxLines(it(id).fx).join(' · '));
  function itemRow(id) {
    const root = el('div', 'shop-item-row card'), meta = el('div', 'shop-item-meta'), actions = el('div', 'shop-item-actions');
    add(meta, nameChip(id)); add(root, meta, actions);
    return { root, meta, actions };
  }
  function quantityInput(max) {
    const input = el('input', 'shop-quantity');
    input.type = 'number'; input.inputMode = 'numeric'; input.min = '1';
    input.max = String(Math.max(1, max)); input.value = '1';
    input.setAttribute('aria-label', T('quantity') || 'Quantity');
    return input;
  }

  // Meister: gefundene Schriftrollen gegen Yin/Yang entziffern (Daten: SW.Data.scrolls)
  function masterBody() {
    const K = SW.Skills, list = SW.Data.scrolls.filter(s => K.scr[s.id]);
    const first = !K.taught; K.teach();
    if (first) add(body, el('div', 'card', T('master_teach')));
    add(body, el('div', 'dim', T('hi_master')));
    if (!list.length) add(body, el('div', 'dim', T('master_none')));
    list.forEach(s => {
      const r = el('div', 'row card'), done = K.scr[s.id] === 2;
      add(r, el('b', '', done ? T('sk_' + s.id) : T('scr_unread')));
      if (done) add(r, el('span', 'dim', T('st_active')));
      else {
        add(r, el('span', 'dim', [T('req_lvl', s.lvl), s.yin ? T('cost_yin', s.yin) : '', s.yang ? T('cost_yang', s.yang) : ''].filter(Boolean).join(' · ')));
        add(r, btn(T('decipher'), 'pri', () => { K.decipher(s.id); render(); }, !K.canDecipher(s.id)));
      }
      add(body, r);
      if (done) add(body, el('div', 'dim', T('skd_' + s.id)));
    });
  }
  function render() {
    if (!S.cur) return;
    const scrollTop = body ? body.scrollTop : 0;
    const role = S.cur.role, tabs = tabsFor(role);
    titleEl.textContent = T('npc_' + role); coinsEl.textContent = T('coins') + ': ' + I.coins;
    tabsEl.innerHTML = '';
    tabs.forEach(t => add(tabsEl, btn(T(t === 'buy' ? 'buy' : t === 'sell' ? 'sell' : t === 'upgrade' ? 'shop_upgrade' : t === 'repair' ? 'shop_repair' : 'shop_craft'), t === S.tab ? 'pri' : '', () => { S.tab = t; render(); })));
    body.innerHTML = '';
    if (role === 'master') { masterBody(); return; }
    if (S.refuses(role)) { add(body, el('div', 'no', T('refuse_' + role))); return; }
    add(body, el('div', 'dim', T('hi_' + role)));
    if (S.mul() !== 1 && S.tab === 'buy') add(body, el('div', S.mul() < 1 ? 'ok' : 'no', T('karma_price', (S.mul() < 1 ? '' : '+') + Math.round((S.mul() - 1) * 100) + '%')));
    if (S.tab === 'buy') {
      S.list(role).forEach(id => {
        const p = S.price(id), row = itemRow(id), r = row.meta, actions = row.actions;
        add(r, info(id));
        const oneOnly = it(id).type === 'weapon' || (role === 'armor' && it(id).type === 'armor');
        const owned = oneOnly ? I.owned(id) : I.bag[id] > 0;
        if (owned) add(r, el('span', 'dim', oneOnly ? T('owned') + ((I.bag[id] || 0) > 1 ? ' ' + I.bag[id] : '') : T('owned') + ' ' + I.bag[id]));
        const max = oneOnly && I.owned(id) ? 0 : Math.min(oneOnly ? 1 : I.MAXSTACK - (I.bag[id] || 0), Math.floor(I.coins / Math.max(1, p)));
        add(actions, btn(T('buy') + ' ' + p, 'pri', () => { S.buy(id, 1); render(); }, max < 1));
        if (!oneOnly) {
          const qty = quantityInput(max);
          add(actions, qty, btn('Buy X', 'pri', () => { S.buy(id, qty.value); render(); }, max < 1));
          add(actions, btn('Buy Max', '', () => { S.buyMax(id); render(); }, max < 1));
        }
        add(body, row.root);
      });
    } else if (S.tab === 'sell') {
      const ids = Object.keys(I.bag).filter(id => I.bag[id] > 0 && it(id));
      if (!ids.length) add(body, el('div', 'dim', T('nothing_sell')));
      ids.forEach(id => {
        const v = D.sellPrice(id), row = itemRow(id), r = row.meta, actions = row.actions;
        add(r, info(id), el('span', 'dim', '×' + I.bag[id]));
        if (v) {
          const qty = quantityInput(I.bag[id]);
          add(actions, btn(T('sell') + ' ' + v, '', () => { S.sell(id, 1); render(); }));
          add(actions, qty, btn('Sell X', '', () => { S.sell(id, qty.value); render(); }));
          add(actions, btn('Sell All', '', () => { S.sellAll(id); render(); }));
        } else add(actions, el('span', 'dim', T('cannot_sell')));
        add(body, row.root);
      });
    } else if (S.tab === 'repair') {
      const targets = S.repairTargets();
      if (!targets.length) add(body, el('div', 'dim', T('repair_none')));
      targets.forEach(target => {
        const c = S.repairCost(target), place = target.slot ? T('eqs_' + target.slot) : T('repair_bag');
        const row = itemRow(target.id), r = row.meta, actions = row.actions;
        add(r, el('span', 'dim', target.current + '/' + target.max), el('span', 'dim', place));
        add(r, el('span', 'dim shop-item-description', T('cost') + ': ' + c.coins + ' ' + T('coins') + ', ' + c.iron + ' ' + T('it_iron')));
        add(actions, btn(T('shop_repair'), 'pri', () => { S.repair(target); render(); }, !S.canRepair(target)));
        add(body, row.root);
      });
    } else if (S.tab === 'upgrade') {
      const ids = D.items.filter(d => S.upgradable(d.id)).map(d => d.id);
      if (!ids.length) add(body, el('div', 'dim', T('no_upgrade')));
      else add(body, el('div', 'dim', T('up_hint_w') + ' ' + T('up_hint_a')));
      ids.forEach(id => {
        const l = I.lvl(id), row = itemRow(id), r = row.meta, actions = row.actions;
        add(r, info(id));
        if (l >= D.upMax) add(actions, el('span', 'ok', T('max_lvl')));
        else { const c = D.upCost(id, l); add(r, el('span', 'dim shop-item-description', T('cost') + ': ' + c.coins + ' ' + T('coins') + ', ' + c.iron + ' ' + T('it_iron'))); add(actions, btn(T('upgrade'), 'pri', () => { S.upgrade(id); render(); }, !S.canUpgrade(id))); }
        add(body, row.root);
      });
    } else {
      D.recipes.forEach(rc => {
        const row = itemRow(rc.id), r = row.meta, actions = row.actions;
        add(r, info(rc.id));
        if (I.owned(rc.id)) add(r, el('span', 'dim', T('owned')));
        add(r, el('span', 'dim shop-item-description', T('cost') + ': ' + S.recipePrice(rc) + ' ' + T('coins') + (Object.keys(rc.res).length ? ', ' + costTxt(rc.res) : '')));
        const max = S.craftMax(rc), qty = quantityInput(max);
        add(actions, btn(T('craft'), 'pri', () => { S.craft(rc, 1); render(); }, max < 1));
        add(actions, qty, btn('Craft X', 'pri', () => { S.craft(rc, qty.value); render(); }, max < 1));
        add(actions, btn('Craft Max', '', () => { S.craft(rc, max); render(); }, max < 1));
        add(body, row.root);
      });
    }
    body.scrollTop = scrollTop;
  }
  S.open = function (npc, skipScene) {
    if (!npc || SW.paused || SW.Combat.active) return false;
    if (npc.q && SW.Quests) return SW.Quests.open(npc);
    const sc = !skipScene && SW.Dialog && SW.Dialog.find(npc); // Händler-/Schmied-Szene (einmalig), danach Shop
    if (sc) { SW.Dialog.play(sc, npc, () => S.open(npc, true)); return true; }
    ensure(); S.cur = npc; S.tab = tabsFor(npc.role)[0];
    SW.paused = true; SW.Input.reset(); root.classList.add('open'); if (act) act.style.display = 'none';
    render(); return true;
  };
  S.openMaster = function (npc) {
    if (!npc || npc.role !== 'master' || SW.paused || SW.Combat.active) return false;
    ensure(); S.cur = npc; S.tab = '';
    SW.paused = true; SW.Input.reset(); root.classList.add('open'); if (act) act.style.display = 'none';
    render(); return true;
  };
  S.close = function () {
    if (!S.cur) return;
    S.cur = null; if (root) root.classList.remove('open');
    SW.paused = false; SW.Input.reset(); SW.Save.touch();
  };
  // Interaktionsknopf: nur sichtbar, wenn ein NPC nah ist
  S.update = function (p) {
    if (!act) {
      act = el('button', '', T('talk')); act.id = 'act-btn'; act.style.display = 'none';
      act.addEventListener('click', () => {
        // Das offene Endportal und der Siegelaltar haben Vorrang vor allen anderen Zielen.
        const portal = SW.Seals && SW.Seals.nearPortal(SW.Player); if (portal) { SW.Seals.interactPortal(); return; }
        const altar = SW.Seals && SW.Seals.nearAltar(SW.Player); if (altar) { SW.Seals.interactAltar(); return; }
        const n = S.near(SW.Player); if (n) { S.open(n); return; }
        const glyph = SW.Inscriptions && SW.Inscriptions.near(SW.Player); if (glyph) { SW.Inscriptions.read(glyph); return; }
        const gate = SW.Inscriptions && SW.Inscriptions.nearGate(SW.Player); if (gate) { SW.Inscriptions.interactGate(); return; }
        const sh = SW.Shrines && SW.Shrines.near(SW.Player); if (sh) { SW.Shrines.interact(sh); return; }
        const node = SW.Gather && SW.Gather.near(SW.Player);
        if (node) {
          const result = SW.Gather.isChop(node) ? SW.Gather.chop(node) : SW.Gather.harvest(node);
          if (result && SW.UI) SW.UI.banner(result.noWeapon ? T('need_weapon') : result.full ? T('gather_full') : result.rewards ? Object.keys(result.rewards).map(k => '+' + result.rewards[k] + ' ' + T('it_' + k)).join(' · ') : T('chop') + ' ' + result.hits + '/' + result.max);
        }
      });
      document.body.appendChild(act);
    }
    const busy = SW.paused || SW.Combat.active || (SW.Trials && SW.Trials.active);
    const got = (busy || !SW.Gather) ? null : SW.Gather.pick(p);
    if (got && SW.UI) SW.UI.banner(Object.keys(got.rewards).map(k => '+' + got.rewards[k] + ' ' + T(k === 'coins' ? 'coins' : 'it_' + k)).join(' · '));
    const portal = (busy || !SW.Seals) ? null : SW.Seals.nearPortal(p);
    const altar = (busy || portal || !SW.Seals) ? null : SW.Seals.nearAltar(p);
    const n = (busy || portal || altar) ? null : S.near(p);
    const glyph = (busy || portal || altar || n || !SW.Inscriptions) ? null : SW.Inscriptions.near(p);
    const gate = (busy || portal || altar || n || glyph || !SW.Inscriptions) ? null : SW.Inscriptions.nearGate(p);
    const sh = (busy || portal || altar || n || glyph || gate || !SW.Shrines) ? null : SW.Shrines.near(p);
    const activated = !!(sh && SW.Shrines.isOn(sh.id));
    const canEnter = !!(activated && SW.Trials && SW.Trials.can(sh.id));
    const node = (busy || portal || altar || n || glyph || gate || sh || !SW.Gather) ? null : SW.Gather.near(p);
    const want = (portal || altar || n || glyph || gate || sh || node) ? 'block' : 'none';
    const lbl = portal ? T('enter_final_portal') : altar ? T('open_seal_altar') : n ? T('talk') : glyph ? T('read_glyph') : gate ? T('open_gate') : sh ? (activated ? (canEnter ? T('tr_enter') : T('tr_done')) : T('pray')) : node ? T(SW.Gather.isChop(node) ? 'chop' : 'gather') : '';
    act.disabled = !!(sh && activated && !canEnter);
    if (act.style.display !== want) act.style.display = want;
    if (act.textContent !== lbl) act.textContent = lbl;
  };
  return S;
})();

Object.assign(SW.TEXT.en || (SW.TEXT.en = {}), { gather_full: 'Inventory full — make room first.' });
