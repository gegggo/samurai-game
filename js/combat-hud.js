'use strict';
// Kampf-HUD (0.99.57): Eine gemeinsame Anzeige fuer Arena- und Duellkampf.
// Links oben: Leben und Ausdauer mit Zahlen, verzoegertem Schadensrest,
// Trefferblitz, Regenerationspuls und kritischem Warnzustand.
// Rechts oben: Gegner-/Bossbalken mit Phasenmarken. Bei schmalen Displays
// rutscht der Bossbalken unter das Spielerpanel, statt es zu ueberlagern.
SW.CombatHud = (function () {
  const H = {};
  let prevHp = null, prevKi = null, lastMaxHp = 0, lagHp = null, lagUntil = 0, regenUntil = 0, hitUntil = 0, kiHitUntil = 0, last = null;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const T = (en, ger) => (SW.lang === 'de' ? ger : en);

  H.reset = function () {
    prevHp = null; prevKi = null; lastMaxHp = 0; lagHp = null; lagUntil = 0; regenUntil = 0; hitUntil = 0; kiHitUntil = 0; last = null;
  };
  H.debug = function () { return last ? Object.assign({}, last) : null; };

  // Rechtecke des HUD in Canvas-Pixeln. draw() nutzt dieselbe Rechnung;
  // Tests koennen so Ueberlappungen und Bildschirmraender pruefen.
  H.layout = function (cw, ch, hasBoss) {
    const dpr = SW.dpr || 1;
    const fs = clamp(ch * .026, 9.5 * dpr, 12.5 * dpr);
    const marginX = Math.max(40 * dpr, cw * .035), marginY = Math.max(8 * dpr, ch * .022);
    const gap = Math.max(8 * dpr, ch * .025);
    const pw = Math.min(cw * .27, 300 * dpr), ph = fs * 6.1;
    const px = marginX, py = marginY, barH = Math.max(9 * dpr, fs * .9);
    const out = { dpr: dpr, fs: fs, marginX: marginX, marginY: marginY, gap: gap, pw: pw, ph: ph, px: px, py: py, barH: barH,
      player: { x: px, y: py, w: pw, h: ph }, boss: null };
    if (hasBoss) {
      const bw = Math.max(160 * dpr, Math.min(cw * .40, 420 * dpr)), bph = fs * 4.35;
      let bx = cw - marginX - bw, by = marginY;
      if (bx < px + pw + gap) { bx = marginX; by = py + ph + gap; }
      out.boss = { x: bx, y: by, w: bw, h: bph };
    }
    return out;
  };

  function rr(c, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    c.beginPath();
    c.moveTo(x + r, y);
    c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  }
  function txt(c, s, x, y, size, col, align, weight) {
    c.font = (weight || 700) + ' ' + Math.max(8, Math.round(size)) + 'px system-ui,-apple-system,sans-serif';
    c.textAlign = align || 'left'; c.textBaseline = 'middle';
    c.fillStyle = 'rgba(0,0,0,.72)'; c.fillText(s, x + Math.max(1, size * .05), y + Math.max(1, size * .05));
    c.fillStyle = col; c.fillText(s, x, y);
  }

  H.draw = function (c, cw, ch, time, d) {
    if (!c || !d) return;
    const dpr = SW.dpr || 1;
    const hpMax = Math.max(1, Number(d.maxHp) || 1), kiMax = Math.max(1, Number(d.maxKi) || 1);
    const hp = clamp(Number(d.hp) || 0, 0, hpMax), ki = clamp(Number(d.ki) || 0, 0, kiMax);
    if (prevHp == null || Math.abs(hpMax - lastMaxHp) > .01) {
      prevHp = hp; prevKi = ki; lastMaxHp = hpMax; lagHp = hp; lagUntil = 0; regenUntil = 0; hitUntil = 0; kiHitUntil = 0;
    }
    if (hp < prevHp - .01) { lagHp = prevHp; lagUntil = time + .55; hitUntil = time + .18; }
    if (hp > prevHp + .01) lagHp = hp;
    if (lagHp == null || lagHp < hp) lagHp = hp;
    if (time > lagUntil) lagHp = hp;
    if (ki < prevKi - .05) kiHitUntil = time + .18;
    if (ki > prevKi + .02) regenUntil = time + .25;
    prevHp = hp; prevKi = ki;
    const crit = hp / hpMax <= .25;
    const pulse = .5 + .5 * Math.sin(time * 7);

    const L = H.layout(cw, ch, !!d.boss);
    const fs = L.fs, marginX = L.marginX, marginY = L.marginY;
    const pw = L.pw, ph = L.ph, px = L.px, py = L.py, barH = L.barH;
    const padX = fs * .65, inner = pw - padX * 2;

    c.save();
    // Kritischer Zustand: dezenter roter Rand, kein Vollbild-Blitz.
    if (crit) {
      const a = (0.06 + 0.09 * pulse) * clamp((.25 - hp / hpMax) / .25 + .35, 0, 1);
      const edge = Math.max(5 * dpr, cw * .009);
      c.fillStyle = 'rgba(200,24,18,' + a.toFixed(3) + ')';
      c.fillRect(0, 0, cw, edge); c.fillRect(0, ch - edge, cw, edge);
      c.fillRect(0, 0, edge, ch); c.fillRect(cw - edge, 0, edge, ch);
    }

    // Spielerpanel
    rr(c, px, py, pw, ph, fs * .45); c.fillStyle = 'rgba(10,9,13,.76)'; c.fill();
    c.lineWidth = Math.max(1, 1.2 * dpr);
    c.strokeStyle = crit ? 'rgba(255,90,70,' + (.55 + .35 * pulse).toFixed(3) + ')' : 'rgba(232,224,208,.38)';
    c.stroke();
    if (hitUntil > time) {
      rr(c, px, py, pw, ph, fs * .45);
      c.fillStyle = 'rgba(255,80,60,' + ((hitUntil - time) / .18 * .24).toFixed(3) + ')'; c.fill();
    }
    const hpY = py + fs * .55;
    txt(c, SW.t('hud_hp'), px + padX, hpY, fs, crit ? '#ff9a8a' : '#f4ecd8', 'left', 700);
    txt(c, Math.ceil(hp) + ' / ' + Math.round(hpMax), px + pw - padX, hpY, fs, crit ? '#ffb0a0' : '#f4ecd8', 'right', 700);
    const hy = py + fs * 1.55;
    rr(c, px + padX, hy, inner, barH, barH / 2); c.fillStyle = 'rgba(36,12,12,.92)'; c.fill();
    const lagFrac = clamp((lagHp == null ? hp : lagHp) / hpMax, 0, 1), hpFrac = clamp(hp / hpMax, 0, 1);
    if (lagFrac > hpFrac + .002) {
      rr(c, px + padX, hy, Math.max(barH, inner * lagFrac), barH, barH / 2);
      c.fillStyle = 'rgba(255,214,130,.88)'; c.fill();
    }
    if (hpFrac > 0) {
      rr(c, px + padX, hy, Math.max(barH, inner * hpFrac), barH, barH / 2);
      c.fillStyle = crit ? 'rgb(255,' + Math.round(58 + 42 * pulse) + ',48)' : '#d84a3a'; c.fill();
    }
    c.fillStyle = 'rgba(255,255,255,.20)';
    c.fillRect(px + padX + barH * .25, hy + barH * .18, Math.max(0, inner * hpFrac - barH * .5), Math.max(1, barH * .20));
    c.fillStyle = 'rgba(10,9,13,.62)';
    for (let i = 1; i < 4; i++) c.fillRect(px + padX + inner * i / 4 - .5 * dpr, hy, 1 * dpr, barH);

    const ky = hy + barH + fs * .62;
    txt(c, SW.t('hud_ki'), px + padX, ky, fs * .88, '#d6ecff', 'left', 700);
    txt(c, Math.ceil(ki) + ' / ' + Math.round(kiMax), px + pw - padX, ky, fs * .80, '#d6ecff', 'right', 600);
    const kbarY = ky + fs * .92, kbarH = Math.max(7 * dpr, fs * .7);
    rr(c, px + padX, kbarY, inner, kbarH, kbarH / 2); c.fillStyle = 'rgba(8,20,30,.92)'; c.fill();
    const kiFrac = clamp(ki / kiMax, 0, 1);
    if (kiFrac > 0) {
      rr(c, px + padX, kbarY, Math.max(kbarH, inner * kiFrac), kbarH, kbarH / 2);
      c.fillStyle = '#46a6e0'; c.fill();
      if (regenUntil > time) {
        c.fillStyle = 'rgba(170,232,255,' + (.18 + .18 * (.5 + .5 * Math.sin(time * 9))).toFixed(3) + ')'; c.fill();
      }
      if (kiHitUntil > time) {
        c.fillStyle = 'rgba(255,255,255,' + ((kiHitUntil - time) / .18 * .38).toFixed(3) + ')'; c.fill();
      }
    }
    if (regenUntil > time) txt(c, '+', px + padX + inner + fs * .32, ky, fs * .95, '#9fe0ff', 'left', 700);
    if (crit) txt(c, SW.t('hud_low'), px + padX, kbarY + kbarH + fs * .85, fs * .7, '#ff9a8a', 'left', 700);

    // Gegner-/Bosspanel: rechts oben, bei Platzmangel unter dem Spielerpanel.
    if (d.boss) {
      const b = d.boss, bMax = Math.max(1, Number(b.max) || 1), bHp = clamp(Number(b.hp) || 0, 0, bMax);
      const bw = L.boss.w, bph = L.boss.h;
      const bx = L.boss.x, by = L.boss.y;
      rr(c, bx, by, bw, bph, fs * .45); c.fillStyle = 'rgba(10,9,13,.76)'; c.fill();
      c.lineWidth = Math.max(1, 1.2 * dpr); c.strokeStyle = 'rgba(232,224,208,.38)'; c.stroke();
      const bp = fs * .65, bin = bw - bp * 2;
      const name = b.name || d.enemyName || '';
      const phaseTxt = b.phase != null && b.phaseMax > 1 ? T('Phase', 'Phase') + ' ' + (b.phase + 1) + '/' + b.phaseMax : '';
      c.font = '700 ' + Math.round(fs) + 'px system-ui,-apple-system,sans-serif';
      const phaseW = phaseTxt ? c.measureText(phaseTxt).width : 0;
      const nameMax = Math.max(fs * 4, bin - phaseW - fs * .8);
      let nm = String(name);
      if (c.measureText(nm).width > nameMax) {
        while (nm.length > 1 && c.measureText(nm + '…').width > nameMax) nm = nm.slice(0, -1);
        nm += '…';
      }
      txt(c, nm, bx + bp, by + fs * .55, fs, '#f4ecd8', 'left', 700);
      if (phaseTxt) txt(c, phaseTxt, bx + bw - bp, by + fs * .55, fs * .78, '#ffd6a0', 'right', 600);
      const bhy = by + fs * 1.55, bh = Math.max(10 * dpr, fs * .95);
      rr(c, bx + bp, bhy, bin, bh, bh / 2); c.fillStyle = 'rgba(36,12,12,.92)'; c.fill();
      const bf = clamp(bHp / bMax, 0, 1);
      if (bf > 0) {
        rr(c, bx + bp, bhy, Math.max(bh, bin * bf), bh, bh / 2);
        c.fillStyle = b.phase > 0 ? '#e0702a' : '#c8382c'; c.fill();
      }
      const phases = Array.isArray(b.phases) ? b.phases : [];
      for (let i = 1; i < phases.length; i++) {
        const at = clamp(Number(phases[i].at) || 0, 0, 1);
        c.fillStyle = 'rgba(244,236,216,.88)';
        c.fillRect(bx + bp + bin * at - 1 * dpr, bhy - 2 * dpr, 2 * dpr, bh + 4 * dpr);
      }
      txt(c, SW.t('hud_hp') + ' ' + Math.ceil(bHp) + ' / ' + Math.round(bMax), bx + bp, bhy + bh + fs * .78, fs * .78, '#ffd6a0', 'left', 600);
    }
    last = { hp: hp, hpMax: hpMax, ki: ki, kiMax: kiMax, crit: crit, lagHp: lagHp, lagUntil: lagUntil,
      regenUntil: regenUntil, hitUntil: hitUntil, kiHitUntil: kiHitUntil, time: time };
    c.restore();
  };
  return H;
})();
