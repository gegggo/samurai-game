# Graph Report - Samurai Wanderer

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 1631 nodes · 3617 edges · 125 communities (49 shown, 76 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 120 edges (avg confidence: 0.76)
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
- Community 49
- Community 50
- Community 52
- Community 53
- Community 54
- Community 55
- Community 56
- Community 57
- Community 58
- Community 59
- Community 60
- Community 62
- Community 66
- Community 67
- Community 68
- Community 72
- Community 73
- Community 74
- Community 75
- Community 81
- Community 82

## God Nodes (most connected - your core abstractions)
1. `part()` - 59 edges
2. `emit()` - 51 edges
3. `merge()` - 47 edges
4. `box()` - 44 edges
5. `push()` - 35 edges
6. `invalidate()` - 35 edges
7. `cyl()` - 33 edges
8. `bindObjectPanel()` - 31 edges
9. `select()` - 30 edges
10. `boot()` - 29 edges

## Surprising Connections (you probably didn't know these)
- `arena()` --indirect_call--> `weapon()`  [INFERRED]
  3d/js/scene.js → js/arena3d.js
- `setup()` --indirect_call--> `glow()`  [INFERRED]
  3d/js/world3d.js → js/trials.js
- `ensure()` --indirect_call--> `box()`  [INFERRED]
  js/dialog.js → 3d/js/models.js
- `sync()` --indirect_call--> `roll()`  [INFERRED]
  3d/js/scene.js → js/weather.js
- `cancelDrag()` --calls--> `emit()`  [EXTRACTED]
  editor/js/tools/transform.js → editor/js/core/scene-state.js

## Import Cycles
- None detected.

## Communities (125 total, 76 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.05
Nodes (131): countObject(), disposeMaterial(), disposeObject(), seen, triangles(), clear(), fire(), onHistory() (+123 more)

### Community 1 - "Community 1"
Cohesion: 0.05
Nodes (81): clearAnimation(), clipInfo, hasSkinned(), initAnimPreview(), isLoop(), LOOPS, pauseClip(), playClip() (+73 more)

### Community 2 - "Community 2"
Cohesion: 0.07
Nodes (76): addDecor(), ampAt(), ampFast(), animateBody(), animateCombat(), animatePlayerRig(), applyDist(), applyPropSeason() (+68 more)

### Community 3 - "Community 3"
Cohesion: 0.14
Nodes (69): box(), buildHouse(), buildProp(), buildShrine(), cnDoor(), cnLanternSmall(), cnRailing(), cnRoof() (+61 more)

### Community 4 - "Community 4"
Cohesion: 0.06
Nodes (56): hasAnimation(), cancelPlacement(), ghostMaterial(), MODULES, placement, startPlacement(), cloneForExport(), colliderMaterial() (+48 more)

### Community 5 - "Community 5"
Cohesion: 0.03
Nodes (67): AnimationClip, Bone, Box3, BufferAttribute, BufferGeometry, ClampToEdgeWrapping, Color, ColorManagement (+59 more)

### Community 6 - "Community 6"
Cohesion: 0.07
Nodes (3): name, main(), shoot()

### Community 7 - "Community 7"
Cohesion: 0.07
Nodes (63): atmosphere(), bamboo(), boulder(), building(), cage(), caveRoom(), chest(), drawActorSprite() (+55 more)

### Community 8 - "Community 8"
Cohesion: 0.09
Nodes (50): add(), addProjectStructure(), biome(), blendRegion(), build(), buildVillageFence(), chaikin(), chunk() (+42 more)

### Community 9 - "Community 9"
Cohesion: 0.08
Nodes (23): add_box(), build_glb(), Builder, clip_defs(), human_geo(), box(), loop_tracks(), main() (+15 more)

### Community 10 - "Community 10"
Cohesion: 0.08
Nodes (30): body(), detail(), ensure(), render(), assignHome(), doorPoints(), ensure(), free() (+22 more)

### Community 11 - "Community 11"
Cohesion: 0.14
Nodes (33): anvil(), assemble(), barrel(), beam(), bed(), BUILDERS, bx(), chair() (+25 more)

### Community 12 - "Community 12"
Cohesion: 0.06
Nodes (35): if, name, permissions, runs-on, steps, timeout-minutes, concurrency, cancel-in-progress (+27 more)

### Community 13 - "Community 13"
Cohesion: 0.09
Nodes (13): chunkInfo(), deviceInfo(), duration(), ensureBox(), P, loadInfo(), maybeAuto(), p95() (+5 more)

### Community 14 - "Community 14"
Cohesion: 0.09
Nodes (8): main(), check_grid(), compact(), describe(), js(), main(), render(), render_meta()

### Community 15 - "Community 15"
Cohesion: 0.07
Nodes (22): cases, ctx, fs, vm, world, fs, saved, SW (+14 more)

### Community 16 - "Community 16"
Cohesion: 0.13
Nodes (19): animateBoss(), animateWeapon(), applyPalette(), arena(), bossSpot(), build(), frame(), makeBoss() (+11 more)

### Community 17 - "Community 17"
Cohesion: 0.17
Nodes (18): act(), dodge(), drawBoss(), drawRoom(), fight(), flt(), foeIdle(), foeStrike() (+10 more)

### Community 18 - "Community 18"
Cohesion: 0.16
Nodes (20): act(), astar(), die(), dodge(), flt(), foeIdle(), foes(), foeUpdate() (+12 more)

### Community 19 - "Community 19"
Cohesion: 0.14
Nodes (13): clean(), edge(), fit(), front(), lava_from(), mul(), overlay(), px() (+5 more)

### Community 20 - "Community 20"
Cohesion: 0.15
Nodes (15): act(), ambush(), dodge(), fight(), flt(), foeIdle(), foeStrike(), free() (+7 more)

### Community 21 - "Community 21"
Cohesion: 0.12
Nodes (3): burst(), shot(), split()

### Community 22 - "Community 22"
Cohesion: 0.20
Nodes (17): clampView(), content(), drawMap(), explore(), fitMenu(), mapEvents(), mapLater(), mapTap() (+9 more)

### Community 23 - "Community 23"
Cohesion: 0.14
Nodes (8): main(), node(), pt(), load_layout(), main(), fix(), snap(), old_region()

### Community 24 - "Community 24"
Cohesion: 0.19
Nodes (17): boot(), fitH(), frames(), hide(), log(), p2dAt(), p2dEvents(), preload() (+9 more)

### Community 25 - "Community 25"
Cohesion: 0.21
Nodes (15): currentMood(), dip(), init(), musicTick(), play(), restartMusic(), save(), setMusic() (+7 more)

### Community 26 - "Community 26"
Cohesion: 0.16
Nodes (12): altar(), build(), challengeProfile(), claim(), glow(), grant(), lantern(), say() (+4 more)

### Community 27 - "Community 27"
Cohesion: 0.22
Nodes (15): snapAngle(), snapOn(), snapPointToGrid(), snapScaleValue(), snapValue(), snapVector(), beginDrag(), cancelDrag() (+7 more)

### Community 28 - "Community 28"
Cohesion: 0.23
Nodes (12): add(), cellsFor(), closestOnTri(), compact(), hit(), insert(), meshContains(), meshHit() (+4 more)

### Community 29 - "Community 29"
Cohesion: 0.20
Nodes (11): baseOf(), candidates(), flat(), free(), mergeGroup(), place(), prim(), scaleOf() (+3 more)

### Community 30 - "Community 30"
Cohesion: 0.13
Nodes (4): adv(), check(), check_connected_mainland(), ev()

### Community 31 - "Community 31"
Cohesion: 0.23
Nodes (9): main(), build_png(), build_svg(), cell_svg(), horizontal_jag(), main(), patterns_svg(), pts() (+1 more)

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
Cohesion: 0.29
Nodes (7): build(), dropDeb(), freeSlot(), H(), load(), setup(), syncDebris()

### Community 39 - "Community 39"
Cohesion: 0.39
Nodes (5): activeCollider(), extrasOf(), isCollider(), topCollider(), walkableOf()

### Community 40 - "Community 40"
Cohesion: 0.50
Nodes (7): choose(), end(), ensure(), finish(), next(), portrait(), show()

### Community 47 - "Community 47"
Cohesion: 0.48
Nodes (5): future(), keep(), migrate(), read(), unpack()

### Community 49 - "Community 49"
Cohesion: 0.43
Nodes (4): berry(), coin(), iron(), px()

### Community 50 - "Community 50"
Cohesion: 0.67
Nodes (5): boot(), canvas(), fail(), load(), resize()

### Community 52 - "Community 52"
Cohesion: 0.47
Nodes (3): countTris(), loaderOf(), loadOne()

### Community 55 - "Community 55"
Cohesion: 0.70
Nodes (4): build(), initModules(), maybeBuild(), terrain()

### Community 56 - "Community 56"
Cohesion: 0.30
Nodes (5): concurrency, cancel-in-progress, group, permissions, contents

### Community 57 - "Community 57"
Cohesion: 0.40
Nodes (5): on, pull_request, push, workflow_dispatch, branches

### Community 62 - "Community 62"
Cohesion: 0.60
Nodes (4): blocked(), ground3D(), npcBlocked(), vertical()

### Community 66 - "Community 66"
Cohesion: 1.00
Nodes (3): bins(), missing(), chromium_deps.sh script

### Community 67 - "Community 67"
Cohesion: 0.50
Nodes (3): FONTCONFIG_FILE, FONTCONFIG_PATH, dev_headless_fonts.sh script

### Community 68 - "Community 68"
Cohesion: 0.83
Nodes (3): check(), run(), test-game.sh script

## Knowledge Gaps
- **2 isolated node(s):** `FONTCONFIG_FILE`, `FONTCONFIG_PATH`
  These have ≤1 connection - possible missing edges. (Counts symbols only; 531 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **76 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `sp()` connect `Community 11` to `Community 15`?**
  _High betweenness centrality (0.099) - this node is a cross-community bridge._
- **What connects `FONTCONFIG_FILE`, `FONTCONFIG_PATH` to the rest of the system?**
  _2 weakly-connected nodes found - possible missing edges._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.051299008030231456 - nodes in this community are weakly interconnected._
- **Why does `emit()` connect `Community 0` to `Community 27`, `Community 1`, `Community 11`, `Community 4`?**
  _High betweenness centrality (0.012) - this node is a cross-community bridge._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.053289473684210525 - nodes in this community are weakly interconnected._
- **Why does `invalidate()` connect `Community 1` to `Community 0`, `Community 11`?**
  _High betweenness centrality (0.009) - this node is a cross-community bridge._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.06526806526806526 - nodes in this community are weakly interconnected._