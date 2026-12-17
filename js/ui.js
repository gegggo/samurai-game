'use strict';
// UI: Minimap, Regionsbanner, Hauptmenü (Phase 1: nur Map aktiv), Entdeckung von Orten.
SW.UI = (function () {
  const W = SW.World, OV = SW.CFG.OV, WW = W.WIDTH, HH = W.HEIGHT, OSW = Math.ceil(WW / OV), OSH = Math.ceil(HH / OV); // Kartenbild skaliert mit CFG.W/H (OV wächst mit der Welt)
  const $ = id => document.getElementById(id);
  const ALL_TABS = [['map', 1], ['inventory', 4], ['skills', 3], ['skilltree', 3], ['quests', 4], ['journal', 1], ['settings', 1]]; // true = nur Pixel-Modus
  const tabList = () => ALL_TABS.filter(a => !a[2] || (SW.Visual && SW.Visual.isPixel()));
  function rebuildTabs() {
    const host = $('menu-tabs'); if (!host) return;
    const list = tabList();
    if (!list.some(a => a[0] === tab)) tab = 'map';
    host.innerHTML = '';
    list.forEach(a => {
      const b = document.createElement('button'); b.textContent = SW.t('tab_' + a[0]); b.dataset.k = a[0];
      if (a[1] > 4) { b.disabled = true; b.title = SW.t('locked', a[1]); const s = document.createElement('small'); s.textContent = 'P' + a[1]; b.appendChild(s); }
      else b.onclick = () => selectTab(a[0]);
      host.appendChild(b);
    });
  }
  const U = { disc: new Set(), seen: new Set(), sel: null, pins: [], pin: null, view: { z: 1, x: WW / 2, y: HH / 2 } };
  let posEl, seasonEl, seasonK = '', posK = '', mini, mc, ov, oc, ov2, oc2, ovRow = 0, reg = -1, banner, bt = 0, menu, panel, mapC, mapT = 0, mt = 0, tab = 'map', open = false, menuClose = null, miniFace = null;
  // Karte sitzt innerhalb des Rahmens: oben Platz fuer Holzstab und Schliessen-Knopf,
  // unten Platz fuer den zweiten Stab. Die Karte wird dafuer kleiner skaliert,
  // das Fenster selbst waechst nicht.
  const MAP_PAD = { x: 12, top: 70, bottom: 26 };
  // 0.99.4: Symbol statt Text auf den Aktionsknoepfen (Schriftrollen-Stil).
  const SVGNS = 'http://www.w3.org/2000/svg';
  const ICONS = { jump: 'M12 20V5M6 11l6-6 6 6', sprint: 'M5 6l6 6-6 6M12 6l6 6-6 6', climb: 'M9 21V3M15 21V3M9 8h6M9 13h6M9 18h6' };
  function setIcon(btn, key, label) {
    btn.textContent = '';
    const svg = document.createElementNS(SVGNS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('fill', 'none'); svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2.2'); svg.setAttribute('stroke-linecap', 'round'); svg.setAttribute('stroke-linejoin', 'round');
    const p = document.createElementNS(SVGNS, 'path'); p.setAttribute('d', ICONS[key]); svg.appendChild(p);
    btn.appendChild(svg);
    btn.setAttribute('aria-label', label); btn.title = label;
  }

  U.init = function () {
    posEl = document.createElement('div'); posEl.id = 'pos'; document.body.appendChild(posEl); // Koordinaten unter der Minikarte
    seasonEl = document.createElement('div'); seasonEl.id = 'season'; document.body.appendChild(seasonEl); // Jahreszeit + Tageszeit darunter
    mini = $('mini'); mc = mini.getContext('2d'); banner = $('banner'); menu = $('menu'); panel = $('menu-panel');
    menuClose = $('menu-close');
    if (menuClose) { menuClose.style.zIndex = '60'; menuClose.style.pointerEvents = 'auto'; } // ueber Karte, Rahmen und Holzstaeben
    ov = document.createElement('canvas'); ov.width = OSW; ov.height = OSH; oc = ov.getContext('2d');
    oc.fillStyle = '#000'; oc.fillRect(0, 0, OSW, OSH);
    ov2 = document.createElement('canvas'); ov2.width = OSW; ov2.height = OSH; oc2 = ov2.getContext('2d');
    rebuildTabs();
    if (SW.Visual && SW.Visual.onChange) SW.Visual.onChange(() => { rebuildTabs(); if (open) selectTab(tab); });
    $('menu-btn').onclick = () => toggle(true);
    $('menu-close').onclick = () => toggle(false);
    // 0.99.7: Leben als Herzen und Ausdauer als ein Ring, beide oben links.
    const vitals = document.createElement('div'); vitals.id = 'hud-vitals';
    const hearts = document.createElement('div'); hearts.id = 'world-hearts'; hearts.setAttribute('role', 'img'); hearts.setAttribute('aria-label', SW.t('hud_hp'));
    for (let i = 0; i < 10; i++) { const h = document.createElement('span'); h.className = 'hrt'; h.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="hb" d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/><path class="hf" d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>'; hearts.appendChild(h); }
    vitals.appendChild(hearts);
    const stamina = document.createElement('div'); stamina.id = 'world-stamina'; stamina.setAttribute('role', 'img'); stamina.setAttribute('aria-label', SW.t('hud_ki'));
    stamina.innerHTML = '<svg viewBox="0 0 48 48" aria-hidden="true"><circle class="ring-bg" cx="24" cy="24" r="19"/><circle id="world-stamina-arc" class="ring-fg" cx="24" cy="24" r="19"/></svg>';
    vitals.appendChild(stamina);
    // 0.99.57: klare Zahlen im Kampfmodus (HP und Ausdauer).
    const vitNum = document.createElement('div'); vitNum.id = 'vitals-num'; vitals.appendChild(vitNum);
    document.body.appendChild(vitals);
    const arc = $('world-stamina-arc'); if (arc) { arc.style.strokeDasharray = '119.38'; arc.style.strokeDashoffset = '0'; }
    const sprint = document.createElement('button'); sprint.id = 'world-sprint'; sprint.className = 'world-sprint'; setIcon(sprint, 'sprint', SW.t('sprint'));
    const sprintDown = e => { e.preventDefault(); SW.Input.sprintHeld = true; sprint.classList.add('on'); };
    const sprintUp = e => { e.preventDefault(); SW.Input.sprintHeld = false; sprint.classList.remove('on'); };
    sprint.addEventListener('pointerdown', sprintDown); sprint.addEventListener('pointerup', sprintUp); sprint.addEventListener('pointercancel', sprintUp); sprint.addEventListener('pointerleave', sprintUp);
    sprint.addEventListener('contextmenu', e => e.preventDefault()); document.body.appendChild(sprint);
    // 3D: Springen (nur sichtbar, wenn die 3D-Welt laeuft).
    // 0.99.62 (Phase 4): Kein manueller Kletterknopf mehr; Klettern startet automatisch.
    const jump = document.createElement('button'); jump.id = 'world-jump'; jump.className = 'world-aux world-jump'; setIcon(jump, 'jump', SW.t('jump'));
    jump.addEventListener('pointerdown', e => { e.preventDefault(); if (SW.Player && SW.Player.jump) SW.Player.jump(); });
    jump.addEventListener('contextmenu', e => e.preventDefault()); jump.style.display = 'none'; document.body.appendChild(jump);
    resizeMini();
    window.addEventListener('resize', resizeMini);
    window.addEventListener('resize', () => { fitMenu(); mapLater(); });
    // iOS: die sichtbare Flaeche (visualViewport) ist kleiner als das Layout-Fenster,
    // wenn die Adressleiste eingeblendet wird. Menue und Karte folgen der sichtbaren Flaeche.
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', () => { fitMenu(); mapLater(); });
      window.visualViewport.addEventListener('scroll', () => { fitMenu(); mapLater(); });
    }
    // Panel-Groesse kann sich nach dem ersten Zeichnen noch aendern (Rotation, Adressleiste).
    if (window.ResizeObserver) {
      let queued = false;
      new ResizeObserver(() => {
        if (queued || !open || tab !== 'map' || !mapC) return;
        queued = true;
        requestAnimationFrame(() => { queued = false; mapLater(true); });
      }).observe(panel);
    }
  };
  function fitMenu() {
    if (!menu) return;
    const vv = window.visualViewport;
    // Nur die Karte laeuft ohne CSS-Zoom. Andere Tabs behalten zoom .85 und damit inset 0.
    if (!vv || !menu.classList.contains('maptab')) {
      menu.style.left = ''; menu.style.top = ''; menu.style.width = ''; menu.style.height = '';
      if (menuClose) menuClose.style.zoom = ''; // andere Tabs: 48 px * CSS-Zoom .85
      return;
    }
    if (menuClose) menuClose.style.zoom = '1'; // Karte: volles 48-px-Touch-Ziel
    menu.style.left = (vv.offsetLeft || 0) + 'px';
    menu.style.top = (vv.offsetTop || 0) + 'px';
    menu.style.width = vv.width + 'px';
    menu.style.height = vv.height + 'px';
  }
  function mapLater(now) {
    if (!open || tab !== 'map' || !mapC) return;
    if (now) { sizeMap(); drawMap(); return; }
    requestAnimationFrame(() => { if (open && tab === 'map' && mapC) { sizeMap(); drawMap(); } });
  }
  function resizeMini() { const d = SW.dpr || 1; mini.width = mini.height = Math.round(mini.clientWidth * d) || 104; }
  // 0.99.60: Minimap dreht mit der Blickrichtung. rot = -(face + PI/2) legt die
  // Blickrichtung (cos face, sin face) nach oben (0,-1). Die Karte dreht sich,
  // nicht das Spielersymbol.
  U.miniRot = face => -(face + Math.PI / 2);
  U.angleStep = (cur, target, k) => cur + Math.atan2(Math.sin(target - cur), Math.cos(target - cur)) * k;
  // Himmelsrichtung, die nach der Drehung oben liegt (N, O/E, S, W).
  U.compassAt = function (face) {
    const q = ((Math.round((face + Math.PI / 2) / (Math.PI / 2)) % 4) + 4) % 4;
    return ['dir_0', 'dir_2', 'dir_4', 'dir_6'][q];
  };
  function toggle(on) {
    open = on;
    if (on) { if (SW.Engine && SW.Engine.pause) SW.Engine.pause('menu'); }
    else if (SW.Engine && SW.Engine.resume) SW.Engine.resume('menu');
    menu.classList.toggle('open', on);
    document.body.classList.toggle('menu-open', on); // HUD und Weltknopf nicht durch das Glas zeigen
    if (on) { fitMenu(); SW.Input.reset(); selectTab(tab); }
  }
  function selectTab(k) {
    tab = k;
    [...$('menu-tabs').children].forEach(b => b.classList.toggle('on', b.dataset.k === k));
    panel.innerHTML = '';
    panel.scrollTop = 0;
    menu.classList.toggle('maptab', k === 'map'); // Karte füllt das Panel neben der Tab-Spalte
    fitMenu();
    if (k === 'map') {
      const title = document.createElement('div'); title.className = 'map-title'; title.textContent = SW.t('tab_map'); title.setAttribute('aria-hidden', 'true'); panel.appendChild(title); // Kopffeld ueber der Karte
      mapC = document.createElement('canvas'); mapC.id = 'world-map'; panel.appendChild(mapC);
      U.view.z = 0; U.view.x = WW / 2; U.view.y = HH / 2; sizeMap(); mapEvents(); drawMap();
      mapLater(); // Layout nach dem Einhaengen erneut messen (iOS, Rotation)
    }
    else if (SW.Menus && SW.Menus[k]) SW.Menus[k](panel);
  }
  // Sprachwechsel: Tab-Beschriftungen neu setzen
  let hpK = -1, kiK = -1, vitHitT = 0, vitKiT = 0, vitRegenT = 0, vitShownHp = -1, vitShownKi = -1;
  // Leben (0..1) und Ausdauer (0..1): Herzen und Ring. Farbstufen des Rings:
  // gruen, hellgruen, gelb, orange, rot.
  U.setVitals = function (hp, ki, maxHp) {
    const h = Math.max(0, Math.min(1, Number(hp) || 0)), k = Math.max(0, Math.min(1, Number(ki) || 0));
    const crit = h <= .25;
    const vit = $('hud-vitals'); if (vit) vit.classList.toggle('crit', crit);
    // 0.99.57: Treffer- und Ausdauerfeedback fuer den Kampfmodus.
    if (hpK >= 0 && h < hpK - .004 && vit) { vit.classList.add('hit'); clearTimeout(vitHitT); vitHitT = setTimeout(() => vit.classList.remove('hit'), 220); }
    if (kiK >= 0 && k < kiK - .01) { const st = $('world-stamina'); if (st) { st.classList.add('ki-hit'); clearTimeout(vitKiT); vitKiT = setTimeout(() => st.classList.remove('ki-hit'), 220); } }
    if (kiK >= 0 && k > kiK + .003) { const st = $('world-stamina'); if (st) { st.classList.add('regen'); clearTimeout(vitRegenT); vitRegenT = setTimeout(() => st.classList.remove('regen'), 260); } }
    if (Math.abs(h - hpK) > .004 || maxHp !== U._maxHp) {
      hpK = h; U._maxHp = maxHp;
      const hearts = $('world-hearts'); if (hearts) {
        const units = h * 10;
        [...hearts.children].forEach((el, i) => {
          const f = Math.max(0, Math.min(1, units - i)); el.style.setProperty('--fill', (f * 100).toFixed(0) + '%');
          el.classList.toggle('full', f >= 1); el.classList.toggle('empty', f <= 0);
        });
      }
    }
    if (Math.abs(k - kiK) > .004) {
      kiK = k;
      const st = $('world-stamina'); if (st) {
        const arc = $('world-stamina-arc'); if (arc) arc.style.strokeDashoffset = (119.38 * (1 - k)).toFixed(2);
        st.dataset.level = k >= .72 ? '1' : k >= .5 ? '2' : k >= .3 ? '3' : k >= .15 ? '4' : '5';
      }
    }
    const num = $('vitals-num');
    const hpNow = Math.round(h * (Number(maxHp) > 1 ? Number(maxHp) : 100)), kiNow = Math.round(k * 100);
    if (num && (hpNow !== vitShownHp || kiNow !== vitShownKi || crit)) {
      vitShownHp = hpNow; vitShownKi = kiNow;
      num.textContent = SW.t('hud_hp') + ' ' + hpNow + (Number(maxHp) > 1 ? '/' + Math.round(maxHp) : '') + '\n' + SW.t('hud_ki') + ' ' + kiNow + (crit ? ' · ' + SW.t('hud_low') : '');
    }
  };
  U.relabel = function () {
    const sb = $('world-sprint'); if (sb) setIcon(sb, 'sprint', SW.t('sprint'));
    const he = $('world-hearts'); if (he) he.setAttribute('aria-label', SW.t('hud_hp'));
    const st = $('world-stamina'); if (st) st.setAttribute('aria-label', SW.t('hud_ki'));
    const jb = $('world-jump'); if (jb) setIcon(jb, 'jump', SW.t('jump'));
    rebuildTabs();
  };
  // Nach Tabwechsel/Screenshot: iOS kann Offscreen-Canvas leeren -> Übersichtsbild neu aufbauen
  U.resume = function () {
    try {
      const m = W.CEN[0], x = Math.floor(m[0] / OV), y = Math.floor(m[1] / OV);
      if (ovRow >= OSH && oc2.getImageData(x, y, 1, 1).data[3] === 0) { ovRow = 0; cb = null; oc.fillStyle = '#000'; oc.fillRect(0, 0, OSW, OSH); }
    } catch (e) { /* egal */ }
    if (open && tab === 'map' && mapC) { sizeMap(); drawMap(); }
  };
  // Tod: klare Auswahl statt automatischem Sprung. Wird von Weltkampf und Arena genutzt.
  let deathEl = null;
  U.death = function (opt) {
    opt = opt || {};
    if (!deathEl) {
      deathEl = document.createElement('div'); deathEl.id = 'death-screen';
      deathEl.innerHTML = '<div class="death-box"><div class="death-title"></div><div class="death-actions"></div></div>';
      document.body.appendChild(deathEl);
    }
    const title = deathEl.querySelector('.death-title'); if (title) title.textContent = SW.t('combat_defeat');
    const act = deathEl.querySelector('.death-actions');
    if (act) {
      act.innerHTML = '';
      const mk = (label, fn, primary) => {
        const b = document.createElement('button');
        b.className = 'btn death-btn' + (primary ? ' primary' : '');
        b.textContent = label;
        b.onclick = () => { U.hideDeath(); if (fn) fn(); };
        act.appendChild(b);
      };
      mk(SW.t('respawn'), opt.onRespawn || opt.respawn, true);
      mk(SW.t('back_to_menu'), opt.onMenu || opt.menu);
    }
    deathEl.classList.add('open'); document.body.classList.add('dead');
    if (SW.Engine && SW.Engine.pause) SW.Engine.pause('death');
    SW.Input.reset();
  };
  U.hideDeath = function () {
    if (deathEl) deathEl.classList.remove('open');
    document.body.classList.remove('dead');
    if (SW.Engine && SW.Engine.resume) SW.Engine.resume('death');
  };
  U.isOpen = () => open;
  U.open = function (k) { if (!open) toggle(true); selectTab(k); };
  // Schnellreise: Tipp auf Schrein wählt ihn, Knopf reist dorthin
  const ZMAX = 5 * Math.max(1, WW / 2400); // Zoomstufe wächst mit der Welt
  // Inhaltsrahmen der Karte: Landfläche (Meer ausgenommen), damit die Karte im Panel zentriert steht
  let cb = null;
  function content() {
    if (cb) return cb;
    const fb = [0, 0, WW, HH];
    if (ovRow < OSH) return fb; // Bild noch im Aufbau
    try {
      const d = oc2.getImageData(0, 0, OSW, OSH).data; let x0 = OSW, y0 = OSH, x1 = -1, y1 = -1;
      for (let y = 0; y < OSH; y++) for (let x = 0; x < OSW; x++) { const k = (y * OSW + x) * 4; if (d[k + 3] > 0 && d[k] + d[k + 1] + d[k + 2] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
      if (x1 < 0) return fb;
      const pad = 3; cb = [Math.max(0, (x0 - pad) * OV), Math.max(0, (y0 - pad) * OV), Math.min(WW, (x1 + 1 + pad) * OV), Math.min(HH, (y1 + 1 + pad) * OV)];
      return cb;
    } catch (e) { return fb; }
  }
  const zmin = A => { const b = content(), cw = b[2] - b[0], ch = b[3] - b[1]; return Math.min(WW / cw, A * WW / ch); }; // ganze Landfläche sichtbar
  function clampView() {
    const v = U.view, A = mapC ? mapC.height / mapC.width : 1;
    v.z = Math.max(zmin(A), Math.min(ZMAX, v.z));
    const hx = WW / v.z / 2, hy = hx * A, b = content();
    v.x = hx * 2 >= b[2] - b[0] ? (b[0] + b[2]) / 2 : Math.max(b[0] + hx, Math.min(b[2] - hx, v.x));
    v.y = hy * 2 >= b[3] - b[1] ? (b[1] + b[3]) / 2 : Math.max(b[1] + hy, Math.min(b[3] - hy, v.y));
  }
  // Zoom um einen Bildschirmpunkt (fx, fy = 0..1 im Kartenbild), Punkt bleibt unter dem Finger
  function zoomAt(f, fx, fy) {
    const v = U.view, A = mapC.height / mapC.width, wx = v.x + (fx - .5) * WW / v.z, wy = v.y + (fy - .5) * A * WW / v.z;
    v.z = Math.max(zmin(A), Math.min(ZMAX, v.z * f));
    v.x = wx - (fx - .5) * WW / v.z; v.y = wy - (fy - .5) * A * WW / v.z; clampView(); drawMap();
  }
  function mapTap(cx, cy) {
    const r = mapC.getBoundingClientRect(), v = U.view;
    const wx = v.x + ((cx - r.left) / r.width - .5) * WW / v.z, wy = v.y + ((cy - r.top) / r.height - .5) * r.height / r.width * WW / v.z;
    const lim = 38 / r.width * WW / v.z; let best = null, bd = lim;
    const pi = U.pins.findIndex(q => Math.hypot(q.x - wx, q.y - wy) < lim * .8); // Tipp auf eigene Markierung: entfernen anbieten
    if (pi >= 0) { U.sel = null; U.pin = pi; drawMap(); travelBar(null); pinBar(pi); return; }
    U.pin = null;
    SW.Shrines.list.forEach(s => { if (!SW.Shrines.isFound(s.id)) return; const d = Math.hypot(s.x - wx, s.y - wy); if (d < bd) { bd = d; best = s.id; } });
    U.sel = best; drawMap(); travelBar(best);
  }
  // Karten-Markierungen (0.22.1): langes Druecken setzt einen Punkt (max. 10), Tipp darauf bietet Entfernen an. Gespeichert im Spielstand (pins).
  const MAXPIN = 10;
  U.longPress = function (cx, cy) {
    const r = mapC.getBoundingClientRect(), v = U.view;
    const wx = v.x + ((cx - r.left) / r.width - .5) * WW / v.z, wy = v.y + ((cy - r.top) / r.height - .5) * r.height / r.width * WW / v.z;
    if (wx < 0 || wy < 0 || wx > WW || wy > HH) return;
    if (U.pins.length >= MAXPIN) { showBanner(SW.t('pin_max')); return; }
    U.pins.push({ x: Math.round(wx), y: Math.round(wy) }); U.pin = null; SW.Save.touch(); drawMap();
    if (navigator.vibrate) { try { navigator.vibrate(20); } catch (e) { /* optional */ } }
  };
  function pinBar(i) {
    const old = document.getElementById('travel-bar'); if (old) old.remove();
    const q = U.pins[i], bar = document.createElement('div'); bar.id = 'travel-bar'; // gleiche Leiste/Formatierung wie Schnellreise
    const lbl = document.createElement('span'); lbl.textContent = SW.t('pin_at', q.x + ' · Y ' + q.y); bar.appendChild(lbl);
    const rm = document.createElement('button'); rm.className = 'btn'; rm.textContent = SW.t('pin_remove'); rm.onclick = () => { U.pins.splice(i, 1); U.pin = null; bar.remove(); SW.Save.touch(); drawMap(); }; bar.appendChild(rm);
    const no = document.createElement('button'); no.className = 'btn'; no.textContent = SW.t('travel_cancel'); no.onclick = () => { U.pin = null; bar.remove(); drawMap(); }; bar.appendChild(no);
    ['pointerdown', 'pointerup'].forEach(n => bar.addEventListener(n, e => e.stopPropagation()));
    panel.appendChild(bar);
  }
  U.dumpPins = () => U.pins.map(q => [q.x, q.y]);
  U.loadPins = d => { U.pins = Array.isArray(d) ? d.filter(a => Array.isArray(a) && isFinite(a[0]) && isFinite(a[1])).slice(0, MAXPIN).map(a => ({ x: +a[0], y: +a[1] })) : []; };
  // Schnellreise: Tipp auf entdeckten Schrein -> Leiste mit Name, Reisen und Abbrechen (nur aktivierte Schreine sind Ziele)
  let traveling = false;
  function travelBar(id) {
    const old = document.getElementById('travel-bar'); if (old) old.remove();
    if (!id) return;
    const on = SW.Shrines.isOn(id), bar = document.createElement('div'); bar.id = 'travel-bar';
    const lbl = document.createElement('span'); lbl.textContent = on ? SW.t('travel_to', SW.Shrines.name(id)) : SW.t('travel_off', SW.Shrines.name(id)); bar.appendChild(lbl);
    if (on) {
      const go = document.createElement('button'); go.className = 'btn'; go.textContent = SW.t('travel_go');
      go.onclick = () => {
        if (traveling) return;
        if (!SW.Shrines.canTravel(id)) { lbl.textContent = SW.t('travel_blocked'); return; }
        traveling = true; U.sel = null; bar.remove();
        const ld = document.getElementById('loading'), tx = document.createElement('div'); tx.className = 'ltxt'; tx.textContent = SW.t('travel_loading', SW.Shrines.name(id)); ld.appendChild(tx);
        ld.classList.remove('done'); // Ladebild einblenden (ca. 1,6 s gesamt)
        setTimeout(() => { SW.Shrines.travel(id); toggle(false); }, 800);
        setTimeout(() => { ld.classList.add('done'); traveling = false; setTimeout(() => tx.remove(), 700); }, 1600);
      };
      bar.appendChild(go);
    }
    const no = document.createElement('button'); no.className = 'btn'; no.textContent = SW.t('travel_cancel'); no.onclick = () => { U.sel = null; bar.remove(); drawMap(); }; bar.appendChild(no);
    ['pointerdown', 'pointerup'].forEach(n => bar.addEventListener(n, e => e.stopPropagation()));
    panel.appendChild(bar);
  }
  // Karte: ein Finger = verschieben, zwei Finger = zoomen, kurzer Tipp = Schrein wählen, Mausrad = zoomen
  function mapEvents() {
    const c = mapC, P = new Map(); let moved = 0, multi = false, last = 0, lm = null, lpT = 0, lp = false;
    const span = () => { const a = [...P.values()]; return Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1; };
    const mid = () => { const a = [...P.values()]; return { x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2 }; };
    c.style.touchAction = 'none';
    c.addEventListener('pointerdown', e => { try { c.setPointerCapture(e.pointerId); } catch (x) { /* optional */ } P.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (P.size === 1) { moved = 0; multi = false; lp = false; clearTimeout(lpT); const sx = e.clientX, sy = e.clientY; lpT = setTimeout(() => { if (P.size === 1 && !multi && moved <= 8) { lp = true; U.longPress(sx, sy); } }, 550); } else { multi = true; clearTimeout(lpT); last = span(); lm = mid(); } e.preventDefault(); });
    c.addEventListener('pointermove', e => {
      const p = P.get(e.pointerId); if (!p) return;
      const r = c.getBoundingClientRect(), v = U.view, W2 = WW;
      if (P.size >= 2) {
        P.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const sp = span(), m = mid(); if (lm) { v.x -= (m.x - lm.x) / r.width * W2 / v.z; v.y -= (m.y - lm.y) / r.width * W2 / v.z; } lm = m; zoomAt(sp / last, (m.x - r.left) / r.width, (m.y - r.top) / r.height); last = sp; return;
      }
      const dx = e.clientX - p.x, dy = e.clientY - p.y; moved += Math.abs(dx) + Math.abs(dy);
      p.x = e.clientX; p.y = e.clientY;
      if (moved > 8) { v.x -= dx / r.width * W2 / v.z; v.y -= dy / r.width * W2 / v.z; clampView(); drawMap(); }
    });
    const end = e => {
      const had = P.has(e.pointerId); P.delete(e.pointerId); clearTimeout(lpT);
      if (had && !multi && !lp && P.size === 0 && moved <= 8 && e.type === 'pointerup') mapTap(e.clientX, e.clientY);
      if (P.size === 0) multi = false;
    };
    c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
    c.addEventListener('wheel', e => { e.preventDefault(); const r = c.getBoundingClientRect(); zoomAt(e.deltaY < 0 ? 1.25 : .8, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); }, { passive: false });
  }
  // Menü neu aufbauen (Scrollposition bleibt)
  U.refresh = function () { const y = panel.scrollTop; selectTab(tab); panel.scrollTop = y; };
  function sizeMap() {
    if (!mapC || !panel) return;
    const d = SW.dpr || 1;
    const w = Math.max(80, panel.clientWidth - MAP_PAD.x * 2);
    const h = Math.max(60, panel.clientHeight - MAP_PAD.top - MAP_PAD.bottom);
    // Feste Innenflaeche: Karte bleibt vollstaendig im Rahmen, auch unter den Holzstaeben.
    mapC.style.position = 'absolute';
    mapC.style.left = MAP_PAD.x + 'px';
    mapC.style.top = MAP_PAD.top + 'px';
    mapC.style.width = w + 'px';
    mapC.style.height = h + 'px';
    const pw = Math.round(w * d), ph = Math.round(h * d);
    if (mapC.width !== pw) mapC.width = pw; // Breite setzen leert das Canvas: nur bei echter Aenderung
    if (mapC.height !== ph) mapC.height = ph;
    clampView();
  }
  function showBanner(txt) { banner.textContent = txt; banner.style.opacity = 1; bt = 2.8; }
  U.banner = showBanner;
  const XP_REGION = 10, XP_POI = 15; // Erkundungs-XP (Platzhalter)
  function explore(n) { const m = SW.Char.addXp(n); if (m.length) showBanner(m.join(' ')); }

  // Flächenfarbe je Region (Index = W.regionAt)
  const SEACOL = [18, 57, 79]; // Meer/unkartiert auf der Karte statt Schwarz
  const RCOL = [[143, 160, 95], [74, 122, 58], [138, 130, 112], [58, 100, 56], [64, 112, 96], [126, 118, 108], [118, 106, 92], [140, 100, 60], [88, 78, 98], [44, 84, 56], [128, 126, 120], [88, 112, 70], [225, 232, 238], [118, 62, 42], [214, 176, 98], [205, 190, 140], [140, 124, 108], [214, 150, 176], [132, 112, 104], [76, 104, 116], [105, 112, 126], [73, 105, 84], [175, 196, 211], [175, 154, 112], [82, 132, 94], [204, 182, 126], [176, 140, 86], [214, 170, 186], [150, 168, 182], [150, 170, 150], [206, 190, 146], [196, 150, 104]];
  // Übersichtsbild der Welt, schrittweise erzeugt (blockiert den Start nicht)
  function stepOverview() {
    if (ovRow >= OSH) return;
    const n = Math.min(Math.max(1, Math.floor(7200 / OSW)), OSH - ovRow), img = oc.createImageData(OSW, n); // ca. 7200 Bildpunkte je Bild, blockiert nichts
    for (let j = 0; j < n; j++) for (let i = 0; i < OSW; i++) {
      const tt = W.terrain(i * OV + OV / 2 | 0, (ovRow + j) * OV + OV / 2 | 0), c = tt === W.T.SEA ? SEACOL : W.PAL[tt], k = (j * OSW + i) * 4;
      img.data[k] = c[0]; img.data[k + 1] = c[1]; img.data[k + 2] = c[2]; img.data[k + 3] = 255;
    }
    oc.putImageData(img, 0, ovRow);
    // Kartenbild im Stil des World Draft: Meer dunkelblau, Regionen als Flächen, Wasser, Wege, heller Küstenrand
    const im2 = oc2.createImageData(OSW, n), TT = W.T, h = OV / 4 | 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < OSW; i++) {
      const X0 = i * OV + OV / 2 | 0, Y0 = (ovRow + j) * OV + OV / 2 | 0, t = W.terrain(X0, Y0), k = (j * OSW + i) * 4;
      let c = [18, 57, 79]; // offenes Meer / unkartiert statt Schwarz
      if (t !== TT.SEA) {
        c = RCOL[W.terrainRegionAt(X0, Y0)] || RCOL[0];
        if (t === TT.DEEP) c = [32, 70, 150]; else if (t === TT.WATER) c = [58, 110, 190]; else if (t === TT.LAVA) c = [200, 70, 30]; else if (t === TT.SAND) c = [222, 204, 150];
        else for (let q = 0; q < 4; q++) { const u = W.terrain(X0 + (q & 1 ? h : -h), Y0 + (q & 2 ? h : -h)); if (u === TT.PATH || u === TT.BRIDGE) { c = [226, 200, 140]; break; } if (u === TT.WATER) c = [58, 110, 190]; }
        if (t !== TT.WATER && t !== TT.DEEP && (W.terrain(X0 - OV, Y0) === TT.SEA || W.terrain(X0 + OV, Y0) === TT.SEA || W.terrain(X0, Y0 - OV) === TT.SEA || W.terrain(X0, Y0 + OV) === TT.SEA)) c = [201, 185, 138]; // Küstenlinie
      }
      im2.data[k] = c[0]; im2.data[k + 1] = c[1]; im2.data[k + 2] = c[2]; im2.data[k + 3] = 255;
    }
    oc2.putImageData(im2, 0, ovRow); ovRow += n;
  }

  function drawMini(p) {
    const w = mini.width, sp = 60, k = w / sp, sx = p.x / OV * k, sy = p.y / OV * k;
    const face = miniFace == null ? (p.face || 0) : miniFace;
    const rot = U.miniRot(face), cr = Math.cos(rot), sr = Math.sin(rot);
    mc.fillStyle = '#0b0b0f'; mc.fillRect(0, 0, w, w);
    // Karte, Gebaeude, Gegner und Orte drehen mit; der Spieler bleibt in der Mitte.
    mc.save();
    mc.translate(w / 2, w / 2); mc.rotate(rot);
    mc.drawImage(ov, -sx, -sy, OSW * k, OSH * k);
    mc.fillStyle = '#f2c14e';
    W.POI.forEach(o => {
      if (!U.disc.has(o.id)) return;
      const x = o.x / OV * k - sx, y = o.y / OV * k - sy, r = w * .035;
      mc.beginPath(); mc.moveTo(x, y - r); mc.lineTo(x + r, y); mc.lineTo(x, y + r); mc.lineTo(x - r, y); mc.fill();
    });
    SW.Shrines.list.forEach(o => {
      if (!SW.Shrines.isFound(o.id)) return;
      const x = o.x / OV * k - sx, y = o.y / OV * k - sy, r = w * .03;
      mc.fillStyle = SW.Shrines.isOn(o.id) ? '#e0452f' : '#8a8f9c'; mc.fillRect(x - r, y - r, r * 2, r * 2);
    });
    if (SW.Towers && SW.Towers.list.length) SW.Towers.list.forEach(t => { // Wachtuerme: goldene Turmspitze, entdeckte kraeftiger
      const x = t.x / OV * k - sx, y = t.y / OV * k - sy, r = w * .034;
      mc.fillStyle = SW.Towers.isFound(t.id) ? '#d8ae35' : 'rgba(216,174,53,.55)'; mc.strokeStyle = '#20160a'; mc.lineWidth = 1;
      mc.beginPath(); mc.moveTo(x, y - r * 1.7); mc.lineTo(x + r, y - r * .3); mc.lineTo(x + r * .5, y + r * 1.3); mc.lineTo(x - r * .5, y + r * 1.3); mc.lineTo(x - r, y - r * .3); mc.closePath(); mc.fill(); mc.stroke();
    });
    if(SW.Inscriptions&&SW.Inscriptions.gateVisible()){const g=SW.Inscriptions.gate,x=g.x/OV*k-sx,y=g.y/OV*k-sy,r=w*.045;mc.strokeStyle='#d9bd79';mc.lineWidth=Math.max(1,w*.018);mc.strokeRect(x-r,y-r,r*2,r*2);mc.fillStyle='#d9bd79';mc.fillRect(x-r*.55,y-r*.8,r*.22,r*1.6);mc.fillRect(x+r*.33,y-r*.8,r*.22,r*1.6);mc.fillRect(x-r*.65,y-r*.9,r*1.3,r*.2);}
    if (SW.Quests) SW.Quests.targets().forEach(o => {
      const x = o.x / OV * k - sx, y = o.y / OV * k - sy, r = w * .04;
      mc.fillStyle = '#6fd36f'; mc.strokeStyle = '#000'; mc.lineWidth = 1.5; mc.beginPath(); mc.arc(x, y, r, 0, 6.2832); mc.fill(); mc.stroke();
    });
    U.pins.forEach((q, i) => { // Markierung wie auf der Karte (gelb, Nummer, Zahl bleibt lesbar)
      const x = q.x / OV * k - sx, y = q.y / OV * k - sy, r = w * .05;
      mc.fillStyle = '#f2c14e'; mc.strokeStyle = '#000'; mc.lineWidth = 1.5; mc.beginPath(); mc.arc(x, y, r, 0, 6.2832); mc.fill(); mc.stroke();
      mc.save(); mc.translate(x, y); mc.rotate(-rot);
      mc.font = '700 ' + Math.round(r * 1.5) + 'px sans-serif'; mc.textAlign = 'center'; mc.textBaseline = 'middle'; mc.fillStyle = '#000'; mc.fillText(String(i + 1), 0, 1);
      mc.restore();
    });
    mc.restore();
    // Randring; die Himmelsrichtungen sitzen drehbar am Kartenrand (0.98.0: kein
    // separates Richtungsquadrat mehr, die aktuelle Richtung liegt oben und ist Gold).
    mc.save();
    mc.strokeStyle = 'rgba(0,0,0,.55)'; mc.lineWidth = Math.max(2, w * .022);
    mc.beginPath(); mc.arc(w / 2, w / 2, w * .47, 0, 6.2832); mc.stroke();
    mc.restore();
    const topKey = U.compassAt(face);
    mc.textAlign = 'center'; mc.textBaseline = 'middle';
    [[0, 'dir_0'], [2, 'dir_2'], [4, 'dir_4'], [6, 'dir_6']].forEach(([q, key]) => {
      const a0 = -Math.PI / 2 + q * Math.PI / 4, vx = Math.cos(a0), vy = Math.sin(a0);
      const rx = vx * cr - vy * sr, ry = vx * sr + vy * cr;
      const x = w / 2 + rx * w * .385, y = w / 2 + ry * w * .385, on = key === topKey;
      mc.font = (on ? '800 ' : '700 ') + Math.round(w * (on ? .135 : .11)) + 'px Georgia, serif';
      mc.lineJoin = 'round'; mc.lineWidth = Math.max(2, w * .035); mc.strokeStyle = 'rgba(0,0,0,.85)';
      mc.strokeText(SW.t(key), x, y);
      mc.fillStyle = on ? '#ffd66b' : '#f4ecd8'; mc.fillText(SW.t(key), x, y);
    });
    const edge = (X, Y, col, num) => { // Ziel außerhalb des Kreises: Pfeil am Rand in Richtung Ziel
      const dx0 = (X - p.x) / OV * k, dy0 = (Y - p.y) / OV * k;
      const dx = dx0 * cr - dy0 * sr, dy = dx0 * sr + dy0 * cr;
      if (Math.hypot(dx, dy) <= w * .43) return;
      const a = Math.atan2(dy, dx), rr = w * .4, s = w * .07, ca = Math.cos(a), sa = Math.sin(a);
      mc.save(); mc.translate(w / 2 + ca * rr, w / 2 + sa * rr); mc.rotate(a);
      mc.fillStyle = col; mc.strokeStyle = '#000'; mc.lineWidth = 1.5;
      mc.beginPath(); mc.moveTo(s * 1.4, 0); mc.lineTo(-s * .7, -s); mc.lineTo(-s * .7, s); mc.closePath(); mc.fill(); mc.stroke(); mc.restore();
      if (num) { mc.font = '700 ' + Math.round(w * .1) + 'px sans-serif'; mc.textAlign = 'center'; mc.textBaseline = 'middle'; mc.lineWidth = 3; mc.strokeText(num, w / 2 + ca * (rr - s * 2), w / 2 + sa * (rr - s * 2)); mc.fillStyle = '#fff'; mc.fillText(num, w / 2 + ca * (rr - s * 2), w / 2 + sa * (rr - s * 2)); }
    };
    if (SW.Quests) SW.Quests.targets().forEach(o => edge(o.x, o.y, '#6fd36f'));
    U.pins.forEach((q, i) => edge(q.x, q.y, '#f2c14e', String(i + 1)));
    // Spielersymbol zeigt immer nach oben, weil die Karte mit der Blickrichtung dreht.
    mc.save(); mc.translate(w / 2, w / 2);
    mc.fillStyle = '#fff'; mc.strokeStyle = '#000'; mc.lineWidth = 2;
    mc.beginPath(); mc.moveTo(0, -w * .07); mc.lineTo(w * .045, w * .05); mc.lineTo(-w * .045, w * .05); mc.closePath(); mc.fill(); mc.stroke();
    mc.restore();
  }

  // Ortssymbole der Karte
  const KIND = { village: 'v', peakvillage: 'v', fishers: 'v', hermit: 'v', huts: 'v', temple: 't', ruins: 't', cave: 't', shrine: 't', camp: 'c', fortress: 'c', pilotcamp: 'c', pilotdungeon: 't', sakuratown: 'v', dungeongate: 't' };
  function poiIcon(c, k, x, y, r, got, d) {
    c.save(); c.globalAlpha = got ? 1 : .85; c.lineJoin = 'round'; c.lineWidth = 1.6 * d; c.strokeStyle = got ? '#fff' : 'rgba(15,20,30,.9)';
    c.beginPath();
    if (k === 'v') { c.fillStyle = '#f0a43c'; c.moveTo(x - r, y - r * .1); c.lineTo(x, y - r); c.lineTo(x + r, y - r * .1); c.lineTo(x + r * .7, y - r * .1); c.lineTo(x + r * .7, y + r * .8); c.lineTo(x - r * .7, y + r * .8); c.lineTo(x - r * .7, y - r * .1); c.closePath(); }
    else if (k === 't') { c.fillStyle = '#d9503f'; c.moveTo(x - r * 1.1, y - r * .8); c.lineTo(x + r * 1.1, y - r * .8); c.lineTo(x + r * .8, y - r * .35); c.lineTo(x + r * .55, y - r * .35); c.lineTo(x + r * .55, y + r * .9); c.lineTo(x + r * .25, y + r * .9); c.lineTo(x + r * .25, y - r * .35); c.lineTo(x - r * .25, y - r * .35); c.lineTo(x - r * .25, y + r * .9); c.lineTo(x - r * .55, y + r * .9); c.lineTo(x - r * .55, y - r * .35); c.lineTo(x - r * .8, y - r * .35); c.closePath(); }
    else if (k === 'c') { c.fillStyle = '#b8472a'; c.moveTo(x, y - r); c.lineTo(x + r * 1.1, y + r * .8); c.lineTo(x - r * 1.1, y + r * .8); c.closePath(); }
    else { r *= .8; c.fillStyle = got ? '#f2c14e' : 'rgba(242,193,78,.55)'; c.moveTo(x, y - r); c.lineTo(x + r, y); c.lineTo(x, y + r); c.lineTo(x - r, y); c.closePath(); }
    c.fill(); c.stroke(); c.restore();
  }

  function drawMap() {
    if (!mapC) return;
    const c = mapC.getContext('2d'), s = mapC.width, hh = mapC.height, p = SW.Player, v = U.view, ppw = s / WW * v.z, d = SW.dpr || 1;
    const X = wx => (wx - v.x) * ppw + s / 2, Y = wy => (wy - v.y) * ppw + hh / 2;
    c.fillStyle = '#12394f'; c.fillRect(0, 0, s, hh); // unkartierte Flaeche als offenes Meer statt Schwarz
    c.imageSmoothingEnabled = v.z < 2.5;
    { // nur sichtbaren Ausschnitt des Übersichtsbildes zeichnen (riesige Zielgrößen verträgt iOS nicht, Bild wurde schwarz)
      const sx0 = Math.max(0, (v.x - s / 2 / ppw) / OV), sy0 = Math.max(0, (v.y - hh / 2 / ppw) / OV), sx1 = Math.min(OSW, (v.x + s / 2 / ppw) / OV), sy1 = Math.min(OSH, (v.y + hh / 2 / ppw) / OV);
      const dr = im => c.drawImage(im, sx0, sy0, sx1 - sx0, sy1 - sy0, X(sx0 * OV), Y(sy0 * OV), (sx1 - sx0) * OV * ppw, (sy1 - sy0) * OV * ppw);
      if (sx1 > sx0 && sy1 > sy0) { dr(ov2); if (v.z > 2) { c.globalAlpha = Math.min(1, (v.z - 2) / 1.5); dr(ov); c.globalAlpha = 1; } } // beim Hineinzoomen Gelände-Detail wie Minimap einblenden (genauer Marker setzen)
    }
    c.strokeStyle = 'rgba(232,224,208,.6)'; c.lineWidth = 2; c.strokeRect(1, 1, s - 2, hh - 2);
    // Wege aus den Layoutdaten als Linien: der Übersichts-Scan verliert die schmalen Wege, deshalb
    // hatten die Wege beim Hineinzoomen Lücken. Linien bleiben in jeder Zoomstufe geschlossen.
    const roads = W.roads || [];
    if (roads.length) {
      const lw = Math.max(1.4 * d, Math.min(7 * d, 2.2 * ppw));
      c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
      c.beginPath(); c.rect(0, 0, s, hh); c.clip();
      for (let pass = 0; pass < 2; pass++) {
        c.strokeStyle = pass ? '#e6cd90' : 'rgba(40,30,20,.3)';
        c.lineWidth = pass ? lw : lw + 2 * d;
        for (let i = 0; i < roads.length; i++) {
          const r = roads[i]; c.beginPath();
          for (let j = 0; j < r.length; j++) { const x = X(r[j][0]), y = Y(r[j][1]); if (j) c.lineTo(x, y); else c.moveTo(x, y); }
          c.stroke();
        }
      }
      c.restore();
    }
    c.font = (11 * d) + 'px sans-serif'; c.textAlign = 'center';
    // Namen: alle Regionen und Orte stehen auf der Karte, noch nicht besuchte gedämpft. Schreine bleiben an Entdeckung gebunden (Schnellreise).
    const used = []; // Textfelder mit Kollisionspruefung; wichtige/ausgewaehlte Ziele zuerst reservieren
    const lab = (text, x, y, alpha, big, force = false, size = 0) => {
      const fs = (size || (big ? 14 : 9)) * d;
      c.font = '700 ' + fs + 'px sans-serif';
      const tw = c.measureText(text).width / 2 + 4 * d, th = fs * .65 + 2 * d;
      if (x + tw < 0 || x - tw > s || y + th < 0 || y - th > hh) return false;
      if (!force && used.some(u => Math.abs(u[0] - x) < u[2] + tw && Math.abs(u[1] - y) < u[3] + th)) return false;
      used.push([x, y, tw, th]);
      c.globalAlpha = alpha; c.lineJoin = 'round'; c.lineWidth = 3 * d;
      c.strokeStyle = 'rgba(15,20,30,.88)'; c.strokeText(text, x, y);
      c.fillStyle = force ? '#f2c14e' : '#fff'; c.fillText(text, x, y); c.globalAlpha = 1;
      return true;
    };
    const selectedShrine = U.sel && SW.Shrines.list.find(o => o.id === U.sel && SW.Shrines.isFound(o.id));
    if (selectedShrine) lab(SW.Shrines.name(selectedShrine.id), X(selectedShrine.x), Y(selectedShrine.y) + 18 * d, 1, 0, true);
    const poiNames = W.POI.map(o => SW.t('poi_' + o.id));
    for (let r = 0; r < W.CEN.length; r++) { const n = SW.t('reg_' + r), m = W.CEN[r]; if (m && (v.z < 1.35 || poiNames.indexOf(n) < 0)) lab(n, X(m[0]), Y(m[1]) - 14 * d, U.seen.has(r) ? 1 : .75, 1); } // gleichnamige Orte nicht doppelt beschriften
    // Orte: Symbole bleiben sichtbar; Beschriftungen erscheinen erst ab mittlerem Zoom.
    const pois = W.POI.slice().sort((a, b) => (KIND[b.id] ? 1 : 0) - (KIND[a.id] ? 1 : 0) || U.disc.has(b.id) - U.disc.has(a.id));
    pois.slice().reverse().forEach(o => poiIcon(c, KIND[o.id] || 'n', X(o.x), Y(o.y), 7 * d, U.disc.has(o.id), d));
    if (v.z >= 1.35) pois.forEach(o => {
      const x = X(o.x), y = Y(o.y), got = U.disc.has(o.id), name = SW.t('poi_' + o.id);
      const offsets = KIND[o.id] ? [17, -13, 31, -27] : [16, -12];
      for (const dy of offsets) if (lab(name, x, y + dy * d, got ? 1 : .8, 0, false, 11)) break;
    });
    const shrineLabels = [];
    SW.Shrines.list.forEach(o => {
      if (!SW.Shrines.isFound(o.id)) return;
      const x = X(o.x), y = Y(o.y), r = 3 * d, on = SW.Shrines.isOn(o.id);
      c.fillStyle = on ? '#e0452f' : '#8a8f9c'; c.strokeStyle = '#fff'; c.lineWidth = 1.5 * d;
      c.fillRect(x - r, y - r, r * 2, r * 2); c.strokeRect(x - r, y - r, r * 2, r * 2);
      if (U.sel === o.id) { c.strokeStyle = '#f2c14e'; c.lineWidth = 3 * d; c.beginPath(); c.arc(x, y, r * 2, 0, 6.2832); c.stroke(); }
      const nearCenter = Math.abs(x - s / 2) <= s * .32 && Math.abs(y - hh / 2) <= hh * .32;
      if (v.z >= 3.5 || (v.z >= 2.5 && nearCenter)) shrineLabels.push({ o, x, y, center: Math.hypot(x - s / 2, y - hh / 2) });
    });
    // Bei dicht liegenden Schreinen zuerst den Bildschirmmittelpunkt beschriften; Kollisionen werden ausgelassen.
    shrineLabels.sort((a, b) => a.center - b.center);
    shrineLabels.forEach(q => lab(SW.Shrines.name(q.o.id), q.x, q.y + 18 * d, 1, 0));
    if(SW.Inscriptions&&SW.Inscriptions.gateVisible()){const g=SW.Inscriptions.gate,x=X(g.x),y=Y(g.y),r=8*d;c.strokeStyle='#e2c47e';c.lineWidth=2.2*d;c.strokeRect(x-r,y-r,r*2,r*2);c.fillStyle='#e2c47e';c.fillRect(x-r*.58,y-r*.8,r*.2,r*1.6);c.fillRect(x+r*.38,y-r*.8,r*.2,r*1.6);c.fillRect(x-r*.7,y-r*.96,r*1.4,r*.2);if(v.z>=1.35){const s=SW.t('gate_title');c.font='700 '+(11*d)+'px sans-serif';c.lineJoin='round';c.lineWidth=3*d;c.strokeStyle='rgba(15,20,30,.85)';c.strokeText(s,x,y+25*d);c.fillStyle='#fff';c.fillText(s,x,y+25*d);}}
    if (SW.Quests) SW.Quests.targets().forEach(o => {
      c.fillStyle = '#6fd36f'; c.strokeStyle = '#000'; c.lineWidth = 1.5 * d; c.beginPath(); c.arc(X(o.x), Y(o.y), 6 * d, 0, 6.2832); c.fill(); c.stroke();
    });
    if (SW.Towers && SW.Towers.list.length) SW.Towers.list.forEach(t => { // Wachtuerme als goldene Turmspitzen
      const x = X(t.x), y = Y(t.y), r = 4.5 * d, got = SW.Towers.isFound(t.id);
      c.fillStyle = got ? '#d8ae35' : 'rgba(216,174,53,.6)'; c.strokeStyle = '#221806'; c.lineWidth = 1.6 * d;
      c.beginPath(); c.moveTo(x, y - r * 1.7); c.lineTo(x + r, y - r * .3); c.lineTo(x + r * .5, y + r * 1.3); c.lineTo(x - r * .5, y + r * 1.3); c.lineTo(x - r, y - r * .3); c.closePath(); c.fill(); c.stroke();
      if (v.z >= 2.2) lab(t.name, x, y + 17 * d, got ? 1 : .8, 0, false, 10);
    });
    U.pins.forEach((q, i) => { // Markierung: gelber Tropfen mit Nummer
      const x = X(q.x), y = Y(q.y), r = 8 * d; c.fillStyle = '#f2c14e'; c.strokeStyle = '#1a1a1a'; c.lineWidth = 1.5 * d;
      c.beginPath(); c.arc(x, y - r * 1.5, r, 0, 6.2832); c.moveTo(x - r * .7, y - r * .9); c.lineTo(x, y); c.lineTo(x + r * .7, y - r * .9); c.fill(); c.stroke();
      c.fillStyle = '#1a1a1a'; c.font = 'bold ' + (10 * d) + 'px sans-serif'; c.fillText(String(i + 1), x, y - r * 1.5 + 3.5 * d);
      if (U.pin === i) { c.strokeStyle = '#fff'; c.lineWidth = 2.5 * d; c.beginPath(); c.arc(x, y - r * 1.5, r * 1.6, 0, 6.2832); c.stroke(); }
    });
    c.fillStyle = '#e0452f'; c.strokeStyle = '#fff'; c.lineWidth = 2 * d; c.beginPath(); c.arc(X(p.x), Y(p.y), 5 * d, 0, 6.2832); c.fill(); c.stroke();
    // eigene Position als Koordinaten (Kacheln, Weltmaß CFG.W x CFG.H): weisse Schrift
    // mit Kontur, kein dunkles Rechteck dahinter (0.99.60).
    const pt = 'X ' + Math.floor(p.x) + ' · Y ' + Math.floor(p.y); c.font = (13 * d) + 'px sans-serif'; c.textAlign = 'left';
    c.lineJoin = 'round'; c.lineWidth = 3 * d; c.strokeStyle = 'rgba(0,0,0,.85)'; c.strokeText(pt, 22 * d, 38 * d); c.fillStyle = '#fff'; c.fillText(pt, 22 * d, 38 * d); c.textAlign = 'center';
    // Legende unten links (ueber dem Holzstab und dem Papierrand)
    c.font = (11 * d) + 'px sans-serif'; c.textAlign = 'left'; let lx = 20 * d; const ly = hh - 30 * d;
    [['v', 'leg_village'], ['t', 'leg_temple'], ['c', 'leg_camp'], ['n', 'leg_place']].forEach(e => {
      const t = SW.t(e[1]), w = c.measureText(t).width; c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(lx - 4 * d, ly - 11 * d, 28 * d + w, 22 * d);
      poiIcon(c, e[0], lx + 7 * d, ly, 7 * d, true, d); c.fillStyle = '#fff'; c.fillText(t, lx + 20 * d, ly + 4 * d); lx += 36 * d + w;
    });
    { // Legende: Wachturm
      const t = SW.t('leg_tower'), w = c.measureText(t).width, x = lx + 7 * d, y = ly, r = 5 * d;
      c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(lx - 4 * d, ly - 11 * d, 28 * d + w, 22 * d);
      c.fillStyle = '#d8ae35'; c.strokeStyle = '#221806'; c.lineWidth = 1.4 * d;
      c.beginPath(); c.moveTo(x, y - r * 1.7); c.lineTo(x + r, y - r * .3); c.lineTo(x + r * .5, y + r * 1.3); c.lineTo(x - r * .5, y + r * 1.3); c.lineTo(x - r, y - r * .3); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#fff'; c.fillText(t, lx + 20 * d, ly + 4 * d);
    }
    c.textAlign = 'center';
  }

  U.update = function (dt) {
    const p = SW.Player;
    try {
      const H = SW.WCombat && SW.WCombat.hp ? SW.WCombat.hp() : null;
      // 0.99.57: Im Weltkampf zeigt der Ring die Kampf-Ausdauer (Angriffe, Ausweichen),
      // ausserhalb die Lauf-Ausdauer.
      const K = SW.WCombat && SW.WCombat.active && SW.WCombat.ki ? SW.WCombat.ki() : null;
      const kiFrac = K && K.max > 0 ? K.ki / K.max : p.stamina / (p.maxStamina || 100);
      U.setVitals(H && H.max > 1 ? H.hp / H.max : 1, kiFrac, H && H.max);
    } catch (e) { /* Anzeige ist optional */ }
    if (SW.Seasons && SW.Seasons.update) SW.Seasons.update(); // Jahreszeit: Banner + Autosave beim Wechsel
    const three = !!(SW.World3D && SW.World3D.active && SW.World3D.active());
    if (U._three !== three) {
      U._three = three;
      const jb = $('world-jump');
      if (jb) jb.style.display = '';              // Sprung gibt es in 2D (einmal) und 3D (dreimal)
    }
    stepOverview();
    const r = W.regionAt(Math.floor(p.x), Math.floor(p.y));
    if (r !== reg) {
      const first = reg === -1, fresh = !U.seen.has(r); reg = r; U.seen.add(r); showBanner(SW.t('reg_' + r));
      if (!first) { if (fresh) explore(XP_REGION); SW.Save.touch(); } // Autosave bei jedem Gebietswechsel
    }
    W.POI.forEach(o => {
      if (!U.disc.has(o.id) && Math.hypot(o.x - p.x, o.y - p.y) < 40) { U.disc.add(o.id); showBanner(SW.t('discovered', SW.t('poi_' + o.id))); explore(XP_POI); SW.Save.touch(); }
    });
    if (bt > 0) { bt -= dt; if (bt <= 0) banner.style.opacity = 0; }
    const zh = three && SW.World3D && SW.World3D.heightAt ? Math.round(SW.World3D.heightAt(p.x, p.y)) : 0; // Hoehe (Z) zwischen X und Y
    const pk = 'X ' + Math.floor(p.x) + ' · Z ' + zh + ' · Y ' + Math.floor(p.y);
    if (pk !== posK) { posK = pk; posEl.textContent = pk; }
    const sk = SW.Seasons ? SW.Seasons.name() + ' · ' + SW.t('time_' + SW.Time.period()) : '';
    if (sk !== seasonK) { seasonK = sk; seasonEl.textContent = sk; }
    // Blickrichtung der Karte weich nachziehen (kein Sprung bei Richtungswechsel).
    const faceNow = p.face || 0;
    if (miniFace == null) miniFace = faceNow;
    miniFace = U.angleStep(miniFace, faceNow, Math.min(1, Math.max(0, dt) * 12));
    mt -= dt; if (mt <= 0) { mt = .05; drawMini(p); }
    if (open) { mapT -= dt; if (mapT <= 0) { mapT = .3; drawMap(); } }
  };
  return U;
})();