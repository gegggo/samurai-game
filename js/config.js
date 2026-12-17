'use strict';
// Globaler Namespace, Konstanten, zentrale Texte (Sprachsystem folgt Phase 6).
const SW = {
  version: '0.99.64',
  CFG: { W: 8000, H: 5200, SPEED: 5, OV: 8 }, // Welt wächst nach rechts/unten (Ursprung oben links); neue Regionen als Segment js/layout-<name>.js
  lang: (function () { try { const l = localStorage.getItem('sw_lang'); return l === 'de' ? 'de' : 'en'; } catch (e) { return 'en'; } })(),
  paused: false,
  TEXT: { en: {
    menu: 'Menu', close: 'Close', locked: 'Coming in phase {n}', enter_final_portal: 'Enter the final portal',
    discovered: 'Discovered: {n}', loading: 'Mapping the land…',
    pin_max: 'Marker limit reached (10). Remove one first.', pin_at: 'Marker at X {n}', pin_remove: 'Remove marker', travel_loading: 'Travelling to {n}…', travel_to: 'Travel to {n}?', travel_off: '{n} is not activated yet', travel_go: 'Travel', travel_cancel: 'Cancel', travel_blocked: 'Travel not possible now',
    leg_village: 'Village', leg_temple: 'Temple', leg_camp: 'Camp', leg_place: 'Place',
    tab_map: 'Map', tab_inventory: 'Inventory', tab_equipment: 'Equipment', tab_skills: 'Skills',
    tab_skilltree: 'Skilltree', tab_quests: 'Quests', tab_character: 'Character', master_scrolls: 'Read found scrolls',
    tab_karma: 'Karma & Yin-Yang', tab_settings: 'Settings',
    tab_journal: 'Journal', journal_you: 'Wanderer', journal_empty: 'No scenes yet. Talk to people and your conversations will be recorded here.', journal_count: '{n} scenes', journal_search: 'Search…', journal_none: 'Nothing found.', journal_other: 'Other', journal_accept: 'Accepted', journal_done: 'Completed',
    reg_0: 'Hinode Village', reg_1: 'Bamboo Forest', reg_2: 'Mountain Shrine',
    reg_3: 'Western Woods', reg_4: 'Mirror Lake', reg_5: 'Iron Peaks',
    reg_6: 'Forgotten Ruins', reg_7: 'Bandit Camp', reg_8: 'Hollow Caves', reg_9: 'Moonlit Grove', poi_grove: 'Moonlit Grove', reg_10: 'Stone Garden', reg_11: 'Reed Marsh', poi_garden: 'Stone Garden', poi_marsh: 'Reed Marsh',
    reg_12: 'Frostpeaks', reg_13: 'Ember Crater', reg_14: 'Dust Dunes', reg_15: 'Sun Coast', reg_16: 'Karst Spires', poi_frost: 'Frostpeaks', poi_ember: 'Ember Crater', poi_dunes: 'Dust Dunes', poi_coast: 'Sun Coast', poi_karst: 'Karst Spires', reg_20: 'Dragonwall', reg_21: 'Spirit Valley', reg_22: 'Frostwall', reg_23: 'Cloudsteppe', reg_24: 'Jade Highlands', reg_25: 'Verdant Basin', poi_dragonwall: 'Dragonwall', poi_spiritvalley: 'Spirit Valley', poi_frostwall: 'Frostwall', poi_cloudsteppe: 'Cloudsteppe', poi_jadehighlands: 'Jade Highlands', poi_peakvillage: 'Peak Village', poi_temple: 'Sky Temple', poi_gaptemple: 'Tide Temple', poi_fortruin: 'Old Watch', poi_windspire: 'Wind Spire', poi_cloudspire: 'Cloud Spire',
    poi_village: 'Hinode Village', poi_huts: 'Abandoned Huts', poi_shrine: 'Great Shrine', poi_dungeongate: 'Forgotten Shrine Gate',
    poi_hermit: 'Hermit Hut', poi_lake: 'Mirror Lake', poi_lookout: 'Lookout Point',
    poi_falls: 'Waterfall', poi_ruins: 'Old Temple Ruins', poi_camp: 'Bandit Camp',
    poi_cave: 'Cave Temple', poi_fishers: "Fishers' Huts",
    respawn: 'Respawn', back_to_menu: 'Back to Menu',
    combat_attack: 'Strike', combat_heavy: 'Heavy', combat_ranged: 'Ranged', combat_block: 'Block', combat_dodge: 'Dodge',
    combat_special: 'Special', combat_breath: 'Breathe', sprint: 'Sprint', combat_victory: 'Victory', combat_defeat: 'Defeated',
    combat_phase: 'Phase {n}!', combat_parry: 'Parry!', combat_counter: 'Counter!', combat_noki: 'Not enough Stamina',
    combat_lock: 'Lock', lock_on: 'Lock-on: ON', lock_off: 'Lock-on: OFF', lock_on_short: 'Lock', lock_off_short: 'Free', combat_charge: 'CHARGED ATTACK', combat_charge_hint: 'Hold Heavy to charge', combat_dodge_ok: 'Evaded', combat_guard_break: 'Guard broken',
    dir_0: 'N', dir_1: 'NE', dir_2: 'E', dir_3: 'SE', dir_4: 'S', dir_5: 'SW', dir_6: 'W', dir_7: 'NW',
    hud_hp: 'HP', hud_ki: 'Stamina', hud_low: 'CRITICAL', coins: 'Ryō', drop_iron: 'Iron ×{n}', fx_rwind: 'Ranged wind-up -{n}%',
    set_save: 'Save data', set_wipe: 'Delete save', set_wipe_ask: 'Delete all progress? This cannot be undone.', set_wipe_yes: 'Delete', set_wipe_no: 'Cancel',
    set_lang: 'Language', lang_en: 'English', lang_de: 'Deutsch',
    audio_title: 'Audio', audio_sfx_on: 'Sound effects: on', audio_sfx_off: 'Sound effects: off', audio_music_on: 'Music: on', audio_music_off: 'Music: off', audio_volume: 'Volume', title_subtitle: 'A quiet journey through a world in conflict', visual_title: 'Visual style', visual_pixel: '16-bit Pixel Art', visual_lite: 'Lite – current style', visual_3d: '3D (beta) – boss arenas', visual_hint: 'Hand-pixeled 16-bit sprites, textured terrain and detailed world objects. Lite keeps the earlier renderer. 3D loads Three.js only when selected; the open world stays on the Lite renderer.', visual_3d_fail: '3D not available: WebGL is missing or Three.js failed to load. The style stays Pixel.',
    jump: 'Jump', climb: 'Climb', eat_n: 'Eat ×{n}', heal_hp: 'Restores {n}% life',
    dist_title: 'Render distance (3D)', dist_map: 'Whole map',
    cam_title: 'Camera (3D)', cam_third: 'Third person', cam_first: 'First person', cam_hint: 'First person hides your figure and puts the view at eye height. Drag to turn, Q/E turns in steps, PageUp/PageDown looks up and down. The key V switches while walking.', dist_hint: 'How many chunks around the player are loaded. "Whole map" draws the world to its edge as a coarse surface (mountains and valleys); it needs more graphics power.',
    it_blade_heaven: "Heaven's Edge", itd_blade_heaven: "The final blade, earned through the Master's three postgame trials.",
    it_armor_celestial: 'Celestial Plate', itd_armor_celestial: 'The strongest armor, awarded after the final postgame trial.',
    qn_postgame_warden: 'Trial of the Warden', qd_postgame_warden: 'Defeat the Ruin Warden once more. This time he will show no mercy.', qo_postgame_warden: 'Defeat the Ruin Warden again', qdone_postgame_warden: "You have proven your mastery. Heaven's Edge is yours.",
    qn_postgame_monk: 'Trial of the Peak', qd_postgame_monk: 'The Iron Peak Monk awaits you again. Win to reach the final trial.', qo_postgame_monk: 'Defeat the Iron Peak Monk again', qdone_postgame_monk: 'The monk has fallen. The Master opens the final trial.',
    qn_postgame_oni: 'Trial of the Oni', qd_postgame_oni: 'Face the Cave Oni once more. Only victory earns the Celestial Plate.', qo_postgame_oni: 'Defeat the Cave Oni again', qdone_postgame_oni: 'You passed the final trial. The Celestial Plate is yours.',
    qn_sm_will: 'Trial of Will', qd_sm_will: 'The Master has one last lesson: a blade can break, the will cannot. Defeat the samurai at the temple and return.', qo_sm_will: 'Defeat the samurai at the temple', qdone_sm_will: 'You stood when you should have fallen. The lesson is yours.',
    qn_sw_escape: 'The Fastest Step', qd_sw_escape: 'A swift swordsman has escaped every trap the scout set. Catch him and learn how he moves.', qo_sw_escape: 'Defeat the swift swordsman', qdone_sw_escape: 'The scout nods. You move like smoke now.',
    qn_km_enlightenment: 'Enlightenment at the Tide Temple', qd_km_enlightenment: 'The spirit guide sends you to the old tide shrine. Awaken it and listen.', qo_km_enlightenment: 'Awaken the Tide Temple shrine', qdone_km_enlightenment: 'The tide answers. The last veil falls away.',
    req_special_quest: 'Special quest: {n}',
    completion_title: 'World Completion', completion_quests: 'Quests', completion_shrines: 'Shrines', completion_scrolls: 'Scrolls', completion_bosses: 'Bosses', completion_gear: 'Legendary Postgame Gear',
    enemy_bandit: 'Bandit', enemy_ronin: 'Ronin', enemy_samurai: 'Samurai', enemy_spearman: 'Spearman',
    enemy_mini_ruby: 'Ruby Mountain Warden', enemy_mini_emerald: 'Emerald Serpent', enemy_mini_onyx: 'Onyx Shadow Warrior', enemy_mini_sapphire: 'Sapphire Frost Beast', enemy_mini_amethyst: 'Amethyst Dragon Guard', enemy_swift: 'Swift Swordsman', enemy_armored: 'Armored Warrior', enemy_elite: 'Elite Guard', enemy_boss: 'Bandit Chief', enemy_boss_warden: 'Ruin Warden', enemy_boss_mist: 'Mist Guardian', enemy_boss_monk: 'Iron Peak Monk', enemy_boss_oni: 'Cave Oni', seal_found: 'Gemstone recovered: {n}', seal_progress: 'Gemstones: {n}/5', seal_altar: 'Altar of the Five Seals', seal_altar_need: 'The altar requires all five gemstones.', seal_deposited: 'All five gemstones are in place. The final gate opens.', seal_portal: 'The final gate', open_seal_altar: 'Place the gemstones', seal_gem_ruby: 'Ruby', seal_gem_emerald: 'Emerald', seal_gem_onyx: 'Onyx', seal_gem_sapphire: 'Sapphire', seal_gem_amethyst: 'Amethyst', qn_main_seals: 'The Five Seals', qd_main_seals: 'Five powerful guardians have appeared across the land. Defeat each one and recover its gemstone.', qo_main_seals: 'Defeat all five guardians', qdone_main_seals: 'All five gemstones are yours. The altar beyond the forgotten gate can now be used.', qn_main_altar: 'The Altar of the Five Seals', qd_main_altar: 'Take the five gemstones to the ancient altar beyond the gate and place them in their sockets.', qo_main_altar: 'Place all five gemstones at the altar', qdone_main_altar: 'The five seals awaken. The final gate opens, revealing the path to the last enemy.', qn_main_final: 'The Last Enemy', qd_main_final: 'The final gate is open. Enter the passage and defeat the ancient Oni.', qo_main_final: 'Defeat the ancient Oni', qdone_main_final: 'The ancient Oni has fallen. Return to the Master and report what happened.', enemy_shadow: 'Shadow Clan Assassin', amb_warn: 'Shadow Clan ambush!'
  } },
  setLang(l) {
    this.lang = l === 'de' ? 'de' : 'en';
    try { localStorage.setItem('sw_lang', this.lang); } catch (e) { /* Speicher gesperrt */ }
    document.documentElement.lang = this.lang;
  },
  // Zentrale Skalen-Tabelle (siehe docs/SCALE_GUIDE.md): der Spieler ist die Referenz (1).
  // 3D rechnet mit charU Welteinheiten je Charakterhoehe, 2D zeichnet charTiles Kacheln
  // hoch (R.tile = 40 px). tree = Hoehe in Charakterhoehen (3D), tree2d = dasselbe
  // Verhaeltnis fuer die Sicht von oben. house = sy in 3d/js/world3d.js buildProps
  // (Welteinheiten, Fuss bis First; 1 Charakter = 1.5 Einheiten). Keine versteckten
  // Faktoren in world3d mehr: dieser Wert ist die endgueltige Modellhoehe.
  // building2d = sichtbare Gebaeudehoehe im 2D-Bild in Charakterhoehen (fuer den
  // Dachaufbau, der Grundriss/Kollision bleibt s.w x s.h). furniture = 3D-Hoehen in
  // Welteinheiten (Boden bis Oberkante); enemies = Groesse relativ zum Spieler.
  SCALE: {
    ref: { player: 1, player3D: 1.5, player2DTiles: 1.3, pxPerTile: 40 },
    char: 1, charU: 1.5, charTiles: 1.3,
    tree: { pine: 6.0, broad: 5.6, sakura: 4.8, dead: 4.0, bamboo: 4.6, birch: 5.6, maple: 4.8 },
    tree2d: { tree: 1.5, pine: 1.65, bamboo: 1.5 },
    house: {
      house: 5.6, hall: 6.8, shrine: 7.4, hut: 4.4, tent: 4.2, cave: 5.0,
      house_a: 5.4, house_b: 6.2, hall_big: 7.2, temple_hall: 8.6, pagoda_tower: 11.5,
      warehouse: 5.2, gate_arch: 6.0, bridge_wood: 1.8, fence_stone: 1.35,
      lantern_stone: 3.0, well_stone: 2.4, market_stall: 3.0, watchtower_small: 8.2
    },
    building2d: { house: 3.3, hall: 3.8, shrine: 4.2, hut: 2.6, tower: 4.6, cave: 2.4, tent: 2.0 },
    furniture: {
      table: .82, bench: .46, altar: .86, offering: .62, cabinet: 1.12, crate: .62,
      barrel: .78, pot: .42, incense: .56, bed: .56, bedroll: .2, lantern: 1.35, chest: .62
    },
    enemies: {
      player: 1, npc: 1, bandit: 1, ronin: 1, samurai: 1, spearman: 1, armored: 1.06,
      elite: 1.1, shadow: 1, monk: 1, boss: 1.45, boss_warden: 1.7, boss_oni: 1.55,
      warden: 1.7, oni: 1.55, wolf: .58
    },
    interior: { wallThickness: .18, doorLane: 1.35, wallMargin: .18, ceilingMin: 2.6, ceilingMax: 3.6 },
    // 0.99.63 (Phase 4): begehbare Sprungflaechen. Ast- und Felsplatten liegen als
    // Aufsatz ueber dem Gelaende; erreichbar nur aus dem Sprung, nicht im Laufen.
    platforms: { branch: 2.15, boulder: 1.0, radius: .62 },
    rock2d: { boulder: .7, pillar: 1.15, bush: .5, flower: .25 }
  },
  t(k, n) {
    let s = (this.TEXT[this.lang] || {})[k];
    if (s === undefined) s = this.TEXT.en[k] || k;
    return n === undefined ? s : s.replace('{n}', n);
  }
};
SW.CFG.OV = Math.max(8, Math.ceil(Math.max(SW.CFG.W, SW.CFG.H) / 640)); // Kartenauflösung (Kacheln je Bildpunkt) wächst mit der Welt
// 0.99.30: window.SW sichtbar machen. Module pruefen haeufig `window.SW && ...`;
// ohne diese Zeile war der Namespace dort leer und solche Pruefungen schlugen fehl.
window.SW = SW;
