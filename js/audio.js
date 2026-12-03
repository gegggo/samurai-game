'use strict';
// Prozedurales Audio (Phase 29): eigene, leichte Web-Audio-Sounds ohne externe Dateien.
SW.Audio = (function () {
  const state = { sfx: true, music: true, volume: .58 }, KEY = 'sw_audio_29';
  let ctx = null, master = null, sfxBus = null, musicBus = null, timer = 0, note = 0, unlocked = false;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (saved && typeof saved === 'object') {
      if (typeof saved.sfx === 'boolean') state.sfx = saved.sfx;
      if (typeof saved.music === 'boolean') state.music = saved.music;
      if (Number.isFinite(saved.volume)) state.volume = Math.max(0, Math.min(1, saved.volume));
    }
  } catch (e) { /* Einstellungen bleiben optional */ }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* Speicher kann gesperrt sein */ } }
  function init() {
    if (ctx) return true;
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return false;
    try {
      ctx = new C(); master = ctx.createGain(); sfxBus = ctx.createGain(); musicBus = ctx.createGain();
      sfxBus.connect(master); musicBus.connect(master); master.connect(ctx.destination); updateVolume(); return true;
    } catch (e) { ctx = master = sfxBus = musicBus = null; return false; }
  }
  function updateVolume() {
    if (!ctx) return;
    const t = ctx.currentTime;
    master.gain.setTargetAtTime(.9, t, .04);
    sfxBus.gain.setTargetAtTime(state.volume * .75, t, .04);
    musicBus.gain.setTargetAtTime(state.volume * .2, t, .08);
  }
  function tone(freq, dur, type, vol, slide, offset, bus) {
    if (!ctx || !bus) return;
    const at = ctx.currentTime + (offset || 0), osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type || 'sine'; osc.frequency.setValueAtTime(Math.max(30, freq), at);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slide), at + dur);
    gain.gain.setValueAtTime(.0001, at);
    gain.gain.linearRampToValueAtTime(Math.max(.0002, vol), at + Math.min(.025, dur * .22));
    gain.gain.exponentialRampToValueAtTime(.0001, at + dur);
    osc.connect(gain); gain.connect(bus); osc.start(at); osc.stop(at + dur + .025);
  }
  function unlock() {
    if (!init()) return false;
    try { if (ctx.state === 'suspended') { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } } catch (e) { return false; }
    unlocked = true; if (state.music) startMusic(); return true;
  }
  function musicTick() {
    if (!ctx || !state.music || !unlocked) return;
    const scale = [220, 261.63, 293.66, 349.23, 392, 440, 523.25], sequence = [0,2,4,3,1,2,5,4,0,2,3,6,4,2,1,0];
    const i = note++ % sequence.length;
    tone(scale[sequence[i]], .48, 'sine', .22, null, 0, musicBus);
    if (i % 4 === 0) tone([110,146.83,98,130.81][(i / 4) | 0], 1.8, 'triangle', .12, null, .02, musicBus);
  }
  function startMusic() { if (timer || !state.music || !unlocked) return; musicTick(); timer = setInterval(musicTick, 680); }
  function stopMusic() { if (timer) clearInterval(timer); timer = 0; }
  function play(kind) {
    if (!state.sfx || !unlocked || !init()) return false;
    switch (kind) {
      case 'ui': tone(620,.055,'triangle',.12,430,0,sfxBus); break;
      case 'step': tone(105,.055,'triangle',.08,72,0,sfxBus); break;
      case 'harvest': tone(170,.11,'triangle',.2,86,0,sfxBus); tone(310,.07,'sine',.08,220,.035,sfxBus); break;
      case 'chest': tone(523.25,.22,'sine',.19,null,0,sfxBus); tone(659.25,.25,'sine',.17,null,.1,sfxBus); tone(783.99,.34,'sine',.16,null,.2,sfxBus); break;
      case 'shrine': [392,493.88,587.33,783.99].forEach((f,i)=>tone(f,.48,'sine',.16,null,i*.12,sfxBus)); break;
      case 'talk': tone(190 + Math.random() * 70, .035, 'square', .05, null, 0, sfxBus); break;
      case 'swing': tone(720,.13,'sawtooth',.12,160,0,sfxBus); break;
      case 'enemy_swing': tone(360,.16,'triangle',.12,90,0,sfxBus); break;
      case 'hit': tone(125,.09,'square',.16,58,0,sfxBus); tone(760,.045,'triangle',.07,360,.01,sfxBus); break;
      case 'block': tone(260,.09,'triangle',.16,520,0,sfxBus); break;
      case 'parry': tone(880,.18,'sine',.2,1320,0,sfxBus); tone(1174.66,.22,'sine',.14,null,.075,sfxBus); break;
      case 'dodge': tone(540,.12,'sine',.1,170,0,sfxBus); break;
      case 'damage': tone(92,.16,'sawtooth',.18,48,0,sfxBus); break;
      case 'victory': [392,493.88,587.33,783.99].forEach((f,i)=>tone(f,.36,'sine',.17,null,i*.11,sfxBus)); break;
      default: return false;
    }
    return true;
  }
  const A = {
    unlock, play,
    setSfx(v) { state.sfx = !!v; save(); },
    setMusic(v) { state.music = !!v; save(); if (state.music) unlock(); else stopMusic(); },
    setVolume(v) { state.volume = Math.max(0,Math.min(1,Number(v)||0)); save(); updateVolume(); },
    get sfxEnabled() { return state.sfx; }, get musicEnabled() { return state.music; }, get volume() { return state.volume; },
    stopMusic
  };
  document.addEventListener('pointerdown',unlock,{capture:true,passive:true});
  document.addEventListener('touchstart',unlock,{capture:true,passive:true});
  document.addEventListener('keydown',unlock,{capture:true});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopMusic();});
  document.addEventListener('click',e=>{
    const b=e.target&&e.target.closest?e.target.closest('button'):null;
    if(b&&!b.disabled&&!b.closest('#cbt')&&b.id!=='act-btn')play('ui');
  },true);
  return A;
})();
