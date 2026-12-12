'use strict';
// Animations-Grundlage (Phase 4): benannte Clips mit einer Uhr. Die vorhandenen
// prozeduralen Figuren bleiben unveraendert; neue Clips koennen hier andocken.
(function () {
  const A = { version: '0.1.0', clips: new Map(), active: null, t: 0 };
  let listeners = [];

  A.add = function (name, clip) {
    if (!name || !clip) return false;
    A.clips.set(String(name), clip);
    return true;
  };
  A.play = function (name, opts) {
    if (!A.clips.has(String(name))) return false;
    A.active = String(name); A.t = 0;
    const clip = A.clips.get(A.active);
    if (clip && typeof clip.onStart === 'function') { try { clip.onStart(opts || {}); } catch (e) { if (SW.Engine) SW.Engine.error('anim.start', e); } }
    return true;
  };
  A.stop = function () {
    const clip = A.active && A.clips.get(A.active);
    if (clip && typeof clip.onStop === 'function') { try { clip.onStop(); } catch (e) { /* optional */ } }
    A.active = null; A.t = 0;
  };
  A.update = function (dt) {
    if (!A.active) return false;
    const clip = A.clips.get(A.active);
    if (!clip) { A.active = null; return false; }
    A.t += Math.max(0, dt || 0);
    if (typeof clip.update === 'function') { try { clip.update(A.t, dt || 0); } catch (e) { if (SW.Engine) SW.Engine.error('anim.update', e); } }
    if (clip.duration && A.t >= clip.duration) {
      for (let i = 0; i < listeners.length; i++) { try { listeners[i](A.active, 'end'); } catch (e) { /* optional */ } }
      if (clip.loop) A.t %= clip.duration;
      else {
        if (typeof clip.onDone === 'function') { try { clip.onDone(); } catch (e) { /* optional */ } }
        A.active = null; A.t = 0;
      }
    }
    return true;
  };
  A.onEnd = function (fn) { if (typeof fn === 'function') listeners.push(fn); return fn; };
  A.current = function () { return { name: A.active, time: A.t }; };
  A.list = function () { return Array.from(A.clips.keys()); };
  A.stats = function () { return { active: A.active, time: A.t, clips: A.clips.size }; };

  SW.Animation = A;
})();
