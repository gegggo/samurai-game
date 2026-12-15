'use strict';
// Deutsche Texte (Phase 6a). Fehlende Schlüssel fallen automatisch auf Englisch zurück (SW.t).
// Chunk 1: Menü, Orte, Kampf, Gegner, Charakterwerte, Zeit. Chunk 2: Gegenstände, Skills, Händler. Chunk 3: Quests, Dialoge, Schreine.
SW.TEXT.de = Object.assign(SW.TEXT.de || {}, {
  respawn: 'Wiederbeleben', back_to_menu: 'Zum Menü',
  menu: 'Menü', close: 'Schließen', locked: 'Kommt in Phase {n}', enter_final_portal: 'Portal betreten',
  reg_19: 'Flüsterklamm', poi_mist: 'Flüsterklamm', shr_mist: 'Nebel-Schrein', reg_20: 'Drachenwall', reg_21: 'Tal der Geister', reg_22: 'Frostwall', reg_23: 'Wolkensteppe', reg_24: 'Jadehochland', reg_25: 'Grünes Becken', poi_dragonwall: 'Drachenwall', poi_spiritvalley: 'Tal der Geister', poi_frostwall: 'Frostwall', poi_cloudsteppe: 'Wolkensteppe', poi_jadehighlands: 'Jadehochland', poi_gaptemple: 'Gezeitentempel', poi_pilotcamp: 'Räuberlager', poi_pilotdungeon: 'Versunkener Schrein-Dungeon', poi_fortruin: 'Alte Wacht',
  it_berry: 'Wilde Beeren', itd_berry: 'Süß und herb. Dein wichtigster Weg zu heilen: außerhalb des Kampfs bis zu 3 auf einmal essen.',
  it_seal_gem_ruby: 'Rubin-Siegelstein', itd_seal_gem_ruby: 'Der rote Edelstein des Rubin-Bergwächters.',
  it_seal_gem_emerald: 'Smaragd-Siegelstein', itd_seal_gem_emerald: 'Der grüne Edelstein des Smaragd-Schlangendämons.',
  it_seal_gem_onyx: 'Onyx-Siegelstein', itd_seal_gem_onyx: 'Der dunkle Edelstein des Onyx-Schattenkriegers.',
  it_seal_gem_sapphire: 'Saphir-Siegelstein', itd_seal_gem_sapphire: 'Der blaue Edelstein der Saphir-Eisbestie.',
  it_seal_gem_amethyst: 'Amethyst-Siegelstein', itd_seal_gem_amethyst: 'Der violette Edelstein des Amethyst-Drachenwächters.',
  enemy_mini_ruby: 'Rubin-Bergwächter', enemy_mini_emerald: 'Smaragd-Schlangendämon', enemy_mini_onyx: 'Onyx-Schattenkrieger', enemy_mini_sapphire: 'Saphir-Eisbestie', enemy_mini_amethyst: 'Amethyst-Drachenwächter',
  seal_found: 'Edelstein erhalten: {n}', seal_progress: 'Edelsteine: {n}/5', seal_altar: 'Altar der fünf Siegel', seal_altar_need: 'Der Altar benötigt alle fünf Edelsteine.', seal_deposited: 'Alle fünf Edelsteine sind eingesetzt. Das letzte Tor öffnet sich.', seal_portal: 'Das letzte Tor', open_seal_altar: 'Edelsteine einsetzen', seal_gem_ruby: 'Rubin', seal_gem_emerald: 'Smaragd', seal_gem_onyx: 'Onyx', seal_gem_sapphire: 'Saphir', seal_gem_amethyst: 'Amethyst',
  qn_main_seals: 'Die fünf Siegel', qd_main_seals: 'Fünf mächtige Wächter sind in verschiedenen Regionen erschienen. Besiege jeden von ihnen und hole dir seinen Edelstein.', qo_main_seals: 'Besiege alle fünf Wächter', qdone_main_seals: 'Du besitzt alle fünf Edelsteine. Der Altar hinter dem vergessenen Tor kann nun benutzt werden.', qn_main_altar: 'Der Altar der fünf Siegel', qd_main_altar: 'Bringe die fünf Edelsteine zum uralten Altar hinter dem Tor und setze sie in die Fassungen ein.', qo_main_altar: 'Setze alle fünf Edelsteine am Altar ein', qdone_main_altar: 'Die fünf Siegel erwachen. Das letzte Tor öffnet sich und gibt den Weg zum letzten Gegner frei.', qn_main_final: 'Der letzte Gegner', qd_main_final: 'Das letzte Tor ist offen. Betritt den Durchgang und besiege den uralten Oni.', qo_main_final: 'Besiege den uralten Oni', qdone_main_final: 'Der uralte Oni ist besiegt. Kehre zum Meister zurück und berichte ihm davon.',
  enemy_boss_mist: 'Nebelwächter',
  enemy_shrine_guard: 'Schreinwächter',
  tr_hint_miniboss: 'Betritt den inneren Kreis und besiege den Schreinwächter. Der Kampf nutzt die Boss-Arena.',
  tr_miniboss_retry: 'Der Wächter erwartet dich erneut. Versuche es noch einmal.',
  tr_hint_movement: 'Überquere die drei zeitgesteuerten Sperren. Warte auf eine sichere Lücke und nutze die markierten Kontrollpunkte.',
  tr_movement_checkpoint: 'Kontrollpunkt erreicht.', tr_movement_hit: 'Die Sperre hat dich zurückgeworfen.', tr_movement_progress: 'Kontrollpunkte',
  qn_pilot1: 'Das Räuberlager säubern', qd_pilot1: 'Eine Bande hat den Ostpfad blockiert. Besiege ihren Anführer.', qo_pilot1: 'Besiege den Räuberhauptmann', qdone_pilot1: 'Der Weg ist wieder frei.',
  qn_pilot2: 'Vorräte für den Kundschafter', qd_pilot2: 'Der Kundschafter versorgt verletzte Reisende. Bringe 3 Heilkräuter.', qo_pilot2: 'Bringe dem Kundschafter Heilkräuter', qdone_pilot2: 'Damit kann ich die Verwundeten versorgen. Danke.',
  qn_pilot3: 'Den Nebel-Schrein erwecken', qd_pilot3: 'Der alte Schrein markiert den Eingang zum versunkenen Heiligtum. Erwecke ihn.', qo_pilot3: 'Erwecke den Nebel-Schrein', qdone_pilot3: 'Der Schrein antwortet. Das innere Tor ist nicht länger versiegelt.',
  qn_pilot4: 'Der Wächter in der Tiefe', qd_pilot4: 'Ein Wächter wartet im versunkenen Heiligtum. Besiege ihn und sichere das Tal.', qo_pilot4: 'Besiege den Wächter des Heiligtums', qdone_pilot4: 'Das Tal ist sicher. Die alten Relikte können geborgen werden.',
  qn_sm_will: 'Prüfung des Willens', qd_sm_will: 'Der Meister hat eine letzte Lektion: Eine Klinge kann brechen, der Wille nicht. Besiege den Samurai am Tempel und kehre zurück.', qo_sm_will: 'Besiege den Samurai am Tempel', qdone_sm_will: 'Du standest, als du fallen solltest. Die Lektion gehört dir.',
  qn_sw_escape: 'Der schnellste Schritt', qd_sw_escape: 'Ein schneller Schwertkämpfer ist jeder Falle des Kundschafters entkommen. Stelle ihn und lerne, wie er sich bewegt.', qo_sw_escape: 'Besiege den schnellen Schwertkämpfer', qdone_sw_escape: 'Der Kundschafter nickt. Du bewegst dich wie Rauch.',
  qn_km_enlightenment: 'Erleuchtung am Gezeitentempel', qd_km_enlightenment: 'Der Geistführer schickt dich zum alten Schrein am Gezeitentempel. Erwecke ihn und höre zu.', qo_km_enlightenment: 'Erwecke den Schrein am Gezeitentempel', qdone_km_enlightenment: 'Die Flut antwortet. Der letzte Schleier fällt.',
  req_special_quest: 'Spezialquest: {n}',
  discovered: 'Entdeckt: {n}', loading: 'Das Land wird kartiert…',
  pin_max: 'Markierungslimit erreicht (10). Erst eine entfernen.', pin_at: 'Markierung bei X {n}', pin_remove: 'Markierung entfernen', travel_loading: 'Reise nach {n}…', travel_to: 'Reisen nach {n}?', travel_off: '{n} ist noch nicht aktiviert', travel_go: 'Reisen', travel_cancel: 'Abbrechen', travel_blocked: 'Reisen jetzt nicht möglich',
  leg_village: 'Dorf', leg_temple: 'Tempel', leg_camp: 'Lager', leg_place: 'Ort',
  tab_map: 'Karte', tab_inventory: 'Inventar', tab_equipment: 'Ausrüstung', tab_skills: 'Fähigkeiten',
  tab_skilltree: 'Skilltree', tab_quests: 'Quests', tab_character: 'Charakter',
  tab_karma: 'Karma & Yin-Yang', tab_settings: 'Einstellungen',
  tab_journal: 'Tagebuch', journal_you: 'Wanderer', journal_empty: 'Noch keine Szenen. Sprich mit Menschen, ihre Gespräche stehen dann hier.', journal_count: '{n} Szenen', journal_search: 'Suchen…', journal_none: 'Nichts gefunden.', journal_other: 'Sonstige', journal_accept: 'Annahme', journal_done: 'Abschluss',
  t_continue: 'Fortsetzen', t_load: 'Spielstand laden', t_new: 'Neues Spiel', t_damaged: 'Beschädigt', t_shr: 'Schreine', t_def: 'Gegner besiegt', ok: 'Ja', slot_main: 'Hauptspielstand', slot_backup: 'Automatische Sicherung', slot_rp: 'Wiederherstellungspunkt {n}',
  t_load_ask: 'Spielstand vom {a} laden (Spielzeit {b})? Nichts wird gelöscht: dein aktueller Stand nimmt den Platz dieses Standes ein.',
  t_new_ask: 'Neues Spiel beginnen? Dein aktueller Stand wird Wiederherstellungspunkt 1. Der älteste Wiederherstellungspunkt wird gelöscht.',
  t_broken: 'Der Hauptspielstand ist beschädigt. Wähle einen Wiederherstellungspunkt oder beginne ein neues Spiel.',
  set_save: 'Spielstand', set_wipe: 'Spielstand löschen', set_wipe_ask: 'Gesamten Fortschritt löschen? Das lässt sich nicht rückgängig machen.', set_wipe_yes: 'Löschen', set_wipe_no: 'Abbrechen',
  pv_yes: 'Speicher geschützt: der Browser behält deinen Spielstand.', pv_no: 'Speicher nicht geschützt: der Browser kann ihn löschen. Füge das Spiel zum Home-Bildschirm hinzu und exportiere regelmäßig.', pv_unknown: 'Speicherschutz unbekannt. Bitte regelmäßig exportieren.',
  pv_ios: 'Hinweis: Die Home-Bildschirm-App hat einen eigenen Speicher. Erst in Safari exportieren, dann in der App importieren.',
  back: 'Zurück', bk_title: 'Sicherung', bk_hint: 'Export speichert deinen Fortschritt als Datei (Teilen-Menü → In Dateien sichern). Mach das regelmäßig: der Browser kann lokale Daten löschen.', bk_last: 'Letzter Export', bk_never: 'nie',
  bk_export: 'Spielstand exportieren', bk_import: 'Spielstand importieren', bk_due: 'Zeit für eine Sicherung: bitte Spielstand exportieren.', bk_none: 'Kein gültiger Spielstand zum Exportieren.',
  bk_shared: 'Spielstand exportiert.', bk_dl: 'Spielstanddatei heruntergeladen.', bk_cancel: 'Export abgebrochen.', bk_bad: 'Das ist keine gültige Samurai-Wanderer-Spielstanddatei.',
  bk_sum: 'Die Datei ist beschädigt (Prüfsumme falsch). Nichts wurde geändert.', bk_new: 'Die Datei stammt aus einer neueren Spielversion. Nichts wurde geändert.', bk_fail: 'Import fehlgeschlagen. Nichts wurde geändert.',
  bk_ask: 'Spielstand vom {a} importieren (Spielzeit {b}, Level {c})? Dein aktueller Stand wird Wiederherstellungspunkt 1. Der älteste Wiederherstellungspunkt wird gelöscht.',
  set_lang: 'Sprache', lang_en: 'English', lang_de: 'Deutsch',
  reg_0: 'Dorf Hinode', reg_1: 'Bambuswald', reg_2: 'Bergschrein', reg_3: 'Westlicher Wald',
  reg_4: 'Spiegelsee', reg_5: 'Eisgipfel', reg_6: 'Vergessene Ruinen', reg_7: 'Banditenlager', reg_8: 'Hohlhöhlen', reg_9: 'Mondscheinhain', poi_grove: 'Mondscheinhain', shr_grove: 'Hainschrein', reg_10: 'Steingarten', reg_11: 'Schilfmarsch', poi_garden: 'Steingarten', poi_marsh: 'Schilfmarsch', shr_garden: 'Gartenschrein', shr_marsh: 'Marschschrein',
  reg_12: 'Frostgipfel', reg_13: 'Glutkrater', reg_14: 'Staubdünen', reg_15: 'Sonnenküste', reg_16: 'Karsttürme', poi_frost: 'Frostgipfel', poi_ember: 'Glutkrater', poi_dunes: 'Staubdünen', poi_coast: 'Sonnenküste', poi_karst: 'Karsttürme',
  shr_frost: 'Frostschrein', shr_ember: 'Kraterschrein', shr_dunes: 'Dünenschrein', shr_coast: 'Küstenschrein', shr_karst: 'Turmschrein', shr_peak: 'Gipfelschrein', shr_windspire: 'Windschrein', shr_cloudspire: 'Wolkenschrein', poi_windspire: 'Windturm', poi_cloudspire: 'Wolkenturm', poi_peakvillage: 'Bergdorf', poi_temple: 'Himmelstempel',
  poi_village: 'Dorf Hinode', poi_huts: 'Verlassene Hütten', poi_shrine: 'Großer Schrein', poi_dungeongate: 'Vergessenes Schrein-Tor',
  poi_hermit: 'Einsiedlerhütte', poi_lake: 'Spiegelsee', poi_lookout: 'Aussichtspunkt',
  poi_falls: 'Wasserfall', poi_ruins: 'Alte Tempelruinen', poi_camp: 'Banditenlager',
  poi_cave: 'Höhlentempel', poi_fishers: 'Fischerhütten',
  combat_attack: 'Schlag', combat_heavy: 'Schwer', combat_ranged: 'Fern', combat_block: 'Blocken', combat_dodge: 'Ausweichen',
  combat_special: 'Spezial', combat_breath: 'Atmen', sprint: 'Sprint', combat_victory: 'Sieg', combat_defeat: 'Besiegt',
  combat_lock: 'Ziel', lock_on: 'Zielsperre: AN', lock_off: 'Zielsperre: AUS', lock_on_short: 'Ziel', lock_off_short: 'Frei', combat_charge: 'AUFGELADENER SCHLAG', combat_charge_hint: 'Schwer halten zum Aufladen', combat_phase: 'Phase {n}!', combat_parry: 'Parade!', combat_counter: 'Konter!', combat_noki: 'Zu wenig Ausdauer',
  combat_dodge_ok: 'Ausgewichen', combat_guard_break: 'Deckung gebrochen',
  dir_0: 'N', dir_1: 'NO', dir_2: 'O', dir_3: 'SO', dir_4: 'S', dir_5: 'SW', dir_6: 'W', dir_7: 'NW',
  hud_hp: 'LP', hud_ki: 'Ausdauer', hud_low: 'KRITISCH',
  enemy_bandit: 'Bandit', enemy_ronin: 'Ronin', enemy_samurai: 'Samurai', enemy_spearman: 'Speerkämpfer',
  enemy_shadow: 'Schattenclan-Assassine', amb_warn: 'Hinterhalt des Schattenclans!', enemy_swift: 'Schneller Schwertkämpfer', enemy_armored: 'Gepanzerter Krieger', enemy_elite: 'Elitewache', enemy_boss: 'Banditenanführer', enemy_boss_warden: 'Wächter der Ruinen', enemy_boss_monk: 'Mönch der Eisgipfel', enemy_boss_oni: 'Höhlen-Oni',
  time_morning: 'Morgen', time_noon: 'Mittag', time_evening: 'Abend', time_night: 'Nacht',
  br_sm: 'Schwertmeister', br_sw: 'Schattenkrieger', br_df: 'Verteidiger', br_km: 'Ausdauer-Meister',
  st_hp: 'Leben', st_ki: 'Ausdauer', st_atk: 'Angriff', st_def: 'Verteidigung', st_end: 'Ausdauer', st_crit: 'Krit. Chance',
  kr_neutral: 'Neutral', kr_honored: 'Geehrt', kr_revered: 'Verehrt', kr_distrusted: 'Beargwöhnt', kr_despised: 'Verachtet',
  relations_title: 'Beziehungen zu NPCs', rel_trusted: 'Vertraut', rel_friendly: 'Freundlich', rel_neutral: 'Neutral', rel_wary: 'Vorsichtig', rel_hostile: 'Feindselig',
  kr_hint: 'Anderen helfen und Banditen aufhalten erhöht das Karma. Dieselbe Tat zählt jedes Mal weniger.',
  yy_hint: 'Yang wächst durch schwere Angriffe und Techniken. Yin wächst durch Paraden, Ausweichen, Blocken und ruhiges Stehen im Kampf. Jeder Kampf zählt nur wenig. Wird beim Lernen von Skilltree-Fähigkeiten verbraucht.',
  coins: 'Ryō', empty: 'Leer', none: 'Kein Bonus', talk: 'Sprechen', max_lvl: 'Maximale Stufe',
  map_zoom_hint: 'Zwei Finger: zoomen. Ein Finger: verschieben.',
  sp: 'Fähigkeitspunkte', ap: 'Attributpunkte', lvl: 'Stufe'
});

// Chunk 2 (Phase 6a-2): Gegenstände, Ausrüstung, Händler, Schmied, Skills, Essence.
Object.assign(SW.TEXT.de, {
  bag_empty: 'Dein Beutel ist leer. Öffne Truhen, um Gegenstände zu finden.', unequip: 'Ablegen', found: 'Gefunden:', found_coins: '{n} Ryō',
  rar_common: 'Gewöhnlich', rar_uncommon: 'Ungewöhnlich', rar_rare: 'Selten', rar_epic: 'Episch', rar_legendary: 'Legendär',
  ty_weapon: 'Waffe', ty_armor: 'Rüstung', ty_res: 'Ressource', equipped_total: 'Gesamter Ausrüstungsbonus',
  eqs_main: 'Hauptwaffe', eqs_side: 'Nebenwaffe', eqs_helm: 'Helm', eqs_armor: 'Rüstung', eqs_gloves: 'Handschuhe', eqs_boots: 'Schuhe',
  fx_atk: 'Schaden +{n}%', fx_crit: 'Krit. Chance +{n}%', fx_hp: 'Leben +{n}', fx_def: 'Verteidigung +{n}',
  fx_fast: 'Erholung {n}% schneller', fx_slow: 'Erholung {n}% langsamer',
  fx_dodge_up: 'Ausweich-Abklingzeit +{n}%', fx_dodge_dn: 'Ausweich-Abklingzeit -{n}%',
  fx_ambush: 'Hinterhalt-Schaden +{n}%', fx_counter: 'Konterschaden +{n}%', fx_kicost: 'Ausdauer-Kosten -{n}%',
  fx_kiregen: 'Ausdauer-Regeneration +{n}%', fx_critdmg: 'Kritischer Schaden +{n}%', fx_parry: 'Paradefenster +{n} ms',
  upg: 'Verbessern', no_fit: 'Nichts in deinem Beutel passt in diesen Platz.',
  it_katana_worn: 'Abgenutztes Katana', itd_katana_worn: 'Eine zerschlissene Klinge. Verlässlich, mehr nicht.',
  it_katana_steel: 'Stahl-Katana', itd_katana_steel: 'Gut gefalteter Stahl mit scharfer Schneide.',
  it_katana_temper: 'Gehärtetes Katana', itd_katana_temper: 'Gehärtete Schneide, ausbalanciert für präzise Schnitte.',
  it_nodachi: 'Nodachi', itd_nodachi: 'Riesiges Zweihandschwert. Schlägt hart, erholt sich langsam.',
  it_spear: 'Yari-Speer', itd_spear: 'Bestraft Gegner, die zum Angriff ausholen.',
  it_naginata: 'Naginata', itd_naginata: 'Gebogene Stangenwaffe mit nachsichtiger Parade.',
  it_tanto: 'Tanto', itd_tanto: 'Kurzer Dolch. Findet Schwachstellen.',
  it_wakizashi: 'Wakizashi', itd_wakizashi: 'Begleitklinge. Schnellere Erholung.',
  it_tanto_night: 'Nacht-Tanto', itd_tanto_night: 'Schwarzer Dolch aus den alten Ruinen.',
  it_hat_straw: 'Strohhut', itd_hat_straw: 'Schützt vor der Sonne, sonst kaum.',
  it_helm_iron: 'Eisenhelm', itd_helm_iron: 'Schlichte Eisenkappe.',
  it_helm_kabuto: 'Kabuto', itd_helm_kabuto: 'Samurai-Kriegshelm.',
  it_kimono: 'Reisekimono', itd_kimono: 'Einfache Stoffkleidung.',
  it_armor_light: 'Leichte Samurai-Rüstung', itd_armor_light: 'Lackierte Platten, beweglich.',
  it_armor_heavy: 'Schwere Samurai-Rüstung', itd_armor_heavy: 'Volle Plattenrüstung. Robust, aber Ausweichen dauert länger.',
  it_gloves_cloth: 'Stoffwickel', itd_gloves_cloth: 'Handwickel.',
  it_kote_leather: 'Leder-Kote', itd_kote_leather: 'Geschmeidige Unterarmschützer.',
  it_kote_iron: 'Eisen-Kote', itd_kote_iron: 'Schwere gepanzerte Handschuhe.',
  it_tabi: 'Tabi-Socken', itd_tabi: 'Stoffschuhe mit getrennter Zehe.',
  it_boots_leather: 'Lederstiefel', itd_boots_leather: 'Leicht und leise.',
  it_boots_iron: 'Eisenbeinschienen', itd_boots_iron: 'Schienbeinschützer mit Eisenplatten.',
  it_katana_counter: 'Konterzahn', itd_katana_counter: 'Klinge des Banditenanführers. Konterangriffe treffen weit härter.',
  it_katana_shadow: 'Klinge des Schattenclans', itd_katana_shadow: 'Von Schattenclan-Assassinen fallen gelassen. Leicht, schlägt schnell aus dem Hinterhalt zu.', drop_wpn: 'Fallen gelassen: {n}',
  it_katana_moon: 'Mondlichtklinge', itd_katana_moon: 'Ausdauer fließt frei: Techniken kosten weniger, Ausdauer kehrt schneller zurück.',
  it_nodachi_reaper: 'Schnitter-Nodachi', itd_nodachi_reaper: 'Langsam, aber jeder kritische Treffer schneidet tiefer.',
  it_wood: 'Holz', itd_wood: 'Baumaterial für Reparaturen.', it_iron: 'Eisen', itd_iron: 'Roheisen für den Schmied.',
  it_stone: 'Stein', itd_stone: 'Baumaterial.', it_herb: 'Heilkraut', itd_herb: 'Wird von Heilern und Dorfbewohnern gebraucht.',
  it_rice: 'Reis', itd_rice: 'Ein Bündel reifer Reishalme.',
  buy: 'Kaufen', sell: 'Verkaufen', shop_upgrade: 'Verbessern', shop_craft: 'Herstellen', craft: 'Herstellen', upgrade: 'Verbessern',
  shop_repair: 'Reparieren', repair_none: 'Alle Waffen sind in gutem Zustand.', repair_bag: 'Im Beutel',
  cannot_sell: 'Nicht verkäuflich', nothing_sell: 'Nichts zu verkaufen.', cost: 'Kosten', owned: 'Besitz',
  up_hint_w: 'Pro Stufe: Schaden +5%.', up_hint_a: 'Pro Stufe: Verteidigung +0,25.', drop_iron: 'Eisen gefunden: ×{n}', fx_rwind: 'Fernkampf-Ausholen -{n}%',
  no_upgrade: 'Du besitzt keine Waffe oder Rüstung zum Verbessern.',
  npc_weapon: 'Waffenhändler', npc_armor: 'Rüstungshändler', npc_general: 'Allgemeiner Händler', npc_herb: 'Kräuterhändlerin', npc_smith: 'Schmied',
  hi_weapon: 'Feine Klingen für einen wandernden Schwertkämpfer.', hi_armor: 'Gute Rüstung hält dich am Leben.',
  hi_general: 'Holz, Eisen, Stein. Was immer du brauchst.', hi_herb: 'Kräuter für Heiler und Kranke.',
  hi_smith: 'Ich schmiede und verbessere Ausrüstung. Bring Eisen und Ryō.',
  drop_got: 'Legendärer Gegenstand: {n}', gather: 'Sammeln', gather_full: 'Inventar voll – zuerst Platz schaffen.',
  pickup: 'Aufheben', loot_picked: 'Aufgehoben: {n}', loot_spawn: 'Beute erschienen: {n}', boss_loot_spawn: 'Boss-Beute erschienen: {n}',
  loot_ground: 'Beute am Boden', drop_ground: 'Am Boden: {n}', bag_full_loot: 'Inventar voll – der Gegenstand bleibt am Boden.', boss_drop_label: 'BOSS-BEUTE', use: 'Benutzen', hp_full: 'Leben ist bereits voll.', chop: 'Hacken', need_weapon: 'Du brauchst eine Waffe zum Hacken.', npc_elder: 'Dorfältester', npc_hermit: 'Einsiedler', npc_fisher: 'Fischer', npc_watch: 'Nachtwächter',
  dl_watch_neu: 'Ruhige Nächte sind selten. Südlich des Dorfes streift nach Einbruch der Dunkelheit etwas umher.',
  dl_watch_pos: 'Hinode schläft ruhiger mit dir. Hilfst du mir heute Nacht noch einmal?',
  dl_watch_neg: 'Halte Abstand. Ich beobachte dich, Wanderer.',
  qn_watch1: 'Schatten auf der Straße', qd_watch1: 'Ein maskierter Schwertkämpfer spukt nachts auf der Straße südlich des Dorfes. Finde ihn und mach dem ein Ende. Ich spreche nur nachts.', qo_watch1: 'Besiege den Nachtjäger südlich des Dorfes (nur nachts)', qdone_watch1: 'Die Straße ist ruhig. Danke, Wanderer.',
  karma_price: 'Karma-Preis: {n}',
  refuse_herb: 'Ich bediene dich nicht. Deine Taten sind hier bekannt.', refuse_general: 'Nicht für dich. Verlass meinen Stand.', refuse_armor: 'Für dich schmiede ich keine Rüstung. Geh.',
  npc_sage: 'Tempelweiser', dl_sage_neu: 'Der Tempel öffnet seine Tore dem, der achtsam wandert.', dl_sage_pos: 'Dein Name wird selbst hier in den Wolken freundlich gesprochen. Setz dich zu mir.', dl_sage_neg: 'Der Tempel kennt dich nicht.',
  qn_sage1: 'Wind über den Türmen', qd_sage1: 'Der Windschrein auf dem westlichen Turm schweigt seit Jahren. Überquere die Brücken und bete dort.', qo_sage1: 'Bete am Windschrein (Westturm)', qdone_sage1: 'Ich habe den Wind zurückkehren gefühlt. Danke, Wanderer.',
  sk_sm1: 'Scharfe Schneide', skd_sm1: 'Schwertschaden +10%.',
  sk_sm2: 'Flinke Klinge', skd_sm2: 'Erholung nach Angriffen 10% kürzer.',
  sk_sm3: 'Scharfes Auge', skd_sm3: 'Chance auf kritische Treffer +5%.',
  sk_sm4: 'Doppelschlag', skd_sm4: 'Zwei schnelle Hiebe hintereinander. Kostet Ausdauer.',
  sk_sm5: 'Eisenspalter', skd_sm5: 'Gewaltiger Hieb von oben, der Deckung bricht. Kostet Ausdauer.',
  sk_sw1: 'Flinker Fuß', skd_sw1: 'Ausweich-Abklingzeit 20% kürzer.',
  sk_sw2: 'Hinterhalt', skd_sw2: 'Treffer während des Angriffsausholens verursachen +30% Schaden.',
  sk_sw4: 'Stiller Atem', skd_sw4: 'Ruhe im Kampf stellt Ausdauer 30% schneller wieder her.',
  sk_sw3: 'Schattenschritt', skd_sw3: 'Entschlüpfen und zuschlagen. Kurze Unverwundbarkeit. Kostet Ausdauer.',
  sk_sw5: 'Schattensturm', skd_sw5: 'Drei schnelle Hiebe, die Deckung ignorieren. Kostet Ausdauer.',
  sk_df1: 'Gehärteter Körper', skd_df1: 'Maximales Leben +15.',
  sk_df2: 'Feste Deckung', skd_df2: 'Geblockte Treffer verursachen nur 10% Schaden.',
  sk_df3: 'Perfektes Timing', skd_df3: 'Paradefenster 0,1 s länger.',
  sk_df4: 'Konter-Meister', skd_df4: 'Konterangriffe verursachen +40% Schaden.',
  sk_df5: 'Heilung', skd_df5: 'Stellt Leben wieder her. Kostet Ausdauer.',
  sk_km1: 'Tiefes Reservoir', skd_km1: 'Maximales Ausdauer +20.',
  sk_km2: 'Fließendes Ausdauer', skd_km2: 'Ausdauer-Regeneration +50%.',
  sk_km3: 'Effizientes Ausdauer', skd_km3: 'Ausdauer-Kosten von Techniken -20%.',
  sk_km4: 'Ausdauer-Welle', skd_km4: 'Energiewelle, die Deckung ignoriert. Kostet Ausdauer.',
  sk_km5: 'Atem des Himmels', skd_km5: 'Ruhe im Kampf stellt Ausdauer doppelt so schnell wieder her.',
  sk_cross: 'Himmlisches Kreuz', skd_cross: 'Geheimtechnik des Banditenanführers. Zwei vernichtende Hiebe. Kostet Ausdauer.',
  sk_ironwill: 'Eiserner Wille', skd_ironwill: 'Geheimtechnik des Bergwächters. Ein konzentrierter, guardbrechender Hieb. Kostet Ausdauer.',
  sk_stillwater: 'Stilles Wasser', skd_stillwater: 'Geheimtechnik des Tempelmönchs. Ein präziser Hieb mit kurzem Ausweichfenster. Kostet Ausdauer.',
  sk_oniwrath: 'Zorn des Oni', skd_oniwrath: 'Geheimtechnik des Oni. Zwei verheerende schwere Hiebe. Kostet Ausdauer.',
  active: 'Aktiv', passive: 'Passiv', secret: 'Geheimtechniken', learn: 'Lernen', learned: 'Gelernt',
  reset: 'Fähigkeiten zurücksetzen', reset_ask: 'Alle Fähigkeiten zurücksetzen? Du erhältst deine Fähigkeitspunkte zurück, Essence geht verloren.',
  sk_sc_wind: 'Windschnitt', skd_sc_wind: 'Schriftrollen-Technik. Schneller Schnitt, der die Deckung ignoriert. Kostet Ausdauer.',
  sk_sc_mount: 'Berghut', skd_sc_mount: 'Schriftrollen-Technik. Gefestigter Hieb mit kurzer Unverwundbarkeit. Kostet Ausdauer.',
  scr_unread: 'Alte Schriftrolle (nicht lesbar)', scr_found: 'eine alte Schriftrolle. Der Meister im Tempel des Steingartens kann sie lesen.',
  npc_master: 'Meister', train_hint: 'Trainingsplatz: Die Puppen schlagen nicht zurück.', hi_master: 'Bring mir alte Schriftrollen. Ich kann sie entziffern, wenn dein Yin und Yang stark genug sind.', master_scrolls: 'Gefundene Schriftrollen lesen', master_none: 'Du trägst keine Schriftrollen.', decipher: 'Entziffern', st_need_master: 'Skilltree gesperrt. Besuche den Meister im Tempel des Steingartens, damit er ihn dir erklärt.', master_teach: 'Der Meister erklärt: Skillpunkte und Essence öffnen den Skilltree. Vier Wege: Schwertmeister, Schattenkrieger, Verteidiger, Ausdauer-Meister. Passive Fähigkeiten wachsen in drei Stufen, aktive Techniken füllen zwei Slots, Spezialfähigkeiten brauchen Zusatzbedingungen (Level, Karma, Yin/Yang oder Quests). Yin und Yang sind dauerhafte Werte und werden nicht ausgegeben. Öffne den Skilltree im Menü. Skilltree freigeschaltet.',
  cost_yin: 'Yin {n} erforderlich', cost_yang: 'Yang {n} erforderlich', cost_balance: 'Yin und Yang ausgeglichen, beide {n}+ erforderlich',
  req_lvl: 'Stufe {n}', req_yin: 'Yin {n}+', req_yang: 'Yang {n}+', req_karma: 'Karma {n}+',
  req_balance: 'Yin und Yang ausgeglichen, beide {n}+', req_sp: '{n} Fähigkeitspunkt(e)',
  ess: 'Essence',
  lv_up: 'Stufe {n}!', slot: 'Platz {n}', auto_slot: 'Auto-Skill {n}', auto_skills_hint: 'Ausgewählte Skills lösen im Kampf automatisch aus. Separate Skill-Buttons werden nicht benötigt.', slot_empty: 'Leer', equip: 'Ausrüsten',
  dur: 'Haltbarkeit', dur_inf: 'Unzerbrechlich', wpn_broke: '{n} ist zerbrochen und wurde in deinen Beutel gelegt!', equipped: 'Ausgerüstet', repair_required: 'Defekt – beim Schmied reparieren.', already_owned: 'Bereits im Besitz: {n}', sort: 'Sortierung', sort_type: 'Art', sort_rar: 'Seltenheit', sort_dur: 'Haltbarkeit', sort_name: 'Name',
  no_active: 'Noch keine aktiven Techniken gelernt.', activate: 'Freischalten',
  secret_ready: 'Geheimtechnik bereit zum Freischalten!', secret_got: 'Geheimtechnik gefunden: {n}',
  ki_cost: 'Ausdauer {n}', no_passive: 'Noch keine passiven Fähigkeiten gelernt.'
});

// Chunk 3 (Phase 6a-3): Dialoge, Quests, Dorf Hinode, Schreine, Status.
Object.assign(SW.TEXT.de, {
  dl_elder_neu: 'Wanderer. Banditen machen unsere Straßen unsicher. Hilfst du uns?',
  dl_elder_pos: 'Geehrter Wanderer! Das Dorf spricht gut von dir. Bitte, setz dich.',
  dl_elder_neg: 'Du bist hier nicht willkommen. Dein Name bringt Furcht, nicht Hoffnung.',
  dl_hermit_neu: 'Nur wenige steigen so hoch. Der Bergschrein ist still geworden.',
  dl_hermit_pos: 'Dein Schritt ist leicht, Freund. Die Schreine werden dich hören.',
  dl_hermit_neg: 'Ich spüre einen Schatten auf dir. Doch der Schrein weist niemanden ab.',
  dl_fisher_neu: 'Der See gibt, der See nimmt. Mein Junge ist krank.',
  dl_fisher_pos: 'Du bist der, der Menschen hilft. Bitte, ich brauche dich noch einmal.',
  dl_master_neu: 'Der Banditenanführer trug ein Bruchstück einer uralten Schrift bei sich. Die verstreuten Zeichen weisen auf ein versiegeltes Tor in den Vergessenen Ruinen.', dl_master_pos: 'Du hast die Zeichen gefunden. Bring mir ihre vollständige Reihenfolge, dann kann ich dir zeigen, was sie bedeuten.', dl_master_neg: 'Dein Ruf beunruhigt mich. Doch die alte Schrift ist wichtiger als unser Streit.',
  dl_fisher_neg: 'Ich habe wenig. Nimm es mir nicht.',
  q_offer: 'Quest', q_report: 'Melden', q_accept: 'Annehmen', q_back: 'Zurück', q_complete: 'Abschließen',
  q_refuse: 'Der Älteste gibt dir keine Arbeit. Gewinne zuerst Vertrauen zurück.',
  q_locked: 'Benötigt', q_new: 'Neue Quest: {n}', q_done: 'Quest abgeschlossen: {n}',
  q_none: 'Noch keine Quests. Sprich mit den Leuten.', q_active: 'Aktiv', q_finished: 'Abgeschlossen',
  qs_active: 'In Arbeit', qs_ready: 'Bereit zur Abgabe', qs_done: 'Erledigt',
  q_goal: 'Ziel', q_reward: 'Belohnung', q_choose: 'Wähle:', q_from: 'Von',
  qn_elder1: 'Der Bandit am Tor', qd_elder1: 'Ein Bandit lauert nahe dem Dorf und beraubt Reisende. Vertreibe ihn.',
  qo_elder1: 'Besiege den Banditen nahe dem Dorf', qdone_elder1: 'Die Straße ist wieder sicher. Wir danken dir.',
  qn_elder2: 'Den Zaun wiederaufbauen', qd_elder2: 'Unser Zaun ist kaputt. Bring 6 Holz. Truhen im Bambuswald enthalten welches, der Händler verkauft es.',
  qo_elder2: 'Bring dem Ältesten Holz', qdone_elder2: 'Das hält. Das Dorf wird sicherer.',
  qn_elder7: 'Ronin auf dem Kamm', qd_elder7: 'Ein Ronin lagert nördlich des Dorfes und erschreckt die Bauern. Vertreibe ihn.', qo_elder7: 'Besiege den Ronin nördlich des Dorfes', qdone_elder7: 'Die Bauern können wieder schlafen.',
  qn_elder8: 'Gebet im Hain', qd_elder8: 'Der Schrein im Mondhain ist verwaist. Bete dort für das Dorf.', qo_elder8: 'Bete am Schrein im Mondhain', qdone_elder8: 'Der Hain ist in Frieden. Gut.',
  qn_elder9: 'Die Späher des Anführers', qd_elder9: 'Ein Banditenspäher beobachtet unsere Wege für den Anführer. Erledige ihn, bevor du dem Anführer gegenübertrittst.', qo_elder9: 'Besiege den Banditenspäher', qdone_elder9: 'Keine fremden Augen mehr. Jetzt steht dir der Anführer offen.',
  qn_elder3: 'Der Banditenanführer', qd_elder3: 'Der Anführer des Banditenlagers in den Westwäldern hält die Gegend in Furcht. Mach dem ein Ende. Nur für die, denen wir vertrauen.',
  qo_elder3: 'Besiege den Banditenanführer in den Westwäldern', qdone_elder3: 'Der Anführer ist gefallen! Du bist ein Held von Hinode.',
  qn_elder4: 'Die Verwundeten versorgen', qd_elder4: 'Mehrere Dorfbewohner wurden von den Banditen verletzt. Bring 3 Heilkräuter. Die Kräuterhändlerin verkauft sie.',
  qo_elder4: 'Bring dem Ältesten Heilkräuter', qdone_elder4: 'Die Verwundeten werden genesen. Einige Geflohene kehren heim.',
  qn_elder5: 'Die Häuser reparieren', qd_elder5: 'Dächer sind kaputt, Wände eingerissen. Bring 10 Holz, damit wir die Haupthäuser ausbessern können.',
  qo_elder5: 'Bring dem Ältesten Holz', qdone_elder5: 'Hämmer klingen wieder. Die Haupthäuser stehen fest.',
  qn_elder6: 'Die Schmiede neu entfachen', qd_elder6: 'Der Schmied hat kein Eisen, um seine Esse anzufeuern. Bring 5 Eisen.',
  qo_elder6: 'Bring dem Ältesten Eisen', qdone_elder6: 'Die Esse brennt wieder. Hinode lebt.',
  vg_title: 'Dorf Hinode', vg_next: 'Als Nächstes', vg_done: 'Vollständig wiederhergestellt',
  vg_0: 'Von Banditen besetzt', vg_1: 'Befreit', vg_2: 'Erste Hilfe geleistet', vg_3: 'Haupthäuser repariert',
  vg_4: 'Schmiede neu entfacht', vg_5: 'Vollständig wiederhergestellt', vg_up: 'Hinode: {n}',
  vgn_0: 'Besiege den Banditen am Tor', vgn_1: 'Die Verwundeten versorgen (Ältester)', vgn_2: 'Die Häuser reparieren (Ältester)',
  vgn_3: 'Die Schmiede neu entfachen (Ältester)', vgn_4: 'Den Zaun wiederaufbauen (Ältester)',
  qn_hermit1: 'Den Bergschrein erwecken', qd_hermit1: 'Reise zum Großen Schrein im Nordosten und bete dort.',
  qo_hermit1: 'Bete am Bergschrein', qdone_hermit1: 'Ich spüre es. Der Berg spricht wieder. Danke.',
  qn_fisher1: 'Medizin für meinen Sohn', qd_fisher1: 'Mein Sohn hat Fieber. Die Kräuterhändlerin im Dorf verkauft Heilkräuter. Bitte bring 2.',
  qo_fisher1: 'Bring dem Fischer Heilkräuter', qdone_fisher1: 'Du hast die Kräuter. Was verlangst du dafür?',
  qc_fisher1_free: 'Umsonst geben', qc_fisher1_sell: 'Bezahlung verlangen',
  qn_main_glyphs: 'Die vergessene Schrift', qd_main_glyphs: 'Zwölf uralte Zeichen aus Stein sind über weit entfernte Regionen verstreut. Finde jedes Zeichen, trage seinen Buchstaben im Wörterbuch ein und kehre zu mir zurück.', qo_main_glyphs: 'Finde alle 12 vergessenen Schriftzeichen', qdone_main_glyphs: 'Die Buchstaben ergeben die Worte „THE GATE OPENS“ – auf Deutsch: „Das Tor öffnet sich.“ Ich weiß, wo der vergessene Eingang liegt.',
  qn_main_gate: 'Der verborgene Eingang', qd_main_gate: 'Die Zeichen haben einen Eingang in den Vergessenen Ruinen enthüllt. Finde das versiegelte Tor und öffne es. Kehre danach zu mir zurück.', qo_main_gate: 'Öffne das vergessene Tor in den Ruinen', qdone_main_gate: 'Das Tor ist offen. Dahinter liegt ein Ort, der auf keiner bekannten Karte verzeichnet ist. Dort beginnt die letzte Spur.',
  glyph_book: 'Altes Wörterbuch', glyph_found: 'Altes Schriftzeichen entdeckt', glyph_letter: 'Übersetzter Buchstabe: {n}', glyph_count: 'Gefundene Zeichen: {n}', glyph_unknown: 'Noch nicht entdeckt', glyph_phrase: 'THE GATE OPENS – DAS TOR ÖFFNET SICH', glyph_book_hint: 'Die Buchstaben sind in der Reihenfolge der alten Inschrift geordnet.', read_glyph: 'Inschrift lesen', open_gate: 'Tor untersuchen', gate_locked_hint: 'Das Tor ist erschienen. Sprich zuerst mit dem Meister.', gate_need_quest: 'Der Meister hat dich noch nicht gebeten, das Tor zu öffnen.', gate_opened: 'Das uralte Tor öffnet sich. Dahinter liegt ein vergessener Durchgang.', gate_title: 'Das vergessene Tor', glyph_title: 'Uraltes Schriftzeichen', q_story: 'Hauptgeschichte',
  pray: 'Beten', shrine_on: 'Schrein erweckt: {n}', shrine_found: 'Schrein gefunden: {n}', shrine_travel: 'Gereist nach {n}',
  travel: 'Reisen', travel_none: 'Noch nicht erweckt. Bete zuerst am Schrein.',
  travel_hint: 'Tippe auf der Karte einen erweckten Schrein an, um dorthin zu reisen.',
  shrine_state_on: 'Erweckt', shrine_state_off: 'Ruhend',
  shr_village: 'Schrein von Hinode', shr_bamboo: 'Bambusschrein', shr_mountain: 'Bergschrein', shr_hermit: 'Einsiedlerschrein',
  shr_lookout: 'Aussichtsschrein', shr_fishers: 'Seeschrein', shr_ruins: 'Ruinenschrein', shr_cave: 'Höhlenschrein',
  req_skill: '{n}', req_ess: '{n}',
  st_locked: 'Gesperrt', st_ready: 'Bereit', st_active: 'Freigeschaltet'
});

// Phase 2b: neue Bossbelohnungen
Object.assign(SW.TEXT.de, {
  it_tanto_warden: 'Klinge des Wächters', itd_tanto_warden: 'Dolch des Ruinenwächters. Schlägt aus dem Schatten hart zu.',
  it_naginata_monk: 'Gipfel-Naginata', itd_naginata_monk: 'Stangenwaffe des Eisgipfel-Mönchs. Weite Parade, brutale Konter.',
  it_armor_oni: 'Oni-Rüstung', itd_armor_oni: 'Lackierte Rüstung des Höhlen-Onis. Zäh und unerbittlich.'
});

// Phase 4c: Fernkampf und Masken
Object.assign(SW.TEXT.de, {
  eqs_ranged: 'Fernkampfwaffe', eqs_mask: 'Maske', fx_rdmg: 'Fernkampfschaden {n}', fx_rrec: 'Abklingzeit {n} s', fx_rwind: 'Fernkampf-Ausholen -{n}%',
  it_shuriken: 'Shuriken', itd_shuriken: 'Wurfsterne. Schnelle, leichte Treffer aus der Distanz.',
  it_shuriken_steel: 'Stahl-Shuriken', itd_shuriken_steel: 'Ausgewogene Wurfsterne. Treffen härter und manchmal kritisch.',
  it_bow_hankyu: 'Hankyu-Kurzbogen', itd_bow_hankyu: 'Kompakter Bogen. Langsam gespannt, trifft hart.',
  it_bow_yumi: 'Yumi-Langbogen', itd_bow_yumi: 'Hoher asymmetrischer Bogen. Kraftvolle, präzise Schüsse.',
  it_mask_cloth: 'Stoffmaske', itd_mask_cloth: 'Einfaches Gesichtstuch.',
  it_mask_oni_half: 'Halbe Oni-Maske', itd_mask_oni_half: 'Wilde, lackierte Halbmaske.',
  it_mask_kitsune: 'Ausdauertsune-Maske', itd_mask_kitsune: 'Fuchsmaske. Leichtfüßig und scharf für Hinterhalte.'
});

// Phase 7d: Gefangene im Banditenlager
Object.assign(SW.TEXT.de, { npc_prisoner: 'Gefangener', dl_prisoner_neu: 'Bitte. Die Banditen halten uns in Käfigen.', dl_prisoner_pos: 'Du bist der Wanderer, von dem man spricht. Bitte hilf mir!', dl_prisoner_neg: 'Bleib weg von mir. Ich weiß, was du bist.' });
for (let i = 1; i <= 3; i++) Object.assign(SW.TEXT.de, {
  ['qn_pris' + i]: 'Gefangener im Käfig ' + i, ['qd_pris' + i]: 'Die Banditen halten mich in diesem Käfig. Besiege die Wache davor, dann bin ich frei.', ['qo_pris' + i]: 'Besiege die Wache des Käfigs',
  ['qdone_pris' + i]: 'Die Wache ist besiegt. Was machst du mit mir?', ['qc_pris' + i + '_free']: 'Freilassen', ['qc_pris' + i + '_sell']: 'Gegen Lösegeld ausliefern'
});

// Phase 27: neue Kartenregionen
Object.assign(SW.TEXT.de, { reg_20: 'Drachenwall', reg_21: 'Tal der Geister', poi_dragonwall: 'Drachenwall', poi_spiritvalley: 'Tal der Geister' });

// Phase 0.56: Schwierigkeitsprofile der Postgame-Pruefungen
Object.assign(SW.TEXT.de, {
  qd_postgame_warden: 'Der Ruinenwaechter kehrt verstaerkt zurueck: deutlich mehr Lebenspunkte, haertere Treffer und schnellere Angriffsketten. Meistere alle drei Kampfphasen.',
  qd_postgame_monk: 'Der Eisengipfel-Moench ist noch widerstandsfaehiger. Seine Angriffe kommen schneller, treffen staerker und lassen weniger Zeit zum Kontern.',
  qd_postgame_oni: 'Der Hoehlen-Oni erreicht seine staerkste Form. Enorme Lebenspunkte, verheerender Schaden und extrem schnelle Angriffsketten machen diese letzte Pruefung zur groessten Herausforderung.'
});

// Phase 0.55: Postgame und 100-Prozent-Fortschritt
Object.assign(SW.TEXT.de, {
  it_blade_heaven: 'Himmelsklinge', itd_blade_heaven: 'Die letzte Klinge. Durch die drei Prüfungen des Meisters verdient.',
  it_armor_celestial: 'Himmlische Rüstung', itd_armor_celestial: 'Die stärkste Rüstung. Belohnung der letzten Prüfung.',
  qn_postgame_warden: 'Prüfung des Wächters', qd_postgame_warden: 'Der Meister fordert dich auf, den Ruinenwächter erneut zu besiegen. Diesmal kämpft er ohne Gnade.', qo_postgame_warden: 'Besiege den Ruinenwächter erneut', qdone_postgame_warden: 'Du hast bewiesen, dass du aus deinen Fehlern gelernt hast. Die Himmelsklinge gehört dir.',
  qn_postgame_monk: 'Prüfung des Gipfels', qd_postgame_monk: 'Der Mönch der Eisengipfel erwartet dich erneut. Meistere seinen Kampf, um die letzte Prüfung zu erreichen.', qo_postgame_monk: 'Besiege den Mönch der Eisengipfel erneut', qdone_postgame_monk: 'Der Gipfelmönch ist gefallen. Der Meister öffnet dir den Weg zur letzten Prüfung.',
  qn_postgame_oni: 'Prüfung des Oni', qd_postgame_oni: 'Stelle dich dem Oni der Höhlen ein zweites Mal. Nur wer ihn besiegt, erhält die himmlische Rüstung.', qo_postgame_oni: 'Besiege den Höhlen-Oni erneut', qdone_postgame_oni: 'Du hast die letzte Prüfung bestanden. Die himmlische Rüstung ist dein.',
  completion_title: 'Weltabschluss', completion_quests: 'Quests', completion_shrines: 'Schreine', completion_scrolls: 'Schriftrollen', completion_bosses: 'Bosse', completion_gear: 'Legendäre Postgame-Ausrüstung'
});

// Phase 29: Audio- und Startbildschirmtexte.
Object.assign(SW.TEXT.de, {
  audio_title: 'Audio', audio_sfx_on: 'Soundeffekte: an', audio_sfx_off: 'Soundeffekte: aus', audio_music_on: 'Musik: an', audio_music_off: 'Musik: aus', audio_volume: 'Lautstärke',
  title_subtitle: 'Eine stille Reise durch eine Welt im Konflikt'
});


// Phase 31: Grafikprofile.
Object.assign(SW.TEXT.de, {
  visual_title: 'Grafikstil', visual_pixel: '16-Bit-Pixel-Art', visual_lite: 'Lite – bisheriger Stil', visual_3d: '3D (Beta) – Boss-Arenen',
  visual_hint: 'Echte 16-Bit-Sprites, strukturierte Bodentexturen und detailreiche Weltobjekte. Lite behält den bisherigen Renderer. 3D lädt Three.js erst bei Auswahl; die offene Welt bleibt im Lite-Renderer.',
  visual_3d_fail: '3D nicht verfügbar: WebGL fehlt oder Three.js lädt nicht. Der Stil bleibt Pixel.',
  jump: 'Springen', climb: 'Klettern',
  dist_title: 'Sichtweite (3D)',
  dist_map: 'Ganze Karte',
  cam_title: 'Kamera (3D)', cam_third: 'Dritte Person', cam_first: 'Erste Person',
  cam_hint: 'Erste Person blendet die eigene Figur aus und legt den Blick auf Augenhoehe. Ziehen dreht, Q/E dreht in Schritten, Bild auf/ab schaut nach oben und unten. Taste V wechselt beim Laufen.',
  dist_hint: 'Wie viele Chunks rund um den Spieler geladen werden. „Ganze Karte“ zeigt die Welt bis zum Rand als grobe Fläche (Berge und Täler), braucht mehr Grafikleistung.'
});


// Phase 0.68: zusaetzliche Pixel-Menue-Tabs und zusammengelegter Händler.
Object.assign(SW.TEXT.de, {
  tab_character: 'Charakter',
  tab_karma: 'Karma & Yin/Yang',
  hi_general: 'Holz, Eisen, Stein und Kräuter. Was immer du brauchst.'
});

Object.assign(SW.TEXT.de, {
  start_title: 'Erste Schritte',
  start_talk: 'Sprich mit dem Ältesten im Dorf',
  start_wood: 'Schlage Holz aus einem Baum',
  start_shrine: 'Aktiviere einen Schrein',
  log_title: 'Lauf-Protokoll', log_pt: 'Spielzeit', log_wins: 'Kämpfe gewonnen', log_deaths: 'Niederlagen', log_coins: 'Ryō verdient',
  log_hint: 'Wird mit dem Spielstand gesichert. Nur zum Abstimmen der Zahlen, sonst passiert nichts.'
});
