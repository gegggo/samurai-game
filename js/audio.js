'use strict';
// Prozedurales Audio (Phase 29): eigene, leichte Web-Audio-Sounds ohne externe Dateien.
SW.Audio = (function () {
  const state = { sfx: true, music: true, volume: .58 }, KEY = 'sw_audio_29';
  let ctx = null, master = null, sfxBus = null, musicBus = null, ambBus = null, noiseBuf = null, timer = 0, note = 0, unlocked = false;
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
      ctx = new C(); master = ctx.createGain(); sfxBus = ctx.createGain(); musicBus = ctx.createGain(); ambBus = ctx.createGain();
      sfxBus.connect(master); musicBus.connect(master); ambBus.connect(master); master.connect(ctx.destination); updateVolume(); return true;
    } catch (e) { ctx = master = sfxBus = musicBus = ambBus = null; noiseBuf = null; return false; }
  }
  function updateVolume() {
    if (!ctx) return;
    const t = ctx.currentTime;
    master.gain.setTargetAtTime(.9, t, .04);
    sfxBus.gain.setTargetAtTime(state.volume * .75, t, .04);
    musicBus.gain.setTargetAtTime(state.volume * .2, t, .08);
    if (ambBus) ambBus.gain.setTargetAtTime(state.volume * .55, t, .12);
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
  // ---- Klangflaechen (0.99.35) ------------------------------------------
  // Brauner Rauschvorrat fuer Wind, Regen, Wasser, Feuer. Einmal erzeugt, danach wiederverwendet.
  function noiseBuffer() {
    if (!ctx) return null;
    if (noiseBuf) return noiseBuf;
    try {
      const n = Math.max(1, Math.floor(ctx.sampleRate * 2)), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
      let last = 0;
      for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; last = (last + .02 * w) / 1.02; d[i] = Math.max(-1, Math.min(1, last * 3.2)); }
      noiseBuf = b;
    } catch (e) { noiseBuf = null; }
    return noiseBuf;
  }
  function noise(dur, vol, type, freq, q, offset, sweepTo) {
    if (!ctx || !ambBus) return false;
    const buf = noiseBuffer(); if (!buf) return false;
    try {
      const at = ctx.currentTime + (offset || 0), src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      src.buffer = buf; src.loop = true; src.loopEnd = Math.min(1.9, Math.max(.2, dur));
      f.type = type || 'lowpass'; f.frequency.setValueAtTime(Math.max(40, freq || 600), at);
      if (sweepTo) f.frequency.linearRampToValueAtTime(Math.max(40, sweepTo), at + dur);
      f.Q.value = q == null ? .7 : q;
      g.gain.setValueAtTime(.0001, at);
      g.gain.linearRampToValueAtTime(Math.max(.0002, vol), at + Math.min(.3, dur * .3));
      g.gain.exponentialRampToValueAtTime(.0001, at + dur);
      src.connect(f); f.connect(g); g.connect(ambBus);
      src.start(at); src.stop(at + dur + .05);
      return true;
    } catch (e) { return false; }
  }
  // Ein kurzes Umgebungsereignis. Wird von js/ambience.js im Takt aufgerufen.
  function texture(name, level) {
    if (!state.sfx || !unlocked || !init()) return false;
    const k = Math.max(0, Math.min(1.5, Number(level) || 1));
    switch (name) {
      case 'wind': noise(2.8 * k, .055 + .02 * k, 'lowpass', 360, .6, 0, 720); noise(1.9, .022, 'bandpass', 1100, 1.2, .1); return true;
      case 'rain': noise(1.5, .05, 'highpass', 1600, .5); noise(.9, .03, 'lowpass', 900, .8, .35); return true;
      case 'waves': noise(2.3, .06, 'lowpass', 500, .5, 0, 900); noise(1.6, .03, 'lowpass', 800, .7, .5, 420); return true;
      case 'rustle': noise(.55, .045, 'highpass', 2300, .6); noise(.4, .028, 'bandpass', 3400, 1.4, .14); return true;
      case 'bird': { const f = 1900 + Math.random() * 900; tone(f, .12, 'sine', .09, f * 1.5, 0, ambBus); tone(f * 1.12, .1, 'sine', .07, f * 1.9, .16, ambBus); return true; }
      case 'insect': { const f = 3600 + Math.random() * 1400; tone(f, .09, 'square', .012, f * .92, 0, ambBus); tone(f, .08, 'square', .01, f * .9, .14, ambBus); return true; }
      case 'drip': tone(1150, .26, 'sine', .1, 340, 0, ambBus); tone(760, .18, 'sine', .04, 300, .12, ambBus); return true;
      case 'chime': tone(1046.5, .7, 'sine', .06, null, 0, ambBus); tone(1568, .6, 'sine', .04, null, .18, ambBus); return true;
      case 'fire': noise(.16, .05, 'highpass', 1400, .6); noise(.12, .035, 'highpass', 2200, .8, .22); tone(90, .12, 'triangle', .03, 60, .3, ambBus); return true;
      case 'crow': tone(430, .3, 'sawtooth', .05, 240, 0, ambBus); tone(390, .22, 'sawtooth', .035, 210, .34, ambBus); return true;
      case 'drum': tone(70, .55, 'sine', .14, 42, 0, ambBus); noise(.18, .03, 'lowpass', 220, .7, 0); return true;
      case 'frog': tone(190, .1, 'square', .035, 150, 0, ambBus); tone(175, .09, 'square', .028, 140, .16, ambBus); return true;
      case 'thunder': noise(1.9, .11, 'lowpass', 200, .5, 0, 90); tone(48, 1.2, 'sine', .1, 32, 0, ambBus); return true;
      default: return false;
    }
  }
  function unlock() {
    if (!init()) return false;
    try { if (ctx.state === 'suspended') { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } } catch (e) { return false; }
    unlocked = true; if (state.music) startMusic(); return true;
  }
  // Phase 0.71.5: Musik je Region. Acht Stimmungen mit eigener Tonleiter, Tempo, Klangfarbe und Bass.
  const MOODS = {
    village: { scale: [220, 261.63, 293.66, 349.23, 392, 440, 523.25], seq: [0,2,4,3,1,2,5,4,0,2,3,6,4,2,1,0], ms: 680, wave: 'sine', vol: .22, bass: [110,146.83,98,130.81], bvol: .12 },
    forest: { scale: [196, 220, 261.63, 293.66, 329.63, 392, 440], seq: [0,3,2,4,1,5,3,2,0,4,6,3,2,1,0], ms: 900, wave: 'sine', vol: .2, bass: [98,110,87.31,130.81], bvol: .11 },
    bamboo: { scale: [293.66, 329.63, 392, 440, 493.88, 587.33, 659.25], seq: [0,2,1,3,2,4,3,5,1,0,2,3,4,2,1,0], ms: 560, wave: 'triangle', vol: .15, bass: [146.83,164.81,130.81,196], bvol: .08 },
    shrine: { scale: [146.83, 164.81, 196, 220, 246.94, 293.66, 349.23], seq: [0,2,4,2,5,3,1,2,0,4,3,2,1,0], ms: 1150, wave: 'triangle', vol: .19, bass: [73.42,82.41,65.41,98], bvol: .13 },
    peaks: { scale: [261.63, 311.13, 349.23, 392, 466.16, 523.25, 622.25], seq: [0,3,5,4,2,3,1,4,6,3,2,0], ms: 1050, wave: 'sine', vol: .15, bass: [130.81,155.56,116.54,196], bvol: .1 },
    water: { scale: [261.63, 293.66, 349.23, 392, 440, 523.25, 587.33], seq: [2,4,6,5,3,4,2,0,2,3,5,4,6,4,2,1], ms: 800, wave: 'sine', vol: .17, bass: [130.81,146.83,116.54,174.61], bvol: .09 },
    ruins: { scale: [110, 130.81, 146.83, 164.81, 196, 220, 261.63], seq: [0,3,2,4,3,1,0,4,5,3,2,1,0], ms: 760, wave: 'triangle', vol: .18, bass: [55,65.41,49,73.42], bvol: .14 },
    cave: { scale: [98, 110, 130.81, 146.83, 164.81, 196, 220], seq: [0,2,1,3,2,4,0,3], ms: 1250, wave: 'triangle', vol: .16, bass: [49,55,43.65,65.41], bvol: .15 }
  };
  // 0.76: eigene Stimmungen fuer die neuen Biome und fuer Wetter (Schnee, Sturm).
  Object.assign(MOODS, {
    sakura: { scale: [329.63, 392, 440, 493.88, 587.33, 659.25, 783.99], seq: [0,2,4,3,5,4,2,1,0,2,3,4,6,4,2,0], ms: 720, wave: 'sine', vol: .17, bass: [164.81,196,146.83,220], bvol: .08 },
    desert: { scale: [174.61, 196, 233.08, 261.63, 311.13, 349.23, 392], seq: [0,3,1,4,3,2,5,3,1,0,2,4,3,1,0], ms: 980, wave: 'triangle', vol: .14, bass: [87.31,98,77.78,116.54], bvol: .1 },
    ash: { scale: [123.47, 138.59, 164.81, 185, 207.65, 246.94, 277.18], seq: [0,1,3,2,4,3,5,4,2,1,0,2], ms: 1080, wave: 'sawtooth', vol: .1, bass: [61.74,69.3,55,82.41], bvol: .12 },
    dragon: { scale: [130.81, 155.56, 174.61, 196, 233.08, 261.63, 311.13], seq: [0,2,4,5,4,2,3,1,0,3,5,6,4,2,0], ms: 900, wave: 'triangle', vol: .19, bass: [65.41,77.78,58.27,98], bvol: .16 },
    jungle: { scale: [196, 233.08, 261.63, 311.13, 349.23, 415.3, 466.16], seq: [0,4,2,5,3,1,4,2,0,3,5,4,2,0], ms: 780, wave: 'sine', vol: .16, bass: [98,116.54,87.31,130.81], bvol: .09 },
    storm: { scale: [110, 123.47, 146.83, 164.81, 185, 220, 246.94], seq: [0,1,2,1,3,2,1,0,2,1,0], ms: 640, wave: 'sawtooth', vol: .09, bass: [55,61.74,49,73.42], bvol: .14 },
    snow: { scale: [261.63, 293.66, 329.63, 392, 440, 493.88, 587.33], seq: [0,4,2,5,4,3,2,4,0,3,2,0], ms: 1250, wave: 'sine', vol: .12, bass: [130.81,146.83,116.54,174.61], bvol: .09 }
  });
  // Region -> Stimmung. Jede der 32 Regionen hat einen eigenen Eintrag (0.99.7).
  const MOOD_OF = {
    0: 'village', 1: 'bamboo', 2: 'shrine', 3: 'forest', 4: 'water', 5: 'peaks',
    6: 'ruins', 7: 'ruins', 8: 'cave', 9: 'sakura', 10: 'forest', 11: 'water',
    12: 'peaks', 13: 'ash', 14: 'desert', 15: 'water', 16: 'peaks', 17: 'sakura',
    18: 'ruins', 19: 'ruins', 20: 'dragon', 21: 'dragon', 22: 'snow', 23: 'peaks',
    24: 'jungle', 25: 'jungle', 26: 'water', 27: 'desert', 28: 'sakura', 29: 'water',
    30: 'water', 31: 'ash'
  };
  let mood = '', fadeT = 0;
  function currentMood() {
    try {
      const W = SW.World, P = SW.Player;
      if (W && P) {
        const base = MOOD_OF[W.regionAt(Math.floor(P.x), Math.floor(P.y))] || 'ruins';
        // Wetter ueberlagert die Region: Sturm und Schneefall haben eigene Stuecke.
        const wk = SW.Weather && SW.Weather.kind ? SW.Weather.kind() : '';
        if (wk === 'storm' && base !== 'cave') return 'storm';
        if (wk === 'snow' && base !== 'cave') return 'snow';
        return base;
      }
    } catch (e) { /* Region unbekannt */ }
    return 'village'; // Titelbild/Ladebildschirm
  }
  // Kurz leiser und wieder hoch: der Wechsel klingt wie ein Atemzug statt wie ein Schnitt.
  function dip() {
    if (!ctx || !musicBus) return;
    try {
      const t = ctx.currentTime, base = state.volume * .2;
      musicBus.gain.cancelScheduledValues(t);
      musicBus.gain.setTargetAtTime(base * .3, t, .09);
    } catch (e) { /* egal */ }
    if (fadeT) clearTimeout(fadeT);
    fadeT = setTimeout(() => {
      fadeT = 0;
      if (!ctx || !musicBus) return;
      try { musicBus.gain.setTargetAtTime(state.volume * .2, ctx.currentTime, .5); } catch (e) { /* egal */ }
    }, 260);
  }
  function musicTick() {
    if (!ctx || !state.music || !unlocked) return;
    let M = MOODS[mood] || MOODS.village;
    const want = currentMood();
    if (want !== mood && note % 8 === 0) { // erst am Taktende umschalten, nie mitten in der Phrase
      mood = want; note = 0; M = MOODS[mood] || MOODS.village; dip(); restartMusic();
    }
    const i = note++ % M.seq.length;
    tone(M.scale[M.seq[i]], Math.min(1.6, M.ms / 1400), M.wave, M.vol, null, 0, musicBus);
    if (i % 4 === 0) tone(M.bass[(i / 4 | 0) % M.bass.length], 1.8, 'triangle', M.bvol, null, .02, musicBus);
  }
  function restartMusic() {
    if (timer) { clearInterval(timer); timer = 0; }
    if (!state.music || !unlocked) return;
    timer = setInterval(musicTick, (MOODS[mood] || MOODS.village).ms);
  }
  function startMusic() { if (timer || !state.music || !unlocked) return; mood = currentMood(); note = 0; restartMusic(); musicTick(); }
  function stopMusic() { if (timer) clearInterval(timer); timer = 0; if (fadeT) { clearTimeout(fadeT); fadeT = 0; } }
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
      case 'door': tone(150,.42,'sawtooth',.07,64,0,sfxBus); tone(96,.34,'triangle',.05,70,.09,sfxBus); noise(.3,.02,'lowpass',500,.6,0); break;
      case 'interact': tone(520,.07,'sine',.09,760,0,sfxBus); tone(780,.09,'sine',.05,null,.06,sfxBus); break;
      case 'thunder': noise(1.9,.1,'lowpass',200,.5,0,90); tone(46,1.1,'sine',.09,30,0,sfxBus); break;
      case 'dodge': tone(540,.12,'sine',.1,170,0,sfxBus); break;
      case 'jump': tone(300,.12,'sine',.1,520,0,sfxBus); break;
      case 'land': tone(120,.08,'triangle',.13,70,0,sfxBus); break;
      case 'climb': tone(210,.07,'triangle',.07,260,0,sfxBus); break;
      case 'coin': tone(880,.07,'sine',.12,null,0,sfxBus); tone(1174.66,.1,'sine',.1,null,.06,sfxBus); break;
      case 'quest': tone(523.25,.2,'sine',.15,null,0,sfxBus); tone(659.25,.22,'sine',.14,null,.11,sfxBus); tone(783.99,.3,'sine',.13,null,.22,sfxBus); break;
      case 'craft': tone(160,.1,'square',.1,90,0,sfxBus); tone(420,.12,'triangle',.09,null,.08,sfxBus); break;
      case 'damage': tone(92,.16,'sawtooth',.18,48,0,sfxBus); break;
      case 'victory': [392,493.88,587.33,783.99].forEach((f,i)=>tone(f,.36,'sine',.17,null,i*.11,sfxBus)); break;
      default: return false;
    }
    return true;
  }
  const A = {
    unlock, play, texture,
    setSfx(v) { state.sfx = !!v; save(); },
    setMusic(v) { state.music = !!v; save(); if (state.music) unlock(); else stopMusic(); },
    setVolume(v) { state.volume = Math.max(0,Math.min(1,Number(v)||0)); save(); updateVolume(); },
    get sfxEnabled() { return state.sfx; }, get musicEnabled() { return state.music; }, get volume() { return state.volume; },
    mood: () => mood, stopMusic, get ambienceEnabled() { return state.sfx; }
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
