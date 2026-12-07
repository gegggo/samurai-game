'use strict';
// Spielfigur: Position, Bewegung, Kollision.
SW.Player = (function () {
  const W = SW.World, RAD = .28;
  const p = { x: W.spawn.x, y: W.spawn.y, face: Math.PI / 2, dir: 1, anim: 0, moving: false, mul: 1, stamina: 100, maxStamina: 100, sprinting: false, sprintLocked: false, stepT: 0, jumpT: 0, jumpY: 0, climbing: false }; // mul = Tempofaktor (Weltkampf)
  const JUMP = .6, JUMP_COST = 10, CLIMB_COST = 36, CLIMB_SLOW = .5;
  // Springen (3D): kurzer Bogen, kostet Ausdauer. Doppel-/Dreifachsprung kommen mit den Skills.
  p.jump = function () {
    if (SW.paused || p.jumpT > 0 || p.stamina < JUMP_COST) return false;
    p.stamina -= JUMP_COST; p.jumpT = JUMP;
    if (SW.Audio) SW.Audio.play('step');
    return true;
  };
  // A rounded footprint avoids catching the samurai on square AABB corners of buildings.
  const BODY_POINTS = [[0,0],[1,0],[-1,0],[0,1],[0,-1],
    [.70710678,.70710678],[-.70710678,.70710678],
    [.70710678,-.70710678],[-.70710678,-.70710678]];
  function blocked(x, y) {
    const solid = W.solidAt || ((sx, sy) => W.solid(Math.floor(sx), Math.floor(sy)));
    for (let i = 0; i < BODY_POINTS.length; i++) {
      const point = BODY_POINTS[i];
      if (solid(x + point[0] * RAD, y + point[1] * RAD)) return true;
    }
    return false;
  }
  // Sicherheitsnetz: steht die Figur in einem Hindernis (Laden, Teleport, Wechsel Innen/Aussen),
  // waere jede Bewegung blockiert und sie bliebe fuer immer stecken. Dann auf das naechste
  // freie Plaetzchen schieben. Laeuft nur an, wenn wirklich etwas ueberlappt.
  let stuckT = 0;
  p.rescue = function () {
    if (!blocked(p.x, p.y)) return false;
    for (let r = .06; r <= .9; r += .06)
      for (let i = 0; i < 16; i++) {
        const a = i / 16 * Math.PI * 2, x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r;
        if (!blocked(x, y)) { p.x = x; p.y = y; return true; }
      }
    return false;
  };
  p.update = function (dt, v) {
    const m = Math.hypot(v.x, v.y);
    p.moving = m > .01;
    p.jumpT = Math.max(0, p.jumpT - dt);
    p.jumpY = p.jumpT > 0 ? Math.sin(Math.PI * (1 - p.jumpT / JUMP)) * 2.4 : 0;
    const sprintHeld = !!SW.Input.sprint;
    // Exhaustion lock: releasing the key/button and restoring at least 20% is required.
    if (!sprintHeld && p.sprintLocked && p.stamina >= p.maxStamina * .2) p.sprintLocked = false;
    let sprint = !!(sprintHeld && p.moving && p.stamina > 0 && !p.sprintLocked && !SW.paused && !SW.Combat.active && !(SW.WCombat && SW.WCombat.active));
    if (sprint) {
      p.stamina = Math.max(0, p.stamina - 24 * dt);
      if (p.stamina <= 0) { p.sprintLocked = true; sprint = false; }
    } else p.stamina = Math.min(p.maxStamina, p.stamina + 16 * dt);
    p.sprinting = sprint;
    const sf = document.getElementById('world-stamina-fill');
    if (sf) sf.style.width = (p.stamina / p.maxStamina * 100) + '%';
    const sprintButton = document.getElementById('world-sprint');
    if (sprintButton) sprintButton.classList.toggle('exhausted', p.sprintLocked);
    if (!p.moving) { p.anim = 0; p.stepT = 0; return; }
    let sp = SW.CFG.SPEED * (sprint ? 1.65 : 1) * Math.min(1, m) * p.mul;
    // Berge (3D): steile Haenge brauchen Klettern (Taste/Knopf) und Ausdauer.
    p.climbing = false;
    const V3 = (SW.World3D && SW.World3D.active && SW.World3D.active()) ? SW.World3D : null;
    if (V3 && V3.heightAt) {
      const ux = v.x / m, uy = v.y / m, dh = V3.heightAt(p.x + ux * .7, p.y + uy * .7) - V3.heightAt(p.x, p.y);
      if (dh > .5) {
        const can = (SW.Input.climbHeld || p.jumpT > 0) && (p.stamina > 0 || p.jumpT > 0);
        if (!can) { p.anim = 0; p.stepT = 0; return; } // Wand ohne Klettern: kein Schritt
        p.climbing = true; sp *= CLIMB_SLOW;
        if (p.jumpT <= 0) p.stamina = Math.max(0, p.stamina - CLIMB_COST * dt);
      }
    }
    const dx = v.x / m * sp * dt, dy = v.y / m * sp * dt;
    p.face = Math.atan2(dy, dx);
    if (Math.abs(dx) > .001) p.dir = dx > 0 ? 1 : -1;
    p.anim += dt * sp * 2.2;
    p.stepT += dt;
    const stepEvery = sprint ? .34 : .52;
    if (p.stepT >= stepEvery) { p.stepT %= stepEvery; if (SW.Audio) SW.Audio.play('step'); }
    // Große dt-Werte (z. B. nach einem Tab-Wechsel) dürfen keine dünnen Hindernisse überspringen.
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / .2));
    const sx = dx / steps, sy = dy / steps;
    const bx = p.x, by = p.y;
    for (let i = 0; i < steps; i++) {
      if (!blocked(p.x + sx, p.y)) p.x += sx;
      if (!blocked(p.x, p.y + sy)) p.y += sy;
      if (W.trackRooms) W.trackRooms(p.x, p.y);
    }
    if (Math.hypot(p.x - bx, p.y - by) < .001) {
      stuckT += dt;
      if (stuckT > .3 && p.rescue()) stuckT = 0;
    } else stuckT = 0;
  };
  // Verschiebung mit Kollision (Ausweichrolle, Rückstoß)
  p.push = function (dx, dy) { if (!blocked(p.x + dx, p.y)) p.x += dx; if (!blocked(p.x, p.y + dy)) p.y += dy; };
  return p;
})();
