#!/usr/bin/env python3
"""Statische Pruefung der drei Spezialquests (P1-13). Kein Browser noetig.

Deckt ab: Quest existiert, Geber existiert, Ziel existiert, Stufe passt zum Skill,
Texte in EN und DE vorhanden, Abschluss-Hook in js/quests.js vorhanden.
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
skills = json.loads((ROOT / "data/skills.json").read_text(encoding="utf-8"))
quests = json.loads((ROOT / "data/quests.json").read_text(encoding="utf-8"))["quests"]
world = json.loads((ROOT / "data/world.json").read_text(encoding="utf-8"))
dialogs = json.loads((ROOT / "data/dialogs.json").read_text(encoding="utf-8"))["dialogs"]

specials = {n["id"]: n for n in skills["specials"]}
qmap = {q["id"]: q for q in quests}
npcs = {n["id"] for n in world["npcs"]}
spots = {s["id"] for s in world["spots"]}
shrines = {s["id"] for s in world["shrines"]}

PAIRS = {"sm_s3": "sm_will", "sw_s2": "sw_escape", "km_s3": "km_enlightenment"}
assert len(qmap) == len(quests), "Quest-IDs muessen eindeutig sein"
for sp, qid in PAIRS.items():
    n = specials[sp]
    assert n["unlock"] == "quest" and n["quest"] == qid, (sp, n.get("unlock"), n.get("quest"))
    q = qmap.get(qid)
    assert q, "Quest fehlt: " + qid
    assert q["giver"] in npcs, (qid, "Geber fehlt", q["giver"])
    assert q["req"].get("level") == n["lvl"], (qid, "Stufe weicht ab", q["req"].get("level"), n["lvl"])
    obj = q["obj"]
    if obj["type"] == "kill":
        assert obj["spot"] in spots, (qid, "Gegnerpunkt fehlt", obj["spot"])
    elif obj["type"] == "shrine":
        assert obj["shrine"] in shrines, (qid, "Schrein fehlt", obj["shrine"])
    else:
        raise AssertionError((qid, "unexpected objective", obj["type"]))
    assert q.get("ed") == "lite" and q.get("tier") in (1, 2, 3), qid
    assert "item" not in q.get("rew", {}), (qid, "Item-Belohnung kann doppelt wirken")
    # Jede Quest braucht ihre Dialogszene (dialog_regression.py prueft das global).
    assert qid + ":accept" in dialogs and qid + ":done" in dialogs, (qid, "Dialogszene fehlt")

# Beide Sprachtabellen brauchen alle vier Quest-Texte und den Anzeigetext der Bedingung.
en = (ROOT / "js/config.js").read_text(encoding="utf-8")
de = (ROOT / "js/lang-de.js").read_text(encoding="utf-8")
for src, name in ((en, "js/config.js"), (de, "js/lang-de.js")):
    assert "req_special_quest" in src, name + ": req_special_quest fehlt"
    for qid in PAIRS.values():
        for prefix in ("qn_", "qd_", "qo_", "qdone_"):
            assert prefix + qid in src, name + ": " + prefix + qid + " fehlt"

quests_js = (ROOT / "js/quests.js").read_text(encoding="utf-8")
assert "markSpecialQuest(id)" in quests_js, "js/quests.js: Abschluss ruft markSpecialQuest nicht auf"
skills_js = (ROOT / "js/skills.js").read_text(encoding="utf-8")
for qid in PAIRS.values():
    assert qid in skills_js, "js/skills.js: " + qid + " fehlt"

print("PASS Spezialquests: sm_will/sw_escape/km_enlightenment existieren mit Geber, Ziel, Stufe und EN/DE-Texten.")
print("PASS Abschluss-Hook: js/quests.js meldet diese drei Quests an SW.Skills.markSpecialQuest.")
