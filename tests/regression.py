#!/usr/bin/env python3
"""Regressionstests (Spec 33.5) im headless Chromium 852x393. Aufruf (im Repo-Root): python3 tests/regression.py [Teil ...]; Teile 1-10 einzeln moeglich (je unter ~5 Min), ohne Argument laufen alle
Startet selbst einen lokalen Server. Ergebnis je Test: PASS / FAIL + Kurzergebnis. Kein Geraetetest."""
import subprocess, sys, time, json, shutil, math
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8124'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
URL = 'http://localhost:8124/index.html'; R = []
PARTS = {a for a in sys.argv[1:]}  # optional: Teilnummern 1-8, z. B. python3 tests/regression.py 3 4 (ohne Argument: alles)
def part(n): return not PARTS or str(n) in PARTS
def rec(name, ok, msg=''): R.append((name, ok, msg)); print(('PASS ' if ok else 'FAIL ') + name + (' - ' + str(msg) if msg else ''))
def start(b, errs):
    ctx = b.new_context(viewport={'width': 852, 'height': 393}); pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    try: pg.goto(URL, timeout=90000)
    except Exception: pg.goto(URL, timeout=90000)  # CI: gelegentlicher Timeout direkt nach dem Offline-Test, ein Wiederholversuch
    pg.set_default_timeout(90000)  # grosse Welt: Aufbau im Software-Rendering braucht in der VM bis ~20 s
    pg.wait_for_timeout(1000); pg.get_by_text('New game').click(); pg.wait_for_timeout(500); pg.evaluate('SW.Dialog.has = () => false'); return pg  # Story-Szenen aus: eigener Test tests/dialog_regression.py
def cont(pg):
    try: pg.reload(timeout=90000)
    except Exception: pg.reload(timeout=90000)  # zweiter Versuch, wie in start()
    pg.wait_for_timeout(1000); pg.get_by_text('Continue').click(); pg.wait_for_timeout(500); pg.evaluate('SW.Dialog.has = () => false')
def ev(pg, js): return pg.evaluate(js)
# Statische Kartenpruefung: alle Landregionen muessen eine zusammenhaengende Landmasse bilden.
def check_connected_mainland():
    import os, re
    from collections import deque
    html = open('index.html', encoding='utf-8').read()
    files = re.findall(r'<script src="(js/layout[^"]*\.js)', html)
    segs = []
    for path in files:
        src = open(path, encoding='utf-8').read()
        a = src.index('Object.assign(') + 14
        b = src.index(', { rows:')
        meta = json.loads(src[a:b])
        raw = src[src.index("rows: '") + 7:src.rindex("'")]
        segs.append((meta, raw.split('|')))
    width = max(m['x1'] for m, _ in segs) // 8
    height = max(m['y1'] for m, _ in segs) // 8
    grid = [0] * (width * height)
    for m, rows in segs:
        for y, row in enumerate(rows):
            x = 0
            for token in row.split(','):
                pair = token.split('*')
                value = int(pair[0], 36)
                count = int(pair[1]) if len(pair) > 1 else 1
                if value:
                    for k in range(count):
                        gx = m['x0'] // 8 + x + k
                        gy = m['y0'] // 8 + y
                        if 0 <= gx < width and 0 <= gy < height:
                            grid[gy * width + gx] = value
                x += count
    seen = bytearray(len(grid))
    components = 0
    region_cells = {17: 0, 18: 0, 19: 0, 20: 0, 21: 0, 22: 0, 23: 0, 24: 0, 25: 0}
    contacts = {17: 0, 18: 0, 19: 0, 20: 0, 21: 0, 22: 0, 23: 0, 24: 0, 25: 0}
    for i, value in enumerate(grid):
        if 0 < value < 128 and value - 1 in region_cells:
            region_cells[value - 1] += 1
        if value == 0 or value >= 128 or seen[i]:
            continue
        components += 1
        queue = deque([i])
        seen[i] = 1
        while queue:
            j = queue.popleft()
            x, y = j % width, j // width
            for dx, dy in ((1,0),(-1,0),(0,1),(0,-1)):
                nx, ny = x + dx, y + dy
                if not (0 <= nx < width and 0 <= ny < height):
                    continue
                ni = ny * width + nx
                nv = grid[ni]
                if 0 < nv < 128 and not seen[ni]:
                    seen[ni] = 1
                    queue.append(ni)
    for reg in contacts:
        for y in range(height):
            for x in range(width):
                if grid[y * width + x] != reg + 1:
                    continue
                if any(0 <= x+dx < width and 0 <= y+dy < height and
                       0 < grid[(y+dy)*width+x+dx] < 128 and grid[(y+dy)*width+x+dx] != reg+1
                       for dx,dy in ((1,0),(-1,0),(0,1),(0,-1))):
                    contacts[reg] += 1
    region25_targets = {15: 0, 18: 0, 23: 0, 24: 0}
    target_codes = {16: 15, 19: 18, 24: 23, 25: 24}
    for y in range(height):
        for x in range(width):
            if grid[y * width + x] != 26:
                continue
            for dx, dy in ((1,0),(-1,0),(0,1),(0,-1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < width and 0 <= ny < height:
                    region = target_codes.get(grid[ny * width + nx])
                    if region in region25_targets:
                        region25_targets[region] += 1
    # Nullzellen, die nicht mit dem Kartenrand verbunden sind, sind eingeschlossene Wasserluecken.
    ocean = bytearray(len(grid))
    queue = deque()
    for x in range(width):
        for y in (0, height - 1):
            i = y * width + x
            if grid[i] == 0 and not ocean[i]:
                ocean[i] = 1
                queue.append(i)
    for y in range(height):
        for x in (0, width - 1):
            i = y * width + x
            if grid[i] == 0 and not ocean[i]:
                ocean[i] = 1
                queue.append(i)
    while queue:
        i = queue.popleft()
        x, y = i % width, i // width
        for dx, dy in ((1,0),(-1,0),(0,1),(0,-1)):
            nx, ny = x + dx, y + dy
            if 0 <= nx < width and 0 <= ny < height:
                ni = ny * width + nx
                if grid[ni] == 0 and not ocean[ni]:
                    ocean[ni] = 1
                    queue.append(ni)
    enclosed_water = sum(1 for i, value in enumerate(grid) if value == 0 and not ocean[i])
    return components, region_cells, contacts, region25_targets, enclosed_water, grid, width, height

components, region_cells, contacts, region25_targets, enclosed_water, map_grid, map_width, map_height = check_connected_mainland()
rec('Map: alle Regionen bilden eine einzige zusammenhaengende Landmasse',
    components == 1 and all(region_cells[r] > 0 and contacts[r] >= 10 for r in (17,18,19,20,21,22,23,24,25)),
    'components=%s regions=%s contacts=%s' % (components, region_cells, contacts))
rec('Map: Region 25 beruehrt Sun Coast, Abandoned Fortress, Cloudsteppe und Jade Highlands direkt',
    region_cells[25] >= 5000 and all(n >= 10 for n in region25_targets.values()),
    'Region25 targets=%s' % region25_targets)
rec('Map: keine eingeschlossenen Wasserluecken', enclosed_water == 0, 'enclosed sea cells=%s' % enclosed_water)

# Ovaler Sicherheitsrahmen und drei bekannte Kuesten-/Darstellungsstellen.
oval_angle = math.radians(28.37)
oval_cx, oval_cy, oval_rx, oval_ry = 2685, 2319, 3900, 2700
oval_c, oval_s = math.cos(oval_angle), math.sin(oval_angle)
oval_max = 0.0
for i, value in enumerate(map_grid):
    if 0 < value < 128:
        x = (i % map_width) * 8 + 4
        y = (i // map_width) * 8 + 4
        dx, dy = x - oval_cx, y - oval_cy
        u, v = dx * oval_c + dy * oval_s, -dx * oval_s + dy * oval_c
        oval_max = max(oval_max, (u / oval_rx) ** 2 + (v / oval_ry) ** 2)
rec('Map: Landkontur bleibt innerhalb des gedrehten ovalen Kartenrahmens',
    oval_max <= 1.0, 'max ellipse score=%.4f' % oval_max)

map_targets = [(987, 2847), (3162, 2643), (3183, 3339)]
target_values = [map_grid[(y // 8) * map_width + (x // 8)] for x, y in map_targets]
rec('Map: drei bekannte Kuestenstellen sind im Layout Land und keine offenen Rasterluecken',
    all(0 < value < 128 for value in target_values), str(list(zip(map_targets, target_values))))

try:
  with sync_playwright() as p:
    # --no-sandbox: in Containern/Sandboxes ohne gesetztes Sandbox-Flag startet Chromium sonst nicht.
    b = p.chromium.launch(executable_path=shutil.which('chromium'), args=['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']) if shutil.which('chromium') else p.chromium.launch(args=['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']); errs = []
    if part(1):  # Teil 1
      # 1 Speichern + Laden
      pg = start(b, errs)
      region25_ok = ev(pg, "!!SW.World.CEN[25] && SW.World.regionAt(3260,3050) === 25 && SW.World.terrain(3260,3050) !== SW.World.T.SEA && SW.TEXT.en.reg_25 === 'Verdant Basin' && SW.TEXT.de.reg_25 === 'Grünes Becken'")
      rec('Map: Region 25 center, terrain and EN/DE names', region25_ok)
      # 0.77: vier Aussenlappen (26-29) runden die Landmasse ab: Zentrum auf Land, Namen in EN/DE
      r = ev(pg, """() => {
        const W = SW.World, out = [];
        [[26, 'Sunset Reach', 'Abendrot-Küste'], [27, 'Amber Downs', 'Bernstein-Hügel'],
         [28, 'Petalfall Terrace', 'Blütenfall-Terrasse'], [29, 'Tidefall Cove', 'Gezeitenbucht'],
         [30, 'Saltwind Shore', 'Salzwind-Küste'], [31, 'Emberfall Coast', 'Glutfall-Küste']].forEach(function (e) {
          const c = W.CEN[e[0]];
          if (!c) { out.push({ reg: e[0], missing: 'center' }); return; }
          const t = W.terrain(c[0], c[1]);
          out.push({ reg: e[0], region: W.regionAt(c[0], c[1]), sea: t === W.T.SEA, solid: W.solid(c[0], c[1]),
            en: SW.TEXT.en['reg_' + e[0]], de: SW.TEXT.de['reg_' + e[0]], want: e[1], wantDe: e[2] });
        });
        return out;
      }""")
      rec('Karte: Aussenlappen 26-31 mit Zentrum auf begehbarem Land und EN/DE-Namen',
          all(x.get('region') == x['reg'] and not x['sea'] and not x['solid'] and x['en'] == x['want'] and x['de'] == x['wantDe'] for x in r), json.dumps(r))
      frontier_check = ev(pg, """() => {
        const D=SW.Data,W=SW.World, regs=[20,21,22,23,24,25];
        const prefixes=['dragon','spirit','frostwall','cloudsteppe','jade','basin'];
        const bad=[]; let counts=[], suggestions={};
        regs.forEach((reg,i)=>{
          const p=prefixes[i], spots=D.spots.filter(x=>x.id.startsWith('e_'+p)), npcs=D.npcs.filter(x=>x.id==='n_'+({dragon:'dragonkeeper',spirit:'spiritguide',frostwall:'frostwarden',cloudsteppe:'cloudhermit',jade:'jadeenvoy',basin:'basinwarden'}[p])), ch=D.chests.filter(x=>x.id.startsWith('c_'+p));
          const qs=D.quests.filter(x=>x.id.startsWith(({dragon:'dragon',spirit:'spirit',frostwall:'frostwall',cloudsteppe:'cloud',jade:'jade',basin:'basin'}[p])));
          counts.push({reg,spots:spots.length,npcs:npcs.length,chests:ch.length,quests:qs.length});
          [...spots,...npcs,...ch].forEach(x=>{if(W.regionAt(x.x,x.y)!==reg||W.solid(Math.floor(x.x),Math.floor(x.y))){bad.push({id:x.id,reg,actual:W.regionAt(x.x,x.y),solid:W.solid(Math.floor(x.x),Math.floor(x.y)),x:x.x,y:x.y});let best=null;for(let dy=-80;dy<=80&&!best;dy+=2)for(let dx=-80;dx<=80;dx+=2){const xx=Math.floor(x.x)+dx,yy=Math.floor(x.y)+dy;if(W.regionAt(xx,yy)===reg&&!W.solid(xx,yy)){best={x:xx+.5,y:yy+.5,dist:Math.hypot(dx,dy)};break;}}if(best)suggestions[x.id]=best;}});
          if(spots.length!==4||npcs.length!==1||ch.length!==2||qs.length!==2||!qs.some(q=>q.obj.type==='kill'&&spots.some(s=>s.id===q.obj.spot))||!qs.some(q=>q.req&&q.req.done===({dragon:'dragon1',spirit:'spirit1',frostwall:'frostwall1',cloudsteppe:'cloud1',jade:'jade1',basin:'basin1'}[p])))bad.push({reg,reason:'content-or-quest-link'});
        });
        return {counts,bad,suggestions,version:SW.version};
      }""")
      rec('Phase 0.44: Regionen 20–25 haben je NPC, 2 Quests, 4 Gegner und 2 freie Truhen im richtigen Gebiet', not frontier_check['bad'] and all(x['spots']==4 and x['npcs']==1 and x['chests']==2 and x['quests']==2 for x in frontier_check['counts']), json.dumps(frontier_check))
      gap_temple_ok = ev(pg, "SW.World.regionAt(3158,2640) === 25 && SW.World.POI.some(p => p.id === 'gaptemple') && SW.World.S.some(s => s.type === 'shrine' && s.x === 3150 && s.y === 2632) && !!SW.Shrines.get('gaptemple') && SW.TEXT.en.shr_gaptemple === 'Tide Temple' && SW.TEXT.de.shr_gaptemple === 'Gezeitentempel'")
      rec('Map: Gezeitentempel, POI, Schrein und EN/DE-Namen', gap_temple_ok)
      r = ev(pg, """() => {
        const points=[[987,2847],[3162,2643],[3183,3339]], c=document.createElement('canvas');
        c.width=320;c.height=180;const ctx=c.getContext('2d'),old={x:SW.cam.x,y:SW.cam.y},out=[];
        SW.Render.resize(320,180);
        for(const [x,y] of points){
          SW.cam.x=x;SW.cam.y=y;SW.Render.draw(ctx,320,180,0);
          const px=Array.from(ctx.getImageData(174,104,1,1).data);
          out.push({x,y,tile:SW.World.t(x,y),land:SW.World.t(x,y)!==SW.World.T.SEA,rgb:px.slice(0,3)});
        }
        SW.cam.x=old.x;SW.cam.y=old.y;
        const game=document.getElementById('game');SW.Render.resize(game.width,game.height);
        return out;
      }""")
      rec('Map: tatsaechliche Canvas-Darstellung zeigt an allen drei Stellen Land statt Schwarz',
          len(r)==3 and all(p['land'] and sum(p['rgb'])>10 for p in r), json.dumps(r))
      ev(pg, "SW.Inv.addCoins(123); SW.Char.addXp(200); SW.Essence.add(3); SW.Karma.add('t1', 10); SW.YinYang.gain('yin', 5); SW.Save.save();")
      before = ev(pg, "JSON.stringify([SW.Inv.coins, SW.Char.level, SW.Char.xp, SW.Essence.n, SW.Karma.v, SW.YinYang.yin])")
      cont(pg); after = ev(pg, "JSON.stringify([SW.Inv.coins, SW.Char.level, SW.Char.xp, SW.Essence.n, SW.Karma.v, SW.YinYang.yin])")
      rec('Speichern/Laden: Muenzen, Level, XP, Essence, Karma, Yin', before == after, before + ' -> ' + after)
      # 2 Vorab-Sicherung + beschaedigter Hauptstand
      ev(pg, "SW.Inv.addCoins(7); SW.Save.save()")
      has_bak = ev(pg, "!!localStorage.getItem('sw_progress_v1_bak')")
      rec('Sicherung vor Ueberschreiben (Kopie vorhanden)', has_bak)
      ev(pg, "localStorage.setItem('sw_progress_v1', '{kaputt')")
      pg.reload(); pg.wait_for_timeout(1000); ok = ev(pg, "SW.Save.damaged === true || SW.Save.has()")
      pg.get_by_text('Continue').click(); pg.wait_for_timeout(500); c = ev(pg, "SW.Inv.coins")
      rec('Beschaedigter Hauptstand: faellt auf Kopie zurueck, kein Absturz', ok and c >= 123, 'Muenzen %s' % c)
      # 3 Neues Spiel -> Wiederherstellungspunkt, Slots, Wiederherstellen
      pg.wait_for_timeout(800); ev(pg, "SW.Save.save()"); c0 = ev(pg, "SW.Inv.coins")
      try: ev(pg, "SW.Save.newGame()")
      except Exception: pass
      pg.wait_for_timeout(1200); sl = ev(pg, "SW.Save.slots().map(s => [s.key, s.main, s.ok])")
      rec('Neues Spiel: alter Stand bleibt als gueltiger Wiederherstellungspunkt, Hauptstand leer', len(sl) >= 1 and all(x[2] and not x[1] for x in sl), str(sl))
      try: pg.evaluate("k => SW.Save.restore(k)", sl[0][0])
      except Exception: pass
      pg.wait_for_timeout(1200); pg.get_by_text('Continue').click(); pg.wait_for_timeout(500)
      rec('Wiederherstellen: Punkt wird Hauptstand, Daten stimmen', ev(pg, "SW.Inv.coins") == c0, '%s vs %s' % (ev(pg, "SW.Inv.coins"), c0))
      # 4 Export/Import
      txt = ev(pg, "SW.Save.exportText()")
      ok1 = ev(pg, "t => SW.Save.inspect(t).ok === true", ) if False else pg.evaluate("t => SW.Save.inspect(t).ok === true", txt)
      tam = txt.replace('"sum":', '"sum":1', 1)
      e2 = pg.evaluate("t => SW.Save.inspect(t).err", tam); e3 = pg.evaluate("SW.Save.inspect('kein json').err")
      e4 = pg.evaluate("SW.Save.applyImport('{\"sw\":\"x\"}')"); still = ev(pg, "SW.Inv.coins >= 123")
      rec('Export/Import: gueltig ok, manipuliert/ungueltig abgewiesen, Stand unveraendert', ok1 and e2 in ('sum', 'bad') and e3 == 'bad' and e4 is False and still, '%s %s %s' % (e2, e3, e4))
      # 5 Inventar
      r = ev(pg, """() => { const I=SW.Inv; I.bag={}; I.eq={}; const o={};
        o.add=I.add('herb',3); o.bad1=I.add('gibtsnicht',1); o.bad2=I.add('herb',-1); o.n=I.bag.herb;
        o.rm=I.remove('herb',2); o.rmBad=I.remove('herb',5); o.left=I.bag.herb;
        const c=I.coins; o.spendOver=I.spend(c+1); o.coinsSame=I.coins===c;
        const wi=SW.Data.items.find(i=>i.slot==='main'); const w=wi&&wi.id; if(w){ I.add(w,1); o.eq=I.equip(w); o.inBag=I.bag[w]||0; o.slot=I.eq.main===w; o.un=I.unequip('main'); o.back=I.bag[w]||0; }
        return o; }""")
      ok = r['add'] and not r['bad1'] and not r['bad2'] and r['n'] == 3 and r['rm'] and not r['rmBad'] and r['left'] == 1 and not r['spendOver'] and r['coinsSame']
      if 'eq' in r: ok = ok and r['eq'] and r['inBag'] == 0 and r['slot'] and r['un'] and r['back'] == 1
      rec('Inventar: hinzufuegen/entfernen/ausruesten/ablegen, keine ungueltigen Mengen, keine Ueberzahlung', ok, json.dumps(r))
      # 6 Quest
      r = ev(pg, """() => { const Q=SW.Quests, D=SW.Data, o={}; const q=D.quests.find(q=>q.obj.type==='have' && !q.choice && q.rew && q.rew.coins);
        if(!q) return {none:true}; if(q.req&&q.req.done) Q.st[q.req.done]='done';
        o.id=q.id; o.s0=Q.status(q.id); o.acc=Q.accept(q.id); SW.Inv.bag[q.obj.item]=q.obj.n; o.s1=Q.status(q.id);
        const c0=SW.Inv.coins, x0=SW.Char.xp+SW.Char.level*1e6; o.c1=Q.complete(q.id); o.dc=SW.Inv.coins-c0; o.exp=q.rew.coins; o.c2=Q.complete(q.id); o.dc2=SW.Inv.coins-c0; o.left=SW.Inv.bag[q.obj.item]||0;
        SW.Save.save(); return o; }""")
      rec('Quest: annehmen, bereit, abschliessen, Belohnung genau einmal, Gegenstand abgegeben', not r.get('none') and r['acc'] and r['s1'] == 'ready' and r['c1'] and r['dc'] == r['exp'] and not r['c2'] and r['dc2'] == r['exp'] and r['left'] == 0, json.dumps(r))
      qid = r.get('id'); cont(pg); st = ev(pg, "id => SW.Quests.st[id]") if False else pg.evaluate("id => SW.Quests.st[id]", qid)
      rec('Quest-Status bleibt nach Neuladen', st == 'done', str(st))
      # Phase 0.39.1: Schriftzeichen, Wörterbuch, Schattenpforte und Meister-Menü.
      r = ev(pg, """() => {
        const I=SW.Inscriptions,Q=SW.Quests,D=SW.Data,W=SW.World,oldI=I.dump(),oldQ=Object.assign({},Q.st);
        const regions=I.list.every(g=>W.regionAt(g.x,g.y)===g.region);
        const free=I.list.every(g=>!W.solid(Math.floor(g.x),Math.floor(g.y)));
        const phrase=I.list.map(g=>g.letter).join('');
        const q1=D.quests.find(q=>q.id==='main_glyphs'),q2=D.quests.find(q=>q.id==='main_gate');
        const chain=!!q1&&!!q2&&q1.category==='main'&&q2.category==='main'&&q1.req.done==='elder3'&&q1.obj.type==='inscriptions'&&q1.obj.n===12&&q2.req.done==='main_glyphs'&&q2.obj.type==='gate';
        I.load({found:[],gateOpened:false}); I.list.forEach(g=>I.collect(g.id));
        Q.st.main_glyphs='done'; Q.st.main_gate='active';
        const visible=I.gateVisible(),blocked=W.solid(Math.floor(I.gate.x),Math.floor(I.gate.y));
        const opened=I.openGate(),passable=!W.solid(Math.floor(I.gate.x),Math.floor(I.gate.y));
        const persisted=Q.dump().ins.found.length===12&&Q.dump().ins.gateOpened===true;
        const master=SW.Shop.npcs.find(n=>n.id==='n_master'); Q.open(master,true);
        const scrollButton=[...document.querySelectorAll('#dlg button')].some(b=>b.textContent===SW.t('master_scrolls')); Q.close();
        I.load(oldI); Object.keys(Q.st).forEach(k=>delete Q.st[k]); Object.assign(Q.st,oldQ);
        return {count:I.total(),regions,free,phrase,chain,visible,blocked,opened,passable,persisted,master:!!master,scrollButton,openMaster:typeof SW.Shop.openMaster==='function'};
      }""")
      rec('Phase 0.39.1: 12 Schriftzeichen in richtigen Regionen, Wörterbuchfolge, Tor-Kollision/Speicherung und Meister-Schriftrollen',
          r.get('count') == 12 and r.get('regions') and r.get('free') and r.get('phrase') == 'THEGATEOPENS' and r.get('chain') and r.get('visible') and r.get('blocked') and r.get('opened') and r.get('passable') and r.get('persisted') and r.get('master') and r.get('scrollButton') and r.get('openMaster'), json.dumps(r))
          # 6b Phase 25 / Map 0.29: Choice-Quests und alle fuenf neuen Regionen
      r = ev(pg, """() => {
        const Q=SW.Quests, D=SW.Data, c=D.quests.filter(q=>q.choice);
        return {
          empty:Q.rewText(undefined)==='',
          choices:c.length>0 && c.every(q=>q.choice.every(x=>x.rew && typeof x.rew==='object')),
          region:SW.World.regionAt(5600,2100)===19,
          dragon:SW.World.regionAt(2900,4150)===20,
          spirit:SW.World.regionAt(4300,4200)===21,
          frost:SW.World.regionAt(1600,3550)===22,
          cloud:SW.World.regionAt(2284,3340)===23,
          jade:SW.World.regionAt(3700,3650)===24,
          pilot:D.quests.some(q=>q.id==='pilot4')
        };
      }""")
      rec('Phase 25/Map 0.29: Reward-Guard, Pilot-Region und neue Regionen 20–24 unterhalb der Hauptkarte',
          r['empty'] and r['choices'] and r['region'] and r['dragon'] and r['spirit'] and r['frost'] and r['cloud'] and r['jade'] and r['pilot'], json.dumps(r))
  
      # 7 Fortschrittswerte
      r = ev(pg, """() => { const C=SW.Char, E=SW.Essence, K=SW.Karma, o={}; const l0=C.level, sp0=C.sp, ap0=C.ap; C.addXp(C.need(C.level)); o.lv=C.level===l0+1; o.sp=C.sp===sp0+1; o.ap=C.ap===ap0+3;
        const e0=E.n; o.over=E.spend(e0+1); o.same=E.n===e0; o.neg=E.add(-5); o.nan=E.add(NaN);
        const k0=K.v; const g1=K.add('rep',10), g2=K.add('rep',10); o.half=g2<g1; o.k=K.v; const yy=[SW.YinYang.yin, SW.YinYang.yang]; o.yyOk=yy.every(v=>v>=0&&v<=100);
        const a0=C.ap, h0=C.base().hp; o.pt=C.spend('hp'); o.hpUp=C.base().hp>h0; o.apDown=C.ap===a0-1; return o; }""")
      ok = r['lv'] and r['sp'] and r['ap'] and not r['over'] and r['same'] and not r['neg'] and not r['nan'] and r['half'] and r['yyOk'] and r['pt'] and r['hpUp'] and r['apDown']
      rec('Fortschritt: XP/Level/Skillpunkte/Attributpunkte, Essence nicht ueberbuchbar, Karma-Wiederholung halbiert, Yin/Yang im Bereich', ok, json.dumps(r))
      # 8 Skilltree
      r = ev(pg, """() => { const S=SW.Skills; S.teach(); const C=SW.Char, E=SW.Essence, o={}; const n=S.nodes.find(n=>!n.req&&!(n.reqs&&n.reqs.length)&&n.cost&&!n.yin&&!n.yang&&!n.balance&&!n.karma&&!n.lvl)||S.nodes.find(n=>S.can(n.id));
        if(!n) return {none:true}; C.sp=5; E.n=99; C.level=Math.max(C.level,25); SW.Karma.v=100; SW.YinYang.yin=60; SW.YinYang.yang=60;
        const id=(S.nodes.find(n=>S.can(n.id))||n).id; const nd=S.node(id); const sp0=C.sp, e0=E.n; o.id=id; o.can=S.can(id); o.learn=S.learn(id); o.sp=sp0-C.sp===nd.cost.sp; o.ess=e0-E.n===nd.cost.ess; o.again=S.learn(id);
        const kv=SW.Karma.v; o.karmaKept=kv===100; return o; }""")
      rec('Skilltree: lernen bucht Skillpunkt+Essence genau einmal, nicht doppelt lernbar, Karma unangetastet', not r.get('none') and r['can'] and r['learn'] and r['sp'] and r['ess'] and not r['again'] and r['karmaKept'], json.dumps(r))
      # Phase 0.58: Yin/Yang sind dauerhafte Voraussetzungen und werden nie ausgegeben.
      r = ev(pg, """() => {
        const S=SW.Skills,Y=SW.YinYang,C=SW.Char;
        const old={yin:Y.yin,yang:Y.yang,level:C.level,sp:C.sp,ess:SW.Essence.n,taught:S.taught,scroll:S.scr.sc_wind,sec:S.sec.cross,learned:Object.assign({},S.learned),specialLearned:Object.assign({},S.specialLearned),spent:S.spent,slots:S.slots.slice()};
        S.teach(); C.level=C.MAX; C.sp=999; SW.Essence.n=999; Y.yin=80; Y.yang=80;
        const before=[Y.yin,Y.yang];
        const special=S.specials.find(x=>x.unlock==='yinyang');
        const specialReady=!!special&&S.specialReqs(special.id).every(x=>x.ok);
        const specialUnlocked=!!special&&S.unlockSpecial(special.id);
        S.findScroll('sc_wind');
        const scrollReady=S.canDecipher('sc_wind'),deciphered=scrollReady&&S.decipher('sc_wind');
        const scrollKept=Y.yin===before[0]&&Y.yang===before[1];
        const skill=S.nodes.find(x=>(x.yin||x.yang||x.balance)&&S.can(x.id));
        let skillLearned=false,skillKept=true;
        if(skill){const b=[Y.yin,Y.yang];skillLearned=S.learn(skill.id);skillKept=Y.yin===b[0]&&Y.yang===b[1];}
        const out={specialReady,specialUnlocked,scrollReady,deciphered,scrollKept,skillExists:!!skill,skillLearned,skillKept,values:[Y.yin,Y.yang],spendApi:typeof Y.spend};
        Y.yin=old.yin;Y.yang=old.yang;C.level=old.level;C.sp=old.sp;SW.Essence.n=old.ess;S.taught=old.taught;S.learned=old.learned;S.specialLearned=old.specialLearned;S.spent=old.spent;S.slots=old.slots;
        if(old.scroll===undefined)delete S.scr.sc_wind;else S.scr.sc_wind=old.scroll;
        if(old.sec===undefined)delete S.sec.cross;else S.sec.cross=old.sec;
        return out;
      }""")
      rec('Phase 0.58: Yin/Yang bleiben beim Freischalten von Spezialtechniken, Schriftrollen und Skills unverändert',
          r['specialReady'] and r['specialUnlocked'] and r['scrollReady'] and r['deciphered'] and r['scrollKept'] and (not r['skillExists'] or (r['skillLearned'] and r['skillKept'])) and r['spendApi']=='undefined', json.dumps(r))
      # Phase 0.59: Ressourcen sammeln, Regeneration, Dorfbau, Beziehungen und Save-Roundtrip.
      r = ev(pg, """() => {
        const W=SW.World,G=SW.Gather,I=SW.Inv,V=SW.Village,Q=SW.Quests;
        const K=SW.Karma,R=SW.Relations,T=SW.Time,S=SW.Save,Shop=SW.Shop;
        const storage={};
        for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.indexOf('sw_progress_v1')===0)storage[k]=localStorage.getItem(k);}
        const old={pos:{x:SW.Player.x,y:SW.Player.y},inv:I.dump(),char:SW.Char.dump(),ess:SW.Essence.dump(),
          time:T.dump(),gather:G.dump(),karma:K.dump(),rel:R.dump(),village:V.dump(),
          qst:Object.assign({},Q.st),qch:Object.assign({},Q.ch),skills:SW.Skills.dump(),npcs:Shop.npcs.slice(),shop:Shop.cur};
        const out={};
        try {
          T.load({h:8,day:0}); G.load({nodes:{}}); R.load({});
          // Einen echten Weltknoten nahe Hinode suchen, nicht einen Testknoten erzeugen.
          const center=W.CEN[0]; let candidate=null;
          for(let radius=28;radius<=125&&!candidate;radius+=2){
            for(let y=Math.floor(center[1])-radius;y<=Math.floor(center[1])+radius&&!candidate;y+=2){
              for(let x=Math.floor(center[0])-radius;x<=Math.floor(center[0])+radius;x+=2){
                const d=Math.hypot(x-center[0],y-center[1]),o=W.o(x,y);
                if(d>=28&&d<=125&&(o===W.O.TREE||o===W.O.BAMBOO||o===W.O.BOULDER)){candidate={x,y,type:o};break;}
              }
            }
          }
          if(!candidate) throw new Error('No harvestable world object found near Hinode');
          let first=null,second=null,selected=null;
          if(candidate){
            SW.Player.x=candidate.x+.5;SW.Player.y=candidate.y+.5;
            const near=G.near(SW.Player);
            selected=near&&{x:near.x,y:near.y,type:near.type};
            first=near&&G.harvest(near);
            out.gatherFound=!!near;
            out.gatherReward=!!first&&Object.keys(first.rewards).length>0;
            out.gatherDepleted=!!selected&&G.isDepleted(selected.x,selected.y)&&W.o(selected.x,selected.y)===0;
            out.gatherDuplicate=!!near&&G.harvest(near)===false;
            T.day=1;
            out.gatherRegrows=!!selected&&!G.isDepleted(selected.x,selected.y)&&W.o(selected.x,selected.y)===selected.type;
            second=selected&&G.harvest({x:selected.x,y:selected.y});
            out.gatherAgain=!!second;
          } else {
            Object.assign(out,{gatherFound:false,gatherReward:false,gatherDepleted:false,gatherDuplicate:false,gatherRegrows:false,gatherAgain:false});
          }
          // Village stage 1: storehouse; stage 3: watchtower. Every build consumes real bag materials.
          I.bag.wood=60;I.bag.stone=60;I.bag.iron=60;
          Q.st={elder1:'done'};
          V.update(false);
          out.stage1=V.stage===1;
          const beforeStore={wood:I.bag.wood,stone:I.bag.stone};
          out.storehouse=V.build('storehouse')&&V.built.storehouse===1&&W.S.some(x=>x.projectId==='village_storehouse');
          out.storeCosts=I.bag.wood===beforeStore.wood-8&&I.bag.stone===beforeStore.stone-4;
          out.noDuplicateProject=V.build('storehouse')===false;
          Q.st.elder4='done';Q.st.elder5='done';V.update(false);
          out.stage3=V.stage===3;
          out.watchtower=V.build('watchtower')&&V.built.watchtower===1&&W.S.some(x=>x.projectId==='village_watchtower');
          out.watchCosts=I.bag.wood===42&&I.bag.stone===48&&I.bag.iron===57;
          out.villageRelation=R.get('n_elder')>=16;
          out.fenceLocked=V.build('north_fence')===false;
          // Quest choice improves the giver's personal relationship.
          Q.st.fisher1='active';I.bag.herb=2;
          const fisherComplete=Q.complete('fisher1','free');
          out.questRelation=fisherComplete&&R.get('n_fisher')>=12;
          // Personal relationship changes merchant prices/refusal without replacing global Karma.
          Shop.cur={id:'n_fisher',role:'herb'};K.load({v:0,seen:{}});
          const neutralPrice=Shop.mul();R.add('n_fisher',60);const trustedPrice=Shop.mul();
          R.add('n_fisher',-200);const hostileRefusal=Shop.refuses('herb');
          out.personalMerchant=trustedPrice<neutralPrice&&hostileRefusal;
          // The serialized payload contains the three new systems and the in-game day.
          const payload=S.data();
          out.payload=!!payload.rel&&!!payload.village&&!!payload.gather&&payload.time.day===1&&
            payload.village.built.includes('storehouse')&&payload.village.built.includes('watchtower')&&
            payload.gather.nodes[selected.x+','+selected.y]===1&&payload.rel.n_fisher<=-100&&payload.rel.n_elder>=16;
          S.save();
          // Clear all in-memory data, then run the same loader used after a page restart.
          R.load({});G.load({nodes:{}});V.load({built:[]});Q.st={};Q.ch={};T.load({h:5,day:0});
          S.load();
          out.saveRoundtrip=R.get('n_fisher')<=-100&&V.built.storehouse===1&&V.built.watchtower===1&&
            G.isDepleted(selected.x,selected.y)&&T.day===1;
        } catch(e) { out.error=String(e); }
        finally {
          // Cancel delayed saves before restoring the original browser data.
          S.hold=true;S.save();S.hold=false;
          I.load(old.inv);SW.Char.load(old.char);SW.Essence.load(old.ess);SW.Skills.load(old.skills);
          K.load(old.karma);R.load(old.rel);T.load(old.time);G.load(old.gather);
          Q.st=old.qst;Q.ch=old.qch;Q.load(old.q);V.load(old.village);V.update(false);
          Shop.cur=old.shop;Shop.npcs=old.npcs;SW.Player.x=old.pos.x;SW.Player.y=old.pos.y;
          Object.keys(storage).forEach(k=>localStorage.setItem(k,storage[k]));
          for(let i=localStorage.length-1;i>=0;i--){const k=localStorage.key(i);if(k&&k.indexOf('sw_progress_v1')===0&&!Object.prototype.hasOwnProperty.call(storage,k))localStorage.removeItem(k);}
        }
        return out;
      }""")
      rec('Phase 0.59: Ressourcenabbau/Regeneration, Dorfbau mit Materialkosten, NPC-Beziehungen und echter Save-Roundtrip',
          all(r.get(k) is True for k in ['gatherFound','gatherReward','gatherDepleted','gatherDuplicate','gatherRegrows','gatherAgain',
            'stage1','storehouse','storeCosts','noDuplicateProject','stage3','watchtower','watchCosts','fenceLocked',
            'questRelation','villageRelation','personalMerchant','payload','saveRoundtrip']), json.dumps(r))
      # 9 Weltkampf
      r = ev(pg, """() => { const K=SW.Combat, p=SW.Player, X=SW.WCombat, o={}; const s=K.spots[0]; s.x=p.x+5; s.y=p.y; s.w={st:'idle'}; p.face=-Math.PI/2; const P=X.pose(); X.active=true; P.kmax=200; P.ki=200; P.pm=null; P.hurt=0; P.php=100; P.dodgeCd=0; P.invT=0;
        X.lock=true; X.press('attack'); o.lockOn=Math.abs(P.fa)<.01; P.pm=null; X.lock=false; X.press('attack'); o.lockOff=Math.abs(P.fa+Math.PI/2)<.01; P.pm=null;
        const k0=P.ki; X.press('dodge'); o.dodgeKi=Math.round(k0-P.ki); o.expKi=Math.ceil(SW.Combat.D? SW.Combat.D.dodgeKi*P.ps.kiCostMul : 0); P.dodgeT=0; P.dodgeCd=0; P.ki=1; X.press('dodge'); o.noKi=P.ki===1; X.active=false; return o; }""")
      rec('Weltkampf: Lock AN zielt auf Gegner, AUS auf Blickrichtung; Ausweichen kostet Ki, bei zu wenig Ki gesperrt', r['lockOn'] and r['lockOff'] and r['noKi'] and r['dodgeKi'] > 0, json.dumps(r))
      # 10 Touch-Joystick
      # Joystick-Zone seit 0.99.21: linkes unteres Viertel (x < 45 %, y > 55 %).
      pg.mouse.move(120, 260); pg.mouse.down(); pg.mouse.move(180, 260, steps=4); pg.wait_for_timeout(150); v = ev(pg, "[SW.Input.vec.x, SW.Input.vec.y, SW.Input.joy.active]")
      pg.mouse.up(); pg.wait_for_timeout(150); v2 = ev(pg, "[SW.Input.vec.x, SW.Input.vec.y, SW.Input.joy.active]")
      pg.mouse.move(120, 260); pg.mouse.down(); pg.mouse.move(125, 260); pg.wait_for_timeout(150); dz = ev(pg, "SW.Input.vec.x"); pg.mouse.up()
      pg.mouse.move(700, 260); pg.mouse.down(); pg.wait_for_timeout(100); right = ev(pg, "SW.Input.joy.active"); pg.mouse.up()
      rec('Joystick: links dynamisch, Loslassen stoppt, Deadzone, rechte Seite startet keinen Joystick', v[0] > .3 and v[2] and v2 == [0, 0, False] and dz == 0 and not right, '%s %s dz=%s right=%s' % (v, v2, dz, right))
      # 11 Karte/Schnellreise-Daten
      r = ev(pg, "() => ({poi: SW.World.POI.length, shr: SW.Data.shrines.length})")
      rec('Welt: POI und Schreine vorhanden', r['poi'] > 20 and r['shr'] > 20, json.dumps(r))
      # 12 Wege liegen als Vektorlinien aus den Layoutdaten vor
      r = ev(pg, """() => { const W = SW.World, R = W.roads, C = SW.CFG; let oob = 0, len = 0;
        for (const p of R) { for (const q of p) if (!(q[0] >= 0 && q[0] <= C.W && q[1] >= 0 && q[1] <= C.H)) oob++;
          for (let i = 0; i < p.length - 1; i++) len += Math.hypot(p[i+1][0]-p[i][0], p[i+1][1]-p[i][1]); }
        return { n: R.length, min: Math.min(...R.map(p => p.length)), oob, len: Math.round(len) }; }""")
      rec('Wege: Vektorlinien aus den Layoutdaten, vollstaendig innerhalb der Welt',
          r['n'] >= 25 and r['min'] >= 8 and r['oob'] == 0 and r['len'] > 15000, json.dumps(r))
      # 13 jede neue Region hat einen Weg nahe der Regionsmitte
      r = ev(pg, """() => { const W = SW.World, T = W.T, paved = v => v === T.PATH || v === T.BRIDGE || v === T.STONE, bad = [];
        for (let reg = 20; reg <= 25; reg++) { const c = W.CEN[reg]; if (!c) { bad.push(reg); continue; } let best = 99;
          for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++)
            if (paved(W.t(Math.floor(c[0]) + x, Math.floor(c[1]) + y))) best = Math.min(best, Math.hypot(x, y));
          if (best > 7) bad.push(reg); }
        return bad; }""")
      rec('Wege: Regionen 20-25 sind ans Wegenetz angebunden', r == [], str(r))
      # 14 Kreuzungen: Wegraender sind gepflastert, nur einzelne Gras-Mulden bleiben
      r = ev(pg, """() => { const W = SW.World, T = W.T, paved = v => v === T.PATH || v === T.BRIDGE || v === T.STONE,
          skip = v => v === T.SEA || v === T.DEEP || v === T.WATER || v === T.LAVA || v === T.WALL || v === T.ROCK || v === T.STAIR, cells = new Set();
        for (const p of W.roads) for (let i = 0; i < p.length - 1; i++) {
          const a = p[i], b = p[i+1], d = Math.hypot(b[0]-a[0], b[1]-a[1]), n = Math.max(1, Math.ceil(d));
          for (let k = 0; k <= n; k++) { const x = Math.floor(a[0] + (b[0]-a[0]) * k / n), y = Math.floor(a[1] + (b[1]-a[1]) * k / n);
            for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) cells.add((x+dx) + ',' + (y+dy)); } }
        let notch = 0, ex = [];
        for (const c of cells) { const [x, y] = c.split(',').map(Number), v = W.t(x, y); if (paved(v) || skip(v)) continue;
          const n = (paved(W.t(x-1,y)) ? 1 : 0) + (paved(W.t(x+1,y)) ? 1 : 0) + (paved(W.t(x,y-1)) ? 1 : 0) + (paved(W.t(x,y+1)) ? 1 : 0);
          if (n >= 3) { notch++; if (ex.length < 5) ex.push([x, y]); } }
        return { notch, ex }; }""")
      rec('Kreuzungen: Wegraender gepflastert, nur einzelne Gras-Mulden uebrig',
          r['notch'] <= 10, json.dumps(r))
      # 15 keine freistehenden Stein-Saeulen mehr in der Welt
      r = ev(pg, """() => { const W = SW.World, P = W.O.PILLAR; let n = 0;
        for (let y = 0; y < SW.CFG.H; y += 3) for (let x = 0; x < SW.CFG.W; x += 3) { const o = W.o(x, y); if (o && o.t === P) n++; }
        return n; }""")
      rec('Laternen: keine freistehenden Stein-Saeulen in der Welt', r == 0, str(r))
      # 16 Innenraum oeffnet nur durch den Tuergang, nicht seitlich am Haus vorbei
      r = ev(pg, """() => { const W = SW.World, s = W.S.find(q => q.type === 'shrine' && q.door);
        const probe = pt => { s.entered = false; W.trackRooms(pt[0], pt[1]); return !!s.entered; };
        const side = probe([s.x + s.w - 1.1, s.y + s.h - 1]);
        const door = probe([s.x + s.d0 + .5, s.y + s.h - .45]);
        s.entered = false;
        return { side, door, type: s.type }; }""")
      rec('Haus: Innenraum nur durch den Tuergang, nicht von der Seite', r['door'] and not r['side'], json.dumps(r))
      # 0.99.13: Karte vollstaendig im Fenster, Schliessen-Knopf frei und klickbar,
      # Knoepfe mit ca. 65 % Deckkraft (Welt scheint leicht durch, Text bleibt deckend).
      def map_check(js):
          pg.evaluate("() => SW.UI.open('map')"); pg.wait_for_timeout(700)
          out = pg.evaluate(js)
          return out
      map_js = """() => {
        const p = document.getElementById('menu-panel'), c = document.getElementById('world-map'), x = document.getElementById('menu-close');
        if (!p || !c || !x) return { err: 'missing map, panel or close button' };
        const pr = p.getBoundingClientRect(), cr = c.getBoundingClientRect(), xr = x.getBoundingClientRect();
        const hit = document.elementFromPoint(xr.left + xr.width / 2, xr.top + xr.height / 2);
        const btn = document.querySelector('#menu-tabs button:not(.on)'), bs = getComputedStyle(btn), ts = getComputedStyle(p);
        return {
          canvasOk: cr.width > 40 && cr.height > 40,
          inside: cr.left >= pr.left - .5 && cr.top >= pr.top - .5 && cr.right <= pr.right + .5 && cr.bottom <= pr.bottom + .5,
          closeClear: xr.bottom <= cr.top + .5,
          closeHit: !!hit && (hit === x || hit.closest('#menu-close') !== null),
          closeSize: Math.min(xr.width, xr.height) >= 44,
          alpha65: /0\\.65\\)/.test(bs.backgroundImage),
          textOpaque: getComputedStyle(btn).color.replace(/\\s/g, '') === 'rgb(239,228,200)',
          serif: /Georgia|Mincho/.test(ts.fontFamily),
          size: [Math.round(cr.width), Math.round(cr.height), Math.round(pr.width), Math.round(pr.height)]
        };
      }"""
      r = map_check(map_js)
      rec('Karte 0.99.13: Weltkarte vollstaendig im Fenster, proportional verkleinert',
          not r.get('err') and r['canvasOk'] and r['inside'], json.dumps(r))
      rec('Karte 0.99.13: X-Knopf frei, mind. 44 px und immer klickbar',
          not r.get('err') and r['closeClear'] and r['closeHit'] and r['closeSize'], json.dumps(r))
      rec('UI 0.99.13: Knoepfe 65 % Deckkraft, Text deckend, Serif-Schrift',
          not r.get('err') and r['alpha65'] and r['textOpaque'] and r['serif'], json.dumps(r))
      # Schmal (iPhone landscape) und breit: Karte bleibt im Rahmen, nichts wird abgeschnitten.
      pg.set_viewport_size({'width': 1600, 'height': 748}); pg.wait_for_timeout(700)
      r = pg.evaluate(map_js)
      rec('Karte 0.99.13: auch bei 1600x748 vollstaendig im Fenster und X frei',
          not r.get('err') and r['inside'] and r['closeClear'] and r['closeHit'], json.dumps(r))
      pg.evaluate("() => document.getElementById('menu-close').click()")
      pg.set_viewport_size({'width': 852, 'height': 393}); pg.wait_for_timeout(300)
    if part(2):  # Teil 2
      pg = start(b, errs)  # eigener Teil: frische Seite
      # 11b Phase 0.34: fuenf Schreine je Region, grosse Miniwelt-Pruefungen
      r = ev(pg, """() => {
        const D=SW.Data, W=SW.World, T=SW.Trials, counts=Array(32).fill(0);
        D.shrines.forEach(s => { const reg=W.regionAt(s.x,s.y); if (reg>=0 && reg<32) counts[reg]++; });
        const generated=D.shrines.filter(s=>s.generated), info=D.shrines.map(s=>T.info(s.id));
        let min=Infinity;
        for(let i=0;i<generated.length;i++) for(let j=0;j<i;j++)
          min=Math.min(min,Math.hypot(generated[i].x-generated[j].x,generated[i].y-generated[j].y));
        return {total:D.shrines.length, generated:generated.length, counts, min, layouts:new Set(info.filter(Boolean).map(x=>x.layout)).size,
          rooms:info.length===D.shrines.length && info.every(x=>x && x.w===25 && x.h===17 && (x.kind==='blocks'||x.kind==='lanterns'||(x.kind==='switches'&&x.switches===3)||(x.kind==='mirrors'&&x.mirrors===1)||(x.kind==='combo'&&x.mirrors===1&&x.pressure===1)||(x.kind==='labyrinth'&&x.walls>100)||(x.kind==='miniboss'&&x.bossType==='shrine_guard')||(x.kind==='movement'&&x.hazards===3&&x.checkpoints===2)||(x.kind==='sequence'&&x.switches===3&&x.hazards===3&&x.checkpoints===2))) && ['blocks','lanterns','switches','mirrors','combo','labyrinth','miniboss','movement','sequence'].every(k=>info.some(x=>x.kind===k)),
          can:D.shrines.every(x=>T.can(x.id))};
      }""")
      rec('Phase 0.34: jede Region hat fuenf Schreine; alle Schreine besitzen eine 25x17-Miniwelt-Pruefung',
          sum(1 for n in r['counts'] if n == 5) == 29 and sum(1 for n in r['counts'] if 3 <= n < 5) == 3 and all(3 <= n <= 5 for n in r['counts']) and r['total'] == sum(r['counts']) and r['generated'] == r['total'] - 39 and r['min'] >= 220 and r['rooms'] and r['can'], json.dumps(r))
      rec('Phase 0.35: Schreinräume besitzen mindestens 16 unterschiedliche Grundrisse', r['layouts'] >= 16, 'unique layouts=%s' % r['layouts'])
      # Phase 0.36: Bodenschalter muessen durch Betreten aktiviert werden und die Altartuer oeffnen.
      r = ev(pg, """() => { const D=SW.Data,T=SW.Trials,id=D.shrines.find(s=>T.info(s.id).kind==='switches')?.id;
        if(!id || !T.enter(id)) return {entered:false};
        const room=T.debug(), targets=room.switches.map(s=>({x:s.x+.5,y:s.y+.5}));
        targets.forEach(p=>{room.p.x=p.x;room.p.y=p.y;T.update(.02,{x:0,y:0});});
        const result={entered:true,count:room.switches.length,activated:room.swOn.filter(Boolean).length,open:room.open};
        T.leave(); return result;
      }""")
      rec('Phase 0.36: Drei Bodenschalter lassen sich betreten und oeffnen danach die Altartuer',
          r.get('entered') and r['count']==3 and r['activated']==3 and r['open'], json.dumps(r))
      # Phase 0.37: Spiegel durch Anlaufen drehen und Lichtstrahl auf den Kristall lenken.
      r = ev(pg, """() => { const D=SW.Data,T=SW.Trials,id=D.shrines.find(s=>T.info(s.id).kind==='mirrors')?.id;
        if(!id || !T.enter(id)) return {entered:false};
        const room=T.debug(), m=room.mirrors[0]; m.orientation=1;
        room.p.x=m.x+.5; room.p.y=m.y+1.5;
        let steps=0; while(!room.beamSolved && steps++<8) T.update(.1,{x:0,y:-1});
        const result={entered:true,mirrors:room.mirrors.length,orientation:m.orientation,solved:room.beamSolved,open:room.open,steps};
        T.leave(); return result;
      }""")
      rec('Phase 0.37: Spiegel laesst sich durch Anlaufen drehen und lenkt den Strahl zum Kristall',
          r.get('entered') and r['mirrors']==1 and r['orientation']==0 and r['solved'] and r['open'], json.dumps(r))
      # Phase 0.38: Druckplatte startet ein Zeitfenster; der Spiegel muss darin gedreht werden.
      r = ev(pg, """() => { const D=SW.Data,T=SW.Trials,id=D.shrines.find(s=>T.info(s.id).kind==='combo')?.id;
        if(!id || !T.enter(id)) return {entered:false};
        const room=T.debug(), plate=room.pressurePlate, mirror=room.mirrors[0], duration=T.info(id).comboTime;
        room.p.x=plate.x+.5; room.p.y=plate.y+.5; T.update(.02,{x:0,y:0});
        const started=room.pressureActive&&room.pressureTime>duration-.1;
        T.update(duration+.1,{x:0,y:0}); const expired=!room.pressureActive&&mirror.orientation===1;
        room.p.x=plate.x+.5; room.p.y=plate.y+.5; T.update(.02,{x:0,y:0});
        room.p.x=mirror.x+.5; room.p.y=mirror.y+1.5;
        let steps=0; while(!room.beamSolved&&steps++<8) T.update(.1,{x:0,y:-1});
        const result={entered:true,pressure:!!plate,started,expired,solved:room.beamSolved,open:room.open,orientation:mirror.orientation,steps};
        T.leave(); return result;
      }""")
      rec('Phase 0.38: Druckplatte startet Timer; Spiegel trifft innerhalb des Zeitfensters den Kristall',
          r.get('entered') and r['pressure'] and r['started'] and r['expired'] and r['solved'] and r['open'] and r['orientation']==0, json.dumps(r))
      # Phase 0.39: Labyrinth besitzt einen durchgaengigen Weg vom Eingang bis zur Altartuer.
      r = ev(pg, """() => { const D=SW.Data,T=SW.Trials,id=D.shrines.find(s=>T.info(s.id).kind==='labyrinth')?.id;
        if(!id || !T.enter(id)) return {entered:false};
        const room=T.debug(), start={x:Math.floor(room.p.x),y:Math.floor(room.p.y)}, goal={x:12,y:3}, q=[start], seen=new Set([start.x+','+start.y]);
        for(let i=0;i<q.length;i++){ const p=q[i]; for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){ const x=p.x+dx,y=p.y+dy,k=x+','+y;
          if(x<0||y<0||x>=room.w||y>=room.h||seen.has(k)||room.g[y][x]==='#') continue; seen.add(k); q.push({x,y}); }}
        const connected=seen.has(goal.x+','+goal.y), walls=room.g.flat().filter(c=>c==='#').length;
        room.p.x=12.5; room.p.y=3.5; T.update(.02,{x:0,y:0}); const door=room.open;
        room.p.x=12.5; room.p.y=1.5; T.update(.02,{x:0,y:0}); const completed=room.state==='reward';
        const result={entered:true,connected,walls,door,completed}; T.leave(); return result;
      }""")
      rec('Phase 0.39: Labyrinth ist verbunden, besitzt echte Sackgassen und fuehrt zur Altartuer',
          r.get('entered') and r['connected'] and r['walls']>100 and r['door'] and r['completed'], json.dumps(r))
      # Phase 0.40: Mini-Boss-Schrein startet einen eigenen Schreinwaechter in der Boss-Arena.
      r = ev(pg, """() => {
        const D=SW.Data,T=SW.Trials,id=D.shrines.find(s=>T.info(s.id).kind==='miniboss')?.id;
        if(!id || !T.enter(id)) return {entered:false};
        const room=T.debug(); room.p.x=12.5; room.p.y=5.5; T.update(.02,{x:0,y:0});
        const result={entered:true,kind:T.info(id).kind,bossType:T.info(id).bossType,defined:!!D.enemies.shrine_guard,
          launched:SW.Combat.active&&SW.Arena.active,trial:room.bossStarted};
        SW.Arena.active=false; SW.Combat.active=false; SW.paused=false; document.body.classList.remove('combat');
        T.leave(); return result;
      }""")
      rec('Phase 0.40: Mini-Boss-Schrein startet den eigenen Schreinwaechter in der Boss-Arena',
          r.get('entered') and r['kind']=='miniboss' and r['bossType']=='shrine_guard' and r['defined'] and r['launched'] and r['trial'], json.dumps(r))
      # Phase 0.41: Bewegungsschrein hat drei getaktete Sperren, zwei Checkpoints und einen erreichbaren Altar.
      r = ev(pg, """() => {
        const D=SW.Data,T=SW.Trials,id=D.shrines.find(s=>T.info(s.id).kind==='movement')?.id;
        if(!id || !T.enter(id)) return {entered:false};
        const room=T.debug(), hazards=room.hazards.length, checkpoints=room.checkpoints.length;
        room.t=0; room.p.x=12.5; room.p.y=11.5; T.update(.01,{x:0,y:0});
        const reset=room.p.y===15.5;
        room.t=0; room.p.x=12.5; room.p.y=12.5; T.update(.1,{x:0,y:-1});
        const blocked=room.p.y===12.5;
        room.t=1.2; room.p.x=12.5; room.p.y=12.5; T.update(.1,{x:0,y:-1});
        const passable=room.p.y<12.5;
        room.p.x=12.5; room.p.y=9.5; T.update(.02,{x:0,y:0});
        room.p.x=12.5; room.p.y=6.5; T.update(.02,{x:0,y:0});
        const saved=room.checkpoints.every(cp=>cp.reached);
        room.p.x=12.5; room.p.y=3.5; T.update(.02,{x:0,y:0}); const open=room.open;
        room.p.x=12.5; room.p.y=1.5; T.update(.02,{x:0,y:0}); const completed=room.state==='reward';
        const result={entered:true,hazards,checkpoints,reset,blocked,passable,saved,open,completed};
        T.leave(); return result;
      }""")
      rec('Phase 0.41: Bewegungsschrein prueft Sperren, Rueckwurf, Checkpoints und Altar',
          r.get('entered') and r['hazards']==3 and r['checkpoints']==2 and r['reset'] and r['blocked'] and r['passable'] and r['saved'] and r['open'] and r['completed'], json.dumps(r))
      # Phase 0.42: Schreine skalieren nach Regionstier; Zeitfenster bleiben fuer den Parcours passierbar.
      r = ev(pg, """() => {
        const T=SW.Trials, tiers=[1,2,3].map(n=>T.challengeProfile(n));
        return {combo:tiers.map(x=>x.comboTime),periods:tiers.map(x=>x.barrierPeriod),
          active:tiers.map(x=>x.barrierActive),windows:tiers.map(x=>x.barrierWindow),
          bounded:tiers.every(x=>x.barrierWindow>=1.5),
          ordered:tiers[0].comboTime>tiers[1].comboTime&&tiers[1].comboTime>tiers[2].comboTime&&
            tiers[0].barrierWindow>tiers[1].barrierWindow&&tiers[1].barrierWindow>tiers[2].barrierWindow};
      }""")
      rec('Phase 0.42: Schwierigkeitsprofile Tier 1–3 werden schrittweise anspruchsvoller, bleiben aber passierbar',
          r['combo']==[12,9,7] and r['periods']==[3.6,3.4,3.2] and r['active']==[.85,1,1.1] and r['windows']==[2.75,2.4,2.1] and r['bounded'] and r['ordered'], json.dumps(r))
      # Phase 0.42: der schwerste Bewegungsschrein muss mit echtem Laufen und Warten abschliessbar bleiben.
      r = ev(pg, """() => {
        const D=SW.Data,T=SW.Trials,id=D.shrines.find(s=>T.info(s.id).kind==='movement')?.id;
        if(!id)return {entered:false};
        // Phase 0.41 hat denselben Schrein bereits abgeschlossen; fuer diesen isolierten
        // Mechaniktest wird nur sein Test-Fortschrittsflag zurueckgesetzt.
        T.done.delete(id);
        if(!T.enter(id))return {entered:false};
        const room=T.debug();room.rules=T.challengeProfile(3);room.hazards.forEach(h=>h.offset=0);room.t=.1;
        let steps=0;while(room.state==='play'&&room.p.y>1.5&&steps++<400)T.update(.02,{x:0,y:-1});
        const result={entered:true,steps,checkpoints:room.checkpoints.every(cp=>cp.reached),
          opened:room.open,completed:room.state==='reward',y:room.p.y};
        T.leave();return result;
      }""")
      rec('Phase 0.42: Bewegungsschrein Tier 3 ist nach Timing-Warten und durchgehendem Laufen abschliessbar',
          r.get('entered') and r['steps']<400 and r['checkpoints'] and r['opened'] and r['completed'], json.dumps(r))
      # Phase 0.43: zusammengesetzter Schrein verlangt erst Schalter, dann den Zeitparcours.
      r = ev(pg, """() => {
        const T=SW.Trials,id=SW.Data.shrines.find(s=>T.info(s.id).sequence)?.id;
        if(!id||!T.enter(id))return {entered:false};
        const room=T.debug();room.p.x=12.5;room.p.y=12.1;T.update(.02,{x:0,y:-1});
        const locked=room.p.y===12.1&&!room.sequenceReady;
        for(const sw of room.switches){room.p.x=sw.x+.5;room.p.y=sw.y+.5;T.update(.02,{x:0,y:0});}
        const unlocked=room.sequenceReady&&room.swOn.every(Boolean);
        room.p.x=12.5;room.p.y=12.1;room.t=.1;T.update(.1,{x:0,y:-1});
        const timedGate=room.p.y===12.1;
        room.t=1.2;T.update(.1,{x:0,y:-1});const passable=room.p.y<12.5;
        room.p.x=12.5;room.p.y=9.5;T.update(.02,{x:0,y:0});
        room.p.x=12.5;room.p.y=6.5;T.update(.02,{x:0,y:0});
        const checkpoints=room.checkpoints.every(cp=>cp.reached);
        room.p.x=12.5;room.p.y=3.5;T.update(.02,{x:0,y:0});const opened=room.open;
        room.p.x=12.5;room.p.y=1.5;T.update(.02,{x:0,y:0});const completed=room.state==='reward';
        const result={entered:true,locked,unlocked,timedGate,passable,checkpoints,opened,completed,switches:room.switches.length,hazards:room.hazards.length};
        T.leave();return result;
      }""")
      rec('Phase 0.43: drei Schalter schalten den Zeitparcours frei; Sperren, Checkpoints und Altar funktionieren',
          r.get('entered') and r['locked'] and r['unlocked'] and r['timedGate'] and r['passable'] and r['checkpoints'] and r['opened'] and r['completed'] and r['switches']==3 and r['hazards']==3,json.dumps(r))
      # Generierte Schreine muessen nach der spaeteren Expansion ebenfalls bewacht sein.
      r = ev(pg, """() => { const D=SW.Data, K=SW.Combat, gen=D.shrines.filter(s=>s.generated);
        const missing=gen.filter(sh=>K.spots.filter(e=>!e.night&&!e.amb&&Math.hypot(e.x-sh.x,e.y-sh.y)<22).length<2);
        return {generated:gen.length, missing:missing.map(s=>s.id)};
      }""")
      rec('Phase 0.34: auch generierte Schreine besitzen mindestens zwei nahe Waechter', not r['missing'], json.dumps(r))
      # 0.77.0: zwei Doerfer in den Aussenregionen 26/27, auf Land und an die Hauptkarte angebunden.
      r = ev(pg, """() => {
        const W=SW.World, T=W.T, groups=['sunsetvillage','ambervillage'], out={};
        const bad=t=>t===T.WATER||t===T.DEEP||t===T.SEA||t===T.LAVA||t===T.WALL;
        out.villages = groups.map(g => {
          const st=W.S.filter(s=>s.grp===g), houses=st.filter(s=>s.type==='house'), halls=st.filter(s=>s.type==='hall');
          const poi=W.POI.find(o=>o.id===g);
          const offLand=st.filter(s=>bad(W.terrain(s.x+1,s.y+1))||bad(W.terrain(s.x+s.w-1,s.y+s.h-1))||bad(W.terrain(s.x+s.w/2,s.y+s.h/2)));
          return { id:g, n:st.length, houses:houses.length, halls:halls.length, offLand:offLand.length,
                   poi:!!poi, en:!!SW.TEXT.en['poi_'+g], de:!!(SW.TEXT.de&&SW.TEXT.de['poi_'+g]), at:poi?[poi.x,poi.y]:null };
        });
        // Wegenetz als Graph: Punkte einer Linie haengen zusammen, Enden zweier Linien bis 26 Kacheln Abstand auch.
        const pts=[]; (W.roads||[]).forEach(line => line.forEach(p => pts.push(p)));
        const nb = pts.map(()=>[]);
        const link=(a,b)=>{ if(a!==b){ nb[a].push(b); nb[b].push(a); } };
        (W.roads||[]).forEach(line => { const ids=[]; line.forEach(p => ids.push(pts.findIndex(q=>q[0]===p[0]&&q[1]===p[1])));
          for(let i=1;i<ids.length;i++) link(ids[i],ids[i-1]); });
        for (let i=0;i<pts.length;i++) for (let j=i+1;j<pts.length;j++)
          if (Math.hypot(pts[i][0]-pts[j][0],pts[i][1]-pts[j][1])<=26) link(i,j);
        const near=(x,y)=>{ let best=0, bd=1e9; pts.forEach((p,i)=>{ const d=Math.hypot(p[0]-x,p[1]-y); if(d<bd){bd=d;best=i;} }); return best; };
        const start=near(W.CEN[0][0], W.CEN[0][1]);
        const reach=(x,y)=>{ const s=near(x,y), seen=new Set([s]), q=[s];
          for(let i=0;i<q.length;i++) for(const n of nb[q[i]]) if(!seen.has(n)){ seen.add(n); q.push(n); }
          return seen.has(start) ? 1 : 0; };
        out.roads = out.villages.map(v => v.at ? reach(v.at[0], v.at[1]) : 0);
        out.lines = (W.roads||[]).length;
        return out;
      }""")
      rec('0.77.0: Fischerdorf und Weiler stehen auf Land, sind Orte mit Text und ueber Wege mit Hinode verbunden',
          len(r['villages'])==2 and all(v['n']>=7 and v['houses']>=6 and v['halls']>=1 and v['offLand']==0 and v['poi'] and v['en'] and v['de'] for v in r['villages'])
          and all(r['roads']) and r['lines']>=28, json.dumps(r))
    if part(3):  # Teil 3
      # 12 Phase 19: Speicher-Schnittstelle SW.Store
      pg = start(b, errs)
      r = ev(pg, """() => { const o={}, S=SW.Store; S.setItem('t19','x'); o.rt=S.getItem('t19')==='x'; S.removeItem('t19'); o.rm=S.getItem('t19')===null;
        const mem={}; S.backend={getItem:k=>k in mem?mem[k]:null,setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}};
        localStorage.removeItem('sw_progress_v1'); SW.Save.save(); o.inMem=!!mem['sw_progress_v1']; o.notLocal=localStorage.getItem('sw_progress_v1')===null; S.backend=null; return o; }""")
      rec('Phase 19: SW.Store (get/set/remove) + Speicher austauschbar, SW.Save schreibt ueber die Schnittstelle', r['rt'] and r['rm'] and r['inMem'] and r['notLocal'], json.dumps(r))
      # 13 Phase 19: Migration alter Formate + Ablehnung zu neuer Version
      pg = start(b, errs)
      ev(pg, "SW.Char.level=7; SW.Char.xp=5; SW.Inv.addCoins(321); SW.Save.save()")
      ev(pg, "() => { const d=SW.Save.data(); d.v=1; delete d.pos; localStorage.setItem('sw_progress_v1', JSON.stringify(d)); localStorage.removeItem('sw_progress_v1_bak'); }")
      cont(pg); a = ev(pg, "[SW.Char.level, SW.Inv.coins, SW.Save.has()]")
      rec('Phase 19: alter Spielstand v1 (ohne Umschlag, ohne Position) laedt vollstaendig', a == [7, 321, True], str(a))
      ev(pg, "() => { const d=SW.Save.data(); d.v=2; localStorage.setItem('sw_progress_v1', JSON.stringify(d)); }")
      cont(pg); a = ev(pg, "[SW.Char.level, SW.Inv.coins]")
      rec('Phase 19: Spielstand v2 laedt und wird auf v3 gehoben', a == [7, 321], str(a))
      r = ev(pg, """() => { const o={}, d=SW.Save.data(); d.v=99; const raw=JSON.stringify(d); ['sw_progress_v1_bak','sw_progress_v1_future'].forEach(k=>localStorage.removeItem(k)); for(let i=0;i<4;i++) localStorage.removeItem('sw_progress_v1_rp'+i);
        localStorage.setItem('sw_progress_v1', raw); o.has=SW.Save.has(); SW.Save.save(); o.kept=localStorage.getItem('sw_progress_v1_future')===raw; o.flag=SW.Save.future(); o.mainValid=JSON.parse(localStorage.getItem('sw_progress_v1')).e===1; return o; }""")
      rec('Phase 19: Stand mit zu neuer Version wird nicht geladen und beim Speichern NICHT zerstoert (liegt in sw_progress_v1_future)', r['has'] is False and r['kept'] and r['flag'] and r['mainValid'], json.dumps(r))
      ev(pg, "() => { const d=SW.Save.data(); d.v=99; localStorage.setItem('sw_progress_v1', JSON.stringify(d)); localStorage.removeItem('sw_progress_v1_future'); SW.Save.hold = true; }")
      e0 = len(errs); pg.reload(); pg.wait_for_timeout(1000)
      r = ev(pg, "() => { const o={has:SW.Save.has(), dmg:SW.Save.damaged===true}; try { SW.Save.newGame(); } catch (e) {} return o; }")
      pg.wait_for_timeout(1200); fut = ev(pg, "localStorage.getItem('sw_progress_v1_future') !== null")
      rec('Phase 19: zu neuer Stand + Neues Spiel: kein Absturz, alter Stand bleibt erhalten', r['has'] is False and r['dmg'] and fut and len(errs) == e0, json.dumps(r) + ' fut=%s' % fut)
      # 14 Phase 19: PWA-Dateien
      r = ev(pg, """async () => { const o={}; const m=await fetch('manifest.webmanifest'); o.mf=m.status; const j=await m.json(); o.name=j.name; o.start=j.start_url; o.icons=[];
        for (const i of j.icons) { const r=await fetch(i.src); o.icons.push(r.status+':'+i.sizes); } const s=await fetch('sw.js'); o.sw=s.status; const a=await fetch('assets/images/icons/apple-touch-icon.png'); o.apple=a.status;
        o.link=!!document.querySelector('link[rel=manifest]'); o.meta=!!document.querySelector('meta[name=apple-mobile-web-app-capable]'); return o; }""")
      rec('Phase 19: Manifest, Icons, sw.js, apple-touch-icon erreichbar; Links im HTML', r['mf'] == 200 and r['name'] and r['sw'] == 200 and r['apple'] == 200 and all(x.startswith('200') for x in r['icons']) and r['link'] and r['meta'], json.dumps(r))
      # 15 Phase 19: Service Worker + Offline-Start
      pg = start(b, errs); pg.wait_for_timeout(2500)
      reg = ev(pg, "async () => { const r = await navigator.serviceWorker.getRegistration(); return !!r && SW.Store.worker === 'on'; }")
      rec('Phase 19: Service Worker registriert', reg is True, str(reg))
      pg.reload(); pg.wait_for_timeout(1500); pg.wait_for_function("fetch('data/index.json').then(r => r.json()).then(j => Promise.all(j.files.concat(['../js/world.js', '../js/combat.js']).map(f => caches.match(f.startsWith('..') ? f.slice(3) : 'data/' + f, {ignoreSearch: true})))).then(a => a.every(x => !!x))", timeout=20000); pg.context.set_offline(True)
      try:
          pg.reload(); pg.wait_for_timeout(1500); off = ev(pg, "typeof SW !== 'undefined' && !!SW.version && !!SW.World && SW.Menus && SW.dataOk && Array.isArray(SW.Data.items) && SW.Data.balance && Array.isArray(SW.Data.quests) ? SW.version : false")
      except Exception as ex: off = 'fehler ' + str(ex)[:80]
      pg.context.set_offline(False)
      pg.reload(); pg.wait_for_timeout(1500)  # Folgepruefung laeuft wieder online
      rec('Phase 19: Offline-Start aus Zwischenspeicher (Seite + Skripte laden ohne Netz)', isinstance(off, str) and off[:2] == '0.' and not off.startswith('fehler'), str(off))
      # 15b RAM: ein Datenbuendel statt zehn JSON + localStorage-Kopien
      r = ev(pg, """() => { let n = 0, ch = 0; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (!/^sw_data_cache_v1/.test(k)) continue; n++; ch += k.length + (localStorage.getItem(k) || '').length; }
        return { bundle: !!SW.bundleOk, freed: SW.BUNDLE === null, dataOk: !!SW.dataOk, cacheKeys: n, cacheChars: ch, world: !!SW.World, items: Array.isArray(SW.Data.items), quests: Array.isArray(SW.Data.quests) } }""")
      rec('Daten: ein Buendel geladen (kein JSON-Einzelabruf, keine localStorage-Rohkopien) - weniger RAM',
          r['bundle'] and r['freed'] and r['dataOk'] and r['world'] and r['items'] and r['quests'] and r['cacheKeys'] == 0, json.dumps(r))
      # 15c Obscura-Kompatibilitaet: Engine-Proben laufen und sind ansprechbar
      r = ev(pg, """() => ({ pat: SW.Render.patternOk, img: SW.Render.imgDrawOk, types: typeof SW.Render.patternOk + '/' + typeof SW.Render.imgDrawOk,
        canvas: (function(){ const c=document.createElement('canvas'); c.width=c.height=8; const g=c.getContext('2d'); g.fillStyle='#3a7'; g.fillRect(0,0,8,8);
          return g.getImageData(4,4,1,1).data[1] > 0; })() }) """)
      rec('Obscura-Kompatibilitaet: Pattern- und Bild-Probe vorhanden; in Chromium malen beide (Canvas funktioniert)',
          r['types'] == 'boolean/boolean' and r['pat'] is True and r['img'] is True and r['canvas'] is True, json.dumps(r))
      # 16 Phase 19: Speicherschutz-Abfrage + Hinweis in der Oberflaeche
      r = ev(pg, """async () => { const S=SW.Store; const a=await S.refresh(); const b=await S.ask(); const box=SW.Menus.h.backupBox(); const txt=box.textContent; return {a, b, ui: /Storage protected|Storage not protected|Storage protection unknown/.test(txt)}; }""")
      rec('Phase 19: persist()-Abfrage liefert yes/no/unknown, Einstellungen zeigen Speicherschutz-Hinweis', r['a'] in ('yes', 'no', 'unknown') and r['b'] in ('yes', 'no', 'unknown') and r['ui'], json.dumps(r))
      # 17 Phase 21: Truhe nur einmal
      pg = start(b, errs)
      r = ev(pg, """() => { const I = SW.Inv, c = I.chests.find(x => x.give && x.give.coins && !x.open), c0 = I.coins; const a = I.open(c), c1 = I.coins, b2 = I.open(c); return { a, b2, d: c1 - c0, d2: I.coins - c1 }; }""")
      rec('Phase 21: Truhe oeffnet einmal, zweites Oeffnen ohne Wirkung', r['a'] and not r['b2'] and r['d'] > 0 and r['d2'] == 0, json.dumps(r))
      # 18 Haendler kaufen/verkaufen
      r = ev(pg, """() => { const S = SW.Shop, I = SW.Inv; S.cur = null; const id = S.list('herb')[0]; I.coins = 0; const poor = S.buy(id); I.addCoins(5000); const c0 = I.coins, n0 = I.bag[id] || 0; const buy = S.buy(id), n1 = I.bag[id] || 0, c1 = I.coins; const sell = S.sell(id); return { id, poor, buy, paid: c0 - c1, got: n1 - n0, sell, back: I.coins - c1, n2: I.bag[id] || 0, n0 }; }""")
      rec('Phase 21: Haendler: zu arm = kein Kauf, Kauf zieht Preis ab, Verkauf gibt Muenzen zurueck', r['poor'] is False and r['buy'] and r['paid'] > 0 and r['got'] == 1 and r['sell'] and r['back'] > 0 and r['n2'] == r['n0'], json.dumps(r))
      # 19 Schmied: Upgrade braucht Muenzen + Eisen
      r = ev(pg, """() => { const S = SW.Shop, I = SW.Inv, id = SW.Data.items.find(x => x.type === 'weapon').id; I.add(id, 1); I.coins = 0; I.bag.iron = 0; const no = S.upgrade(id); I.coins = 99999; I.bag.iron = 99; const l0 = I.lvl(id), ok = S.upgrade(id); return { no, ok, l0, l1: I.lvl(id), coins: I.coins < 99999, iron: I.bag.iron < 99 }; }""")
      rec('Phase 21: Schmied: ohne Muenzen/Eisen kein Upgrade, mit Mitteln +1 Stufe und Kosten abgezogen', r['no'] is False and r['ok'] and r['l1'] == r['l0'] + 1 and r['coins'] and r['iron'], json.dumps(r))
      # 20 Schnellreise
      r = ev(pg, """() => { const S = SW.Shrines, id = SW.Data.shrines.find(x => x.id !== 'village').id, off = S.travel(id); S.activate(id); const ok = S.travel(id), s = S.get(id), p = SW.Player; return { off, ok, d: Math.hypot(p.x - s.x, p.y - s.y) }; }""")
      rec('Phase 21: Schnellreise: nur zu erweckten Schreinen, Ankunft am Schrein', r['off'] is False and r['ok'] and r['d'] < 2.5, json.dumps(r))
      # 21 Multitouch: zweiter Finger stoert Joystick nicht, rechte Seite startet keinen
      r = ev(pg, """() => { const el = document.querySelector('canvas'), I = SW.Input, ev = (t, id, x, y) => el.dispatchEvent(new PointerEvent(t, { pointerId: id, clientX: x, clientY: y, bubbles: true, cancelable: true }));
        I.reset(); const W = window.innerWidth; ev('pointerdown', 1, 80, 260); ev('pointermove', 1, 140, 260); ev('pointerdown', 2, 60, 300); ev('pointermove', 2, 10, 10); ev('pointerdown', 3, W - 50, 260);
        I.update(); const a = { id: I.joy.id, x: I.vec.x > .3 }; ev('pointerup', 2, 60, 300); const still = I.joy.active; ev('pointerup', 1, 140, 260); return { a, still, end: I.joy.active }; }""")
      rec('Phase 21: Multitouch: Joystick bleibt bei 1. Finger, 2. Finger/rechte Seite ohne Wirkung, Loslassen stoppt', r['a']['id'] == 1 and r['a']['x'] and r['still'] and not r['end'], json.dumps(r))
      # 22 Questkette elder2 -> 7 -> 8 -> 9 -> 3
      r = ev(pg, """() => { const Q = SW.Quests, S = () => ['elder7', 'elder8', 'elder9', 'elder3'].map(i => Q.status(i)).join(','); SW.Karma.add('t', 20); SW.Char.addXp(3000); const o = [S()]; Q.st.elder1 = 'done'; Q.st.elder2 = 'done'; o.push(S()); Q.st.elder7 = 'done'; o.push(S()); Q.st.elder8 = 'done'; o.push(S()); Q.st.elder9 = 'done'; o.push(S()); return o; }""")
      rec('Phase 21: Questkette elder7-9 schaltet elder3 erst nach elder9 frei', r == ['locked,locked,locked,locked', 'avail,locked,locked,locked', 'done,avail,locked,locked', 'done,done,avail,locked', 'done,done,done,avail'], json.dumps(r))
      # 23 Lager in Western Woods erreichbar (BFS vom Start)
      r = ev(pg, """() => { const W = SW.World, ids = ['e_boss', 'e_camp1', 'e_camp2', 'e_camp3', 'e_camp4', 'e_x65'], pts = {}; SW.Combat.spots.forEach(s => { if (ids.includes(s.id)) pts[s.id] = [s.x, s.y]; }); SW.Data.chests.forEach(c => { if (c.id.startsWith('c_camp')) pts[c.id] = [c.x, c.y]; }); const sh = SW.Shrines.get('way9'); pts.way9 = [sh.x, sh.y];
        const seen = new Set(), q = [[884, 1175]], k = (x, y) => x * 4000 + y; seen.add(k(884, 1175)); let n = 0;
        while (q.length && n < 6e6) { const [x, y] = q.pop(); n++; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Y = y + b; if (X < 250 || X > 1100 || Y < 1000 || Y > 1750 || seen.has(k(X, Y))) continue; seen.add(k(X, Y)); if (!W.solid(X + .5, Y + .5)) q.push([X, Y]); } }
        const bad = Object.keys(pts).filter(id => { const [x, y] = pts[id]; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (seen.has(k(Math.floor(x) + a, Math.floor(y) + b)) && !W.solid(Math.floor(x) + a + .5, Math.floor(y) + b + .5)) return false; return true; }); return { bad, n: Object.keys(pts).length }; }""")
      rec('Phase 21: Banditenlager (Boss, Gegner, Truhen, Schrein) vom Start erreichbar', not r['bad'] and r['n'] >= 9, json.dumps(r))
      # 24 Gegner-Index
      r = ev(pg, "() => { const K = SW.Combat, s = K.spots[5]; return K.spot(s.id) === s && K.spot('gibt_es_nicht') === null; }")
      rec('Phase 21: Gegner-Index (Combat.spot) findet Punkt per ID, unbekannte ID = null', r is True, str(r))
      # 25 Daten-Validator
      v = subprocess.run([sys.executable, 'tools/validate_data.py'], capture_output=True, text=True)
      rec('Phase 21: Daten-Validator 0 Fehler', v.returncode == 0, v.stdout.strip().splitlines()[-1] if v.stdout.strip() else v.stderr[-100:])
    if part(4):  # Teil 4
      pg = start(b, errs)  # eigener Teil: frische Seite
      # 26 Phase 22: balance.json (Cap, XP-Kurve, tierMul)
      r = ev(pg, """() => { const C = SW.Char, K = SW.Combat, B = SW.Data.balance; let sum = 0; for (let l = 1; l < C.MAX; l++) sum += C.need(l);
        const e = K.spots.find(s => s.tier === 3 && s.type !== 'boss' && !K.boss(s)); const st = SW.Data.skills || {};
        return { max: C.MAX, n10: C.need(10), sum, t1: K.tm({ tier: 1 }).hp, t3: K.tm({ tier: 3 }).hp, none: K.tm({}).hp, ed: B.edition, sec: SW.Data.secrets.map(x => x.lvl).every(l => l <= C.MAX) }; }""")
      rec('Phase 22: Cap 50 (Lite), need = 36*l (gesamt 44 100), tierMul 1 / 1,7 / ohne Tier = 1, Geheimtechnik-Level <= Cap', r['max'] == 50 and r['n10'] == 360 and r['sum'] == 44100 and r['t1'] == 1 and r['t3'] == 1.7 and r['none'] == 1 and r['sec'], json.dumps(r))
      # 27 Phase 22: tierMul wirkt auf Belohnung und Gegner-Leben
      r = ev(pg, """() => { const K = SW.Combat, x = K.spots.find(s => s.type === 'bandit' && !K.boss(s)), C = SW.Char; const R = SW.Data.rewards.bandit.xp; const out = []; [1, 3].forEach(t => { x.tier = t; C.level = 1; C.xp = 0; out.push(K.grant(x, { }).xp); }); return { out, R }; }""")
      rec('Phase 22: tierMul: Tier 3 gibt 1,5 x XP gegenueber Tier 1', r['out'][0] == r['R'] and r['out'][1] == round(r['R'] * 1.5), json.dumps(r))
      # 28 Phase 22.1: Karten-Markierungen (setzen, Limit, speichern, laden) + Block-Button rechts
      r = ev(pg, """() => { const U = SW.UI; U.loadPins([[100, 200], [300, 400], ['x', 1], 5]); const a = U.dumpPins(); U.loadPins(Array.from({ length: 30 }, (_, i) => [i, i])); const b = U.dumpPins().length; U.loadPins(undefined); const c = U.dumpPins().length;
        U.loadPins([[10, 20]]); const sv = JSON.stringify(SW.Save.data ? SW.Save.data().pins : null); const bl = document.getElementById('cb-block'), sp = document.getElementById('cb-special'); const rb = getComputedStyle(bl); return { a, b, c, sv, right: rb.right !== 'auto' && rb.left === 'auto' || parseFloat(rb.left) > innerWidth / 2 }; }""")
      rec('Phase 22.1: Markierungen laden/speichern (ungueltig verworfen, max 10, leer ok), Block-Button rechts', r['a'] == [[100, 200], [300, 400]] and r['b'] == 10 and r['c'] == 0 and r['sv'] == '[[10,20]]' and r['right'], json.dumps(r))
      # 29 Phase 23: Editionen, Stufen und Preisfaktor
      r = ev(pg, """() => { const B=SW.Data.balance, S=SW.Shop, D=SW.Data, id=SW.Data.items.find(x=>x.type==='weapon').id;
        const l0=D.upMax, p0=D.priceFactor, c0=D.upCost(id,0), recipe=S.recipePrice(D.recipes[0]);
        return { max:l0, price:p0, up:c0, recipe, cfg:B.upgradeMax, factors:B.priceFactor }; }""")
      rec('Phase 23: Lite I-III, PC I-X; Preisfaktor zentral konfiguriert und Schmiedkosten enthalten', r['max'] == 3 and r['price'] == 1 and r['cfg']['lite'] == 3 and r['cfg']['pc'] == 10 and r['factors']['lite'] == 1 and r['factors']['pc'] == 3 and r['recipe'] == 220, json.dumps(r))
      # 30 Phase 23: Eisen-Drop ist tierabhängig und wird dem Inventar gutgeschrieben
      r = ev(pg, """() => { const K=SW.Combat,I=SW.Inv, old=Math.random, s=K.spots.find(x=>x.type==='bandit'&&!K.boss(x)); I.bag.iron=0; Math.random=()=>0; const out=K.grant(s,{}); Math.random=old; return { iron:I.bag.iron, items:out.items, cfg:SW.Data.balance.ironDrop }; }""")
      rec('Phase 23: Eisen-Drops nach Tier (garantierter Testwurf) werden gutgeschrieben und angezeigt', r['iron'] >= 1 and any('Iron' in x or 'Eisen' in x for x in r['items']) and r['cfg']['1']['chance'] > 0 and r['cfg']['3']['chance'] >= r['cfg']['1']['chance'], json.dumps(r))
      # 31 Phase 23: Effekt-Vokabular deckt alle derzeit vorhandenen Item-Effekte ab
      r = ev(pg, """() => { const I=SW.Inv, keys=['atk','def','hp','crit','rec','dodge','ambush','counter','kiCost','kiRegen','critDmg','parry','rdmg','rwind','rrec']; const fx=I.fxLines(Object.fromEntries(keys.map(k=>[k,k==='parry'?0.1:0.1]))); return { keys, n:fx.length, wind:fx.some(x=>x.includes('wind-up')||x.includes('Ausholen')) }; }""")
      rec('Phase 23: Effekt-Vokabular zeigt alle aktuellen Item-Effekte inklusive Fernkampf-Ausholen', r['n'] == 15 and r['wind'], json.dumps(r))
      # 32 Phase 24: Waffenhaltbarkeit, Bruch, Save/Load und Schmied-Reparatur
      pg = start(b, errs)
      r = ev(pg, """() => { const I=SW.Inv; I.add('bow_hankyu',1); const eq=I.equip('bow_hankyu',0); I.edur.ranged=1; I.wear(['ranged']); SW.Save.save();
        return { eq, broken:!I.eq.ranged, count:I.bag.bow_hankyu, dur:I.dur.bow_hankyu&&I.dur.bow_hankyu[0] }; }""")
      rec('Phase 24: Waffe zerbricht nicht weg, sondern landet mit 0 Haltbarkeit im Beutel', r['eq'] and r['broken'] and r['count']==1 and r['dur']==0, json.dumps(r))
      cont(pg)
      r = ev(pg, """() => { const I=SW.Inv,S=SW.Shop,id='bow_hankyu',t=S.repairTargets().find(x=>x.id===id); const persisted=!!t&&t.current===0&&I.dur[id][0]===0;
        const noEquip=I.equip(id,0)===false; if(t){const c=S.repairCost(t);I.coins=c.coins;I.bag.iron=c.iron;}
        const repaired=!!t&&S.repair(t), full=I.dur[id]&&I.dur[id][0]===60, equip=I.equip(id,0);
        return {persisted,noEquip,repaired,full,equip}; }""")
      rec('Phase 24: 0 Haltbarkeit bleibt nach Laden erhalten; kaputte Waffe nicht ausruestbar; Schmied repariert gegen Muenzen+Eisen', r['persisted'] and r['noEquip'] and r['repaired'] and r['full'] and r['equip'], json.dumps(r))
      # 33 Phase 24: ausgeruestete Waffe reparieren
      r = ev(pg, """() => { const I=SW.Inv,S=SW.Shop,id='bow_hankyu'; I.edur.ranged=12; const t=S.repairTargets().find(x=>x.slot==='ranged'); if(!t)return {none:true}; const c=S.repairCost(t); I.coins=c.coins; I.bag.iron=c.iron; const ok=S.repair(t); return {ok,dur:I.durOf('ranged')}; }""")
      rec('Phase 24: Auch ausgeruestete, beschaedigte Waffen lassen sich reparieren', not r.get('none') and r['ok'] and r['dur']==60, json.dumps(r))
      # 34 Phase 24.1: Waffen sind Einzelstuecke; alte doppelte Spielstaende werden verlustarm bereinigt
      pg = start(b, errs)
      r = ev(pg, """() => { const I=SW.Inv;
        I.load({coins:0,bag:{naginata:2},eq:{main:'naginata'},dur:{naginata:[4,57]},edur:{main:10},up:{},chests:[]});
        const normalized={bag:I.bag.naginata||0,eq:I.eq.main,dur:I.durOf('main')};
        const duplicate=I.add('naginata',1);
        return {normalized,duplicate,owned:I.owned('naginata')}; }""")
      rec('Phase 24.1: Waffen-Duplikate aus alten Saves werden zu einem Exemplar zusammengefuehrt; bestes Durability bleibt erhalten', r['normalized']['bag']==0 and r['normalized']['eq']=='naginata' and r['normalized']['dur']==57 and r['duplicate'] is False and r['owned'], json.dumps(r))
      # 35 Phase 24.1: Haltbarkeit sinkt je erfolgreichem Treffer bis exakt 0; Bruch, Save/Load und Reparatur
      r = ev(pg, """() => { const I=SW.Inv;
        I.load({coins:0,bag:{},eq:{main:'naginata'},dur:{},edur:{main:60},up:{},chests:[]});
        I.wear(['main']); const afterOne=I.durOf('main');
        for(let n=0;n<59;n++) I.wear(['main']);
        const broken=!I.eq.main && I.bag.naginata===1 && I.dur.naginata[0]===0;
        const cannotEquip=I.equip('naginata',0)===false;
        I.load(I.dump()); const persisted=I.dur.naginata && I.dur.naginata[0]===0;
        const repaired=I.repair('naginata',0), full=I.dur.naginata && I.dur.naginata[0]===60;
        const equipped=I.equip('naginata',0);
        return {afterOne,broken,cannotEquip,persisted,repaired,full,equipped}; }""")
      rec('Phase 24.1: 60 Treffer = 60 Haltbarkeit; bei 0 abgelegt, nicht ausruestbar, Save/Load erhaelt 0, Reparatur erlaubt erneutes Ausruesten', r['afterOne']==59 and r['broken'] and r['cannotEquip'] and r['persisted'] and r['repaired'] and r['full'] and r['equipped'], json.dumps(r))
      # 36 Phase 24.1: Waffen in verschiedenen Slots verschleissen getrennt
      r = ev(pg, """() => { const I=SW.Inv;
        I.load({coins:0,bag:{},eq:{main:'naginata',side:'tanto',ranged:'bow_hankyu'},dur:{},edur:{main:60,side:30,ranged:60},up:{},chests:[]});
        I.wear(['main']); const a=[I.durOf('main'),I.durOf('side'),I.durOf('ranged')];
        I.wear(['side']); const b=[I.durOf('main'),I.durOf('side'),I.durOf('ranged')];
        I.wear(['ranged']); const c=[I.durOf('main'),I.durOf('side'),I.durOf('ranged')];
        return {a,b,c}; }""")
      rec('Phase 24.1: Haltbarkeit wird nur in den jeweils uebergebenen Ausruestungsslots reduziert', r['a']==[59,30,60] and r['b']==[59,29,60] and r['c']==[59,29,59], json.dumps(r))
      # 37 Phase 24.2: ausgewaehlte aktive Skills loesen automatisch aus und benoetigen keinen Skill-Button
      r = ev(pg, """() => { const S=SW.Skills, old=Math.random; Math.random=()=>0;
        S.load({learned:{sm_a1:1},slots:['sm_a1',null],taught:1});
        const first=S.autoMove(100,1,1), cooldown=S.autoMove(100,1,1);
        Math.random=old; return {first,cooldown}; }""")
      rec('Phase 24.2: ausgewaehlter Doppelschlag kann automatisch ausloesen; derselbe Slot hat danach eine kurze Abklingzeit', r['first']=='dblstrike' and r['cooldown'] is None, json.dumps(r))
    if part(5):  # Teil 5
      pg = start(b, errs)  # eigener Teil: frische Seite
      # 38 Exploit: Weltkampf darf Schnellreise nicht umgehen
      r = ev(pg, """() => {
        const S=SW.Shrines, X=SW.WCombat, p=SW.Player;
        const id=SW.Data.shrines.find(s=>s.id!=='village').id;
        S.activate(id); const before=[p.x,p.y], old=X.active;
        X.active=true; const can=S.canTravel(id), travel=S.travel(id);
        const after=[p.x,p.y]; X.active=old;
        return {can,travel,same:before[0]===after[0]&&before[1]===after[1]};
      }""")
      rec('Exploit: Schnellreise waehrend aktivem Weltkampf gesperrt',
          r['can'] is False and r['travel'] is False and r['same'], json.dumps(r))
      # 39 Auto-Klicker / schnelle Mehrfach-Schnellreise
      r = ev(pg, """() => {
        const S=SW.Shrines,P=SW.Player,ids=SW.Data.shrines.filter(s=>s.id!=='village').slice(0,3).map(s=>s.id);
        ids.forEach(id=>S.activate(id)); const a=ids[0],b=ids[1],ok=[];
        for(let i=0;i<25;i++) ok.push(S.travel(i%2?a:b));
        const d=S.get(b),final=Math.hypot(P.x-d.x,P.y-d.y)<2.5;
        return {count:ok.filter(Boolean).length,final,free:!SW.World.solid(Math.floor(P.x),Math.floor(P.y))};
      }""")
      rec('Exploit: 25 schnelle Schnellreisen enden konsistent am letzten Ziel',
          r['count']==25 and r['final'] and r['free'], json.dumps(r))
      # 40 Sprint-Erschoepfung und 20-Prozent-Entsperrung
      r = ev(pg, """() => {
        const P=SW.Player,I=SW.Input,old={st:P.stamina,lock:P.sprintLocked,sprinting:P.sprinting,held:I.sprint,paused:SW.paused,combat:SW.Combat.active,wcombat:SW.WCombat&&SW.WCombat.active};
        SW.paused=false;SW.Combat.active=false;if(SW.WCombat)SW.WCombat.active=false;
        P.stamina=.01;P.sprintLocked=false;I.sprint=true;
        P.update(1,{x:1,y:0});const zero=P.stamina===0,locked=P.sprintLocked;
        P.update(.5,{x:1,y:0});const heldLocked=P.sprintLocked;
        I.sprint=false;P.update(1.3,{x:1,y:0});const regenerated=P.stamina>=20;
        P.update(.01,{x:1,y:0});const recovered=regenerated&&!P.sprintLocked;
        I.sprint=true;P.update(.1,{x:1,y:0});const resumed=P.sprinting;
        P.stamina=old.st;P.sprintLocked=old.lock;P.sprinting=old.sprinting;I.sprint=old.held;SW.paused=old.paused;SW.Combat.active=old.combat;if(SW.WCombat)SW.WCombat.active=old.wcombat;
        return {zero,locked,heldLocked,recovered,resumed};
      }""")
      rec('Exploit: Sprint bleibt bei 0 gesperrt bis Loslassen und mindestens 20 Prozent',
          r['zero'] and r['locked'] and r['heldLocked'] and r['recovered'] and r['resumed'], json.dumps(r))
      # 41 Fokusverlust: keine haengenden Eingaben
      r = ev(pg, """() => {
        const I=SW.Input,el=document.querySelector('canvas');I.reset();
        el.dispatchEvent(new PointerEvent('pointerdown',{pointerId:77,clientX:80,clientY:180,bubbles:true}));
        el.dispatchEvent(new PointerEvent('pointermove',{pointerId:77,clientX:130,clientY:180,bubbles:true}));
        I.sprintHeld=true;I.update();const active=I.joy.active||I.sprint;
        window.dispatchEvent(new Event('blur'));I.update();
        return {active,joy:I.joy.active,sprint:I.sprint,held:I.sprintHeld,vec:[I.vec.x,I.vec.y]};
      }""")
      rec('Exploit: Fokusverlust setzt Joystick und Sprint vollstaendig zurueck',
          r['active'] and not r['joy'] and not r['sprint'] and not r['held'] and r['vec']==[0,0], json.dumps(r))
      # 42 Shop-Kaufspam: Stacklimit und Geld pruefen
      r = ev(pg, """() => {
        const S=SW.Shop,I=SW.Inv,id=S.list('herb')[0];I.bag[id]=I.MAXSTACK-2;I.coins=100000;
        let successes=0;for(let n=0;n<5;n++)if(S.buy(id,1))successes++;
        const count=I.bag[id]||0,coins=I.coins,over=S.buy(id,1),unchanged=(I.bag[id]||0)===count&&I.coins===coins;
        I.bag[id]=0;I.coins=0;const poor=S.buy(id,1);
        return {successes,count,max:I.MAXSTACK,over,unchanged,poor,still:(I.bag[id]||0)===0};
      }""")
      rec('Exploit: Kaufspam ueberschreitet Stacklimit nicht und kauft nicht ohne Geld',
          r['successes']==2 and r['count']==r['max'] and r['over'] is False and r['unchanged'] and r['poor'] is False and r['still'], json.dumps(r))
      # 43 Shop-Verkaufspam: keine negativen Itemmengen / doppeltes Geld
      r = ev(pg, """() => {
        const S=SW.Shop,I=SW.Inv,id=S.list('herb')[0];I.bag[id]=3;I.coins=0;
        const a=S.sell(id,3),coins=I.coins,n=I.bag[id]||0;
        const b=S.sell(id,3),coins2=I.coins,n2=I.bag[id]||0;
        return {a,b,coins,coins2,n,n2};
      }""")
      rec('Exploit: wiederholter Verkauf zahlt nur vorhandene Items aus',
          r['a'] and r['b'] is False and r['coins']>0 and r['coins2']==r['coins'] and r['n']==0 and r['n2']==0, json.dumps(r))
      # 44 Manipulierte Progress-Werte muessen begrenzt werden
      r = ev(pg, """() => {
        const C=SW.Char,E=SW.Essence,Y=SW.YinYang,K=SW.Karma;
        C.load({level:-999,xp:1e30,sp:-5,ap:1e30,pts:{hp:1e30}});
        E.load(-999);Y.load({yin:-999,yang:1e30});K.load({v:1e30,seen:{}});
        return {level:C.level,xp:C.xp,sp:C.sp,ap:C.ap,ess:E.n,yin:Y.yin,yang:Y.yang,karma:K.v};
      }""")
      rec('Exploit: negative und uebergrosse Progress-Werte werden begrenzt',
          1<=r['level']<=50 and 0<=r['xp']<=1e9 and 0<=r['sp']<=999 and 0<=r['ap']<=999 and
          0<=r['ess']<=999 and 0<=r['yin']<=100 and 0<=r['yang']<=100 and -100<=r['karma']<=100, json.dumps(r))
      # 45 Quest-Doppelabschluss: nur verfuegbare Quest auswaehlen
      r = ev(pg, """() => {
        const Q=SW.Quests,I=SW.Inv,q=Q.get('elder2');
        Q.st.elder1='done';Q.st.elder2='active';I.bag.wood=q.obj.n;
        const c0=I.coins,first=Q.complete(q.id),c1=I.coins,second=Q.complete(q.id),c2=I.coins;
        return {first,second,delta:c1-c0,again:c2-c1,status:Q.status(q.id),wood:I.bag.wood||0};
      }""")
      rec('Exploit: Questbelohnung wird bei wiederholtem Abschluss nicht erneut vergeben',
          r['first'] and r['second'] is False and r['delta']==40 and r['again']==0 and r['status']=='done' and r['wood']==0, json.dumps(r))
      # 46 Skill-Doppel-Freischaltung und ungueltige IDs
      r = ev(pg, """() => {
        const S=SW.Skills,C=SW.Char,E=SW.Essence;S.teach();C.sp=999;E.n=999;C.level=C.MAX;
        const n=S.nodes.find(x=>S.can(x.id));if(!n)return {none:true};
        const a=S.learn(n.id),sp=C.sp,ess=E.n,again=S.learn(n.id),bad=S.learn('__invalid_skill__');
        return {a,again,bad,learned:!!S.learned[n.id],spSpent:999-sp,essSpent:999-ess};
      }""")
      rec('Exploit: Skills koennen nicht doppelt oder mit unbekannter ID gelernt werden',
          not r.get('none') and r['a'] and r['again'] is False and r['bad'] is False and r['learned'] and r['spSpent']>=0 and r['essSpent']>=0, json.dumps(r))
      # 47 Schnellreiseziele: Map-Grenzen und Kollisionen
      r = ev(pg, """() => {
        const W=SW.World,S=SW.Shrines,bad=[];
        S.list.forEach(s=>{const x=Math.floor(s.x),y=Math.floor(s.y);
          if(!Number.isFinite(s.x)||!Number.isFinite(s.y)||x<0||y<0||x>=W.WIDTH||y>=W.HEIGHT||W.solid(x,y))bad.push(s.id);});
        return {count:S.list.length,bad};
      }""")
      rec('Weltkarte: alle Schnellreiseziele liegen innerhalb der Map und auf freien Tiles',
          r['count']>0 and len(r['bad'])==0, json.dumps(r))
      # 48 POI: echte Struktur- und Grenzpruefung
      r = ev(pg, """() => {
        const W=SW.World,P=W.POI,ids=new Set(),bad=[];
        P.forEach(o=>{if(!o||typeof o.id!=='string'||!o.id||ids.has(o.id)||
          !Number.isFinite(o.x)||!Number.isFinite(o.y)||o.x<0||o.y<0||o.x>=W.WIDTH||o.y>=W.HEIGHT)
          bad.push((o&&o.id)||'invalid'); if(o&&o.id)ids.add(o.id);});
        return {count:P.length,bad};
      }""")
      rec('Weltkarte: POIs haben gueltige Typen, Abmessungen und Map-Grenzen',
          r['count']>20 and len(r['bad'])==0, json.dumps(r))
  
      # Phase 0.45: Schriftzeichen und Hauptquest-Tor
      r = ev(pg, """() => {
        const I=SW.Inscriptions,W=SW.World,bad=[],ids=new Set(),letters=I.list.map(g=>g.letter).join('');
        I.list.forEach(g=>{const x=Math.floor(g.x),y=Math.floor(g.y);if(!g.id||ids.has(g.id)||!Number.isFinite(g.x)||!Number.isFinite(g.y)||W.regionAt(x,y)!==g.region||W.solid(x,y))bad.push(g.id);ids.add(g.id);});
        const g=I.gate,gx=Math.floor(g.x),gy=Math.floor(g.y);
        if(W.regionAt(gx,gy)!==g.region||W.solid(gx,gy)||I.list.some(s=>Math.hypot(s.x-g.x,s.y-g.y)<5))bad.push('gate');
        return {count:I.total(),unique:ids.size,letters,regions:new Set(I.list.map(s=>s.region)).size,bad};
      }""")
      rec('Phase 0.45: 12 erfundene Zeichen liegen eindeutig, frei und in zwölf vorgesehenen Regionen; das Tor ist frei', r['count']==12 and r['unique']==12 and r['letters']=='THEGATEOPENS' and r['regions']==12 and not r['bad'], json.dumps(r))
      r = ev(pg, """() => {
        const I=SW.Inscriptions,Q=SW.Quests,old=Q.dump();let out={};
        try{
          Object.keys(Q.st).forEach(k=>delete Q.st[k]);Object.keys(Q.ch).forEach(k=>delete Q.ch[k]);I.load({found:[],gateOpened:false});Q.st.elder3='done';
          const available=Q.status('main_glyphs')==='avail',accepted=Q.accept('main_glyphs');
          for(let i=0;i<11;i++)I.collect(I.list[i].id);
          const partial=I.count()===11&&Q.status('main_glyphs')==='active'&&!I.gateVisible();
          const last=I.collect(I.list[11].id),ready=Q.status('main_glyphs')==='ready';
          const report=Q.complete('main_glyphs'),visible=I.gateVisible()&&Q.status('main_gate')==='avail',blocked=I.blocks(Math.floor(I.gate.x),Math.floor(I.gate.y));
          const gateAccepted=Q.accept('main_gate'),opened=I.openGate(),gateReady=Q.status('main_gate')==='ready';
          const passable=!I.blocks(Math.floor(I.gate.x),Math.floor(I.gate.y)),gateReport=Q.complete('main_gate'),saved=Q.dump();Q.load(saved);
          const restored=I.count()===12&&I.isGateOpened()&&Q.status('main_gate')==='done';
          out={available,accepted,partial,last,ready,report,visible,blocked,gateAccepted,opened,gateReady,passable,gateReport,restored};
        }finally{Object.keys(Q.st).forEach(k=>delete Q.st[k]);Object.keys(Q.ch).forEach(k=>delete Q.ch[k]);Q.load(old);}
        return out;
      }""")
      rec('Phase 0.45: Alle Zeichen sind Pflicht, das Tor wird danach sichtbar und begehbar; Wörterbuch und Torstatus werden gespeichert', all(r[k] for k in ['available','accepted','partial','last','ready','report','visible','blocked','gateAccepted','opened','gateReady','passable','gateReport','restored']), json.dumps(r))
  
      # Phase 0.46: Finaler Oni ist ein langer Endkampf mit skalierter Lebensleiste und vier Eskalationsphasen
      r = ev(pg, """() => {
        const C=SW.Combat,D=SW.Data,b=D.enemies.boss_oni,s=C.spot('e_final_boss'),tier=C.tm(s);
        return {base:b.hp,effective:b.hp*tier.hp,damage:b.dmg,thresholds:b.phases.map(p=>p.at),
          gaps:b.phases.map(p=>p.gap),speeds:b.phases.map(p=>p.speed),
          escalating:b.phases.every((p,i,a)=>i===0||p.speed>a[i-1].speed&&p.gap[0]<a[i-1].gap[0])};
      }""")
      rec('Phase 0.46: Finaler Oni besitzt 15.300 HP auf Tier 3 und vier zunehmend schnellere Bossphasen',
          r['base']==9000 and r['effective']==15300 and r['damage']==1.84 and r['thresholds']==[1,.75,.5,.25] and r['escalating'], json.dumps(r))
  
      # Phase 0.47: Gegner-Lebenspunkte nach Staerke staffeln; Oni bleibt separat
      r = ev(pg, """() => {
        const E=SW.Data.enemies, expected={bandit:60,ronin:90,spearman:90,swift:75,
          armored:260,elite:300,samurai:170,shadow:140,boss:520,boss_monk:680,
          boss_warden:600,boss_mist:660,shrine_guard:320,mini_ruby:700,
          mini_emerald:660,mini_onyx:740,mini_sapphire:720,mini_amethyst:780,boss_oni:9000};
        const bad=Object.keys(expected).filter(k=>!E[k]||E[k].hp!==expected[k]);
        return {count:Object.keys(expected).length,bad,oni:E.boss_oni&&E.boss_oni.hp};
      }""")
      rec('Phase 0.47: Normale Gegner erhalten 1,5x, starke Gegner/Bosse 2x HP; Oni bleibt bei 9.000 Basis-HP',
          r['count']==19 and len(r['bad'])==0 and r['oni']==9000, json.dumps(r))
  
      # Phase 0.47: Schwerer Schwierigkeitsstandard - mehr Schaden, kuerzere Pausen, schnellere Phasen
      r = ev(pg, """() => {
        const E=SW.Data.enemies, ids=Object.keys(E);
        return {count:ids.length,allDamage:ids.every(k=>E[k].dmg>=1.03),
          allGaps:ids.every(k=>!E[k].gap||E[k].gap[0]<=2),
          oni:E.boss_oni.dmg,oniPhaseSpeed:E.boss_oni.phases.map(p=>p.speed),
          oniGaps:E.boss_oni.phases.map(p=>p.gap)};
      }""")
      rec('Phase 0.47: Gegner verursachen mehr Schaden; Angriffsabstaende sinken und Bossphasen werden schneller',
          r['count']==19 and r['allDamage'] and r['oni']==1.84 and r['oniPhaseSpeed']==[1.24,1.43,1.62,1.81], json.dumps(r))
  
      # Phase 0.46: fuenf einzigartige Minibosse liegen in verschiedenen Regionen und nutzen eigene Bossphasen
      r = ev(pg, """() => {
        const S=SW.Seals,C=SW.Combat,W=SW.World,D=SW.Data;
        const a=S.list.map(s=>({id:s.id,seal:s.seal,region:W.regionAt(Math.floor(s.x),Math.floor(s.y)),def:D.enemies[s.type],spot:C.spot(s.id)}));
        return {count:a.length,unique:new Set(a.map(x=>x.seal)).size,regions:new Set(a.map(x=>x.region)).size,
          phases:a.every(x=>x.def&&x.def.phases&&x.def.phases.length===3),spots:a.every(x=>x.spot&&x.spot.seal===x.seal),
          final:!!C.spot('e_final_boss')&&!!D.enemies.boss_oni.phases};
      }""")
      rec('Phase 0.46: Fuenf Minibosse sind eindeutig, regional verteilt und besitzen je drei Bossphasen; Endboss ist angelegt',
          r['count']==5 and r['unique']==5 and r['regions']==5 and r['phases'] and r['spots'] and r['final'], json.dumps(r))
      # Phase 0.46: Questkette, Kartenmarker, Edelsteinabgabe, Tor und Save/Load
      r = ev(pg, """() => {
        const Q=SW.Quests,S=SW.Seals,C=SW.Combat,I=SW.Inscriptions;
        const old={st:{...Q.st},ch:{...Q.ch},ins:I.dump(),seals:S.dump(),dead:C.spots.filter(x=>x.seal).map(x=>[x.id,x.dead])};
        let out={};
        try {
          ['main_seals','main_altar','main_final'].forEach(k=>{delete Q.st[k];delete Q.ch[k];});
          Q.st.main_gate='done';I.load({found:I.list.map(g=>g.id),gateOpened:true});S.load({found:[],deposited:false,portalOpen:false});
          const start=Q.accept('main_seals'),visible=S.bossesVisible(),markers=Q.targets().length;
          S.list.forEach(s=>{const p=C.spot(s.id);p.dead=true;S.bossDefeated(p);});
          const five=S.count()===5,ready=Q.status('main_seals')==='ready',report=Q.complete('main_seals');
          const altarQuest=Q.accept('main_altar'),altarReady=S.nearAltar({x:S.altar.x,y:S.altar.y})!==null;
          const altarNearPortal=S.nearAltar({x:S.portal.x,y:S.portal.y})===S.altar;
          const altarBesidePortal=Math.hypot(S.altar.x-S.portal.x,S.altar.y-S.portal.y)<=4;
          const portalAtGate=Math.hypot(S.portal.x-I.gate.x,S.portal.y-I.gate.y)<.01;
          const deposit=S.deposit(),altarComplete=Q.complete('main_altar'),finalQuest=Q.accept('main_final');
          const portal=S.isOpen()&&!S.blocks(Math.floor(S.portal.x),Math.floor(S.portal.y));
          const portalNearAfterDeposit=S.nearPortal({x:I.gate.x,y:I.gate.y})===S.portal;
          const savedFinal=Q.st.main_final;delete Q.st.main_final;
          const portalNearWithoutQuest=S.nearPortal({x:S.portal.x+2.2,y:S.portal.y})===S.portal;
          Q.st.main_final=savedFinal;
          const finalVisible=C.on(C.spot('e_final_boss')),save=Q.dump();Q.load(save);
          const restored=S.count()===5&&S.isDeposited()&&S.isOpen()&&Q.status('main_final')==='active';
          out={start,visible,markers,five,ready,report,altarQuest,altarReady,altarNearPortal,altarBesidePortal,portalAtGate,deposit,altarComplete,finalQuest,portal,portalNearAfterDeposit,portalNearWithoutQuest,finalVisible,restored};
        } finally {
          Object.keys(Q.st).forEach(k=>delete Q.st[k]);Object.assign(Q.st,old.st);
          Object.keys(Q.ch).forEach(k=>delete Q.ch[k]);Object.assign(Q.ch,old.ch);
          I.load(old.ins);S.load(old.seals);old.dead.forEach(([id,dead])=>{const p=C.spot(id);if(p)p.dead=dead;});
        }
        return out;
      }""")
      rec('Phase 0.46: Alle fuenf Edelsteine muessen gesammelt und am Altar eingesetzt werden; Endboss und Tor werden danach freigeschaltet und gespeichert',
          all(r[k] for k in ['start','visible','five','ready','report','altarQuest','altarReady','altarNearPortal','altarBesidePortal','portalAtGate','deposit','altarComplete','finalQuest','portal','portalNearAfterDeposit','portalNearWithoutQuest','finalVisible','restored']) and r['markers']>=5, json.dumps(r))
      # 49 Bewegung: Spieler darf nicht durch benachbarte feste Tiles laufen
      r = ev(pg, """() => {
        const W=SW.World,P=SW.Player,I=SW.Input,old={x:P.x,y:P.y,stamina:P.stamina,paused:SW.paused,sprint:I.sprint};
        let spot=null;
        for(let y=Math.max(2,Math.floor(W.spawn.y)-25);y<Math.min(W.HEIGHT-2,W.spawn.y+25)&&!spot;y++)
          for(let x=Math.max(2,Math.floor(W.spawn.x)-25);x<Math.min(W.WIDTH-2,W.spawn.x+25)&&!spot;x++){
            if(W.solid(x,y))continue;
            for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]])
              if(W.solid(x+dx,y+dy)){spot={x,y,dx,dy};break;}
          }
        if(!spot)return {none:true};
        SW.paused=false;I.sprint=false;P.x=spot.x+.5;P.y=spot.y+.5;P.stamina=100;
        P.update(.5,{x:spot.dx,y:spot.dy});
        const blocked=spot.dx===1?P.x<=spot.x+.72:spot.dx===-1?P.x>=spot.x+.28:
          spot.dy===1?P.y<=spot.y+.72:P.y>=spot.y+.28;
        const safe=!W.solid(Math.floor(P.x),Math.floor(P.y));
        P.x=old.x;P.y=old.y;P.stamina=old.stamina;SW.paused=old.paused;I.sprint=old.sprint;
        return {blocked,safe,spot};
      }""")
      rec('Exploit: Bewegung wird an festen Nachbar-Tiles durch Kollision gestoppt',
          not r.get('none') and r['blocked'] and r['safe'], json.dumps(r))
    if part(6):  # Teil 6
      pg = start(b, errs)  # eigener Teil: frische Seite
      # 50 Hoch-/Querformatwechsel: Canvas bleibt sichtbar und Spielsysteme bleiben geladen
      pg.set_viewport_size({"width":393,"height":852}); pg.wait_for_timeout(250)
      portrait=ev(pg,"(() => { const c=document.querySelector('canvas'); return !!c&&c.getBoundingClientRect().width>0&&c.getBoundingClientRect().height>0&&!!SW.World; })()")
      pg.set_viewport_size({"width":852,"height":393}); pg.wait_for_timeout(250)
      landscape=ev(pg,"(() => { const c=document.querySelector('canvas'); return !!c&&c.getBoundingClientRect().width>0&&c.getBoundingClientRect().height>0&&!!SW.World; })()")
      rec('Stabilitaet: Wechsel Hoch-/Querformat laesst Canvas und Welt geladen',
          portrait and landscape, 'portrait=%s landscape=%s' % (portrait,landscape))
  
      # Phase 0.48: Elite- und Bossgegner nutzen lesbare Angriffskombinationen; spaete Phasen bestrafen Guard-Break-Spam staerker
      r = ev(pg, """() => {
        const E=SW.Data.enemies, ids=['boss','boss_monk','boss_warden','boss_mist','boss_oni',
          'mini_ruby','mini_emerald','mini_onyx','mini_sapphire','mini_amethyst','shrine_guard'];
        const phased=ids.every(id=>E[id]&&E[id].phases&&E[id].phases.every(p=>
          Array.isArray(p.combo)&&p.combo.length>=3&&p.combo.every(a=>p.atk.includes(a))));
        const escalating=ids.every(id=>E[id].phases.slice(1).every((p,i,a)=>
          p.guardLock>=2.2&&(i===0||p.guardLock>a[i-1].guardLock)));
        return {elite:E.elite.combo,phased,escalating,oni:E.boss_oni.phases.map(p=>p.guardLock||0)};
      }""")
      rec('Phase 0.48: Elite besitzt feste Angriffskette; Boss-/Minibossphasen nutzen ihre Angriffsmuster als Kombinationen und spaete Phasen haben steigende Guard-Break-Sperre',
          r['elite']==['slash','flurry','thrust','heavy'] and r['phased'] and r['escalating'] and  [round(x,1) for x in r['oni']]==[0,3,3.8,4.6], json.dumps(r))
  
      # Phase 0.49: tatsaechliche Arena-Skalierung und Angriffsdruck des Endbosses pruefen
      r = ev(pg, """() => {
        const C=SW.Combat,D=SW.Data,E=D.enemies.boss_oni,s=C.spot('e_final_boss'),tier=C.tm(s);
        const rage=D.attacks.rage,storm=D.attacks.storm,last=E.phases[3];
        return {tierHp:tier.hp,tierDmg:tier.dmg,arenaHp:Math.round(E.hp*tier.hp),
          rageDamage:rage.dmg*E.dmg*tier.dmg*1.5, rageWind:rage.wind/last.speed,
          stormHit:storm.dmg*E.dmg*tier.dmg*1.5,stormHits:storm.hits,
          lastGuardLock:last.guardLock, allBosses:Object.keys(D.enemies).filter(k=>D.enemies[k].phases)
            .every(k=>D.enemies[k].phases.every(p=>p.combo&&p.combo.every(a=>!!D.attacks[a])))};
      }""")
      rec('Phase 0.49: Oni hat 15.300 effektive HP; Endphasen-Angriffe besitzen berechenbare Telegraphe und Schadenswerte',
          r['tierHp']==1.7 and r['tierDmg']==1.5 and r['arenaHp']==15300 and
          abs(r['rageDamage']-99.36)<.001 and abs(r['rageWind']-(1.4/1.81))<.001 and
          abs(r['stormHit']-20.7)<.001 and r['stormHits']==5 and abs(r['lastGuardLock']-4.6)<.001 and r['allBosses'], json.dumps(r))
  
      # Phase 0.49: beide Boss-Unterbrechungsarten verwenden dieselbe phasenabhaengige Sperrdauer
      arena_src = open('js/arena3d.js', encoding='utf-8').read()
      rec('Phase 0.49: Guard-Break und schwere Treffer verwenden dieselbe Guard-Lock-Formel',
          arena_src.count('f.staggerLock = guardLock();') == 2 and
          'const guardLock = () => S.def.phases ? (ph().guardLock || 2.2) : 0;' in arena_src,
          'beide Unterbrechungspfade synchronisiert')
  
      # Phase 0.51: Kartenlabels priorisieren Auswahl, vermeiden Ueberlappung und bleiben im sichtbaren Kartenbereich
      ui_src = open('js/ui.js', encoding='utf-8').read()
      selected_at = ui_src.find("if (selectedShrine) lab(")
      regions_at = ui_src.find("for (let r = 0; r < W.CEN.length")
      poi_at = ui_src.find("if (v.z >= 1.35) pois.forEach")
      shrine_at = ui_src.find("const shrineLabels = []")
      rec('Phase 0.51: Ausgewaehlter Schrein reserviert sein Label vor Regions- und Ortsnamen',
          selected_at >= 0 and regions_at > selected_at and poi_at > regions_at and shrine_at > poi_at,
          'selected label priority')
      rec('Phase 0.51: Kartenlabels pruefen Kollisionen und sichtbare Canvas-Grenzen',
          'used.some(u => Math.abs(u[0] - x) < u[2] + tw' in ui_src and
          'x + tw < 0 || x - tw > s || y + th < 0 || y - th > hh' in ui_src,
          'collision and viewport bounds')
      rec('Phase 0.51: Schreinlabels werden nach Naehe zur Kartenmitte priorisiert',
          'shrineLabels.sort((a, b) => a.center - b.center)' in ui_src and
          'v.z >= 3.5 || (v.z >= 2.5 && nearCenter)' in ui_src,
          'zoom threshold and center priority')
      rec('Phase 0.51: Schnellreise-Markierungen bleiben auf halber Groesse',
          'const x = X(o.x), y = Y(o.y), r = 3 * d, on = SW.Shrines.isOn(o.id);' in ui_src,
          'shrine marker radius 3*d')
  
      menu_src = open('js/menus.js', encoding='utf-8').read()
      rec('Skilltree: verschachtelte DOM-Elemente werden als Elemente eingefuegt, nicht als [object HTMLSpanElement]',
          'txt instanceof Node' in menu_src and 'e.appendChild(txt)' in menu_src,
          'DOM nodes preserved')
      # Phase 0.52: Endboss-Portal, Boss-HUD und passive Lebensregeneration
      seal_src = open('js/seals.js', encoding='utf-8').read()
      combat_src = open('js/combat.js', encoding='utf-8').read()
      arena_src = open('js/arena3d.js', encoding='utf-8').read()
      worldcombat_src = open('js/worldcombat.js', encoding='utf-8').read()
      skill_src = open('js/skills.js', encoding='utf-8').read()
      progress_src = open('js/progress.js', encoding='utf-8').read()
      menu_src = open('js/menus.js', encoding='utf-8').read()
      skill_data = json.load(open('data/skills.json', encoding='utf-8'))
      regen = [n for n in skill_data['skills'] if n['id'] in ('df_p6_1','df_p6_2','df_p6_3')]
      rec('Phase 0.52: Endboss-Portal hat Torii-Rahmen, Runen, Bodensiegel und animierten Energieriss',
          all(x in seal_src for x in ['Torii-Dach mit deutlich sichtbaren Querbalken','createRadialGradient','shadowBlur','Fünf große Edelsteine direkt am Torbogen']),
          'portal visual effects')
      rec('Phase 0.52: Boss-Arena zeigt nur die zentrale Boss-HP-Leiste',
          'if (w.hp !== undefined && w.max !== undefined)' in combat_src and
          'dir: 1 };' in arena_src and
          arena_src.count('SW.CombatHud.draw(c, cw, ch, time, {') == 1 and
          'boss: { name: enemyName, hp: S.hp, max: S.max, phase: S.phase' in arena_src and
          'bar(c, ex, u * 6.2, ew, bh, S.hp / S.max' not in arena_src and
          'SW.CombatHud.draw(c, cw, ch, time, {' in combat_src,
          'single central HUD boss bar; no duplicate enemy health bar')
      rec('Phase 0.52: Drei Lebensfluss-Passivstufen sind im Verteidiger-Ast angelegt',
          len(regen) == 3 and [n['fx']['hpRegen'] for n in regen] == [.002,.003,.004] and
          [n['line'] for n in regen] == [6,6,6] and 'line<=6' in menu_src,
          json.dumps(regen, ensure_ascii=False))
      rec('Phase 0.52: Lebensfluss regeneriert nur im Kampf und stoppt fuer 5 Sekunden nach Treffern',
          'hpRegen: 0' in skill_src and 'hpRegen: f.hpRegen' in progress_src and
          'S.regenWait = 5' in arena_src and 'P.regenWait = 5' in worldcombat_src and
          'S.regenWait <= 0' in arena_src and 'P.regenWait <= 0' in worldcombat_src,
          'arena and world combat regen hooks')
  
      # Phase 0.52.2: Miniboss-Edelsteine sind Inventargegenstaende; Portal ist direkt betretbar
      seal_data = json.load(open('data/items.json', encoding='utf-8'))
      gem_ids = ['seal_gem_ruby','seal_gem_emerald','seal_gem_onyx','seal_gem_sapphire','seal_gem_amethyst']
      gem_defs = [x for x in seal_data['items'] if x['id'] in gem_ids]
      inv_src = open('js/inventory.js', encoding='utf-8').read()
      shop_src = open('js/shops.js', encoding='utf-8').read()
      quest_src = open('js/quests.js', encoding='utf-8').read()
      rec('Phase 0.52.2: Alle fuenf Siegel-Edelsteine sind als Ressourcen im Inventar definiert und erhalten farbige Symbole',
          len(gem_defs)==5 and all(x['type']=='res' and x['slot'] is None for x in gem_defs) and
          'seal-gem-icon' in inv_src and all(('it_'+g) in open('js/lang-de.js',encoding='utf-8').read() for g in gem_ids),
          'five inventory resources and localized labels')
      rec('Phase 0.52.2: Miniboss-Sieg gibt den passenden Edelstein; alte Spielstaende werden synchronisiert',
          "SW.Inv.add('seal_gem_' + spot.seal, 1)" in seal_src and
          "if (found.has(s.seal) && !deposited && !SW.Inv.bag[id]) SW.Inv.add(id, 1)" in seal_src,
          'boss reward and legacy save reconciliation')
      rec('Phase 0.52.2: Edelsteine werden am Altar verbraucht und Portal-Interaktion startet den Endboss',
          "SW.Inv.remove(id, 1)" in seal_src and 'S.nearPortal' in seal_src and
          'S.enterPortal' in seal_src and 'SW.Combat.start(boss)' in seal_src and
          "SW.Seals.interactPortal()" in shop_src and 'enter_final_portal' in shop_src,
          'altar consumption and portal entry action')
      rec('Phase 0.52.2: Hauptquest-Marker zeigt bei aktivem Endboss-Abschnitt auf das Portal',
          "q.id === 'main_final' && SW.Seals && SW.Seals.isOpen() ? SW.Seals.portal" in quest_src,
          'final quest marker targets portal')
      render_src = open('js/render.js', encoding='utf-8').read()
      click_start = shop_src.find("act.addEventListener('click'")
      click_portal = shop_src.find("nearPortal", click_start)
      click_npc = shop_src.find("S.near(SW.Player)", click_start)
      rec('Portal/Altar: Portal wird an die Position des geoeffneten Tores gesetzt, der Altar steht direkt daneben',
          'portal.x = gatePoint.x' in seal_src and 'altar.x = portal.x + 3.4' in seal_src and
          'Math.hypot(S.portal.x-I.gate.x,S.portal.y-I.gate.y)<.01' in open('tests/regression.py', encoding='utf-8').read(),
          'portal aligned to opened gate and altar within four units')
      rec('Portal: Interaktion hat Vorrang vor NPCs, Glyphen und alten Tor-Aktionen',
          click_start >= 0 and click_portal > click_start and click_npc > click_portal and
          'const portal = (busy || !SW.Seals) ? null : SW.Seals.nearPortal(p);' in shop_src,
          'portal action priority')
      rec('Portal: Nach Edelsteinabgabe ersetzt das Endportal das alte Tor; alter Gate-Render wird ausgeblendet',
          'if (SW.Seals.isOpen())' in render_src and '!(SW.Seals && SW.Seals.isOpen())' in render_src,
          'final gate rendering replaces forgotten gate')
  
      # Phase 0.53: Endgame-Questkette bis zum tatsächlichen Start der Oni-Arena
      r = ev(pg, """() => {
        const Q=SW.Quests,S=SW.Seals,C=SW.Combat,I=SW.Inscriptions;
        const gems=['ruby','emerald','onyx','sapphire','amethyst'].map(x=>'seal_gem_'+x);
        let out={};
        try {
          Q.st.main_gate='done'; Q.st.main_seals='active';
          delete Q.st.main_altar; delete Q.st.main_final;
          I.load({found:I.list.map(g=>g.id),gateOpened:true});
          gems.forEach(id=>SW.Inv.bag[id]=0);
          S.load({found:[],deposited:false,portalOpen:false});
          const closedBlocked=S.nearPortal({x:S.portal.x,y:S.portal.y})===null;
          const closedEntry=S.interactPortal()===false;
          S.list.forEach(s=>{const p=C.spot(s.id);p.dead=true;S.bossDefeated(p);});
          const five=S.count()===5;
          const gemsAwarded=gems.every(id=>SW.Inv.bag[id]===1);
          const duplicateBlocked=S.list.every(s=>S.bossDefeated(C.spot(s.id))===null);
          const sealsReady=Q.status('main_seals')==='ready';
          const sealsReported=Q.complete('main_seals');
          const altarAccepted=Q.accept('main_altar');
          const altarUsed=S.interactAltar();
          const gemsConsumed=gems.every(id=>(SW.Inv.bag[id]||0)===0);
          const portalOpen=S.isOpen()&&S.isDeposited();
          const finalAccepted=Q.st.main_final==='active';
          const snapshot=Q.dump(); Q.load(snapshot);
          const saveRestored=S.isOpen()&&S.isDeposited()&&S.count()===5&&Q.status('main_final')==='active';
          const marker=Q.targets().some(t=>Math.hypot(t.x-S.portal.x,t.y-S.portal.y)<.01);
          const near=S.nearPortal({x:S.portal.x,y:S.portal.y})===S.portal;
          const nearEdge=S.nearPortal({x:S.portal.x+2.2,y:S.portal.y})===S.portal;
          const outsideRange=S.nearPortal({x:S.portal.x+2.4,y:S.portal.y})===null;
          const tenTilesAway=S.nearPortal({x:S.portal.x+10,y:S.portal.y})===null;
          const entered=S.interactPortal();
          const arenaStarted=SW.Arena.active===true&&C.active===true;
          const finalBoss=C.spot('e_final_boss');
          out={closedBlocked,closedEntry,five,gemsAwarded,duplicateBlocked,sealsReady,sealsReported,
            altarAccepted,altarUsed,gemsConsumed,portalOpen,finalAccepted,saveRestored,marker,near,
            nearEdge,outsideRange,tenTilesAway,entered,arenaStarted,bossAlive:!!finalBoss&&!finalBoss.dead};
        } catch(e) { out.error=String(e); }
        return out;
      }""")
      rec('Phase 0.53: Endgame-Kette von fünf Miniboss-Belohnungen bis zum tatsächlichen Start der Oni-Arena',
          all(r.get(k) is True for k in ['closedBlocked','closedEntry','five','gemsAwarded','duplicateBlocked','sealsReady','sealsReported',
           'altarAccepted','altarUsed','gemsConsumed','portalOpen','finalAccepted','saveRestored','marker',
           'near','nearEdge','outsideRange','tenTilesAway','entered','arenaStarted','bossAlive']), json.dumps(r))
  
      # Phase 0.54: finalen Oni-Sieg, einmalige Bossbelohnung, Questabschluss und echten Spielstand pruefen
      r = ev(pg, """() => {
        const Q=SW.Quests,C=SW.Combat,S=SW.Seals,A=SW.Arena,b=C.spot('e_final_boss');
        const keys=['sw_progress_v1','sw_progress_v1_bak','sw_progress_v1_future',
          'sw_progress_v1_rp0','sw_progress_v1_rp1','sw_progress_v1_rp2','sw_progress_v1_rp3'];
        const storage=keys.map(k=>localStorage.getItem(k));
        const old={q:Q.dump(),dead:b.dead,ess:SW.Essence.dump(),char:SW.Char.dump(),
          yy:SW.YinYang.dump(),karma:SW.Karma.dump(),inv:SW.Inv.dump(),skills:SW.Skills.dump()};
        let out={};
        try {
          Object.keys(Q.st).forEach(k=>delete Q.st[k]);
          Object.assign(Q.st,{main_altar:'done',main_final:'active'});
          SW.Essence.load(2); // definierter Test-Ausgangswert; vorherige Tests koennen das Cap erreicht haben
          const rewardBaseEss=SW.Essence.dump();
          b.dead=false;
          S.load({found:['ruby','emerald','onyx','sapphire','amethyst'],deposited:true,portalOpen:true});
          C.active=false; // Phase 0.53 hat den Kampfstatus fuer ihren Folgetest noch aktiv gelassen
          const entered=S.enterPortal(),a=A.debug(),arenaStarted=!!a&&A.active&&C.active;
          if(a){
            a.state='fight';a.t=0;a.hp=1;a.max=1;
            a.px=0;a.py=0;a.boss.x=2;a.boss.y=0;a.boss.st='idle';
            a.boss.wait=999;a.boss.guarding=false;
            A.press('attack');A.update(1);
          }
          const won=!!a&&a.state==='win',deadAfterWin=b.dead,reward=a&&a.rew;
          const essDelta=SW.Essence.dump()-rewardBaseEss;
          const reportedEss=reward&&reward.ess&&reward.ess.length===1?Number.parseInt(reward.ess[0],10):NaN;
          const rewardValid=!!reward&&reward.xp>0&&reward.ess.length===1&&
            Number.isFinite(reportedEss)&&essDelta===reportedEss&&reward.karma>0&&!!reward.secret;
          const postWin={level:SW.Char.level,xp:SW.Char.xp,ess:SW.Essence.dump(),karma:SW.Karma.v,
            yang:SW.YinYang.yang,yin:SW.YinYang.yin};
          const blockedAgain=S.enterPortal()===false;
          const noDuplicate=SW.Essence.dump()===postWin.ess&&SW.Char.level===postWin.level&&
            SW.Char.xp===postWin.xp&&SW.Karma.v===postWin.karma&&
            SW.YinYang.yang===postWin.yang&&SW.YinYang.yin===postWin.yin;
          if(won)A.update(6);
          SW.Save.save();
          const snapshot=SW.Save.data();
          const savedBoss=snapshot.defeated.includes(b.id);
          const savedQuest=snapshot.q.st.main_final==='active';
          b.dead=false;delete Q.st.main_final;SW.Save.load();
          const restoredReady=b.dead&&Q.status('main_final')==='ready';
          const turnedIn=Q.complete('main_final'),questDone=Q.status('main_final')==='done';
          SW.Save.save();
          b.dead=false;delete Q.st.main_final;SW.Save.load();
          const completionRestored=b.dead&&Q.status('main_final')==='done';
          out={entered,arenaStarted,won,deadAfterWin,rewardValid,blockedAgain,noDuplicate,
            savedBoss,savedQuest,restoredReady,turnedIn,questDone,completionRestored,
            xp:reward&&reward.xp,ess:reward&&reward.ess,karma:reward&&reward.karma,
            secret:reward&&reward.secret};
        } catch(e) { out.error=String(e); }
        finally {
          if(A.active)A.update(6);
          Object.keys(Q.st).forEach(k=>delete Q.st[k]);
          Object.assign(Q.st,old.q.st);
          Object.keys(Q.ch).forEach(k=>delete Q.ch[k]);
          Object.assign(Q.ch,old.q.ch);
          Q.load(old.q);
          b.dead=old.dead;
          SW.Essence.load(old.ess);SW.Char.load(old.char);SW.YinYang.load(old.yy);
          SW.Karma.load(old.karma);SW.Inv.load(old.inv);SW.Skills.load(old.skills);
          keys.forEach((k,i)=>{if(storage[i]===null)localStorage.removeItem(k);else localStorage.setItem(k,storage[i]);});
        }
        return out;
      }""")
      rec('Phase 0.54: Oni-Sieg vergibt Belohnungen genau einmal, sperrt erneuten Portalzugang und schliesst die Hauptquest dauerhaft ab',
          all(r.get(k) is True for k in ['entered','arenaStarted','won','deadAfterWin','rewardValid',
            'blockedAgain','noDuplicate','savedBoss','savedQuest','restoredReady','turnedIn',
            'questDone','completionRestored']), json.dumps(r, ensure_ascii=False))
  
  
      # Phase 0.55: Postgame wird nach Abgabe der Oni-Hauptquest freigeschaltet, Bosspruefungen und Ausruestung bleiben einmalig.
      r = ev(pg, """() => {
        const Q=SW.Quests, ids=['e_warden','e_monk','e_oni'], gear=['blade_heaven','armor_celestial'];
        const keys=['sw_progress_v1','sw_progress_v1_bak','sw_progress_v1_future',
          'sw_progress_v1_rp0','sw_progress_v1_rp1','sw_progress_v1_rp2','sw_progress_v1_rp3'];
        const storage=keys.map(k=>localStorage.getItem(k));
        const old={q:Q.dump(),inv:SW.Inv.dump(),dead:ids.map(id=>SW.Combat.spot(id).dead)};
        let out={};
        try {
          Q.st.main_altar='done';Q.st.main_final='active';SW.Combat.spot('e_final_boss').dead=true;ids.forEach(id=>SW.Combat.spot(id).dead=true);
          const finalReported=Q.complete('main_final');
          const unlocked=Q.status('postgame_warden')==='avail'&&!SW.Combat.spot(ids[0]).dead&&SW.Combat.spot(ids[1]).dead&&SW.Combat.spot(ids[2]).dead;
          const accepted1=Q.accept('postgame_warden');SW.Combat.spot(ids[0]).dead=true;
          const ready1=Q.status('postgame_warden')==='ready',done1=Q.complete('postgame_warden');
          const sword=SW.Inv.owned(gear[0]),dup1=Q.complete('postgame_warden')===false,monkUnlocked=!SW.Combat.spot(ids[1]).dead;
          const accepted2=Q.accept('postgame_monk');SW.Combat.spot(ids[1]).dead=true;
          const done2=Q.status('postgame_monk')==='ready'&&Q.complete('postgame_monk'),oniUnlocked=!SW.Combat.spot(ids[2]).dead;
          const accepted3=Q.accept('postgame_oni');SW.Combat.spot(ids[2]).dead=true;
          const done3=Q.status('postgame_oni')==='ready'&&Q.complete('postgame_oni');
          const armor=SW.Inv.owned(gear[1]),dup3=Q.complete('postgame_oni')===false;
          const stats=Q.completionStats(),savedQ=Q.dump(),savedInv=SW.Inv.dump();
          Object.keys(Q.st).forEach(k=>delete Q.st[k]);Object.keys(Q.ch).forEach(k=>delete Q.ch[k]);
          Q.load(savedQ);SW.Inv.load(savedInv);
          const persisted=Q.status('postgame_warden')==='done'&&Q.status('postgame_monk')==='done'&&Q.status('postgame_oni')==='done'&&SW.Inv.owned(gear[0])&&SW.Inv.owned(gear[1]);
          out={finalReported,unlocked,accepted1,ready1,done1,sword,dup1,accepted2,done2,monkUnlocked,accepted3,done3,oniUnlocked,armor,dup3,
            stats:!!stats&&stats.rows.length===5&&stats.percent>=0&&stats.percent<=100,persisted,
            questDone:Q.status('postgame_warden')==='done'&&Q.status('postgame_monk')==='done'&&Q.status('postgame_oni')==='done'};
        } catch(e) {out.error=String(e);}
        finally {
          Object.keys(Q.st).forEach(k=>delete Q.st[k]);Object.keys(Q.ch).forEach(k=>delete Q.ch[k]);
          Q.load(old.q);SW.Inv.load(old.inv);
          ids.forEach((id,i)=>{const s=SW.Combat.spot(id);if(s)s.dead=old.dead[i];});
          keys.forEach((k,i)=>{if(storage[i]===null)localStorage.removeItem(k);else localStorage.setItem(k,storage[i]);});
        }
        return out;
      }""")
      rec('Phase 0.55: Postgame schaltet drei Bosspruefungen frei, vergibt Schwert/Ruestung einmalig und berechnet 100%-Fortschritt',
          all(r.get(k) is True for k in ['finalReported','unlocked','accepted1','ready1','done1','sword','dup1',
            'accepted2','done2','monkUnlocked','accepted3','done3','oniUnlocked','armor','dup3','stats','persisted','questDone']), json.dumps(r, ensure_ascii=False))
  
      # Phase 0.56: Postgame-Wiederholungen muessen echte, progressiv schwerere Bosspruefungen sein.
      r = ev(pg, """() => {
        const Q=SW.Quests,C=SW.Combat,A=SW.Arena,D=SW.Data;
        const specs=[
          ['e_warden','postgame_warden',1.4,1.15,1.08,.92,.05,.3],
          ['e_monk','postgame_monk',1.5,1.22,1.12,.88,.07,.4],
          ['e_oni','postgame_oni',1.65,1.3,1.16,.84,.09,.55]
        ];
        const old=specs.map(s=>({q:Q.st[s[1]],dead:C.spot(s[0]).dead}));
        const out=[];
        try {
          specs.forEach((v,i)=>{
            const spot=C.spot(v[0]),base=D.enemies[spot.type],baseHp=base.hp,baseDmg=base.dmg,baseSpeed=base.phases[0].speed;
            Q.st[v[1]]='active';spot.dead=false;
            A.start(spot);
            const s=A.debug(),normal=Math.round(baseHp*C.tm(spot).hp*(base.phases?1.5:1));
            const result={
              active:!!s&&A.active&&s.def.postgameTrial===true,
              hp:!!s&&Math.abs(s.max-Math.round(normal*v[2]))<=1,
              damage:!!s&&Math.abs(s.def.dmg/baseDmg-v[3])<.001,
              speed:!!s&&Math.abs(s.def.phases[0].speed/baseSpeed-v[4])<.001,
              gap:!!s&&Math.abs(s.def.phases[0].gap[0]/base.phases[0].gap[0]-v[5])<.002,
              guard:!!s&&Math.abs(s.def.phases[0].guard-base.phases[0].guard-v[6])<.002,
              lock:!!s&&Math.abs(s.def.phases[0].guardLock-(2.2+v[7]))<.002,
              baseUnchanged:base.hp===baseHp&&base.dmg===baseDmg&&base.phases[0].speed===baseSpeed
            };
            out.push(result);
            if(s){s.state='lose';s.t=3;A.update(.01);}
            delete Q.st[v[1]];
            A.start(spot);
            const normalState=A.debug();
            result.normalUnchanged=!!normalState&&normalState.def===base&&normalState.max===normal;
            if(normalState){normalState.state='lose';normalState.t=3;A.update(.01);}
            spot.dead=old[i].dead;
            if(old[i].q===undefined)delete Q.st[v[1]];else Q.st[v[1]]=old[i].q;
          });
        } catch(e) { out.push({error:String(e)}); }
        finally {
          if(A.active){const s=A.debug();if(s){s.state='lose';s.t=3;A.update(.01);}}
          specs.forEach((v,i)=>{const spot=C.spot(v[0]);spot.dead=old[i].dead;if(old[i].q===undefined)delete Q.st[v[1]];else Q.st[v[1]]=old[i].q;});
        }
        return out;
      }""") 
      rec('Phase 0.56: Drei Postgame-Bosse erhalten eigene, progressiv staerkere HP-, Schadens-, Tempo-, Guard- und Guard-Break-Profile',
          len(r)==3 and all(all(x.get(k) is True for k in ['active','hp','damage','speed','gap','guard','lock','baseUnchanged','normalUnchanged']) for x in r), json.dumps(r))
  
      # Phase 0.57: Schwierigkeitskurve und Boss-Telegraphen datengetrieben absichern.
      balance = json.load(open('data/balance.json', encoding='utf-8'))['balance']
      combat_data = json.load(open('data/combat.json', encoding='utf-8'))
      tiers = balance['tierMul']
      tier_ok = all(tiers[str(i)]['hp'] < tiers[str(i+1)]['hp'] and
                    tiers[str(i)]['dmg'] < tiers[str(i+1)]['dmg'] and
                    tiers[str(i)]['xp'] <= tiers[str(i+1)]['xp'] and
                    tiers[str(i)]['coins'] <= tiers[str(i+1)]['coins'] for i in (1, 2))
      rec('Phase 0.57: Gegner-Tiers steigern HP und Schaden nachvollziehbar; Belohnungen fallen nicht mit dem Tier',
          tier_ok, json.dumps(tiers))
      world_src = open('js/worldcombat.js', encoding='utf-8').read()
      rec('Phase 0.57: Tier-Schadensmultiplikator wird im Weltkampf angewendet',
          'K.tm(s).dmg' in world_src and 'K.tm(s).hp' in world_src,
          'world combat applies tier HP and damage multipliers')
      attack_defs = combat_data['attacks']
      bosses = {k:v for k,v in combat_data['enemies'].items() if v.get('phases')}
      phase_checks = []
      for name, boss in bosses.items():
          phases = boss['phases']
          refs = [a for phase in phases for a in phase.get('atk', [])]
          phase_checks.append({
              'name': name,
              'phases': len(phases) >= 2,
              'attacks_exist': bool(refs) and all(a in attack_defs for a in refs),
              'telegraphs': all(attack_defs[a].get('wind', 0) >= .35 for a in refs),
              'faster_later': all(phases[i]['speed'] <= phases[i+1]['speed'] for i in range(len(phases)-1)),
              'shorter_gaps': all(phases[i]['gap'][0] >= phases[i+1]['gap'][0] and
                                  phases[i]['gap'][1] >= phases[i+1]['gap'][1]
                                  for i in range(len(phases)-1))
          })
      rec('Phase 0.57: Alle Bossphasen nutzen vorhandene Angriffe mit lesbarer Vorwarnzeit und steigender Intensitaet',
          bool(phase_checks) and all(all(v for k,v in p.items() if k != 'name') for p in phase_checks),
          json.dumps(phase_checks, ensure_ascii=False))
    if part(7):  # Teil 7
      # Phase 0.59: statische Referenzpruefung der gesamten Questdaten.
      quest_data = json.load(open('data/quests.json', encoding='utf-8'))['quests']
      world_data = json.load(open('data/world.json', encoding='utf-8'))
      item_data = json.load(open('data/items.json', encoding='utf-8'))['items']
      npc_ids = {x['id'] for x in world_data['npcs']}
      spot_ids = {x['id'] for x in world_data['spots']}
      shrine_ids = {x['id'] for x in world_data['shrines']}
      item_ids = {x['id'] for x in item_data}
      invalid_refs = []
      for q in quest_data:
          if q.get('giver') not in npc_ids: invalid_refs.append({'quest': q.get('id'), 'giver': q.get('giver')})
          o = q.get('obj', {})
          if o.get('type') == 'kill' and o.get('spot') not in spot_ids: invalid_refs.append({'quest': q.get('id'), 'spot': o.get('spot')})
          if o.get('type') == 'shrine' and o.get('shrine') not in shrine_ids: invalid_refs.append({'quest': q.get('id'), 'shrine': o.get('shrine')})
          if o.get('type') == 'have' and o.get('item') not in item_ids: invalid_refs.append({'quest': q.get('id'), 'item': o.get('item')})
          if o.get('type') not in ('kill','shrine','have','inscriptions','gate','seals','altar'): invalid_refs.append({'quest': q.get('id'), 'type': o.get('type')})
      rec('Phase 0.59: Alle Quest-Geber-, Gegner-, Schrein- und Gegenstandsreferenzen sind gueltig',
          not invalid_refs, json.dumps(invalid_refs, ensure_ascii=False))
      # Karte und Skilltree: Quelltextpruefung der neuen Darstellung.
      ui_src = open('js/ui.js', encoding='utf-8').read()
      menu_src = open('js/menus.js', encoding='utf-8').read()
      css_src = open('css/main.css', encoding='utf-8').read()
      emoji = [ch for ch in menu_src if 0x1F000 <= ord(ch) <= 0x1FAFF or 0x2600 <= ord(ch) <= 0x26FF]
      rec('Karte: zeichnet die Weglinien der Welt statt einer eigenen Naeherung',
          'W.roads' in ui_src, 'W.roads in js/ui.js')
      rec('Skilltree: Symbole als SVG-Pfade statt Emoji',
          'GLYPH_PATHS' in menu_src and 'createElementNS' in menu_src and '.skill-glyph svg' in css_src and not emoji,
          'emoji=%r' % (emoji[:5],))

    if part(8):  # Teil 8 (ab 0.75.0): 3D-Welt, Klettern/Springen, Berg-Wachen und Rueckfall auf 2D/2,5D
      pg = start(b, errs)  # neue Seite, Standardstil Pixel
      # 1 Stilwechsel 3D: Three.js und Module kommen erst jetzt, eigener Canvas unter #game
      r = ev(pg, """async () => {
        SW.Visual.set('3d');
        try { await SW.View3D.ensure(); } catch (e) { return { err: String(e) }; }
        await new Promise(res => setTimeout(res, 1500));
        const cv = document.getElementById('webglworld'), cam = SW.World3D.camDebug && SW.World3D.camDebug();
        const jb = document.getElementById('world-jump'), cb = document.getElementById('world-climb');
        return { err: null, active: SW.World3D.active(), canvas: !!cv, disp: cv ? cv.style.display : null, cam: !!cam,
                 jump: jb ? getComputedStyle(jb).display : null, climb: cb ? getComputedStyle(cb).display : null };
      }""")
      rec('3D: Stilwechsel laedt Three.js, baut die Kamera und legt den Weltboden unter das HUD',
          r.get('err') is None and r['active'] and r['canvas'] and r['disp'] == 'block' and r['cam'], json.dumps(r))
      # 2 Hoehenmodell: Gebirgsbiome hoch, Wasser unter dem Grund
      r = ev(pg, """() => {
        const V = SW.World3D, W = SW.World;
        let max = -99, at = null;
        for (const reg of [20, 22, 16, 12, 23]) { const c = W.CEN[reg]; if (!c) continue;
          for (let rr = 0; rr <= 160; rr += 4) for (let k = 0; k < 8; k++) {
            const x = Math.floor(c[0] + Math.cos(k / 8 * 6.2832) * rr), y = Math.floor(c[1] + Math.sin(k / 8 * 6.2832) * rr);
            const h = V.heightAt(x, y); if (h > max) { max = h; at = [x, y, reg]; } } }
        let water = null;
        for (let i = 0; i < 20000 && water === null; i++) { const x = (i * 37) % W.WIDTH, y = (i * 91) % W.HEIGHT;
          if (W.t(x, y) === W.T.WATER) water = Math.round(V.heightAt(x + .5, y + .5) * 100) / 100; }
        return { max: Math.round(max * 10) / 10, at, water };
      }""")
      rec('3D: Gebirgsbiome bilden hohe Haenge, Wasser liegt unter dem Grund',
          r['max'] >= 25 and r['water'] is not None and r['water'] < 0, json.dumps(r))
      # 3 Sichtweite in Stufen und ganze Karte, Auswahl bleibt gespeichert
      r = ev(pg, """async () => {
        const V = SW.World3D, out = {};
        out.set6 = V.setDist(6); out.dist6 = V.dist(); out.store6 = localStorage.getItem('sw_3d_dist');
        out.bad = V.setDist(7);
        V.setDist('map'); out.map = V.dist();
        // Software-Rendering im Container braucht fuer 83 Rasterzeilen deutlich laenger als 20 s.
        for (let i = 0; i < 150 && !(V.mapDebug().built && V.mapDebug().visible); i++) await new Promise(res => setTimeout(res, 500));
        out.mapDebug = V.mapDebug();
        V.setDist(3); out.back = V.dist(); out.storeBack = localStorage.getItem('sw_3d_dist');
        return out;
      }""")
      rec('Sichtweite: Stufen 7x7 bis 17x17 und "Ganze Karte" schalten um und bleiben gespeichert',
          bool(r['set6']) and r['dist6'] == 6 and r['store6'] == '6' and r['bad'] is False and r['map'] == 'map'
          and r['mapDebug']['built'] and r['mapDebug']['visible'] and r['back'] == 3 and r['storeBack'] == '3',
          json.dumps(r))
      # 4 Kamera volle 360 Grad ohne Anschlag
      r = ev(pg, """() => {
        const V = SW.World3D, y0 = V.cameraYaw(), ys = [y0];
        for (let i = 0; i < 40; i++) { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'e' })); ys.push(V.cameraYaw()); }
        window.dispatchEvent(new KeyboardEvent('keyup', { key: 'e' }));
        const y1 = V.cameraYaw(), max = Math.max(...ys), min = Math.min(...ys);
        return { y0, y1, wrapped: y1 >= 0 && y1 < 6.2832, max, min, turned: Math.round((40 * .12) * 100) / 100 };
      }""")
      rec('Kamera: Q/E (und Ziehen) drehen die 3D-Kamera ueber 180 Grad ohne Anschlag',
          r['wrapped'] and r['max'] > 3.14 and r['min'] < 0.2, json.dumps(r))
      # 4b Kamera-Neigung: nach oben/unten kippen, begrenzt
      r = ev(pg, """() => {
        const V = SW.World3D, p0 = V.cameraPitch();
        const key = k => window.dispatchEvent(new KeyboardEvent('keydown', { key: k }));
        for (let i = 0; i < 6; i++) key('PageDown');
        const p1 = V.cameraPitch();
        for (let i = 0; i < 40; i++) key('PageUp');
        const p2 = V.cameraPitch();
        window.dispatchEvent(new KeyboardEvent('keyup', { key: 'PageUp' }));
        return { p0: Math.round(p0 * 100) / 100, p1: Math.round(p1 * 100) / 100, p2: Math.round(p2 * 100) / 100 };
      }""")
      rec('Kamera: Neigung laesst sich heben und senken und bleibt in den Grenzen',
          r['p1'] > r['p0'] + .3 and r['p2'] < r['p0'] - .3 and -.7 <= r['p2'] <= -.45, json.dumps(r))
      # 4c Ebenen gewellt (Taeler sichtbar), Baum blockt nur am Stamm
      r = ev(pg, """() => {
        const V = SW.World3D, W = SW.World, c = W.CEN[19], hs = [];
        for (let i = 0; i < 80; i++) {
          const x = c[0] + (i % 10) * 3, y = c[1] + Math.floor(i / 10) * 3;
          if (W.t(x, y) === W.T.GRASS) hs.push(V.heightAt(x + .5, y + .5));
        }
        const span = hs.length ? Math.max(...hs) - Math.min(...hs) : 0;
        let tree = null;
        for (let i = 0; i < 6000 && !tree; i++) {
          const x = (i * 37) % W.WIDTH, y = (i * 91) % W.HEIGHT;
          if (W.o(x, y) === W.O.TREE && W.t(x, y) === W.T.GRASS) tree = [x, y];
        }
        return { span: Math.round(span * 10) / 10, tree: !!tree,
                 core: tree ? W.solidAt(tree[0] + .5, tree[1] + .5) : null,
                 edge: tree ? W.solidAt(tree[0] + .97, tree[1] + .5) : null };
      }""")
      rec('3D: Ebenen sind gewellt (Taeler sichtbar) und Baeume blocken nur am Stamm',
          r['span'] > .3 and r['tree'] and r['core'] is True and r['edge'] is False, json.dumps(r))
      # 5 Klettern und Springen: Steilhang sperrt ohne Klettern, Klettern kostet Ausdauer
      r = ev(pg, """() => {
        const V = SW.World3D, W = SW.World, p = SW.Player, out = { found: false };
        for (const reg of [20, 22, 16, 12, 23]) {
          const c = W.CEN[reg]; if (!c || out.found) continue;
          for (let rr = 16; rr <= 160 && !out.found; rr += 4) for (let k = 0; k < 8 && !out.found; k++) {
            const x = Math.floor(c[0] + Math.cos(k / 8 * 6.2832) * rr), y = Math.floor(c[1] + Math.sin(k / 8 * 6.2832) * rr);
            if (W.solid(x, y) || W.solid(x + 1, y)) continue;
            const dh = V.heightAt(x + 1.7, y + .5) - V.heightAt(x + .5, y + .5);
            if (dh > .5) { out.found = true; out.x = x + .5; out.y = y + .5; out.dh = Math.round(dh * 100) / 100; }
          }
        }
        if (!out.found) return out;
        SW.paused = false; p.stamina = 100; p.jumpT = 0; p.x = out.x; p.y = out.y;
        SW.Input.climbHeld = false;
        const x0 = p.x;
        // 0.99.62: Klettern startet automatisch am Steilhang (ohne Taste/Knopf).
        p.update(.1, { x: 1, y: 0 });
        out.climbed = p.x > x0; out.climbing = p.climbing; out.cost = Math.round((100 - p.stamina) * 10) / 10;
        p.stamina = 0; p.x = x0;
        p.update(.1, { x: 1, y: 0 });
        out.blocked = Math.abs(p.x - x0) < 1e-6;
        SW.Input.climbHeld = false;
        p.x = x0; p.stamina = 100; p.jumpT = 0; p.jumpY = 0;
        out.jump = p.jump(); p.update(.05, { x: 0, y: 0 });
        out.jumpY = Math.round(p.jumpY * 100) / 100; out.after = Math.round(p.stamina * 10) / 10;
        p.stamina = 5; p.jumpT = 0; out.jumpLow = p.jump();
        p.stamina = 100; p.jumpT = 0; p.x = W.spawn.x; p.y = W.spawn.y;
        return out;
      }""")
      rec('3D: Steilhang klettert automatisch (kostet Ausdauer, ohne Ausdauer gesperrt); Springen 10 Ausdauer und hebt das Modell',
          r['found'] and r['blocked'] and r['climbed'] and r['climbing'] and 1 <= r['cost'] <= 6
          and r['jump'] and 0 < r['jumpY'] <= 2.4 and 90 <= r['after'] <= 91 and r['jumpLow'] is False, json.dumps(r))
      # 6 Berg-Wachen stehen auf hohem Fels, nicht im Flachland
      r = ev(pg, """() => {
        SW.Combat.ensureMountainGuards();
        const W = SW.World, V = SW.World3D;
        const g = SW.Combat.spots.filter(s => s.id.indexOf('mtn_') === 0);
        const bad = g.filter(s => W.t(Math.floor(s.x), Math.floor(s.y)) !== W.T.ROCK || V.heightAt(s.x, s.y) < 25);
        return { n: g.length, ids: g.map(s => s.id), types: g.map(s => s.type), bad: bad.map(s => s.id) };
      }""")
      rec('Berg-Wachen: je Gebirgsregion Gegner auf Fels ueber 25 Kacheln Hoehe',
          r['n'] >= 2 and not r['bad'], json.dumps(r))
      # 7 Rueckfall auf 2,5D: Pixel-Stil zeichnet die Welt, 3D-Boden aus, Kletterknopf weg
      r = ev(pg, """async () => {
        SW.Visual.set('pixel');
        await new Promise(res => setTimeout(res, 700));
        const cv = document.getElementById('webglworld'), c = document.getElementById('game'), g = c.getContext('2d');
        const d = g.getImageData(0, 0, Math.min(80, c.width), Math.min(80, c.height)).data, seen = new Set();
        for (let i = 0; i < d.length; i += 4) seen.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]);
        const jb = document.getElementById('world-jump'), cb = document.getElementById('world-climb');
        return { mode: SW.Visual.mode, active: SW.World3D.active(), disp: cv ? cv.style.display : null, colors: seen.size,
                 jump: jb ? getComputedStyle(jb).display : null, climb: cb ? getComputedStyle(cb).display : null };
      }""")
      # 0.88: Springen gibt es auch in 2D (genau ein Sprung), Klettern bleibt 3D-only.
      rec('2D: Pixel-Stil laesst den 3D-Boden aus, zeigt den Sprungknopf (Klettern weg) und zeichnet die Welt weiter',
          r['mode'] == 'pixel' and not r['active'] and r['disp'] == 'none' and r['colors'] >= 8
          and r['jump'] != 'none' and r['climb'] in (None, 'none'), json.dumps(r))
      # 8 2,5D (Lite) unveraendert: Berge bleiben ohne Klettern begehbar, Welt zeichnet
      r = ev(pg, """async () => {
        SW.Visual.set('lite');
        await new Promise(res => setTimeout(res, 700));
        const V = SW.World3D, W = SW.World, p = SW.Player, out = { mode: SW.Visual.mode, active: V.active() };
        const c = document.getElementById('game'), g = c.getContext('2d');
        const d = g.getImageData(0, 0, Math.min(80, c.width), Math.min(80, c.height)).data, seen = new Set();
        for (let i = 0; i < d.length; i += 4) seen.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]);
        out.colors = seen.size;
        let found = false;
        for (const reg of [20, 22, 16]) { const cen = W.CEN[reg]; if (!cen) continue;
          for (let rr = 16; rr <= 120 && !found; rr += 4) for (let k = 0; k < 8 && !found; k++) {
            const x = Math.floor(cen[0] + Math.cos(k / 8 * 6.2832) * rr), y = Math.floor(cen[1] + Math.sin(k / 8 * 6.2832) * rr);
            if (W.solid(x, y) || W.solid(x + 1, y)) continue;
            const dh = V.heightAt(x + 1.7, y + .5) - V.heightAt(x + .5, y + .5);
            if (dh > .5) { p.x = x + .5; p.y = y + .5; found = true; } } }
        const x0 = p.x; SW.Input.climbHeld = false; p.stamina = 100;
        p.update(.1, { x: 1, y: 0 });
        out.steep = found; out.moved = Math.abs(p.x - x0) > .02;
        p.x = W.spawn.x; p.y = W.spawn.y;
        return out;
      }""")
      rec('2,5D: Lite-Stil bleibt spielbar, steile Haenge brauchen dort kein Klettern',
          r['mode'] == 'lite' and not r['active'] and r['colors'] >= 8 and r['steep'] and r['moved'], json.dumps(r))
    if part(9):  # Teil 9 (ab 0.76.0): Wetter, Tuerme, Doppel-/Dreifachsprung, Fall ohne Stufen, Hoehe Z
      pg = start(b, errs)
      r = ev(pg, """async () => {
        SW.Visual.set('3d');
        try { await SW.View3D.ensure(); } catch (e) { return { err: String(e) }; }
        await new Promise(res => setTimeout(res, 1200));
        return { err: null };
      }""")
      rec('3D (0.76): Welt startet fuer die neuen Systeme', r.get('err') is None, json.dumps(r))
      # 1 Wetter: gueltige Art, Werte in Grenzen, Modifikatoren fuer Nebel/Licht
      r = ev(pg, """() => {
        const W = SW.Weather, kinds = W.KINDS || [], seen = [];
        let bad = 0;
        const T = SW.Time, h0 = T.h, d0 = T.day;
        for (let i = 0; i < 60; i++) {
          T.day = d0 + i; T.h = 12;
          W.update(.5);
          const k = W.kind(), it = W.intensity(), m = W.mod();
          if (kinds.indexOf(k) < 0 || !(it >= 0 && it <= 1)) bad++;
          if (!isFinite(m.fogMul) || !isFinite(m.lightMul) || m.fogMul <= 0 || m.lightMul <= 0) bad++;
          if (seen.indexOf(k) < 0) seen.push(k);
        }
        T.h = h0; T.day = d0;
        return { bad, seen, n: kinds.length, name: W.name() };
      }""")
      rec('Wetter: acht Arten, Tageswechsel wuerfelt, Nebel/Licht bleiben sinnvolle Faktoren',
          r['bad'] == 0 and r['n'] >= 8 and len(r['seen']) >= 3 and isinstance(r['name'], str), json.dumps(r))
      # 2 Tuerme: einer je Region, stehen auf Land, Namen vorhanden
      r = ev(pg, """async () => {
        const T = SW.Towers, W = SW.World;
        for (let i = 0; i < 200 && !T.ready; i++) { T.step(50); await new Promise(res => setTimeout(res, 20)); }
        const l = T.list || [];
        const bad = l.filter(t => t.x < 0 || t.y < 0 || t.x >= W.WIDTH || t.y >= W.HEIGHT || !t.name || W.t(Math.floor(t.x), Math.floor(t.y)) === W.T.WATER);
        let close = 0;
        for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) if (Math.hypot(l[i].x - l[j].x, l[i].y - l[j].y) < 4) close++;
        return { ready: T.ready, n: l.length, bad: bad.length, close, names: l.slice(0, 3).map(t => t.name), pins: T.mapPins().length };
      }""")
      rec('Tuerme: je Region ein Wachturm auf Land, keine Ueberlappung, mit Namen und Kartenmarken',
          r['ready'] and r['n'] >= 20 and r['bad'] == 0 and r['close'] == 0 and r['pins'] == r['n'] and all(r['names']), json.dumps(r))
      # 3 Doppel-/Dreifachsprung: drei Spruenge, der vierte nicht, steigende Kosten, Effekt gesetzt
      r = ev(pg, """() => {
        const p = SW.Player; SW.paused = false;
        p.stamina = 100; p.jumps = 0; p.hopY = 0; p.hopV = 0; p.jumpT = 0; p.vz = 0;
        const out = { ok: [], cost: [], fx: [] };
        for (let i = 0; i < 4; i++) {
          const s = p.stamina, r = p.jump();
          out.ok.push(!!r); out.cost.push(Math.round((s - p.stamina) * 10) / 10); out.fx.push(p.jumpFx || 0);
          p.jumpT = .4;               // in der Luft bleiben, damit die Spruenge zaehlen
        }
        out.maxJumps = p.maxJumps;
        out.y1 = Math.round(p.hopY * 100) / 100;
        p.hopY = 0; p.hopV = 0; p.jumps = 0; p.jumpT = 0; p.stamina = 100;
        return out;
      }""")
      rec('Spruenge: Doppel- und Dreifachsprung erlaubt, vierter nicht, Kosten steigen, Effekt je Sprung',
          r['ok'] == [True, True, True, False] and r['maxJumps'] == 3 and r['cost'][0] == 10
          and r['cost'][1] > r['cost'][0] and r['cost'][2] > r['cost'][1] and min(r['cost'][:3]) > 0 and r['fx'][1] > 0, json.dumps(r))
      # 4 Fall: Hoehe sinkt stetig mit Schwerkraft statt in Kachelstufen zu springen
      r = ev(pg, """() => {
        const V = SW.World3D, W = SW.World, p = SW.Player, c = W.CEN[20] || W.CEN[12];
        let spot = null;
        for (let rr = 8; rr <= 120 && !spot; rr += 3) for (let k = 0; k < 12 && !spot; k++) {
          const x = Math.floor(c[0] + Math.cos(k / 12 * 6.2832) * rr), y = Math.floor(c[1] + Math.sin(k / 12 * 6.2832) * rr);
          if (!W.solid(x, y) && V.heightAt(x, y) > 30) spot = [x + .5, y + .5];
        }
        if (!spot) return { found: false };
        p.x = spot[0]; p.y = spot[1]; p.stamina = 100;
        const g = V.heightAt(p.x, p.y);
        p.z = g + 8; p.vz = 0;
        const zs = [];
        for (let i = 0; i < 6; i++) { p.update(.05, { x: 0, y: 0 }); zs.push(Math.round(p.z * 100) / 100); }
        const falling = p.vz < 0 || p.z < g + 8;
        const monotone = zs.every((z, i) => i === 0 || z <= zs[i - 1]);
        for (let i = 0; i < 80 && p.z > g + .01; i++) p.update(.05, { x: 0, y: 0 });
        const landed = Math.abs(p.z - g) < .05 && p.vz === 0;
        return { found: true, g: Math.round(g * 100) / 100, zs, falling, monotone, landed, step: Math.round((zs[0] - zs[1]) * 100) / 100 };
      }""")
      rec('Fall: Hoehe sinkt stetig mit Schwerkraft (keine Kachelstufen) und landet auf dem Boden',
          r['found'] and r['falling'] and r['monotone'] and r['landed'] and r['zs'][0] < r['g'] + 8, json.dumps(r))
      # 5 Hoehe Z in der Anzeige zwischen X und Y
      r = ev(pg, """async () => {
        SW.UI.update(.05); await new Promise(res => setTimeout(res, 120));
        const el = document.getElementById('pos'), t = el ? el.textContent : '';
        return { text: t, m: /^X -?\\d+ · Z -?\\d+ · Y -?\\d+$/.test(t) };
      }""")
      rec('HUD: Hoehenkoordinate Z steht zwischen X und Y', bool(r['m']), json.dumps(r))
      # 6 Menue im dunklen Schriftrollen-Stil
      r = ev(pg, """() => {
        const tabs = document.getElementById('menu-tabs'), panel = document.getElementById('menu-panel');
        const a = getComputedStyle(tabs), b = getComputedStyle(panel);
        return { tabs: a.backgroundImage, panel: b.backgroundImage, serif: a.fontFamily };
      }""")
      rec('Menue: dunkler Schriftrollen-Stil (Farbverlauf, Goldkante, Serifenschrift)',
          'gradient' in r['tabs'] and 'gradient' in r['panel'] and 'Georgia' in r['serif'], json.dumps(r))
      # 7 Jahreszeiten: vier Jahreszeiten im Wechsel, eigene Wetterneigung und Farbtint
      r = ev(pg, """() => {
        const S = SW.Seasons, T = SW.Time, d0 = T.day, keys = [], tints = [];
        for (let i = 0; i < 4; i++) {
          T.day = d0 + i * S.DAYS; S.update();
          keys.push(S.key()); tints.push(S.tint().map(v => Math.round(v * 100) / 100));
        }
        T.day = d0; S.update();
        const wi = S.odds('winter'), su = S.odds('summer'), au = S.odds('autumn'), sp = S.odds('spring');
        const k = SW.Weather.KINDS;
        return { keys, tints, name: S.name(), snow: [wi[k.indexOf('snow')], su[k.indexOf('snow')]],
                 rain: [au[k.indexOf('rain')], su[k.indexOf('rain')]], petals: [sp[k.indexOf('petals')], su[k.indexOf('petals')]] };
      }""")
      rec('Jahreszeiten: Fruehling/Sommer/Herbst/Winter im Wechsel, Winter bringt Schnee, Fruehling Blueten, Farbtint gueltig',
          r['keys'] == ['spring', 'summer', 'autumn', 'winter'] and r['snow'][0] > r['snow'][1] and r['rain'][0] > r['rain'][1]
          and r['petals'][0] > r['petals'][1] and isinstance(r['name'], str)
          and all(len(t) == 3 and all(0.6 <= v <= 1.4 for v in t) for t in r['tints']), json.dumps(r))
      # 8 Jahreszeit im HUD: eigene Zeile unter den Koordinaten, Baumarten wechseln die Farbe
      r = ev(pg, """async () => {
        const S = SW.Seasons, T = SW.Time, d0 = T.day, hud = document.getElementById('season');
        // Fuer die Dach-Schneehauben muss der Spieler bei Gebaeuden stehen (Dorf), nicht am Berg.
        const P0 = SW.Player, ox = P0 ? P0.x : 0, oy = P0 ? P0.y : 0;
        if (P0 && SW.World && SW.World.spawn) { P0.x = SW.World.spawn.x; P0.y = SW.World.spawn.y; }
        const wait = ms => new Promise(r => setTimeout(r, ms));
        const col = k => (SW.World3D && typeof SW.World3D.propColor === 'function') ? SW.World3D.propColor(k) : null;
        const cnt = k => (SW.World3D && typeof SW.World3D.propCount === 'function') ? SW.World3D.propCount(k) : -1;
        T.day = 0; S.update(); SW.UI.update && SW.UI.update(0); await wait(2600);
        const a = hud ? hud.textContent : null, sp = [cnt('blossom'), cnt('snowcap'), cnt('petal'), cnt('snowpatch')];
        T.day = S.DAYS * 2; S.update(); SW.UI.update && SW.UI.update(0); await wait(2600);
        const b = hud ? hud.textContent : null, c3 = [col('broad'), col('pine')];
        T.day = S.DAYS * 3; S.update(); SW.UI.update && SW.UI.update(0); await wait(2600);
        const d = hud ? hud.textContent : null, c4 = [col('broad'), col('pine')], wi = [cnt('blossom'), cnt('snowcap'), cnt('petal'), cnt('snowpatch')];
        const pp = SW.Player || { x: 0, y: 0 };
        const near = (SW.World && SW.World.S ? SW.World.S : []).filter(S2 => Math.abs(S2.x - pp.x) < 45 && Math.abs(S2.y - pp.y) < 45).length;
        if (P0) { P0.x = ox; P0.y = oy; }
        T.day = d0; S.update(); SW.UI.update && SW.UI.update(0);
        return { a, b, d, c3, c4, sp, wi, near, styled: hud ? getComputedStyle(hud).position : null };
      }""")
      rec('Jahreszeit im HUD sichtbar (eigene Zeile), Baumarten faerben sich im Herbst/Winter um',
          isinstance(r['a'], str) and r['a'] != r['b'] and r['b'] != r['d'] and r['styled'] == 'fixed'
          and (r['c3'][0] is None or (r['c3'][0] != r['c4'][0] and r['c3'][1] != r['c4'][1])), json.dumps(r))
      rec('Jahreszeit-Deko: Blueten an den Baeumen nur im Fruehling, Schneehauben auf Daechern nur im Winter',
          (r['sp'][0] is None or r['sp'][0] < 0) or (r['sp'][0] > 0 and r['sp'][1] == 0 and r['sp'][2] > 0 and r['sp'][3] == 0 and r['wi'][0] == 0 and r['wi'][2] == 0 and r['wi'][3] > 0 and (r['near'] == 0 or r['wi'][1] > 0)), json.dumps({'sp': r['sp'], 'wi': r['wi'], 'near': r['near']}))
      # 9 Pagode (0.89): innen begehbar - Rampe bis zur Plattform, Tuer offen, Wand fest
      r = ev(pg, """() => {
        const T = SW.Towers, V = SW.World3D, t = T.list[0];
        if (!t) return { err: 'kein Turm' };
        const s = (t.h || 28) / 22.3, R = SW.Towers.radiusOf(t), rin = R - .6 * s;
        const S = Math.sin(t.yaw || 0), C = Math.cos(t.yaw || 0);
        const W2 = (lx, lz) => ({ x: t.x + lx * C + lz * S, z: t.y - lx * S + lz * C });
        const p = SW.Player, start = W2(0, rin * .95);
        p.x = start.x; p.y = start.z; p.z = V.heightAt(p.x, p.y);
        let maxZ = -99;
        // Quadratische Pagode: jede Etage ist kleiner, der Lauf endet an ihrer Bodenkante.
        for (let k = 0; k < (t.stories || 5); k++) { const dir = k % 2 === 0 ? -1 : 1;
          const rk = R - k * .22 * s, rinK = rk - .6 * s;
          for (let i = 0; i <= 16; i++) { const u = i / 16, zz = (u * 2 * rinK - rinK) / dir;
            const q = W2(0, zz); p.x = q.x; p.y = q.z; p.snapGround(); if (p.z > maxZ) maxZ = p.z; } }
        const wall = W2(R * .98, 0);
        p.x = SW.World.spawn.x; p.y = SW.World.spawn.y; p.z = V.heightAt(p.x, p.y);
        return { style: t.style, stories: t.stories, base: t.base, plat: t.base + (.9 + (t.stories || 5) * 3.6) * s,
                 maxZ, wall: T.wallHit(wall.x, wall.z, t.base + 1.4),
                 door: !T.wallHit(start.x, start.z, t.base + 1.4), ground: T.groundAt(t.x, t.y) };
      }""")
      rec('Pagode (0.89): Rampe fuehrt bis zur Plattform, Tuer offen, Aussenwand fest, mehrere Etagen',
          not r.get('err') and r['maxZ'] > r['base'] + 8 and abs(r['maxZ'] - r['plat']) < 1.5
          and r['wall'] and r['door'] and r['stories'] >= 3 and r['ground'] is not None, json.dumps(r))
      # 10 Baeume gross, Spieler klein (0.89)
      r = ev(pg, """() => {
        const M = SW.Models, b = new (window.THREE.Box3)().setFromObject(M.figure('player'));
        const ph = b.max.y - b.min.y;
        const trees = ['pine', 'broad', 'sakura', 'birch', 'maple', 'bamboo'].map(k => [k, M.propHeight ? M.propHeight(k, 0) : 0]);
        return { player: Math.round(ph * 100) / 100, trees, min: Math.min(...trees.map(t => t[1])) };
      }""")
      # 0.98: Skalen-Tabelle SW.SCALE - jeder Baum 5,5 bis 9 Charakterhoehen hoch
      rec('Baeume (0.98): alle Baumarten 5,5- bis 9-mal so hoch wie der Spieler (SW.SCALE)',
          .9 < r['player'] < 1.3 and r['min'] >= 5.5 * r['player'] and max(t[1] for t in r['trees']) <= 9.5 * r['player'], json.dumps(r))
      # 11 Hohe Berge, exakter Boden, Karst-Saeulen (0.89)
      r = ev(pg, """() => {
        const V = SW.World3D, W = SW.World, p = SW.Player;
        let peak = -99;
        for (let y = 20; y < W.HEIGHT - 20; y += 24) for (let x = 20; x < W.WIDTH - 20; x += 24) peak = Math.max(peak, V.heightAt(x, y));
        const k = V.heightAt(W.spawn.x, W.spawn.y);
        p.z = k - 3; p.snapGround();
        const a = V.heightAt(31.9999, 40), b2 = V.heightAt(32.0001, 40);
        return { peak, snap: Math.round(p.z * 100) / 100, k: Math.round(k * 100) / 100, seam: Math.abs(a - b2), pillar: V.propCount('pillar') };
      }""")
      rec('Berge/Boden (0.89): Gipfel ueber 180, Fuesse nie unter der Flaeche, keine Naht an der Chunkkante',
          r['peak'] > 180 and abs(r['snap'] - r['k']) < .01 and r['seam'] < .05, json.dumps(r))
      # 12 HUD in einer Spalte am linken Rand unter der Minimap (0.99.60: Himmelsrichtungen
      # am Rand der Minimap, kein separates Richtungsquadrat mehr)
      r = ev(pg, """() => {
        const g = id => { const e = document.getElementById(id); if (!e) return null; const s = getComputedStyle(e), b = e.getBoundingClientRect();
          return { width: Math.round(b.width), left: Math.round(b.left), top: Math.round(b.top), bottom: Math.round(b.bottom), pos: s.position }; };
        return { pos: g('pos'), season: g('season'), compass: g('compass'), mini: g('mini') };
      }""")
      rec('HUD (0.99.60): Koordinaten und Jahreszeit stehen unter der Minimap, kein separates Kompassquadrat',
          bool(r['pos'] and r['season'] and r['mini']) and r['compass'] is None
          and all(r[k]['pos'] == 'fixed' for k in ('pos', 'season'))
          and all(abs(r[k]['left'] - r['mini']['left']) <= 3 for k in ('pos', 'season'))
          and r['pos']['top'] > r['mini']['bottom'] - 4
          and r['season']['top'] > r['pos']['top'], json.dumps(r))
      # 13 Wasser/Schaum/Wolken und Draw-Budget (0.89)
      r = ev(pg, """() => { const V = SW.World3D, d = V.sceneDebug(), ri = V.renderInfo ? V.renderInfo() : null;
        return { water: d.water, clouds: d.clouds, cloudsN: d.cloudsN, draw: ri ? ri.draw : -1, tri: ri ? ri.tri : -1 }; }""")
      # 0.99.13: "Ganze Karte" laedt fuer die 100-Kachel-Baseplate rund 150 Chunks.
      # Das Budget steigt deshalb von 160 auf 200 Draw-Calls; Dreiecke bleiben unter 600k.
      rec('Optik (0.89): Wasser mit Wellen/Schaum, Wolken-Instanz, Draw-Calls unter 200 (100-Kachel-Ring) und Dreiecke unter 600k',
          r['water'] and r['clouds'] and r['cloudsN'] >= 10 and 0 < r['draw'] <= 200 and 0 < r['tri'] <= 600000, json.dumps(r))
      # 14 Zeitalter-Deko (0.91): Reisfelder, Sekisho/Teehaus, Schrein-Deko
      r = ev(pg, """() => {
        const V = SW.World3D, M = SW.Models, W = SW.World;
        const H = k => Math.round((M.propHeight ? M.propHeight(k, 0) : 0) * 100) / 100;
        let fields = 0;
        for (let y = 6; y < W.HEIGHT - 12; y += 6) for (let x = 6; x < W.WIDTH - 12; x += 6) if (V.paddyAt(x, y)) fields++;
        return { fields, paddy: H('paddy'), canal: H('canal'), sekisho: H('sekisho'), teahouse: H('teahouse'),
                 komainu: H('komainu'), jizo: H('jizo'), chozuya: H('chozuya'),
                 matsuri: H('matsuri'), onsen: H('onsen'), palisade: H('palisade'),
                 counts: ['komainu', 'chozuya', 'jizo', 'matsuri', 'onsen', 'palisade'].map(k => V.propCount(k)) };
      }""")
      rec('Zeitalter-Deko (0.91/0.92): Reisfelder (6x6) ueber die Karte, Schreine/Wege/Dorf mit Deko gebaut',
          r['fields'] >= 8 and .1 < r['paddy'] < .6 and r['canal'] < .5 and r['sekisho'] > 3 and r['teahouse'] > 2
          and r['komainu'] > 1.4 and .7 < r['jizo'] < 1.4 and r['chozuya'] > 1.4
          and r['matsuri'] > 3 and r['onsen'] > .3 and r['palisade'] > 1.5, json.dumps(r))
    if part(10):  # Teil 10 (ab 0.95.0, 0.96.0): Partikel, Jolt-Truemmer, Schatten, Wind, 2D-Partikel, Tag und Groessen
      pg = start(b, errs)
      # 1 Vorrat und Truemmer sind bereit, Schatten sind an
      r = ev(pg, """async () => {
        SW.Visual.set('3d');
        try { await SW.View3D.ensure(); } catch (e) { return { err: String(e) }; }
        for (let i = 0; i < 160; i++) { const ri = SW.World3D.renderInfo && SW.World3D.renderInfo(); if (ri && ri.draw > 0) break; await new Promise(res => setTimeout(res, 250)); }
        // Partikel stehen im ersten Bild; Jolt (Truemmer) laedt sein WASM im Hintergrund und
        // braucht im Software-Rendering ein paar Sekunden. Darum warten statt raten.
        for (let i = 0; i < 80; i++) {
          const f = SW.World3D.fxInfo();
          if (f.particles.ready && f.debris.ready) break;
          if (SW.Phys3D && SW.Phys3D.wake) SW.Phys3D.wake();
          await new Promise(res => setTimeout(res, 250));
        }
        return { err: null, fx: SW.World3D.fxInfo(), render: SW.World3D.renderInfo() };
      }""")
      rec('Effekte (0.95): Partikelvorrat und Jolt-Truemmer sind im 3D-Bild bereit, Schatten sind eingeschaltet',
          r.get('err') is None and r['fx']['particles']['ready'] and r['fx']['particles']['cap'] >= 2000
          and r['fx']['debris']['ready'] and r['fx']['shadows'] and r['render']['draw'] > 0, json.dumps(r))
      # 2 Partikel und Truemmer werden erzeugt (und gezeichnet)
      r = ev(pg, """async () => {
        const V = SW.World3D, p = SW.Player, h = V.heightAt(p.x, p.y);
        const n = SW.Particles3D.emit('dust', p.x, h + .1, p.y, { n: 30 });
        SW.Particles3D.emit('spark', p.x, h + 1, p.y, { n: 10 });
        await new Promise(res => setTimeout(res, 250));
        const a = SW.Particles3D.debug();
        const d = SW.Phys3D.debris(p.x + .6, h + 1.2, p.y, 4, { size: .12, life: 4 });
        await new Promise(res => setTimeout(res, 250));
        const dd = SW.Phys3D.debrisDebug();
        const ri = V.renderInfo();
        return { n, d, a, dd, draw: ri.draw, tri: ri.tri };
      }""")
      # 0.99.13: "Ganze Karte" laedt fuer die 100-Kachel-Baseplate rund 150 Chunks.
      # Das Draw-Budget steigt deshalb von 180 auf 250; Dreiecke bleiben unter 600k.
      rec('Effekte (0.95): Staub, Funken und Truemmer entstehen wirklich (zwei Partikel-Draw-Calls, ein Truemmer-Mesh; Draw-Calls unter 250)',
          r['n'] >= 20 and r['a']['alive'] >= 30 and r['a']['add'] >= 8 and r['d'] >= 3
          and r['dd']['alive'] >= 3 and r['dd']['mesh'] and 0 < r['draw'] <= 250 and 0 < r['tri'] <= 600000, json.dumps(r))
      # 3 Wind in den Pflanzen und eigene Farbe je Instanz (kein Klonwald)
      r = ev(pg, """() => {
        let sway = 0, tint = 0, meshes = 0;
        SW.World3D.scene().traverse(o => { if (!o.isInstancedMesh) return; meshes++;
          const m = o.material; if (m && typeof m.customProgramCacheKey === 'function' && String(m.customProgramCacheKey()).indexOf('sway') === 0) sway++;
          if (o.instanceColor) tint++; });
        return { sway, tint, meshes, wind: SW.World3D.fxInfo().wind };
      }""")
      rec('Optik (0.95): Pflanzen tragen Wind im Vertex-Shader und eigene Farben je Instanz',
          r['sway'] >= 3 and r['tint'] >= 3 and r['wind'] > 0, json.dumps(r))
      # 3b 0.97: Mittag wie vorher, die Nachtwerte sind am Tag aus
      r = ev(pg, """async () => {
        // Ladebildschirm pauseiert die Engine (bis 4,5 s); vor der Zeitpruefung warten,
        // sonst bleibt der Himmel auf dem Startwert 8 Uhr stehen.
        for (let i = 0; i < 100 && (SW.Loader.isOn() || SW.paused); i++) await new Promise(res => setTimeout(res, 100));
        SW.Time.h = 12;
        // Software-Rendering braucht bis zum naechsten Bild ggf. ueber 1,2 s: auf den
        // tatsaechlichen Himmelswert warten, statt eine feste Wartezeit anzunehmen.
        for (let i = 0; i < 80; i++) { await new Promise(res => setTimeout(res, 100)); const x = SW.World3D.fxInfo(); if (x.light && x.light.sun >= 1.1 && x.night <= .05) break; }
        const f = SW.World3D.fxInfo();
        return { sun: f.light && f.light.sun, hemi: f.light && f.light.hemi, exp: f.light && f.light.exposure,
                 night: f.night, moon: f.moon, stars: !!SW.World3D.scene().children.length };
      }""")
      rec('Tag (0.97): Mittag bleibt normal hell, keine Nachtwerte am Tag',
          r['sun'] is not None and 1.1 <= r['sun'] <= 1.25 and 1 <= r['hemi'] <= 1.15 and r['exp'] <= 1.1
          and r['night'] <= .05 and (r['moon'] is None or r['moon'] <= .1), json.dumps(r))
      # 3c 0.96: Gebaeude, Baeume und Tuerme sind groesser, bleiben aber im sinnvollen Bereich
      r = ev(pg, """async () => {
        if (SW.Towers && SW.Towers.ensure) SW.Towers.ensure();
        const f = SW.World3D.fxInfo();
        return { house: f.size.house, tree: f.size.tree, tower: f.size.tower, towers: SW.Towers.list.length };
      }""")
      # 0.99.0: Haeuser sind deutlich groesser (Punkt 8 der Weltueberarbeitung). Die Hoehe
      # kommt aus der Modellbibliothek (SW.Models.buildingHeight), nicht mehr aus 3,8.
      rec('Groessen (0.99): grosses Haus 5,0-8,0 / Kiefer 9 Einheiten, Turm 27-45',
          r['house'] >= 5.0 and r['house'] <= 8.0 and abs(r['tree'] - 9.0) < .05 and 27 <= r['tower'] <= 45 and r['towers'] >= 20, json.dumps(r))
      # 4 Nacht: dunkel und Mond sichtbar
      r = ev(pg, """async () => {
        for (let i = 0; i < 100 && (SW.Loader.isOn() || SW.paused); i++) await new Promise(res => setTimeout(res, 100));
        SW.Time.h = 22;
        for (let i = 0; i < 80; i++) { await new Promise(res => setTimeout(res, 100)); const x = SW.World3D.fxInfo(); if (x.night > .6 && x.moon > .4) break; }
        const f = SW.World3D.fxInfo(); return { night: f.night, moon: f.moon, sun: f.light.sun, hemi: f.light.hemi };
      }""")
      rec('Nacht (0.97): heller als vorher (Mondlicht auf der Karte), Mond erscheint',
          r['night'] > .6 and r['moon'] is not None and r['moon'] > .4
          and r['sun'] >= 1.1 and r['hemi'] >= 1.7, json.dumps(r))
      # 5 Sprung 2D (0.98): genau ein Sprung, rund eine Kachel. 3D bleibt bei drei Spruengen.
      r = ev(pg, """async () => {
        const p = SW.Player, three = p.jumpValues();
        SW.Visual.set('pixel');
        const two = p.jumpValues(), tile = SW.Render.tile;
        SW.Visual.set('3d');
        await new Promise(s => setTimeout(s, 300));
        return { three: three, two: two, tile: tile };
      }""")
      rec('Sprung (0.98): 3D drei Spruenge 10,2 wie vorher, 2D ein Sprung rund eine Kachel (40 px)',
          r['three']['max'] == 3 and abs(r['three']['hopV'] - 10.2) < 1e-6 and abs(r['three']['height'] - 10.2 ** 2 / 44) < .01
          and r['two']['max'] == 1 and abs(r['two']['hopV'] - 6.6) < 1e-6 and .85 <= r['two']['height'] <= 1.15
          and 30 <= r['tile'] <= 50, json.dumps(r))
      # 5 Rueckfall 2D: eigene Partikelschicht an, im 3D-Stil wieder aus
      r = ev(pg, """async () => {
        SW.Visual.set('pixel'); await new Promise(res => setTimeout(res, 900));
        const p2 = SW.Particles2D, cv = document.getElementById('p2d');
        const e = p2 ? p2.emit('dust', 60, 60, { n: 6 }) : -1;
        await new Promise(res => setTimeout(res, 150));
        const a = p2 ? p2.debug() : null, shown = cv ? cv.style.display : null;
        SW.Visual.set('3d'); await new Promise(res => setTimeout(res, 900));
        return { e, a, shown, after: cv ? cv.style.display : null, three: SW.Visual.isThree() };
      }""")
      rec('2D (0.95): Pixel-Stil hat eine eigene Partikelschicht, im 3D-Stil ist sie wieder aus',
          r['e'] >= 4 and r['a'] and r['a']['alive'] >= 4 and r['shown'] == 'block' and r['after'] == 'none' and r['three'], json.dumps(r))
    rec('Keine JS-Fehler waehrend aller Tests', not errs, str(errs[:3]))
    b.close()
finally:
    srv.kill()
bad = [n for n, ok, m in R if not ok]
print('\nERGEBNIS: %d bestanden, %d fehlgeschlagen' % (len(R) - len(bad), len(bad))); sys.exit(1 if bad else 0)