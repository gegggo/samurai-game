#!/usr/bin/env bash
# Rebuild the committed Graphify map (graphify-out/).
# Install once: pipx install graphifyy==0.9.129
set -euo pipefail
cd "$(dirname "$0")/.."
# CI-Test 2026-12-12: absichtlich veraltete Karte.

if ! command -v graphify >/dev/null 2>&1; then
  echo "graphify not found. Install: pipx install graphifyy==0.9.129" >&2
  exit 1
fi

echo "[1/4] extract (AST, local, no LLM)"
graphify extract . --code-only --force

echo "[2/4] cluster + report"
graphify cluster-only . --no-label

echo "[3/4] normalize volatile fields"
python3 - <<'PY'
import json
import pathlib
import re

graph = pathlib.Path("graphify-out/graph.json")
data = json.loads(graph.read_text(encoding="utf-8"))
data["built_at_commit"] = "snapshot"
graph.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

report = pathlib.Path("graphify-out/GRAPH_REPORT.md")
text = report.read_text(encoding="utf-8")
text = re.sub(r"^# Graph Report - .*$", "# Graph Report - Samurai Wanderer", text, count=1, flags=re.M)
text = re.sub(
    r"^- Built from commit: .*$",
    "- Built from the working tree snapshot. Refresh with `bash tools/graphify_update.sh`.",
    text,
    count=1,
    flags=re.M,
)
report.write_text(text, encoding="utf-8")

# graph.html embeds RAW_NODES and RAW_EDGES in the order the extraction
# workers finished. Sort both arrays, so two runs give the same file.
html = pathlib.Path("graphify-out/graph.html")
if html.exists():
    text = html.read_text(encoding="utf-8")

    def sort_array(text, name, key):
        marker = name + " = ["
        start = text.index(marker) + len(marker) - 1
        depth = 0
        end = start
        while True:
            ch = text[end]
            if ch == '"':
                end += 1
                while text[end] != '"':
                    if text[end] == "\\":
                        end += 1
                    end += 1
            elif ch == "[":
                depth += 1
            elif ch == "]":
                depth -= 1
                if depth == 0:
                    break
            end += 1
        rows = json.loads(text[start:end + 1])
        rows.sort(key=key)
        return text[:start] + json.dumps(rows, ensure_ascii=False, separators=(",", ":")) + text[end + 1:]

    text = sort_array(text, "RAW_NODES", lambda r: r["id"])
    text = sort_array(text, "RAW_EDGES", lambda r: (r["from"], r["to"], r.get("label", "")))
    html.write_text(text, encoding="utf-8")
PY

echo "[4/4] collapsible tree"
graphify tree --graph graphify-out/graph.json \
  --output graphify-out/GRAPH_TREE.html --root . \
  --label "Samurai Wanderer"

echo "done: graphify-out/graph.json, GRAPH_REPORT.md, GRAPH_TREE.html, graph.html"
