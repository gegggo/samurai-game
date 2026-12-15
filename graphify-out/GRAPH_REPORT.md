# Graph Report - Samurai Wanderer

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 2224 nodes · 4654 edges · 160 communities (76 shown, 84 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 152 edges (avg confidence: 0.74)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from the working tree snapshot. Refresh with `bash tools/graphify_update.sh`.
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Community 0
- Community 1
- Community 2
- Community 3
- Community 4
- Community 5
- Community 6
- Community 7
- Community 8
- Community 9
- Community 10
- Community 11
- Community 12
- Community 13
- Community 14
- Community 15
- Community 16
- Community 17
- Community 18
- Community 19
- Community 20
- Community 21
- Community 22
- Community 23
- Community 24
- Community 25
- Community 26
- Community 27
- Community 28
- Community 29
- Community 30
- Community 31
- Community 32
- Community 33
- Community 34
- Community 35
- Community 36
- Community 37
- Community 38
- Community 39
- Community 40
- Community 41
- Community 42
- Community 43
- Community 44
- Community 45
- Community 46
- Community 47
- Community 48
- Community 49
- Community 50
- Community 51
- Community 52
- Community 53
- Community 54
- Community 55
- Community 56
- Community 57
- Community 58
- Community 59
- Community 60
- Community 61
- Community 62
- Community 63
- Community 64
- Community 65
- Community 66
- Community 67
- Community 68
- Community 69
- Community 70
- Community 71
- Community 72
- Community 73
- Community 74
- Community 75
- Community 76
- Community 77
- Community 78
- Community 79
- Community 80
- Community 81
- Community 82
- Community 83
- Community 84
- Community 85
- Community 86
- Community 88
- Community 89
- Community 90
- Community 91
- Community 92
- Community 93
- Community 95
- Community 100
- Community 101
- Community 102
- Community 107
- Community 108
- Community 109
- Community 110
- Community 116
- Community 117

## God Nodes (most connected - your core abstractions)
1. `part()` - 63 edges
2. `merge()` - 51 edges
3. `emit()` - 51 edges
4. `box()` - 47 edges
5. `invalidate()` - 35 edges
6. `push()` - 35 edges
7. `cyl()` - 34 edges
8. `buildProp()` - 33 edges
9. `bindObjectPanel()` - 31 edges
10. `select()` - 30 edges

## Surprising Connections (you probably didn't know these)
- `setup()` --indirect_call--> `glow()`  [INFERRED]
  3d/js/world3d.js → js/trials.js
- `build()` --indirect_call--> `texture()`  [INFERRED]
  3d/js/particles3d.js → js/audio.js
- `arena()` --indirect_call--> `weapon()`  [INFERRED]
  3d/js/scene.js → js/arena3d.js
- `sync()` --indirect_call--> `roll()`  [INFERRED]
  3d/js/scene.js → js/weather.js
- `cancelDrag()` --calls--> `emit()`  [EXTRACTED]
  editor/js/tools/transform.js → editor/js/core/scene-state.js

## Import Cycles
- None detected.

## Communities (160 total, 84 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.06
Nodes (80): addDecor(), ampAt(), ampFast(), animateBody(), animateCombat(), animatePlayerRig(), applyDist(), applyPropSeason() (+72 more)

### Community 1 - "Community 1"
Cohesion: 0.06
Nodes (3): name, main(), shoot()

### Community 2 - "Community 2"
Cohesion: 0.13
Nodes (73): box(), buildHouse(), buildProp(), buildShrine(), cnDoor(), cnLanternSmall(), cnRailing(), cnRoof() (+65 more)

### Community 3 - "Community 3"
Cohesion: 0.03
Nodes (67): AnimationClip, Bone, Box3, BufferAttribute, BufferGeometry, ClampToEdgeWrapping, Color, ColorManagement (+59 more)

### Community 4 - "Community 4"
Cohesion: 0.07
Nodes (64): atmosphere(), bamboo(), boulder(), building(), cage(), caveRoom(), chest(), drawActorSprite() (+56 more)

### Community 5 - "Community 5"
Cohesion: 0.07
Nodes (56): body(), act(), btn(), busy(), combatBusy(), dist(), ensure(), exitRun() (+48 more)

### Community 6 - "Community 6"
Cohesion: 0.09
Nodes (58): afterPuzzle(), attack(), blockAt(), bossDefeated(), buildLayout(), add(), sideOf(), buildProps() (+50 more)

### Community 7 - "Community 7"
Cohesion: 0.08
Nodes (56): add(), addBossHalls(), addFixedStructure(), addLandmarks(), addProjectStructure(), biome(), blendRegion(), bossHallDef() (+48 more)

### Community 8 - "Community 8"
Cohesion: 0.14
Nodes (47): disposeMaterial(), disposeObject(), seen, push(), addObject(), allObjects(), centerSelection(), duplicateSelection() (+39 more)

### Community 9 - "Community 9"
Cohesion: 0.07
Nodes (38): animateBoss(), animateWeapon(), applyPalette(), arena(), bossSpot(), build(), frame(), makeBoss() (+30 more)

### Community 10 - "Community 10"
Cohesion: 0.11
Nodes (39): hasAnimation(), countObject(), primary(), stats(), applyTextureFile(), materialColor(), materialEntries(), texturePreview() (+31 more)

### Community 11 - "Community 11"
Cohesion: 0.13
Nodes (39): clearAnimation(), previewState(), pruneAnimation(), clear(), fire(), onHistory(), redo(), redoStack (+31 more)

### Community 12 - "Community 12"
Cohesion: 0.13
Nodes (33): block(), build(), buildPanel(), dataSites(), doorFrame(), draw2d(), fort(), gableRoof() (+25 more)

### Community 13 - "Community 13"
Cohesion: 0.15
Nodes (38): setFaceHandler(), buildFromPolygons(), clearFaceSelection(), clipPolygon(), copyMeshMeta(), countLooseParts(), detachSelectedFaces(), extractTriangles() (+30 more)

### Community 14 - "Community 14"
Cohesion: 0.09
Nodes (28): build(), bedFor(), hourNow(), isNight(), playEvent(), refresh(), regionAt(), state() (+20 more)

### Community 15 - "Community 15"
Cohesion: 0.06
Nodes (35): c3, camp, ctx, d0, d1, e, e2, es (+27 more)

### Community 16 - "Community 16"
Cohesion: 0.10
Nodes (31): belongsToSelection(), gestureData(), initTouch(), isDescendant(), lastTap, pointers, pointOf(), setPlacementHandler() (+23 more)

### Community 17 - "Community 17"
Cohesion: 0.06
Nodes (35): if, name, permissions, runs-on, steps, timeout-minutes, concurrency, cancel-in-progress (+27 more)

### Community 18 - "Community 18"
Cohesion: 0.10
Nodes (20): add_box(), build_glb(), Builder, clip_defs(), human_geo(), box(), loop_tracks(), main() (+12 more)

### Community 19 - "Community 19"
Cohesion: 0.09
Nodes (14): clean(), edge(), fit(), front(), lava_from(), mul(), overlay(), px() (+6 more)

### Community 20 - "Community 20"
Cohesion: 0.10
Nodes (23): base(), p, blocksPuzzle(), bombCount(), buildPuzzles(), comboPuzzle(), curPuzzle(), curRoom() (+15 more)

### Community 21 - "Community 21"
Cohesion: 0.06
Nodes (30): allowed, balance, chain, cmp, cost, ctx, dialogs, fs (+22 more)

### Community 22 - "Community 22"
Cohesion: 0.08
Nodes (13): chunkInfo(), deviceInfo(), duration(), ensureBox(), P, loadInfo(), maybeAuto(), p95() (+5 more)

### Community 23 - "Community 23"
Cohesion: 0.18
Nodes (29): anvil(), assemble(), barrel(), beam(), bed(), BUILDERS, bx(), chair() (+21 more)

### Community 24 - "Community 24"
Cohesion: 0.07
Nodes (27): before, bosses, bRew, combat, cRew, D, D2, D3 (+19 more)

### Community 25 - "Community 25"
Cohesion: 0.15
Nodes (11): addFx(), clone(), combos(), equippedIds(), item(), P, phases(), progressionData() (+3 more)

### Community 26 - "Community 26"
Cohesion: 0.07
Nodes (22): a1, a2, bad, characters, cov, ctx, fs, kinds (+14 more)

### Community 27 - "Community 27"
Cohesion: 0.17
Nodes (24): cancelPlacement(), ghostMaterial(), MODULES, placement, startPlacement(), deleteAsset(), deleteProject(), getAsset() (+16 more)

### Community 28 - "Community 28"
Cohesion: 0.15
Nodes (22): act(), astar(), die(), dodge(), flt(), foeIdle(), foes(), foeUpdate() (+14 more)

### Community 29 - "Community 29"
Cohesion: 0.08
Nodes (10): jobs, ok, report, root, src, tmp, CDP, evalJs() (+2 more)

### Community 30 - "Community 30"
Cohesion: 0.15
Nodes (15): act(), ambush(), dodge(), fight(), flt(), foeIdle(), foeStrike(), free() (+7 more)

### Community 31 - "Community 31"
Cohesion: 0.20
Nodes (17): clampView(), content(), drawMap(), explore(), fitMenu(), mapEvents(), mapLater(), mapTap() (+9 more)

### Community 32 - "Community 32"
Cohesion: 0.15
Nodes (10): adv(), check(), main(), check_grid(), compact(), describe(), js(), main() (+2 more)

### Community 34 - "Community 34"
Cohesion: 0.10
Nodes (14): bosses, bossIds, combat, D, dungeons, eq(), errs, fs (+6 more)

### Community 35 - "Community 35"
Cohesion: 0.14
Nodes (8): main(), node(), pt(), load_layout(), main(), fix(), snap(), old_region()

### Community 36 - "Community 36"
Cohesion: 0.19
Nodes (17): boot(), fitH(), frames(), hide(), log(), p2dAt(), p2dEvents(), preload() (+9 more)

### Community 37 - "Community 37"
Cohesion: 0.21
Nodes (16): groundPoint(), snapAngle(), snapOn(), snapPointToGrid(), snapScaleValue(), snapValue(), snapVector(), beginDrag() (+8 more)

### Community 38 - "Community 38"
Cohesion: 0.16
Nodes (12): altar(), build(), challengeProfile(), claim(), glow(), grant(), lantern(), say() (+4 more)

### Community 40 - "Community 40"
Cohesion: 0.15
Nodes (16): BUNDLE, check(), CONFIG, fs, json(), LOADER, makeCtx(), ctx (+8 more)

### Community 41 - "Community 41"
Cohesion: 0.22
Nodes (14): boot(), click(), ev(), layout(), layout_ok(), new_game(), ok(), open_list() (+6 more)

### Community 42 - "Community 42"
Cohesion: 0.26
Nodes (14): clipInfo, hasSkinned(), initAnimPreview(), isLoop(), LOOPS, pauseClip(), playClip(), renderPanel() (+6 more)

### Community 43 - "Community 43"
Cohesion: 0.12
Nodes (14): B, byType, ctx, data, files, fs, path, placed (+6 more)

### Community 44 - "Community 44"
Cohesion: 0.23
Nodes (12): add(), cellsFor(), closestOnTri(), compact(), hit(), insert(), meshContains(), meshHit() (+4 more)

### Community 45 - "Community 45"
Cohesion: 0.13
Nodes (12): before, bodiesFor(), css, fs, path, root, ruleFor(), sandbox (+4 more)

### Community 46 - "Community 46"
Cohesion: 0.23
Nodes (9): main(), build_png(), build_svg(), cell_svg(), horizontal_jag(), main(), patterns_svg(), pts() (+1 more)

### Community 47 - "Community 47"
Cohesion: 0.22
Nodes (11): baseOf(), candidates(), flat(), free(), mergeGroup(), place(), prim(), scaleOf() (+3 more)

### Community 48 - "Community 48"
Cohesion: 0.14
Nodes (9): cases, ctx, fs, vm, world, fs, saved, SW (+1 more)

### Community 49 - "Community 49"
Cohesion: 0.14
Nodes (7): BufferGeometry, ctx, fortB, path, sites, TYPES, used

### Community 51 - "Community 51"
Cohesion: 0.14
Nodes (10): before, ctx, d0, d1, fs, path, ROOT, used (+2 more)

### Community 52 - "Community 52"
Cohesion: 0.14
Nodes (13): counts, ctx, Data, dump, fs, on, PAIRS, questsData (+5 more)

### Community 53 - "Community 53"
Cohesion: 0.28
Nodes (10): triangles(), check(), cleanUserData(), materialInfo(), near(), nearestName(), quatClose(), snapshot() (+2 more)

### Community 54 - "Community 54"
Cohesion: 0.22
Nodes (11): state, toggleSelect(), collapsed, findObject(), host(), idOf(), ids, initHierarchy() (+3 more)

### Community 56 - "Community 56"
Cohesion: 0.30
Nodes (9): clampTextures(), convertMaterial(), importFiles(), importUrl(), normalizeMaterials(), releaseResources(), resources(), safeName() (+1 more)

### Community 57 - "Community 57"
Cohesion: 0.26
Nodes (8): cell(), flipped(), main(), mixed(), soft(), tinted(), patches(), plain()

### Community 58 - "Community 58"
Cohesion: 0.36
Nodes (10): accessor(), buffersOf(), dataBuffer(), fail(), makeGeometry(), makeMaterial(), makeTexture(), nodeObject() (+2 more)

### Community 59 - "Community 59"
Cohesion: 0.18
Nodes (11): name, runs-on, steps, timeout-minutes, jobs, browser-regression, name, run (+3 more)

### Community 60 - "Community 60"
Cohesion: 0.29
Nodes (7): build(), dropDeb(), freeSlot(), H(), load(), setup(), syncDebris()

### Community 62 - "Community 62"
Cohesion: 0.16
Nodes (5): concurrency, cancel-in-progress, group, permissions, contents

### Community 65 - "Community 65"
Cohesion: 0.39
Nodes (5): activeCollider(), extrasOf(), isCollider(), topCollider(), walkableOf()

### Community 66 - "Community 66"
Cohesion: 0.50
Nodes (7): choose(), end(), ensure(), finish(), next(), portrait(), show()

### Community 70 - "Community 70"
Cohesion: 0.36
Nodes (5): cloneForExport(), colliderMaterial(), exportGLB(), exportSource(), prepareColliders()

### Community 73 - "Community 73"
Cohesion: 0.39
Nodes (5): future(), keep(), migrate(), read(), unpack()

### Community 76 - "Community 76"
Cohesion: 0.43
Nodes (4): bird(), paint(), part(), quadruped()

### Community 77 - "Community 77"
Cohesion: 0.33
Nodes (3): b36(), load(), rle()

### Community 79 - "Community 79"
Cohesion: 0.43
Nodes (5): freeSpot(), hourIn(), make(), npcsAt(), pickKind()

### Community 80 - "Community 80"
Cohesion: 0.43
Nodes (4): add(), build(), heightAt(), span()

### Community 82 - "Community 82"
Cohesion: 0.43
Nodes (4): berry(), coin(), iron(), px()

### Community 83 - "Community 83"
Cohesion: 0.67
Nodes (5): boot(), canvas(), fail(), load(), resize()

### Community 84 - "Community 84"
Cohesion: 0.47
Nodes (3): countTris(), loaderOf(), loadOne()

### Community 85 - "Community 85"
Cohesion: 0.33
Nodes (4): cache, mat(), PALETTE, SWATCHES

### Community 89 - "Community 89"
Cohesion: 0.70
Nodes (4): build(), initModules(), maybeBuild(), terrain()

### Community 90 - "Community 90"
Cohesion: 0.40
Nodes (5): on, pull_request, push, workflow_dispatch, branches

### Community 95 - "Community 95"
Cohesion: 0.60
Nodes (4): blocked(), ground3D(), npcBlocked(), vertical()

### Community 100 - "Community 100"
Cohesion: 1.00
Nodes (3): bins(), missing(), chromium_deps.sh script

### Community 101 - "Community 101"
Cohesion: 0.50
Nodes (3): FONTCONFIG_FILE, FONTCONFIG_PATH, dev_headless_fonts.sh script

### Community 102 - "Community 102"
Cohesion: 0.83
Nodes (3): check(), run(), test-game.sh script

## Knowledge Gaps
- **2 isolated node(s):** `FONTCONFIG_FILE`, `FONTCONFIG_PATH`
  These have ≤1 connection - possible missing edges. (Counts symbols only; 819 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **84 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `sp()` connect `Community 23` to `Community 52`?**
  _High betweenness centrality (0.107) - this node is a cross-community bridge._
- **What connects `FONTCONFIG_FILE`, `FONTCONFIG_PATH` to the rest of the system?**
  _2 weakly-connected nodes found - possible missing edges._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.06233062330623306 - nodes in this community are weakly interconnected._
- **Why does `t()` connect `Community 7` to `Community 49`?**
  _High betweenness centrality (0.026) - this node is a cross-community bridge._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.0608250526949714 - nodes in this community are weakly interconnected._
- **Why does `invalidate()` connect `Community 16` to `Community 8`, `Community 10`, `Community 11`, `Community 13`, `Community 23`?**
  _High betweenness centrality (0.007) - this node is a cross-community bridge._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.13228070175438597 - nodes in this community are weakly interconnected._