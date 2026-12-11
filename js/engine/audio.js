'use strict';
// Audio-Fassade (Phase 4): eine Schnittstelle vor dem vorhandenen Web-Audio-System.
// Kein zweiter Klangmotor, keine Dateien: SW.Audio bleibt die Quelle.
(function () {
  const A = { version: '0.1.0' };

  A.play = function (kind) {
    try { return !!(SW.Audio && SW.Audio.play && SW.Audio.play(kind)); }
    catch (e) { if (SW.Engine) SW.Engine.error('audio.play', e); return false; }
  };
  A.unlock = function () {
    try { return !!(SW.Audio && SW.Audio.unlock && SW.Audio.unlock()); }
    catch (e) { if (SW.Engine) SW.Engine.error('audio.unlock', e); return false; }
  };
  A.setVolume = function (v) { try { if (SW.Audio && SW.Audio.setVolume) SW.Audio.setVolume(v); } catch (e) { /* optional */ } };
  A.setSfx = function (v) { try { if (SW.Audio && SW.Audio.setSfx) SW.Audio.setSfx(v); } catch (e) { /* optional */ } };
  A.setMusic = function (v) { try { if (SW.Audio && SW.Audio.setMusic) SW.Audio.setMusic(v); } catch (e) { /* optional */ } };
  A.mood = function () { return SW.Audio && SW.Audio.mood ? SW.Audio.mood() : ''; };
  A.stats = function () {
    return {
      ready: !!(SW.Audio && SW.Audio.unlock),
      sfx: !!(SW.Audio && SW.Audio.sfxEnabled),
      music: !!(SW.Audio && SW.Audio.musicEnabled),
      volume: SW.Audio && Number.isFinite(SW.Audio.volume) ? SW.Audio.volume : 0,
      mood: A.mood()
    };
  };

  SW.AudioBus = A;
})();
