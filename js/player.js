'use strict';
// Spielfigur: Position, Bewegung, Kollision.
SW.Player = (function () {
  const W = SW.World, RAD = .28;
  // z = Fuesse auf dem Boden (Welthoehe), hopY = Sprunghoehe darueber, vz = Fallgeschwindigkeit.
  const p = { x: W.spawn.x, y: W.spawn.y, z: null, vz: 0, hopY: 0, hopV: 0, jumps: 0, maxJumps: 3, landFx: 0, jumpFx: 0, face: Math.PI / 2, dir: 1, anim: 0, moving: false, mul: 1, stamina: 100, maxStamina: 100, sprinting: false, sprintLocked: false, stepT: 0, jumpT: 0, jumpY: 0, climbing: false }; // mul = Tempofaktor (Weltkampf)
  const JUMP = .62, JUMP_COST = 10, CLIMB_COST = 28, CLIMB_SLOW = .6, GRAV = 22, FALL_GRAV = 30;
  // Sprung 2D (eigene Werte): genau ein Satz, rund eine Kachel hoch (R.tile = 40 px).
  // hopV^2 / (2 * GRAV) = 6.6^2 / 44 = 0,99 Kachel. Die 3D-Werte bleiben unveraendert.
  const JUMP2D = { hopV: 6.6, cost: 8, max: 1 };
  const V3 = () => (SW.WorldQuery && SW.WorldQuery.active3D && SW.WorldQuery.active3D()) ? SW.WorldQuery
    : ((SW.World3D && SW.World3D.heightAt && SW.World3D.active && SW.World3D.active()) ? SW.World3D : null);
  // 0.99.63 (Phase 4): Sprungflaechen auf Baeumen (Ast) und Felsen. Die Platte
  // liegt ueber dem Gelaende und zaehlt nur, wenn die Figur aus dem Sprung hoch
  // genug ist. Im Laufen bleibt der Stamm/Fels ein Hindernis.
  function platformTop(V, x, y) {
    const O = W.O;
    if (!O || !W.o || !V || !V.heightAt) return 0;
    const tx = Math.floor(x), ty = Math.floor(y);
    let o = 0; try { o = W.o(tx, ty); } catch (e) { return 0; }
    const P = (SW.SCALE && SW.SCALE.platforms) || {};
    const r = P.radius || .62, dx = x - (tx + .5), dy = y - (ty + .5);
    if (dx * dx + dy * dy > r * r) return 0;
    let h = 0;
    if (o === O.TREE) h = P.branch || 2.15;
    else if (o === O.BOULDER) h = P.boulder || 1.0;
    return h > 0 ? V.heightAt(x, y) + h : 0;
  }
  function onPlatformSurface(x, y) {
    const V = V3(); if (!V) return false;
    const top = platformTop(V, x, y);
    return top > 0 && ((p.z || 0) + (p.hopY || 0)) >= top - .3;
  }
  // Boden in der 3D-Ansicht: zuerst die Jolt-Physikflaeche (3d/js/phys3d.js), sonst die
  // Welthoehe aus der Anzeige. Fehlt Jolt, ist das Ergebnis exakt wie vorher.
  function ground3D(V, x, y) {
    const viaQuery = !!(SW.Physics && SW.Physics.groundAt);
    let h = viaQuery ? SW.Physics.groundAt(x, y, p.z, RAD) : V.heightAt(x, y);
    if (!(typeof h === 'number' && isFinite(h))) h = V.heightAt(x, y);
    if (!viaQuery) {
    // Offener Innenraum: die sichtbare Bodenplatte liegt ueber dem Gelaende (Hanglage).
    // Ohne das steht die Figur im Haus bis zu einer halben Kachel unter dem Fussboden.
    const rf = V.roomFloorAt ? V.roomFloorAt(x, y) : null;
    if (typeof rf === 'number' && rf > h) h = rf;
    const P = SW.Phys3D;
    if (P && P.groundAt) {
      if (P.step) P.step();
      const g = P.groundAt(x, y);
      // Turmboeden, Rampen und Treppenstufen kennt nur die Anzeige (heightAt); Jolt kennt
      // das Gelaende. Der hoehere Wert ist der Boden - sonst steht die Figur in der Pagode
      // auf dem Fels unter der Plattform oder sinkt unter die sichtbare Flaeche.
      if (typeof g === 'number' && isFinite(g)) h = Math.max(h, g);
    }
    }
    // Sprungflaeche (Ast/Fels) nur aus der Hoehe betreten, nicht im Laufen.
    const top = platformTop(V, x, y);
    if (top > h) {
      const feet = (p.z === null ? h : p.z) + (p.hopY || 0);
      if (p.z !== null && feet >= top - .3) h = top;
    }
    // Zentrale 3D-Kollision: gemeldete Etagen, Plattformen und Bruecken tragen die Figur.
    // Nur ausdrueckliche Bodenflaechen (Tag floor/platform/deck) kommen hier zurueck.
    const C = C3();
    if (C && C.ground) {
      const g = C.ground(x, y, p.z === null ? h : Math.max(h, p.z), RAD);
      if (typeof g === 'number' && isFinite(g) && g > h) h = g;
    }
    return h;
  }
  // Zentrales 3D-Kollisionssystem (3d/js/collide3d.js), nur im 3D-Stil aktiv.
  // Fehlt die Datei, bleibt die bisherige Kachelkollision zustaendig.
  const C3 = () => (SW.Collide3D && SW.World3D && SW.World3D.active && SW.World3D.active()) ? SW.Collide3D : null;
  // NPC-Koerper blockieren nur im 3D-Stil; im 2D-Bild bleiben Figuren wie bisher begehbar
  // (sonst waeren enge Dorfwege und Dialoge blockiert).
  function npcBlocked(x, y, z) {
    const S = SW.Shop;
    if (!S || !Array.isArray(S.npcs)) return false;
    const fy = z == null ? 0 : z;
    for (let i = 0; i < S.npcs.length; i++) {
      const n = S.npcs[i];
      if (!n || n.hidden || n.dead) continue;
      if (typeof n.z === 'number' && Math.abs(n.z - fy) > 1.3) continue; // andere Etage
      const dx = x - n.x, dy = y - n.y, rr = RAD + (n.rad || .3);
      if (dx * dx + dy * dy < rr * rr) return true;
    }
    return false;
  }
  // Springen (3D): Bogen kostet Ausdauer. In der Luft sind bis zu drei Spruenge moeglich
  // (Doppel-/Dreifachsprung); jeder weitere kostet mehr und ist etwas kuerzer.
  p.jump = function () {
    if (SW.paused) return false;
    // 2D: genau ein Sprung. 3D: bis zu drei (Doppel-/Dreifachsprung).
    const three = !!V3();
    const max = three ? p.maxJumps : JUMP2D.max;
    const grounded = p.hopY <= 0.01 && p.vz === 0;
    if (grounded) p.jumps = 0;
    if (p.jumps >= max) return false;
    const cost = three ? JUMP_COST + p.jumps * 5 : JUMP2D.cost;
    if (p.stamina < cost) return false;
    p.stamina -= cost;
    p.hopV = three ? (p.jumps ? 9.0 : 10.2) : JUMP2D.hopV; // 3D: erster Sprung hoeher als die Luftspruenge
    p.hopY = Math.max(p.hopY, .04);
    p.jumpT = .95;
    p.jumps++;
    p.jumpFx = p.jumps;                        // world3d zeichnet Ring/Staub, 0 = nichts
    if (SW.Audio) SW.Audio.play('jump');
    return true;
  };
  // Werte des aktuellen Stils (Tests, Diagnose): 2D ein Sprung, 3D drei.
  p.jumpValues = function () {
    const three = !!V3();
    return { three: three, max: three ? p.maxJumps : JUMP2D.max, hopV: three ? 10.2 : JUMP2D.hopV,
             cost: three ? JUMP_COST : JUMP2D.cost, grav: GRAV, height: (three ? 10.2 : JUMP2D.hopV) ** 2 / (2 * GRAV) };
  };
  // A rounded footprint avoids catching the samurai on square AABB corners of buildings.
  const BODY_POINTS = [[0,0],[1,0],[-1,0],[0,1],[0,-1],
    [.70710678,.70710678],[-.70710678,.70710678],
    [.70710678,-.70710678],[-.70710678,-.70710678]];
  function blocked(x, y) {
    const solid = W.solidAt || ((sx, sy) => W.solid(Math.floor(sx), Math.floor(sy)));
    for (let i = 0; i < BODY_POINTS.length; i++) {
      const point = BODY_POINTS[i];
      const px = x + point[0] * RAD, py = y + point[1] * RAD;
      // Auf einer Ast-/Felsplatte blockiert der Stamm/Fels darunter nicht.
      if (!onPlatformSurface(px, py) && solid(px, py)) return true;
    }
    // Turmwaende (js/towers.js): nur in der 3D-Welt, auf Kniehoehe geprueft.
    const TW = SW.Towers;
    if (TW && TW.wallHit && SW.World3D && SW.World3D.active && SW.World3D.active()) {
      const yh = (p.z === null ? 0 : p.z) + .8 + (p.hopY || 0);
      if (TW.wallHit(x, y, yh)) return true;
    }
    // Gemeldete 3D-Koerper (Haeuser, Waende, Daecher, Zaeune, Tuerme) und NPC-Koerper.
    const C = C3();
    if (C && p.z !== null) {
      // Zwei Hoehen (Knie und Brust) und die Sprunghoehe: ein niedriger Zaun blockiert
      // am Boden, aber nicht mehr, wenn die Fuesse darueber sind.
      const hy = p.hopY || 0;
      if (C.block(x, y, p.z + .55 + hy, RAD) || C.block(x, y, p.z + 1.15 + hy, RAD)) return true;
      if (npcBlocked(x, y, p.z)) return true;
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
  // Senkrechte Bewegung: der Boden wird weich verfolgt, Abgruende werden als echter Fall
  // abwaerts gerechnet. Vorher sprang die Hoehe pro Kachel eine Stufe nach unten, was wie
  // kleines Stocken aussah; jetzt ist es eine durchgehende Bewegung mit Aufprall.
  function vertical(dt, V) {
    if (!V) {                       // 2D/2,5D: keine Welthoehe, aber ein einfacher Sprungbogen
      p.z = null; p.vz = 0;
      if (p.hopY > 0 || p.hopV > 0) {
        p.hopY += p.hopV * dt; p.hopV -= GRAV * dt;
        if (p.hopY <= 0) { p.hopY = 0; p.hopV = 0; p.landFx = Math.max(p.landFx, .35); if (SW.Audio) SW.Audio.play('land'); }
      }
      p.jumpY = p.hopY;
      if (p.hopY <= .01) p.jumps = 0;
      if (p.jumpT > 0) p.jumpT = Math.max(0, p.jumpT - dt);
      return;
    }
    const gh = ground3D(V, p.x, p.y);
    if (p.z === null) { p.z = gh; p.vz = 0; return; }
    const d = gh - p.z;
    if (d > .02) {                          // Boden steigt (Stufe, Kletterhang): hochziehen
      p.z += d * Math.min(1, dt * 14); p.vz = 0;
    } else if (d < -.02) {                  // Abgrund: fallen
      p.vz -= FALL_GRAV * dt;
      p.z += p.vz * dt;
      if (p.z <= gh) { p.landFx = Math.max(p.landFx, Math.min(1, -p.vz / 16)); p.z = gh; p.vz = 0; }
    } else if (p.vz < 0) { p.z = gh; p.vz = 0; }
    // Sprungbogen (relativ zum Boden unter den Fuessen)
    if (p.hopY > 0 || p.hopV > 0) {
      p.hopY += p.hopV * dt; p.hopV -= GRAV * dt;
      if (p.hopY <= 0) { p.hopY = 0; p.hopV = 0; p.landFx = Math.max(p.landFx, .35); if (SW.Audio) SW.Audio.play('land'); }
    }
    p.jumpY = p.hopY;
    if (p.jumpT > 0) p.jumpT = Math.max(0, p.jumpT - dt);
    if (p.hopY <= .01 && p.vz === 0) p.jumps = 0;
  }
  // Sicherheitsnetz Boden: die Fuesse liegen nie unter der gerenderten Flaeche
  // (Chunk noch nicht gebaut, steiler Hang, Teleport). Kein Durchfallen.
  p.snapGround = function () {
    const V = V3();
    if (!V) return;
    const gh = ground3D(V, p.x, p.y);
    if (p.z === null || p.z < gh - .05) { p.z = Math.max(p.z === null ? gh : p.z, gh); p.vz = 0; }
  };
  p.update = function (dt, v) {
    if ((SW.WCombat && SW.WCombat.pose && SW.WCombat.pose().deadT) > 0) { p.moving = false; p.sprinting = false; return; }
    const m = Math.hypot(v.x, v.y);
    p.moving = m > .01;
    const V = V3();
    vertical(dt, V);
    // Innenraum schon vor der Bewegung erkennen: nach Laden oder Teleport in ein Haus
    // muss die Tuer/Aussenwand nicht erst durch einen Schritt freigeschaltet werden.
    if (W.trackRooms) W.trackRooms(p.x, p.y);
    p.climbing = false;
    const sprintHeld = !!SW.Input.sprint;
    // Exhaustion lock: releasing the key/button and restoring at least 20% is required.
    if (!sprintHeld && p.sprintLocked && p.stamina >= p.maxStamina * .2) p.sprintLocked = false;
    let sprint = !!(sprintHeld && p.moving && p.stamina > 0 && !p.sprintLocked && !SW.paused && !SW.Combat.active && !(SW.WCombat && SW.WCombat.active));
    if (sprint) {
      p.stamina = Math.max(0, p.stamina - 24 * dt);
      if (p.stamina <= 0) { p.sprintLocked = true; sprint = false; }
    } else p.stamina = Math.min(p.maxStamina, p.stamina + 16 * dt);
    p.sprinting = sprint;
    const sprintButton = document.getElementById('world-sprint');
    if (sprintButton) sprintButton.classList.toggle('exhausted', p.sprintLocked);
    if (!p.moving) { p.anim = 0; p.stepT = 0; return; }
    let sp = SW.CFG.SPEED * (sprint ? 1.65 : 1) * Math.min(1, m) * p.mul;
    // Schrein-Segen (js/shrines.js): "Swift Wind" macht schneller.
    try {
      const b = SW.Shrines && SW.Shrines.blessing && SW.Shrines.blessing();
      if (b && b.move > 0) sp *= b.move;
    } catch (e) { /* Segen ist optional */ }
    // Berge (3D): steile Haenge brauchen Klettern (Taste/Knopf) und Ausdauer.
    if (V) {
      const ux = v.x / m, uy = v.y / m, dh = V.heightAt(p.x + ux * .7, p.y + uy * .7) - V.heightAt(p.x, p.y);
      // Pagodentreppen (js/towers.js) sind absichtlich steile, begehbare Rampen.
      // Ohne Ausnahme hielt die Bergsperre den Spieler auf halber Treppe an, weil
      // 0,7 Einheiten voraus mehr als 0,5 Hoehenunterschied lagen.
      const TW = SW.Towers;
      const onTowerStair = !!(TW && TW.groundAt && TW.groundAt(p.x, p.y) != null);
      // 0.99.62 (Phase 4): Automatisches Klettern. Ein steiler Hang (mehr als 0,5
      // Hoehenunterschied auf 0,7 Kacheln) startet das Klettern ohne Knopf/Taste;
      // kleine Huegel bleiben begehbar. Wer mitten am Hang steht, klettert von dort
      // weiter. Klettern kostet Ausdauer; ohne Ausdauer geht es nicht weiter.
      if (dh > .5 && !onTowerStair) {
        const needSt = CLIMB_COST * Math.max(dt, 1 / 60);
        if (p.stamina < needSt) { p.anim = 0; p.stepT = 0; return; }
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
    // 3D: eine Ecke aus zwei Waenden kann trotz Schrittweise noch ueberlappen.
    // Dann genau so weit herausschieben, dass die neue Stelle auch wirklich frei ist.
    const CC = C3();
    if (CC && p.z !== null) {
      const r = CC.resolve(p.x, p.y, p.z + .9 + (p.hopY || 0), RAD);
      if (r && r.hit && isFinite(r.x) && isFinite(r.z) && !blocked(r.x, r.z)) {
        p.x = r.x; p.y = r.z;
        if (W.trackRooms) W.trackRooms(p.x, p.y);
      }
    }
    if (Math.hypot(p.x - bx, p.y - by) < .001) {
      stuckT += dt;
      if (stuckT > .3 && p.rescue()) stuckT = 0;
    } else stuckT = 0;
    p.snapGround();
  };
  // Verschiebung mit Kollision (Ausweichrolle, Rückstoß)
  p.push = function (dx, dy) { if (!blocked(p.x + dx, p.y)) p.x += dx; if (!blocked(p.x, p.y + dy)) p.y += dy; };
  return p;
})();
