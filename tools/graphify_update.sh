#!/usr/bin/env bash
# Rebuild the committed Graphify map (graphify-out/).
# Install once: pipx install graphifyy==0.9.129
set -euo pipefail
cd "$(dirname "$0")/.."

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
PY

echo "[4/4] collapsible tree"
graphify tree --graph graphify-out/graph.json \
  --output graphify-out/GRAPH_TREE.html --root . \
  --label "Samurai Wanderer"

echo "done: graphify-out/graph.json, GRAPH_REPORT.md, GRAPH_TREE.html, graph.html"
