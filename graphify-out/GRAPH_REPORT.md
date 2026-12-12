# Graph Report - Samurai Wanderer

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 1441 nodes · 3297 edges · 124 communities (49 shown, 75 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 100 edges (avg confidence: 0.77)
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
- Community 53
- Community 54
- Community 55
- Community 56
- Community 57
- Community 58
- Community 60
- Community 65
- Community 66
- Community 67
- Community 71
- Community 72
- Community 73
- Community 74
- Community 80
- Community 81

## God Nodes (most connected - your core abstractions)
1. `part()` - 58 edges
2. `emit()` - 51 edges
3. `merge()` - 46 edges
4. `box()` - 43 edges
5. `push()` - 35 edges
6. `invalidate()` - 35 edges
7. `cyl()` - 33 edges
8. `bindObjectPanel()` - 31 edges
9. `select()` - 30 edges
10. `buildProp()` - 29 edges

## Surprising Connections (you probably didn't know these)
- `setup()` --indirect_call--> `glow()`  [INFERRED]
  3d/js/world3d.js → js/trials.js
- `ensure()` --indirect_call--> `box()`  [INFERRED]
  js/dialog.js → 3d/js/models.js
- `arena()` --indirect_call--> `weapon()`  [INFERRED]
  3d/js/scene.js → js/arena3d.js
- `sync()` --indirect_call--> `roll()`  [INFERRED]
  3d/js/scene.js → js/weather.js
- `cancelDrag()` --calls--> `emit()`  [EXTRACTED]
  editor/js/tools/transform.js → editor/js/core/scene-state.js

## Import Cycles
- None detected.

## Communities (124 total, 75 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.07
Nodes (75): addDecor(), ampAt(), ampFast(), animateBody(), animateCombat(), applyDist(), applyPropSeason(), applySky() (+67 more)

### Community 1 - "Community 1"
Cohesion: 0.14
Nodes (68): box(), buildHouse(), buildProp(), cnDoor(), cnLanternSmall(), cnRailing(), cnRoof(), cnWalls() (+60 more)

### Community 2 - "Community 2"
Cohesion: 0.07
Nodes (62): atmosphere(), bamboo(), boulder(), building(), cage(), caveRoom(), chest(), drawActorSprite() (+54 more)

### Community 3 - "Community 3"
Cohesion: 0.08
Nodes (3): name, main(), shoot()

### Community 4 - "Community 4"
Cohesion: 0.07
Nodes (47): cancelPlacement(), ghostMaterial(), MODULES, placement, startPlacement(), cloneForExport(), colliderMaterial(), exportGLB() (+39 more)

### Community 5 - "Community 5"
Cohesion: 0.14
Nodes (47): disposeObject(), push(), addObject(), allObjects(), centerSelection(), duplicateSelection(), emit(), focusBox() (+39 more)

### Community 6 - "Community 6"
Cohesion: 0.09
Nodes (50): add(), addProjectStructure(), biome(), blendRegion(), build(), buildVillageFence(), chaikin(), chunk() (+42 more)

### Community 7 - "Community 7"
Cohesion: 0.08
Nodes (39): state, belongsToSelection(), gestureData(), initTouch(), isDescendant(), lastTap, pointers, pointOf() (+31 more)

### Community 8 - "Community 8"
Cohesion: 0.13
Nodes (38): clear(), fire(), onHistory(), redo(), redoStack, undo(), undoStack, ensureUniqueNames() (+30 more)

### Community 9 - "Community 9"
Cohesion: 0.08
Nodes (30): body(), detail(), ensure(), render(), assignHome(), doorPoints(), ensure(), free() (+22 more)

### Community 10 - "Community 10"
Cohesion: 0.14
Nodes (38): setFaceHandler(), view, buildFromPolygons(), clearFaceSelection(), clipPolygon(), copyMeshMeta(), countLooseParts(), detachSelectedFaces() (+30 more)

### Community 11 - "Community 11"
Cohesion: 0.11
Nodes (36): countObject(), disposeMaterial(), seen, triangles(), primary(), stats(), materialColor(), materialEntries() (+28 more)

### Community 12 - "Community 12"
Cohesion: 0.09
Nodes (14): clean(), edge(), fit(), front(), lava_from(), mul(), overlay(), px() (+6 more)

### Community 13 - "Community 13"
Cohesion: 0.14
Nodes (33): anvil(), assemble(), barrel(), beam(), bed(), BUILDERS, bx(), chair() (+25 more)

### Community 14 - "Community 14"
Cohesion: 0.09
Nodes (13): chunkInfo(), deviceInfo(), duration(), ensureBox(), P, loadInfo(), maybeAuto(), p95() (+5 more)

### Community 15 - "Community 15"
Cohesion: 0.07
Nodes (28): concurrency, cancel-in-progress, group, jobs, update, name, on, pull_request (+20 more)

### Community 16 - "Community 16"
Cohesion: 0.13
Nodes (19): animateBoss(), animateWeapon(), applyPalette(), arena(), bossSpot(), build(), frame(), makeBoss() (+11 more)

### Community 17 - "Community 17"
Cohesion: 0.12
Nodes (8): main(), check_grid(), compact(), describe(), js(), main(), render(), render_meta()

### Community 18 - "Community 18"
Cohesion: 0.17
Nodes (18): act(), dodge(), drawBoss(), drawRoom(), fight(), flt(), foeIdle(), foeStrike() (+10 more)

### Community 19 - "Community 19"
Cohesion: 0.15
Nodes (15): act(), ambush(), dodge(), fight(), flt(), foeIdle(), foeStrike(), free() (+7 more)

### Community 20 - "Community 20"
Cohesion: 0.20
Nodes (17): clampView(), content(), drawMap(), explore(), fitMenu(), mapEvents(), mapLater(), mapTap() (+9 more)

### Community 21 - "Community 21"
Cohesion: 0.18
Nodes (19): act(), astar(), die(), dodge(), flt(), foeIdle(), foes(), foeUpdate() (+11 more)

### Community 22 - "Community 22"
Cohesion: 0.19
Nodes (17): boot(), fitH(), frames(), hide(), log(), p2dAt(), p2dEvents(), preload() (+9 more)

### Community 23 - "Community 23"
Cohesion: 0.21
Nodes (15): currentMood(), dip(), init(), musicTick(), play(), restartMusic(), save(), setMusic() (+7 more)

### Community 24 - "Community 24"
Cohesion: 0.16
Nodes (12): altar(), build(), challengeProfile(), claim(), glow(), grant(), lantern(), say() (+4 more)

### Community 25 - "Community 25"
Cohesion: 0.16
Nodes (9): load_layout(), main(), fix(), snap(), old_region(), b36(), island(), load() (+1 more)

### Community 26 - "Community 26"
Cohesion: 0.23
Nodes (12): add(), cellsFor(), closestOnTri(), compact(), hit(), insert(), meshContains(), meshHit() (+4 more)

### Community 27 - "Community 27"
Cohesion: 0.13
Nodes (4): adv(), check(), check_connected_mainland(), ev()

### Community 28 - "Community 28"
Cohesion: 0.23
Nodes (9): main(), build_png(), build_svg(), cell_svg(), horizontal_jag(), main(), patterns_svg(), pts() (+1 more)

### Community 29 - "Community 29"
Cohesion: 0.22
Nodes (11): baseOf(), candidates(), flat(), free(), mergeGroup(), place(), prim(), scaleOf() (+3 more)

### Community 30 - "Community 30"
Cohesion: 0.24
Nodes (12): toggleSelect(), toggleVisibility(), collapsed, findObject(), host(), idOf(), ids, initHierarchy() (+4 more)

### Community 32 - "Community 32"
Cohesion: 0.18
Nodes (9): concurrency, cancel-in-progress, group, permissions, contents, berry(), coin(), iron() (+1 more)

### Community 33 - "Community 33"
Cohesion: 0.26
Nodes (8): cell(), flipped(), main(), mixed(), soft(), tinted(), patches(), plain()

### Community 34 - "Community 34"
Cohesion: 0.36
Nodes (10): accessor(), buffersOf(), dataBuffer(), fail(), makeGeometry(), makeMaterial(), makeTexture(), nodeObject() (+2 more)

### Community 35 - "Community 35"
Cohesion: 0.18
Nodes (11): name, runs-on, steps, timeout-minutes, jobs, browser-regression, name, run (+3 more)

### Community 36 - "Community 36"
Cohesion: 0.20
Nodes (3): main(), node(), pt()

### Community 37 - "Community 37"
Cohesion: 0.29
Nodes (7): build(), dropDeb(), freeSlot(), H(), load(), setup(), syncDebris()

### Community 40 - "Community 40"
Cohesion: 0.39
Nodes (5): activeCollider(), extrasOf(), isCollider(), topCollider(), walkableOf()

### Community 41 - "Community 41"
Cohesion: 0.44
Nodes (8): snapAngle(), snapOn(), snapPointToGrid(), snapScaleValue(), snapValue(), snapVector(), drag(), setWorldMatrix()

### Community 42 - "Community 42"
Cohesion: 0.50
Nodes (7): choose(), end(), ensure(), finish(), next(), portrait(), show()

### Community 46 - "Community 46"
Cohesion: 0.22
Nodes (4): fs, saved, SW, vm

### Community 50 - "Community 50"
Cohesion: 0.48
Nodes (5): future(), keep(), migrate(), read(), unpack()

### Community 51 - "Community 51"
Cohesion: 0.67
Nodes (5): boot(), canvas(), fail(), load(), resize()

### Community 54 - "Community 54"
Cohesion: 0.70
Nodes (4): build(), initModules(), maybeBuild(), terrain()

### Community 55 - "Community 55"
Cohesion: 0.40
Nodes (5): on, pull_request, push, workflow_dispatch, branches

### Community 60 - "Community 60"
Cohesion: 0.60
Nodes (4): blocked(), ground3D(), npcBlocked(), vertical()

### Community 65 - "Community 65"
Cohesion: 1.00
Nodes (3): bins(), missing(), chromium_deps.sh script

### Community 66 - "Community 66"
Cohesion: 0.50
Nodes (3): FONTCONFIG_FILE, FONTCONFIG_PATH, dev_headless_fonts.sh script

### Community 67 - "Community 67"
Cohesion: 0.83
Nodes (3): check(), run(), test-game.sh script

## Knowledge Gaps
- **2 isolated node(s):** `FONTCONFIG_FILE`, `FONTCONFIG_PATH`
  These have ≤1 connection - possible missing edges. (Counts symbols only; 414 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **75 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `emit()` connect `Community 5` to `Community 4`, `Community 7`, `Community 8`, `Community 41`, `Community 10`, `Community 11`, `Community 13`, `Community 30`?**
  _High betweenness centrality (0.005) - this node is a cross-community bridge._
- **What connects `FONTCONFIG_FILE`, `FONTCONFIG_PATH` to the rest of the system?**
  _2 weakly-connected nodes found - possible missing edges._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.06630211893369788 - nodes in this community are weakly interconnected._
- **Why does `state` connect `Community 7` to `Community 4`, `Community 5`, `Community 8`, `Community 41`, `Community 10`, `Community 11`, `Community 13`, `Community 30`?**
  _High betweenness centrality (0.003) - this node is a cross-community bridge._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.14124748490945674 - nodes in this community are weakly interconnected._
- **Why does `jobs` connect `Community 35` to `Community 3`?**
  _High betweenness centrality (0.003) - this node is a cross-community bridge._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.07451923076923077 - nodes in this community are weakly interconnected._