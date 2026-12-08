#!/usr/bin/env bash
# Smoke-Test fuer Samurai Wanderer - ohne Chromium, mit Obscura.
#
#   OBSCURA=/pfad/zu/obscura tools/test-game.sh
#   VISUAL=lite OBSCURA=/pfad/zu/obscura tools/test-game.sh
#
# Startet einen lokalen Server, laedt das Spiel, prueft SW.dataOk und
# window.__e, klickt "New game" und legt Screenshots in artifacts/test/ ab.
# Exit 1, wenn Daten nicht laden oder JS-Fehler auftreten.
set -euo pipefail

ROOT=$(cd "$(dirname "$0")/.." && pwd)
PORT=${PORT:-8123}
OUT=${OUT:-"$ROOT/artifacts/test"}
OBSCURA=${OBSCURA:-obscura}
WAIT=${WAIT:-3}
VISUAL=${VISUAL:-}   # optional: pixel (Standard), lite oder 3d

if ! command -v "$OBSCURA" >/dev/null 2>&1; then
  echo "FEHLER: '$OBSCURA' nicht gefunden. OBSCURA=/pfad/zu/obscura setzen." >&2
  exit 2
fi

[ -f "$ROOT/data/bundle.js" ] || python3 "$ROOT/tools/build_data_bundle.py" >/dev/null
mkdir -p "$OUT"

python3 -m http.server "$PORT" --directory "$ROOT" >/dev/null 2>&1 &
SRV=$!
trap 'kill "$SRV" 2>/dev/null || true' EXIT
sleep 1

PROBE='JSON.stringify({dataOk:!!SW.dataOk,err:(window.__e||[]).slice(0,5),loading:((document.getElementById("loading")||{}).className||""),patternOk:(SW.Render&&SW.Render.patternOk),imgDrawOk:(SW.Render&&SW.Render.imgDrawOk)})'
PRE=""
if [ -n "$VISUAL" ]; then PRE="SW.Visual.set('$VISUAL');"; fi
START='(function(){'"$PRE"'var b=[].slice.call(document.querySelectorAll("button")).find(function(x){return /New game|Neues Spiel/.test(x.textContent)});if(!b)return JSON.stringify({clicked:false});b.click();return JSON.stringify({clicked:true,paused:SW.paused})})()'

run() { # $1 = name, $2 = eval-ausdruck
  "$OBSCURA" fetch "http://127.0.0.1:$PORT/" --allow-private-network \
    --wait-until networkidle0 --timeout 60 --wait "$WAIT" \
    --eval "$2" -s "$OUT/$1.png" 2>"$OUT/$1.log" \
    | python3 -c '
import sys, json
for line in sys.stdin:
    if line.startswith("{\"evaluation\""):
        print(json.loads(line)["evaluation"])
        break
'
}

FAIL=0
check() { # $1 = name, $2 = json
  local name=$1 json=$2
  local err
  err=$(printf '%s' "$json" | python3 -c 'import sys,json; d=json.load(sys.stdin); print(len(d.get("err") or []), d.get("dataOk"), d.get("loading",""), d.get("patternOk"), d.get("imgDrawOk"))')
  echo "$name: err/dataOk/loading/patternOk/imgDrawOk = $err"
  case "$err" in
    "0 True done True True") echo "  OK" ;;
    "0 True done False False") echo "  OK (Engine ohne Patterns/Bilder: Flaechen-Fallback)" ;;
    "0 True done False True") echo "  OK (Engine ohne Patterns)" ;;
    "0 True done True False") echo "  OK (Engine ohne Bild-Draw)" ;;
    *) echo "  FAIL"; echo "$json"; FAIL=1 ;;
  esac
  if [ -f "$OUT/$name.png" ] && [ "$(stat -c%s "$OUT/$name.png")" -lt 5000 ]; then
    echo "  FAIL: Screenshot fast leer ($(stat -c%s "$OUT/$name.png") Bytes)"; FAIL=1
  fi
}

echo "== Titel laden"
check title "$(run title "$PROBE")"

echo "== New game"
echo "  $(run game "$START")"
check game "$(run probe "$PROBE")"

echo "Screenshots: $OUT/title.png, $OUT/game.png"
[ "$FAIL" -eq 0 ] || { echo "TEST FEHLGESCHLAGEN"; exit 1; }
echo "TEST OK"
