'use strict';
SW.Seals = (function () {
  const D = SW.Data, T = (k, n) => SW.t(k, n), TAU = 6.2832, found = new Set();
  const list = (D.spots || []).filter(s => s.seal && s.seal !== 'final');
  // Das Endportal ersetzt nach dem Fuenf-Siegel-Ritual das bereits geoeffnete Vergessene Tor.
  // Der Altar steht direkt daneben, statt 40-90 Welteinheiten entfernt.
  const gatePoint = SW.Inscriptions && SW.Inscriptions.gate ? SW.Inscriptions.gate : (D.forgottenGate || { x: 760, y: 2320 });
  const portal = Object.assign({ id: 'final_boss_portal', region: 6, x: gatePoint.x, y: gatePoint.y }, D.sealPortal || {});
  portal.x = gatePoint.x; portal.y = gatePoint.y;
  const altar = Object.assign({ id: 'five_seals_altar', region: 6, x: portal.x + 3.4, y: portal.y }, D.sealAltar || {});
  altar.x = portal.x + 3.4; altar.y = portal.y;
  const portalSprite = new Image(), altarSprite = new Image();
  portalSprite.src = 'assets/images/sprites/final-portal.svg';\n  altarSprite.src = 'assets/images/sprites/gem-altar.svg';\n  let deposited = false, portalOpen = false;
  const S = { list, altar, portal };
  S.count = () => found.size;
  S.isDeposited = () => deposited;
  S.isOpen = () => portalOpen;
  S.altarVisible = () => !!(SW.Inscriptions && SW.Inscriptions.isGateOpened());
  S.bossesVisible = () => !!(SW.Quests && SW.Quests.st.main_seals === 'active');
  S.visibleBoss = spot => spot && (spot.seal === 'final' ? portalOpen : S.bossesVisible());
  S.targets = () => list.filter(s => !s.dead && !found.has(s.seal)).map(s => { const p = SW.Combat && SW.Combat.spot(s.id); return { x: p ? p.x : s.x, y: p ? p.y : s.y }; });
  S.bossDefeated = function (spot) {
    if (!spot || !spot.seal || spot.seal === 'final' || !list.some(s => s.id === spot.id) || found.has(spot.seal)) return null;
    found.add(spot.seal);
    if (SW.Inv && !SW.Inv.bag['seal_gem_' + spot.seal]) SW.Inv.add('seal_gem_' + spot.seal, 1);
    if (SW.Save) SW.Save.touch(); return spot.seal;
  };
  S.ALTAR_RANGE = 8.5;
  S.nearAltar = p => S.altarVisible() && !deposited && SW.Quests &&
    SW.Quests.status('main_altar') === 'active' && Math.hypot(p.x - altar.x, p.y - altar.y) < S.ALTAR_RANGE ? altar : null;
  // Portalinteraktion wie bei Schreinen: erst in direkter Reichweite (2,3 Tiles).
  // So kann der Endboss nicht aus der Ferne gestartet werden.
  S.PORTAL_RANGE = 2.3;
  S.nearPortal = p => portalOpen && Math.hypot(p.x - portal.x, p.y - portal.y) < S.PORTAL_RANGE ? portal : null;
  S.enterPortal = function () {
    if (!portalOpen) return false;
    if (SW.Quests && SW.Quests.status('main_final') !== 'active' && SW.Quests.status('main_final') !== 'done') SW.Quests.accept('main_final');
    const boss = SW.Combat && SW.Combat.spot('e_final_boss');
    if (!boss || boss.dead || SW.Combat.active) return false;
    SW.Combat.start(boss); return true;
  };
  // Einheitlicher Interaktionspfad wie SW.Shrines.interact().
  S.interactPortal = () => S.enterPortal();
  S.deposit = function () {
    if (deposited || found.size !== list.length || !SW.Quests || SW.Quests.status('main_altar') !== 'active') return false;
    deposited = true; portalOpen = true;
    if (SW.Inv) list.forEach(s => { const id = 'seal_gem_' + s.seal; if (SW.Inv.bag[id]) SW.Inv.remove(id, 1); });
    if (SW.Save) SW.Save.touch(); return true;
  };
  S.interactAltar = function () {
    if (found.size !== list.length) { if (SW.UI) SW.UI.banner(T('seal_altar_need') + ' ' + T('seal_progress', found.size)); return false; }
    if (!S.deposit()) return false;
    SW.Quests.complete('main_altar'); SW.Quests.accept('main_final');
    if (SW.UI) SW.UI.banner(T('seal_deposited'));
    return true;
  };
  S.blocks = (x, y) => S.altarVisible() && !portalOpen && Math.abs(x - portal.x) < 1.2 && Math.abs(y - portal.y) < .8;
  S.drawAltar = function (c, x, y, u, time) {
    if (altarSprite.complete && altarSprite.naturalWidth) { c.save(); c.imageSmoothingEnabled = false; const w = Math.round(u * 4.4), h = Math.round(u * 4.0); c.drawImage(altarSprite, Math.round(x - w / 2), Math.round(y - h + u * .2), w, h); c.restore(); return; }
    const colors = ['#d84b4b','#55b978','#777b8d','#65b8e8','#b77be0'];
    c.save(); c.fillStyle = '#292b32'; c.fillRect(x-u*.75,y-u*.12,u*1.5,u*.42);
    c.fillStyle = '#77716a'; c.fillRect(x-u*.58,y-u*.48,u*1.16,u*.4);
    for(let i=0;i<5;i++){const xx=x+(i-2)*u*.22, yy=y-u*(.72+Math.sin(time*2+i)*.025);c.fillStyle=colors[i];c.beginPath();c.moveTo(xx,yy-u*.18);c.lineTo(xx+u*.12,yy);c.lineTo(xx,yy+u*.16);c.lineTo(xx-u*.12,yy);c.closePath();c.fill();}
    c.strokeStyle=deposited?'#f8e6a2':'#9a927f';c.lineWidth=Math.max(1,u*.045);c.strokeRect(x-u*.62,y-u*.48,u*1.24,u*.4);c.restore();
  };
  S.drawPortal = function (c, x, y, u, time) {
    if (portalSprite.complete && portalSprite.naturalWidth) { c.save(); c.imageSmoothingEnabled = false; const w = Math.round(u * 4.2), h = Math.round(u * 4.85); c.drawImage(portalSprite, Math.round(x - w / 2), Math.round(y - h + u * .2), w, h); if (portalOpen) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = .12 + .06 * Math.sin(time * 2.4); c.fillStyle = '#d99cff'; c.fillRect(Math.round(x - w * .28), Math.round(y - h * .72), Math.round(w * .56), Math.round(h * .55)); } c.restore(); return; }
    const pulse = .5 + .5 * Math.sin(time * 2.4), colors = ['#e85a66','#62cf8a','#8994b8','#65c9f2','#c18aff'];
    c.save(); c.translate(x, y);
    // Großer, eigenständiger Fünf-Siegel-Schrein: Sockel und Stufen
    c.fillStyle = 'rgba(0,0,0,.42)'; c.beginPath(); c.ellipse(0, u*.08, u*2.15, u*.42, 0, 0, TAU); c.fill();
    c.fillStyle = '#24232e'; c.fillRect(-u*1.72,-u*.16,u*3.44,u*.34);
    c.fillStyle = '#77717b'; c.fillRect(-u*1.55,-u*.34,u*3.1,u*.18);
    c.fillStyle = '#393541'; c.fillRect(-u*1.34,-u*2.95,u*2.68,u*2.62);
    c.fillStyle = '#827b88'; c.fillRect(-u*1.24,-u*2.88,u*.16,u*2.48); c.fillRect(u*1.08,-u*2.88,u*.16,u*2.48);
    c.fillStyle = '#24212e'; c.fillRect(-u*1.1,-u*2.78,u*2.2,u*2.34);
    // Torii-Dach mit deutlich sichtbaren Querbalken
    c.fillStyle = '#27232f'; c.beginPath(); c.moveTo(-u*1.78,-u*2.72); c.lineTo(-u*1.48,-u*3.08); c.quadraticCurveTo(0,-u*3.38,u*1.48,-u*3.08); c.lineTo(u*1.78,-u*2.72); c.lineTo(u*1.58,-u*2.62); c.quadraticCurveTo(0,-u*2.98,-u*1.58,-u*2.62); c.closePath(); c.fill();
    c.fillStyle = '#a18c6b'; c.fillRect(-u*1.62,-u*2.66,u*3.24,u*.13);
    c.fillStyle = '#51475f'; c.fillRect(-u*1.2,-u*2.48,u*2.4,u*.12);
    // Innenraum bleibt als geschlossenes Tor erkennbar, wird beim Öffnen zum Energieriss
    if (portalOpen) {
      const g = c.createRadialGradient(0,-u*1.55,u*.05,0,-u*1.55,u*1.3);
      g.addColorStop(0,'rgba(250,229,255,.98)'); g.addColorStop(.24,'rgba(191,111,245,.94)'); g.addColorStop(.62,'rgba(102,55,176,.84)'); g.addColorStop(1,'rgba(23,14,43,.08)');
      c.fillStyle = g; c.fillRect(-u*.96,-u*2.42,u*1.92,u*2.18);
      c.save(); c.globalAlpha=.72+pulse*.22; c.strokeStyle='#e7c4ff'; c.lineWidth=u*.065;
      c.beginPath(); c.moveTo(-u*.68,-u*.35); c.quadraticCurveTo(-u*.12,-u*1.05,u*.2,-u*1.45); c.quadraticCurveTo(u*.75,-u*2.02,u*.42,-u*2.36); c.stroke();
      c.strokeStyle='#a56be5'; c.lineWidth=u*.035; c.beginPath(); c.ellipse(0,-u*1.42,u*.78,u*1.02,time*.3,0,TAU); c.stroke(); c.restore();
    } else {
      c.fillStyle = '#11101a'; c.fillRect(-u*.96,-u*2.42,u*1.92,u*2.18);
      c.strokeStyle = '#7f6a91'; c.lineWidth=u*.045; c.strokeRect(-u*.96,-u*2.42,u*1.92,u*2.18);
      c.globalAlpha=.55+pulse*.18; c.fillStyle='#54405f'; c.fillRect(-u*.08,-u*2.32,u*.16,u*1.98); c.globalAlpha=1;
    }
    // Fünf große Edelsteine direkt am Torbogen
    for(let i=0;i<5;i++){
      const xx=(i-2)*u*.43, yy=-u*2.58-Math.sin(time*1.7+i)*u*.035;
      c.save(); c.translate(xx,yy); c.rotate(Math.PI/4); c.fillStyle=colors[i]; c.shadowColor=colors[i]; c.shadowBlur=u*(portalOpen?.3:.12);
      c.fillRect(-u*.12,-u*.12,u*.24,u*.24); c.restore();
    }
    // Leuchtende Runen auf beiden Pfeilern
    for(let side of [-1,1]) for(let i=0;i<3;i++){
      c.globalAlpha=.5+pulse*.25; c.strokeStyle=colors[(i+(side>0?2:0))%5]; c.lineWidth=u*.035;
      c.beginPath(); c.moveTo(side*u*1.16,-u*(.72+i*.58)); c.lineTo(side*u*1.02,-u*(.82+i*.58)); c.lineTo(side*u*1.16,-u*(.94+i*.58)); c.stroke();
    }
    c.globalAlpha=1; c.restore();
  };
  S.dump = () => ({ found: Array.from(found), deposited, portalOpen });
  S.load = function (d) {
    found.clear(); if (d && Array.isArray(d.found)) d.found.forEach(id => { if (list.some(s => s.seal === id)) found.add(id); });
    deposited = !!(d && d.deposited && found.size === list.length); portalOpen = !!(d && d.portalOpen && deposited);
    if (SW.Inv) list.forEach(s => { const id = 'seal_gem_' + s.seal; if (found.has(s.seal) && !deposited && !SW.Inv.bag[id]) SW.Inv.add(id, 1); else if (deposited && SW.Inv.bag[id]) SW.Inv.remove(id, SW.Inv.bag[id]); });
    list.forEach(s => { if (found.has(s.seal)) { const spot = SW.Combat && SW.Combat.spot(s.id); if (spot) spot.dead = true; } });
  };
  return S;
})();
