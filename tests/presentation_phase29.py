#!/usr/bin/env python3
"""Phase 29: presentation, rendering und prozedurales Audio im Headless-Chromium prüfen."""
import subprocess, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
server = subprocess.Popen([sys.executable, "-m", "http.server", "8125"], cwd=ROOT,
                          stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
errors = []
try:
    time.sleep(1)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 852, "height": 393})
        page.add_init_script("""
          class Param {
            constructor(){ this.value=0; }
            setValueAtTime(v){this.value=v;} linearRampToValueAtTime(v){this.value=v;}
            exponentialRampToValueAtTime(v){this.value=v;} setTargetAtTime(v){this.value=v;}
          }
          class Node {
            constructor(){this.gain=new Param();this.frequency=new Param();this.type='sine';}
            connect(){return this;} start(){} stop(){}
          }
          class FakeAudioContext {
            constructor(){this.currentTime=1;this.state='running';this.destination=new Node();}
            createGain(){return new Node();} createOscillator(){return new Node();}
            resume(){return Promise.resolve();}
          }
          window.AudioContext=FakeAudioContext;
        """)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto("http://127.0.0.1:8125/index.html", wait_until="load")
        page.wait_for_function("typeof SW !== 'undefined' && SW.Audio && SW.Render && SW.Title")
        page.wait_for_timeout(500)
        result = page.evaluate("""
          (() => {
            const a = SW.Audio, title = document.getElementById('title');
            const canvas = document.createElement('canvas'); canvas.width = 852; canvas.height = 393;
            const ctx = canvas.getContext('2d'); SW.Render.resize(852, 393); SW.Render.draw(ctx, 852, 393, 12.5);
            const originalRegionAt = SW.World.regionAt, originalPeriod = SW.Time.period;
            [17, 12, 22, 0].forEach(region => {
              SW.World.regionAt = () => region;
              SW.Time.period = () => 'night';
              SW.Render.draw(ctx, 852, 393, 13 + region);
            });
            SW.World.regionAt = originalRegionAt; SW.Time.period = originalPeriod;
            const unlocked = a.unlock(), sounds = ['ui','step','harvest','chest','shrine','swing','enemy_swing','hit','block','parry','dodge','damage','victory'], played = sounds.every(k => a.play(k) === true);
            a.setSfx(false); const muted = a.play('ui') === false; a.setSfx(true); a.setVolume(.42); a.setMusic(false);
            const settings = {sfx:a.sfxEnabled, music:a.musicEnabled, volume:a.volume};
            return {
              audioReady: !!a.play && unlocked, soundsPlayed: played, muteWorks: muted,
              settingsSaved: (() => { const saved = JSON.parse(localStorage.getItem('sw_audio_29') || 'null'); return !!saved && saved.sfx === settings.sfx && saved.music === settings.music && Math.abs(saved.volume-settings.volume)<.001; })(),
              titleStyled: getComputedStyle(document.getElementById('loading')).backgroundImage.includes('title-landscape.webp') && parseFloat(getComputedStyle(title.querySelector('.pn')).borderTopWidth) >= 1,
              subtitle: !!title.querySelector('.title-kicker'), renderOk: canvas.width === 852
            };
          })()
        """)
        page.reload(wait_until="load")
        page.wait_for_function("typeof SW !== 'undefined' && SW.Audio && SW.Title")
        restored = page.evaluate("""
          (() => {
            const a = SW.Audio;
            return a.sfxEnabled === true && a.musicEnabled === false && Math.abs(a.volume-.42)<.001;
          })()
        """)
        result["settingsRestored"] = restored
        expected = ["audioReady", "soundsPlayed", "muteWorks", "settingsSaved", "settingsRestored", "titleStyled", "subtitle", "renderOk"]
        failed = [k for k in expected if not result.get(k)]
        if errors or failed:
            print("FAIL Phase 29:", {"checks": result, "failed": failed, "pageErrors": errors})
            sys.exit(1)
        print("PASS Phase 29 presentation/audio:", result)
        browser.close()
finally:
    server.terminate()
    server.wait(timeout=5)
