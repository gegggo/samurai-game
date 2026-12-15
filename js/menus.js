'use strict';
// Menüseiten (Phase 3): Character, Skills, Skilltree, Karma & Yin-Yang. Aufruf aus ui.js: SW.Menus[tab](panel).
SW.Menus = (function () {
  const M = {}, T = (k, n) => SW.t(k, n);
  let br = 'sm', sel = null, mapScale = 1, mapX = 0, mapY = 0;
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) { if (txt instanceof Node) e.appendChild(txt); else e.textContent = txt; } return e; };
  const add = (p, ...c) => { c.forEach(x => { if (x) p.appendChild(x); }); return p; };
  const refresh = () => SW.UI.refresh();
  const bar = (r, col) => { const b = el('div', 'bar'), i = el('i'); i.style.width = Math.max(0, Math.min(100, r * 100)) + '%'; i.style.background = col; return add(b, i); };
  const btn = (txt, cls, fn, off) => { const b = el('button', 'btn ' + (cls || ''), txt); b.disabled = !!off; b.onclick = fn; return b; };
  // Skillbaum-Symbole: eigene gezeichnete Vektorzeichen statt Emoji-Glyphen.
  const GLYPH_PATHS = {
    sm: 'M12 2l2.6 2.6v8.8L12 16l-2.6-2.6V4.6zM7 11.5h10M12 16v6',
    sw: 'M16 3a9 9 0 010 18 11.5 11.5 0 000-18zM7 6l1.6 3M5 10l3 1',
    df: 'M12 2l8 3v6.5c0 5-3.6 8.4-8 10.5-4.4-2.1-8-5.5-8-10.5V5zM12 8v9',
    km: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 3a4.5 4.5 0 000 9 4.5 4.5 0 010 9',
    act: 'M13 2L5 13h5l-1 9 8-11h-5z',
    spec: 'M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z'
  };
  const NS = 'http://www.w3.org/2000/svg';
  function glyphIcon(key) {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('class', 'skill-glyph-icon');
    svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor'); svg.setAttribute('stroke-width', '2.1');
    svg.setAttribute('stroke-linejoin', 'round'); svg.setAttribute('stroke-linecap', 'round');
    const p = document.createElementNS(NS, 'path'); p.setAttribute('d', GLYPH_PATHS[key] || GLYPH_PATHS.spec);
    svg.appendChild(p); return svg;
  }
  const glyphSpan = key => add(el('span', 'skill-glyph'), glyphIcon(key));
  const reqRows = list => { const w = el('div', 'reqs'); list.forEach(r => add(w, el('div', r.ok ? 'ok' : 'no', (r.ok ? '✓ ' : '✗ ') + r.text))); return w; };
  const page = (p, title) => { const root = el('div', 'pn'); add(root, el('h3', '', title)); p.appendChild(root); return root; };

  M.character = function (p) {
    const C = SW.Char, b = C.base(), cs = C.combat(), root = page(p, T('tab_character'));
    add(root, add(el('div', 'row'), el('b', '', T('lvl') + ' ' + C.level),
      bar(C.level >= C.MAX ? 1 : C.xp / C.need(C.level), '#c8a24a'),
      el('span', 'chip', C.level >= C.MAX ? 'MAX' : C.xp + ' / ' + C.need(C.level) + ' XP')));
    add(root, add(el('div', 'row'), el('span', 'chip', T('sp') + ': ' + C.sp), el('span', 'chip', T('ap') + ': ' + C.ap)));
    const rows = [
      ['hp', T('st_hp'), Math.round(cs.hp)], ['ki', T('st_ki'), Math.round(cs.ki)], ['atk', T('st_atk'), '×' + cs.atk.toFixed(2)],
      ['def', T('st_def'), cs.def.toFixed(1)], ['end', T('st_end'), Math.round(b.end)], ['crit', T('st_crit'), (cs.crit * 100).toFixed(1) + '%']
    ];
    rows.forEach(r => {
      const row = el('div', 'row stat');
      add(row, el('span', 'lbl', r[1]), el('b', 'val', String(r[2])));
      add(row, btn('+', 'pri sq', () => { C.spend(r[0]); refresh(); }, C.ap < 1 || (r[0] === 'crit' && b.crit >= 40)));
      add(root, row);
    });
  };

  M.skills = function (p) {
    { const w = el('div', 'sk-wrap'); p.appendChild(w); p = w; } // Abschnitte untereinander statt nebeneinander
    const S = SW.Skills, D = SW.Data, root = page(p, T('tab_skills'));
    const kiOf = id => Math.ceil(((D.moves[S.moveOf(id)] || {}).ki || 0) * SW.Char.combat().kiCostMul);
    const nm = id => { const n = S.node(id); return n ? n.name : T('sk_' + id); }, ds = id => { const n = S.node(id); return n ? n.desc : T('skd_' + id); };
    const kiTxt = id => kiOf(id) > 0 ? T('ki_cost', kiOf(id)) : '';
    const showInfo = (id, kind) => {
      const old = document.querySelector('.skill-info-backdrop');
      if (old) old.remove();
      const layer = el('div', 'skill-info-backdrop'), box = el('div', 'skill-info-popup'), head = el('div', 'skill-info-head');
      const close = btn('✕', 'skill-info-close', () => layer.remove());
      close.setAttribute('aria-label', T('close'));
      add(head, el('h3', '', nm(id)), close);
      add(box, head, el('div', 'chip', kind + (kiTxt(id) ? ' · ' + kiTxt(id) : '')), el('p', 'skill-info-desc', ds(id)));
      const equipped = [0, 1].filter(i => S.slots[i] === id).map(i => T('auto_slot', i + 1));
      if (equipped.length) add(box, el('div', 'dim', equipped.join(' · ')));
      add(layer, box);
      layer.setAttribute('role', 'presentation');
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      box.setAttribute('aria-label', nm(id));
      layer.addEventListener('click', e => { if (e.target === layer) layer.remove(); });
      document.body.appendChild(layer);
      close.focus();
    };
    const infoButton = (id, kind) => {
      const b = btn('', 'sk-info-trigger', () => showInfo(id, kind));
      add(b, el('span', '', nm(id)), el('span', 'sk-info-icon', 'ⓘ'));
      return b;
    };
    const bars = el('div', 'sk-slots'); // zwei automatisch ausloesende Kampfskills
    [0, 1].forEach(i => {
      const id = S.slots[i], box = el('button', 'btn slotbar' + (id ? ' pri' : ''), T('auto_slot', i + 1) + ': ' + (id ? nm(id) + (kiTxt(id) ? ' · ' + kiTxt(id) : '') : T('slot_empty')));
      box.onclick = () => { S.unequip(i); refresh(); };
      add(bars, box);
    });
    add(root, el('div', 'dim', T('auto_skills_hint')));
    add(root, bars);
    const acts = S.nodes.filter(n => n.type === 'active' && S.learned[n.id]).map(n => n.id).concat(D.secrets.filter(s => S.sec[s.id] === 2).map(s => s.id), D.scrolls.filter(s => S.scr[s.id] === 2).map(s => s.id));
    if (!acts.length) add(root, el('div', 'dim', T('no_active')));
    const grid = el('div', 'sk-grid');
    acts.forEach(id => {
      const t = el('div', 'sk-tile' + (S.slots[0] === id || S.slots[1] === id ? ' eq' : '')), bs = el('div', 'sk-btns');
      [0, 1].forEach(i => add(bs, btn(T('auto_slot', i + 1), S.slots[i] === id ? 'pri' : '', () => { S.equip(id, i); refresh(); })));
      add(t, infoButton(id, T('active')), kiTxt(id) ? el('span', 'chip', kiTxt(id)) : null, bs);
      add(grid, t);
    });
    if (acts.length) add(root, grid);
    const sec = S.secrets();
    if (sec.length) {
      add(root, el('h3', '', T('secret')));
      sec.forEach(s => {
        const st = S.sec[s.id], line = el('div', 'row card');
        add(line, infoButton(s.id, T('secret')), el('span', 'chip', st === 2 ? T('st_active') : S.secReady(s.id) ? T('st_ready') : T('st_locked')));
        if (st === 1) add(line, btn(T('activate'), 'pri', () => { S.activate(s.id); refresh(); }, !S.secReady(s.id)));
        add(root, line);
        if (st === 1) add(root, reqRows(S.secReqs(s.id)));
      });
    }
    add(root, el('h3', '', T('passive')));
    const ps = S.nodes.filter(n => n.type === 'passive' && S.learned[n.id]);
    if (!ps.length) add(root, el('div', 'dim', T('no_passive')));
    const pg = el('div', 'sk-grid');
    ps.forEach(n => {
      const tile = el('div', 'sk-tile');
      add(tile, infoButton(n.id, T('passive')));
      add(pg, tile);
    });
    if (ps.length) add(root, pg);
  };
  let tapId = '', tapT = 0;
  // 1x Tippen: Popup, 2x Tippen (<350 ms): kaufen
  function tapNode(n) {
    const S = SW.Skills, now = Date.now(), dbl = tapId === n.id && now - tapT < 350;
    tapId = n.id; tapT = now; sel = n.id;
    if (dbl) { if (n.type === 'special') S.unlockSpecial(n.id); else S.learn(n.id); }
    refresh();
  }
  M.skilltree = function (p) {
    { const w = el('div', 'sk-wrap'); p.appendChild(w); p = w; } // #menu-panel ist eine Flex-Zeile: Abschnitte liegen hier untereinander
    M.karma(p, true); // Karma & Yin-Yang kompakt über dem Baum
    const S = SW.Skills, E = SW.Essence, root = page(p, T('tab_skilltree'));
    if (!S.taught) { add(root, el('div', 'card', T('st_need_master'))); M.character(p); return; }
    const head = el('div', 'row');
    add(head, el('span', 'chip', T('sp') + ': ' + SW.Char.sp), el('span', 'chip ess', T('ess') + ' ' + E.n));
    add(root, head);
    const brs = el('div', 'row skill-branches');
    SW.Data.branches.forEach(b => add(brs, btn(T('br_' + b), b === br ? 'pri' : '', () => { br = b; sel = null; refresh(); })));
    add(root, brs);
    const viewport = el('div', 'skill-viewport'), canvas = el('div', 'skill-canvas');
    canvas.style.transform = `translate(${mapX}px,${mapY}px) scale(${mapScale})`;
    const branchNodes = S.nodes.filter(n => n.br === br), specials = S.specials.filter(n => n.br === br);
    const selected = [...branchNodes, ...specials].find(n => n.id === sel);
    if (!selected) sel = null;
    const tree = el('div', 'skill-branch-tree');
    add(tree, el('h4','',T('br_'+br)));
    const lines = [];
    for (let line=1; line<=6; line++) {
      const row=el('div','skill-line');
      const nodes=branchNodes.filter(n=>n.type==='passive' && n.line===line).sort((a,b)=>a.rank-b.rank);
      nodes.forEach(n=>{
        const state=S.learned[n.id]?'done':S.can(n.id)?'av':'';
        const b=btn('','skill-node '+state+(sel===n.id?' sel':''),()=>tapNode(n));
        add(b,glyphSpan(n.br),el('span','skill-node-copy',el('span','skill-node-name',(S.learned[n.id]?'✓ ':'')+n.name),el('small','skill-node-meta',(n.type==='passive'?'Passiv · Rang ':'Aktiv · ')+(n.rank||''))));
        b.title=n.desc; b.dataset.search=(n.name+' '+n.desc).toLowerCase(); b.dataset.type=n.type; add(row,b);
      });
      if(nodes.length) { lines.push(row); add(tree,row); }
    }
    const actives=branchNodes.filter(n=>n.type==='active');
    const activeRow=el('div','skill-line skill-active-line');
    actives.forEach(n=>{
      const state=S.learned[n.id]?'done':S.can(n.id)?'av':'';
      const b=btn('','skill-node active-node '+state+(sel===n.id?' sel':''),()=>tapNode(n));
      add(b,glyphSpan('act'),el('span','skill-node-copy',el('span','skill-node-name',(S.learned[n.id]?'✓ ':'')+n.name),el('small','skill-node-meta','Aktive Technik')));
      b.title=n.desc; b.dataset.search=(n.name+' '+n.desc).toLowerCase(); b.dataset.type=n.type; add(activeRow,b);
    });
    add(tree,el('h4','','Aktive Techniken')); add(tree,activeRow);
    if (specials.length) {
      add(tree,el('h4','','Spezialfähigkeiten'));
      const sr=el('div','skill-line skill-special-line');
      specials.forEach(n=>{
        const state=S.specialLearned[n.id]?'done':S.canSpecial(n.id)?'av':'';
        const b=btn('','skill-node special-node '+state+(sel===n.id?' sel':''),()=>tapNode(n));
        add(b,glyphSpan('spec'),el('span','skill-node-copy',el('span','skill-node-name',(S.specialLearned[n.id]?'✓ ':'')+n.name),el('small','skill-node-meta','Spezialfähigkeit')));
        b.title=n.desc; b.dataset.search=(n.name+' '+n.desc).toLowerCase(); b.dataset.type='special'; add(sr,b);
      });
      add(tree,sr);
    }
    add(canvas,tree); add(viewport,canvas); add(root,viewport);
    const detail=el('div','skill-detail skill-pop');
    const n=[...branchNodes,...specials].find(x=>x.id===sel);
    if(n) {
      add(detail,btn('✕','skill-pop-x',()=>{sel=null;refresh();}),el('h3','',n.name),el('div','dim',n.desc));
      if(n.type==='special') {
        const req=S.specialReqs(n.id);
        add(detail,el('span','chip','Spezialfähigkeit · '+(S.specialLearned[n.id]?'Freigeschaltet':'Gesperrt')));
        add(detail,el('div','dim','Freischaltung ist vorbereitet; der eigentliche Spezialeffekt wird später integriert.'));
        if(S.specialLearned[n.id]) add(detail,el('div','ok','✓ Freigeschaltet'));
        else add(detail,reqRows(req),el('div','dim','Doppelklick: freischalten'));
      } else {
        add(detail,el('div','chip',n.type==='active'?'Aktive Technik':'Passive Fähigkeit'));
        if(n.type==='active') add(detail,el('div','dim','Grundgerüst: nutzt vorerst eine vorhandene Kampfaktion; individuelle Technik-Effekte folgen später.'));
        if(S.learned[n.id]) add(detail,el('div','ok','✓ '+T('learned')));
        else add(detail,reqRows(S.reqs(n.id)),el('div','chip',n.cost.sp+' SP / '+n.cost.ess+' Essence'),el('div','dim','Doppelklick: '+T('learn')));
      }
    }
    if(n) add(root,detail);
    add(root,btn(T('reset')+' ('+S.resetText()+')','',()=>{if(confirm(T('reset_ask'))){S.reset();refresh();}},!S.spent||!SW.Essence.has(S.resetCost())));

    // iPhone: ein Finger verschiebt, zwei Finger zoomen. Keine Abhängigkeit von Zusatzbibliotheken.
    const pts=new Map(); let start=null, pinch=0;
    const clampMap = () => { // Limit: Baum darf nie aus dem Fenster geschoben werden
      const vw = viewport.clientWidth, vh = viewport.clientHeight, cw = canvas.offsetWidth * mapScale, ch = canvas.offsetHeight * mapScale;
      mapX = Math.min(0, Math.max(Math.min(0, vw - cw), mapX)); mapY = Math.min(0, Math.max(Math.min(0, vh - ch), mapY));
    };
    requestAnimationFrame(() => { clampMap(); canvas.style.transform = `translate(${mapX}px,${mapY}px) scale(${mapScale})`; });
    const moveMap = () => {
      if(pts.size===1&&start){const a=[...pts.values()][0];mapX=start.ox+a.x-start.x;mapY=start.oy+a.y-start.y;}
      else if(pts.size===2){const a=[...pts.values()],d=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);if(pinch>0)mapScale=Math.max(.65,Math.min(1.8,mapScale*d/pinch));pinch=d;}
      clampMap(); canvas.style.transform=`translate(${mapX}px,${mapY}px) scale(${mapScale})`;
    };
    // Touch separat behandeln, damit das Verschieben keine Node-Taps verschluckt.
    viewport.addEventListener('touchstart',e=>{
      pts.clear();Array.from(e.touches).forEach((t,i)=>pts.set(i,{x:t.clientX,y:t.clientY}));
      if(pts.size===1){const a=[...pts.values()][0];start={x:a.x,y:a.y,ox:mapX,oy:mapY};}
      if(pts.size===2){const a=[...pts.values()];pinch=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);start=null;}
    },{passive:false});
    viewport.addEventListener('touchmove',e=>{
      e.preventDefault();pts.clear();Array.from(e.touches).forEach((t,i)=>pts.set(i,{x:t.clientX,y:t.clientY}));moveMap();
    },{passive:false});
    const touchEnd=e=>{pts.clear();Array.from(e.touches).forEach((t,i)=>pts.set(i,{x:t.clientX,y:t.clientY}));pinch=0;start=null;if(pts.size===1){const a=[...pts.values()][0];start={x:a.x,y:a.y,ox:mapX,oy:mapY};}};
    viewport.addEventListener('touchend',touchEnd);viewport.addEventListener('touchcancel',touchEnd);
    viewport.onpointerdown=e=>{if(e.pointerType==='touch')return;pts.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pts.size===1)start={x:e.clientX,y:e.clientY,ox:mapX,oy:mapY};};
    viewport.onpointermove=e=>{if(e.pointerType==='touch'||!pts.has(e.pointerId))return;pts.set(e.pointerId,{x:e.clientX,y:e.clientY});moveMap();};
    const end=e=>{if(e.pointerType==='touch')return;pts.delete(e.pointerId);if(!pts.size)start=null;};
    viewport.onpointerup=end;viewport.onpointercancel=end;
    M.character(p); // Charakterwerte unter dem Baum
  };

  M.journal = function (p) { // Tagebuch: Szenen nach NPC gruppiert, Suche, Quest-Szenen (id:accept/done) mit Questname
    const root = page(p, T('tab_journal')), D = SW.Dialog.journal(), list = el('div'), q = el('input', 'jsearch');
    q.type = 'search'; q.placeholder = T('journal_search');
    const roleOf = (e, qid) => { const g = qid && SW.Quests.get(qid), n = g && (SW.Data.npcs || []).find(x => x.id === g.giver); return (n && n.role) || e.role || ''; };
    const entries = D.map(e => { const m = /^(.+):(accept|done)$/.exec(e.id), qid = m && SW.Quests.get(m[1]) ? m[1] : null,
      title = qid ? T('qn_' + qid) + ' – ' + T('journal_' + m[2]) : (e.lines[0] ? e.lines[0].text.slice(0, 40) : e.id);
      return { e, title, role: roleOf(e, qid), hay: (title + ' ' + e.lines.map(l => l.text).join(' ')).toLowerCase() }; });
    const draw = () => {
      list.innerHTML = ''; const f = q.value.trim().toLowerCase(), g = {}; let n = 0;
      entries.filter(x => !f || x.hay.includes(f)).forEach(x => { (g[x.role] = g[x.role] || []).push(x); n++; });
      if (!n) { add(list, el('div', 'dim', T(entries.length ? 'journal_none' : 'journal_empty'))); return; }
      add(list, el('div', 'dim', T('journal_count', n)));
      Object.keys(g).sort().forEach(r => {
        add(list, el('h4', '', r ? T('npc_' + r) : T('journal_other')));
        g[r].forEach(x => { const d = el('details'); add(d, el('summary', '', x.title));
          x.e.lines.forEach(l => add(d, el('div', l.me ? 'dim' : '', l.name + ': ' + l.text + (l.ch.length ? ' [' + l.ch.join(' / ') + ']' : '')))); add(list, d); });
      });
    };
    q.oninput = draw; add(root, q, list); draw();
  };

  M.karma = function (p, compact) {
    const K = SW.Karma, Y = SW.YinYang, root = page(p, T('tab_karma'));
    if (compact) root.classList.add('pn-compact'); // im Skilltree kleiner, damit der Baum im Blick bleibt
    add(root, add(el('div', 'row'), el('b', '', 'Karma'), bar((K.v + 100) / 200, K.v >= 0 ? '#6fbf73' : '#c8553c'),
      el('span', 'chip', Math.round(K.v) + ' · ' + T('kr_' + K.rank()))));
    add(root, el('div', 'dim', T('kr_hint')));
    add(root, add(el('div', 'row'), el('b', 'lbl', 'Yin'), bar(Y.yin / 100, '#6aa7e0'), el('span', 'chip', String(Math.round(Y.yin)))));
    add(root, add(el('div', 'row'), el('b', 'lbl', 'Yang'), bar(Y.yang / 100, '#e0703a'), el('span', 'chip', String(Math.round(Y.yang)))));
    add(root, el('div', 'dim', T('yy_hint')));
    const relations = (SW.Data.npcs || []).filter(n => SW.Relations.get(n.id) !== 0)
      .sort((x, y) => Math.abs(SW.Relations.get(y.id)) - Math.abs(SW.Relations.get(x.id))).slice(0, 8);
    if (relations.length) {
      add(root, el('h4', '', T('relations_title')));
      relations.forEach(n => {
        const value = SW.Relations.get(n.id);
        add(root, add(el('div', 'row'),
          el('span', 'lbl', T('npc_' + n.role)),
          bar((value + 100) / 200, value >= 0 ? '#6fbf73' : '#c8553c'),
          el('span', 'chip', T('rel_' + SW.Relations.rank(n.id)) + ' · ' + Math.round(value))));
      });
    }
  };

  // Export/Import-Bereich (Einstellungen + Startbildschirm). done(): nach Abbruch zur Ausgangsansicht zurück.
  function backupBox(done) {
    const S = SW.Save, box = el('div', 'card'), msg = el('div', 'dim'), inp = document.createElement('input');
    inp.type = 'file'; inp.accept = '.json,application/json,text/plain'; inp.style.display = 'none';
    const lastD = () => { const t = S.lastExport(); return t ? new Date(t).toLocaleDateString(SW.lang === 'de' ? 'de-DE' : 'en-GB') : T('bk_never'); };
    const say = (k, cls) => { msg.className = cls || 'dim'; msg.textContent = T(k); };
    const dl = (text, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); S.markExported(); say('bk_dl', 'ok'); };
    const doExport = () => {
      const text = S.exportText(); if (!text) return say('bk_none', 'no');
      const name = S.exportName();
      try {
        const f = new File([text], name, { type: 'application/json' });
        if (navigator.canShare && navigator.canShare({ files: [f] })) {
          navigator.share({ files: [f], title: 'Samurai Wanderer' }).then(() => { S.markExported(); say('bk_shared', 'ok'); }, e => { if (e && e.name === 'AbortError') say('bk_cancel'); else dl(text, name); });
          return;
        }
      } catch (e) { /* kein Teilen möglich */ }
      dl(text, name);
    };
    inp.onchange = () => {
      const f = inp.files && inp.files[0]; inp.value = ''; if (!f) return;
      if (f.size > 5e6) return say('bk_bad', 'no');
      const rd = new FileReader();
      rd.onerror = () => say('bk_bad', 'no');
      rd.onload = () => {
        const text = String(rd.result), r = S.inspect(text);
        if (!r.ok) return say(r.err === 'sum' ? 'bk_sum' : r.err === 'new' ? 'bk_new' : 'bk_bad', 'no');
        const i = r.info, d = new Date(i.ts), t = i.ts ? d.toLocaleDateString(SW.lang === 'de' ? 'de-DE' : 'en-GB') : '–';
        box.innerHTML = '';
        add(box, el('div', '', T('bk_ask').replace('{a}', t).replace('{b}', Math.floor(i.pt / 3600) + ':' + String(Math.floor(i.pt % 3600 / 60)).padStart(2, '0') + ' h').replace('{c}', i.lvl)),
          add(el('div', 'row'), btn(T('ok'), 'on', () => { if (!S.applyImport(text)) { build(); say('bk_fail', 'no'); } }), btn(T('set_wipe_no'), '', () => { build(); if (done) done(); })));
      };
      rd.readAsText(f);
    };
    function build() {
      box.innerHTML = '';
      add(box, el('b', '', T('bk_title')), el('div', 'dim', T('bk_hint') + ' ' + T('bk_last') + ': ' + lastD()), add(el('div', 'row'), btn(T('bk_export'), 'pri', doExport), btn(T('bk_import'), '', () => inp.click())), msg, inp);
      if (S.backupDue()) say('bk_due', 'no');
      const ST = SW.Store, pv = el('div', 'dim'); add(box, pv); // Phase 19: Speicherschutz-Hinweis
      const showPv = () => { pv.textContent = T('pv_' + ST.state) + (ST.ios && !ST.standalone ? ' ' + T('pv_ios') : ''); };
      showPv(); ST.refresh().then(showPv);
    }
    build(); return box;
  }

  M.settings = function (p) {
    const root = page(p, T('tab_settings')), row = el('div', 'row');
    add(root, el('b', '', T('set_lang')));
    ['en', 'de'].forEach(l => add(row, btn(T('lang_' + l), SW.lang === l ? 'on' : '', () => { SW.setLang(l); SW.UI.relabel(); refresh(); })));
    add(root, row);
    add(root, el('b', '', T('visual_title')));
    const vrow = el('div', 'row');
    ['pixel', 'lite', '3d'].forEach(m => {
      const b = btn(T('visual_' + m), SW.Visual.mode === m ? 'on' : '', () => {
        if (m === SW.Visual.mode || SW.Visual.isSwitching()) return; // schon aktiv oder Wechsel laeuft
        // 0.98.0: Stilwechsel laeuft ueber den Ladebildschirm (min. 4,5 s, wartet auf 3D).
        if (SW.Loader && SW.Loader.switchTo) SW.Loader.switchTo(m, refresh);
        else {
          const prev = SW.Visual.mode;
          if (!SW.Visual.beginSwitch(m)) return;
          SW.Visual.set(m, { force: true }); refresh();
          if (m === '3d' && SW.View3D) SW.View3D.ensure().then(() => SW.Visual.endSwitch(true)).catch(() => { // WebGL fehlt oder Datei laedt nicht: zurueck
            if (SW.Visual.mode === '3d') SW.Visual.set(prev, { force: true });
            if (SW.UI && SW.UI.banner) SW.UI.banner(T('visual_3d_fail'));
            SW.Visual.endSwitch(false, '3d'); refresh();
          });
          else SW.Visual.endSwitch(true);
        }
      });
      b.dataset.visual = m; b.setAttribute('aria-pressed', SW.Visual.mode === m ? 'true' : 'false');
      add(vrow, b);
    });
    add(root, vrow, el('small', '', T('visual_hint')));
    // Sichtweite der 3D-Welt: kleine Stufen bis zur ganzen Karte.
    // 0.99.0: nur im 3D-Stil sichtbar (Punkt 11) - Pixel und Lite zeigen die Einstellung nicht.
    // Der gespeicherte Wert bleibt unberuehrt und gilt beim naechsten 3D-Start weiter.
    if (SW.Visual.mode === '3d') {
    const dcur = (SW.World3D && SW.World3D.dist) ? SW.World3D.dist() : (() => { try { const s = localStorage.getItem('sw_3d_dist'); return s === 'map' ? 'map' : (+s || 3); } catch (e) { return 3; } })();
    add(root, el('b', '', T('dist_title')));
    const drow = el('div', 'row');
    [[3, '7×7'], [4, '9×9'], [5, '11×11'], [6, '13×13'], [8, '17×17'], [10, '21×21'], [12, '25×25'], ['map', T('dist_map')]].forEach(p => add(drow, btn(p[1], dcur === p[0] ? 'on' : '', () => {
      if (SW.World3D && SW.World3D.setDist) SW.World3D.setDist(p[0]);
      else { try { localStorage.setItem('sw_3d_dist', String(p[0])); } catch (e) { /* egal */ } }
      refresh();
    })));
    add(root, drow, el('small', '', T('dist_hint')));
    // Kamera: dritte oder erste Person. Die Wahl bleibt lokal gespeichert und gilt beim naechsten 3D-Start.
    const ccur = (SW.World3D && SW.World3D.camMode) ? SW.World3D.camMode() : (() => { try { return localStorage.getItem('sw_3d_cam') === 'first' ? 'first' : 'third'; } catch (e) { return 'third'; } })();
    add(root, el('b', '', T('cam_title')));
    const crow = el('div', 'row');
    [['third', 'cam_third'], ['first', 'cam_first']].forEach(c => add(crow, btn(T(c[1]), ccur === c[0] ? 'on' : '', () => {
      if (SW.World3D && SW.World3D.setCamMode) SW.World3D.setCamMode(c[0]);
      else { try { localStorage.setItem('sw_3d_cam', c[0]); } catch (e) { /* egal */ } }
      refresh();
    })));
    add(root, crow, el('small', '', T('cam_hint')));
    }
    add(root, el('b', '', T('set_save')));
    const box = el('div', 'row'), ask = () => {
      box.innerHTML = '';
      add(box, el('span', '', T('set_wipe_ask')), btn(T('set_wipe_yes'), 'on', () => SW.Save.clear()), btn(T('set_wipe_no'), '', () => { box.innerHTML = ''; add(box, first); }));
    }, first = btn(T('set_wipe'), '', ask);
    add(box, first); add(root, box);
    add(root, backupBox());
    // Lauf-Protokoll (0.71.6): Zahlen fürs Balancing, ohne Wertung.
    const li = SW.Save.info ? SW.Save.info() : { pt: 0, deaths: 0, wins: 0, coins: 0 };
    const hh = Math.floor(li.pt / 3600), mm = String(Math.floor(li.pt % 3600 / 60)).padStart(2, '0');
    add(root, el('b', '', T('log_title')));
    add(root, el('div', 'dim', T('log_pt') + ': ' + hh + ':' + mm + ' h · ' + T('log_wins') + ': ' + li.wins + ' · ' + T('log_deaths') + ': ' + li.deaths + ' · ' + T('log_coins') + ': ' + li.coins));
    add(root, el('small', '', T('log_hint')));
  };

  M.h = { el, add, btn, page, refresh, backupBox };
  return M;
})();

Object.assign(SW.TEXT.en, {
  pv_yes: 'Storage protected: the browser keeps your save.', pv_no: 'Storage not protected: the browser may delete it. Add the game to your Home Screen and export regularly.', pv_unknown: 'Storage protection unknown. Export regularly.',
  pv_ios: 'Note: the Home Screen app has its own storage. Export in Safari first, then import in the app.',
  back: 'Back', bk_title: 'Backup', bk_hint: 'Export saves your progress as a file (Share menu → Save to Files). Do this regularly: the browser can delete local data.', bk_last: 'Last export', bk_never: 'never',
  bk_export: 'Export save', bk_import: 'Import save', bk_due: 'Time for a backup: please export your save.', bk_none: 'No valid save to export.',
  bk_shared: 'Save exported.', bk_dl: 'Save file downloaded.', bk_cancel: 'Export cancelled.', bk_bad: 'This is not a valid Samurai Wanderer save file.',
  bk_sum: 'The file is damaged (checksum wrong). Nothing was changed.', bk_new: 'The file comes from a newer game version. Nothing was changed.', bk_fail: 'Import failed. Nothing was changed.',
  bk_ask: 'Import the save from {a} (play time {b}, level {c})? Your current save becomes restore point 1. The oldest restore point is deleted.',
  st_hp: 'Life', st_ki: 'Stamina', st_atk: 'Attack', st_def: 'Defense', st_end: 'Endurance', st_crit: 'Crit chance',
  kr_neutral: 'Neutral', kr_honored: 'Honored', kr_revered: 'Revered', kr_distrusted: 'Distrusted', kr_despised: 'Despised',
  kr_hint: 'Helping others and stopping bandits raises Karma. Repeating the same deed counts less each time.',
  yy_hint: 'Yang grows through heavy attacks and techniques. Yin grows through parries, dodges, blocks and standing calm in a fight. Each fight counts only a little. Spent when learning skilltree skills.',
  log_title: 'Run log', log_pt: 'Play time', log_wins: 'Fights won', log_deaths: 'Times defeated', log_coins: 'Ryō earned', log_hint: 'Saved with your progress. Used only to tune numbers, nothing else happens.'
});
