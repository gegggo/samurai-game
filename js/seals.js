'use strict';
SW.Seals = (function () {
  const D = SW.Data, T = (k, n) => SW.t(k, n), TAU = 6.2832, found = new Set();
  const list = (D.spots || []).filter(s => s.seal && s.seal !== 'final');
  const altar = Object.assign({ id: 'five_seals_altar', region: 6, x: 800, y: 2320 }, D.sealAltar || {});
  const portal = Object.assign({ id: 'final_boss_portal', region: 6, x: 850, y: 2320 }, D.sealPortal || {});
  let deposited = false, portalOpen = false;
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
    found.add(spot.seal); if (SW.Save) SW.Save.touch(); return spot.seal;
  };
  S.nearAltar = p => S.altarVisible() && SW.Quests && SW.Quests.status('main_altar') === 'active' && Math.hypot(p.x - altar.x, p.y - altar.y) < 2.8 ? altar : null;
  S.deposit = function () {
    if (deposited || found.size !== list.length || !SW.Quests || SW.Quests.status('main_altar') !== 'active') return false;
    deposited = true; portalOpen = true; if (SW.Save) SW.Save.touch(); return true;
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
    const colors = ['#d84b4b','#55b978','#777b8d','#65b8e8','#b77be0'];
    c.save(); c.fillStyle = '#292b32'; c.fillRect(x-u*.75,y-u*.12,u*1.5,u*.42);
    c.fillStyle = '#77716a'; c.fillRect(x-u*.58,y-u*.48,u*1.16,u*.4);
    for(let i=0;i<5;i++){const xx=x+(i-2)*u*.22, yy=y-u*(.72+Math.sin(time*2+i)*.025);c.fillStyle=colors[i];c.beginPath();c.moveTo(xx,yy-u*.18);c.lineTo(xx+u*.12,yy);c.lineTo(xx,yy+u*.16);c.lineTo(xx-u*.12,yy);c.closePath();c.fill();}
    c.strokeStyle=deposited?'#f8e6a2':'#9a927f';c.lineWidth=Math.max(1,u*.045);c.strokeRect(x-u*.62,y-u*.48,u*1.24,u*.4);c.restore();
  };
  S.drawPortal = function (c, x, y, u, time) { // Monumentales Fuenf-Siegel-Tor mit animiertem Riss

    const pulse = .5 + .5 * Math.sin(time * 2.4), glow = portalOpen;
    c.save(); c.translate(x, y);
    c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(0, u * .04, u * 1.65, u * .34, 0, 0, TAU); c.fill();
    c.strokeStyle = glow ? 'rgba(176,126,235,' + (.3 + pulse * .3) + ')' : 'rgba(165,145,112,.38)'; c.lineWidth = Math.max(1, u * .035);
    for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(0, u * .02, u * (1.25 - i * .2), u * (.24 - i * .035), 0, 0, TAU); c.stroke(); }
    c.fillStyle = '#292735'; c.fillRect(-u * 1.18, -u * .12, u * 2.36, u * .2);
    c.fillStyle = '#55515d'; c.fillRect(-u * 1.08, -u * .3, u * 2.16, u * .18);
    for (const side of [-1, 1]) {
      const px = side * u * .82;
      c.fillStyle = '#282631'; c.fillRect(px - u * .25, -u * 2.72, u * .5, u * 2.55);
      c.fillStyle = '#625d68'; c.fillRect(px - u * .2, -u * 2.68, u * .13, u * 2.48);
      c.fillStyle = '#827b82'; c.fillRect(px - u * .34, -u * 2.78, u * .68, u * .16);
      c.fillStyle = '#24222d'; c.fillRect(px - u * .31, -u * .5, u * .62, u * .22);
      c.strokeStyle = glow ? '#bd8af0' : '#9a8769'; c.globalAlpha = glow ? .85 : .45; c.lineWidth = Math.max(1, u * .035);
      c.beginPath(); c.moveTo(px, -u * 2.35); c.lineTo(px - side * u * .07, -u * 1.95); c.lineTo(px, -u * 1.55); c.lineTo(px + side * u * .07, -u * 1.15); c.stroke(); c.globalAlpha = 1;
    }
    c.fillStyle = '#34313c'; c.beginPath(); c.moveTo(-u * 1.28, -u * 2.68); c.lineTo(-u * 1.48, -u * 2.94); c.quadraticCurveTo(0, -u * 3.36, u * 1.48, -u * 2.94); c.lineTo(u * 1.28, -u * 2.68); c.quadraticCurveTo(0, -u * 3.02, -u * 1.28, -u * 2.68); c.closePath(); c.fill();
    c.fillStyle = '#817989'; c.fillRect(-u * 1.12, -u * 2.76, u * 2.24, u * .12); c.fillStyle = '#b89b63'; c.fillRect(-u * 1.02, -u * 2.59, u * 2.04, u * .07);
    c.fillStyle = '#100d1b'; c.beginPath(); c.moveTo(-u * .62, -u * .28); c.lineTo(-u * .62, -u * 2.25); c.quadraticCurveTo(0, -u * 2.9, u * .62, -u * 2.25); c.lineTo(u * .62, -u * .28); c.closePath(); c.fill();
    if (glow) {
      const g = c.createRadialGradient(0, -u * 1.55, u * .08, 0, -u * 1.55, u * 1.0);
      g.addColorStop(0, 'rgba(239,215,255,.98)'); g.addColorStop(.28, 'rgba(173,91,225,.86)'); g.addColorStop(.68, 'rgba(83,48,150,.7)'); g.addColorStop(1, 'rgba(22,16,42,.12)');
      c.fillStyle = g; c.beginPath(); c.ellipse(0, -u * 1.52, u * .57, u * 1.12, 0, 0, TAU); c.fill();
      c.save(); c.globalAlpha = .5 + pulse * .35; c.strokeStyle = '#e7c4ff'; c.lineWidth = u * .055; c.beginPath(); c.ellipse(0, -u * 1.52, u * (.38 + pulse * .08), u * 1.0, time * .35, 0, TAU); c.stroke();
      c.strokeStyle = '#9b6bd2'; c.lineWidth = u * .035; c.beginPath(); c.ellipse(0, -u * 1.52, u * .48, u * .88, -time * .5, 0, TAU); c.stroke(); c.restore();
      const colors = ['#e85a66','#62cf8a','#777f9b','#65c9f2','#c18aff'];
      for (let i = 0; i < 5; i++) { const a = time * .55 + i * TAU / 5, rr = u * (1.02 + .08 * Math.sin(time * 2 + i)), sx = Math.cos(a) * rr, sy = -u * 1.55 + Math.sin(a) * u * .72; c.save(); c.translate(sx, sy); c.rotate(a + time); c.fillStyle = colors[i]; c.shadowColor = colors[i]; c.shadowBlur = u * .22; c.beginPath(); c.moveTo(0, -u * .17); c.lineTo(u * .11, 0); c.lineTo(0, u * .17); c.lineTo(-u * .11, 0); c.closePath(); c.fill(); c.restore(); }
      c.globalAlpha = .5 + pulse * .35; c.strokeStyle = '#d7b4ff'; c.lineWidth = u * .045; c.beginPath(); c.moveTo(-u * .46, -u * 1.12); c.quadraticCurveTo(0, -u * 1.55 + Math.sin(time * 3) * u * .16, u * .46, -u * 1.9); c.stroke(); c.globalAlpha = 1;
    } else {
      c.strokeStyle = '#8b795e'; c.lineWidth = u * .07; c.stroke();
      for (let i = 0; i < 5; i++) { const xx = (i - 2) * u * .22; c.fillStyle = ['#8c4545','#477d59','#686d80','#477c9a','#80609a'][i]; c.beginPath(); c.arc(xx, -u * .28, u * .075, 0, TAU); c.fill(); }
      c.globalAlpha = .35 + pulse * .2; c.strokeStyle = '#b49a65'; c.lineWidth = u * .025; c.beginPath(); c.arc(0, -u * 1.45, u * .38, time, time + Math.PI * 1.5); c.stroke(); c.globalAlpha = 1;
    }
    c.restore();
  };
  S.dump = () => ({ found: Array.from(found), deposited, portalOpen });
  S.load = function (d) {
    found.clear(); if (d && Array.isArray(d.found)) d.found.forEach(id => { if (list.some(s => s.seal === id)) found.add(id); });
    deposited = !!(d && d.deposited && found.size === list.length); portalOpen = !!(d && d.portalOpen && deposited);
    list.forEach(s => { if (found.has(s.seal)) { const spot = SW.Combat && SW.Combat.spot(s.id); if (spot) spot.dead = true; } });
  };
  return S;
})();
