#!/usr/bin/env bash
# Headless-Chromium ohne Systemschriften: DejaVu-Fonts + eigene fontconfig-Config.
#
# Problem: In der Cloud-VM gibt es keine Systemfonts. Text hat Breite 0,
# Screenshots zeigen dann nur Kaesten ohne Beschriftung.
#
# Aufruf (setzt FONTCONFIG_FILE/FONTCONFIG_PATH fuer den Befehl):
#   tools/dev_headless_fonts.sh /tmp/venv/bin/python tests/world099_regression.py
#
# Voraussetzung: curl, python3 (entpackt das Zip), Chromium/Playwright.
set -euo pipefail

DIR="${SW_FONT_DIR:-/tmp/sw-headless-fonts}"
ZIP="$DIR/dejavu-fonts-ttf-2.37.zip"
URL="https://github.com/dejavu-fonts/dejavu-fonts/releases/download/version_2_37/dejavu-fonts-ttf-2.37.zip"

mkdir -p "$DIR"

if ! find "$DIR" -name 'DejaVuSans.ttf' -print -quit | grep -q .; then
  [ -s "$ZIP" ] || curl -fsSL -o "$ZIP" "$URL"
  python3 - "$ZIP" "$DIR" <<'PY'
import sys, zipfile
z, out = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(z) as f:
    for name in f.namelist():
        if name.lower().endswith((".ttf", ".otf")):
            f.extract(name, out)
PY
fi

cat > "$DIR/fonts.conf" <<EOF
<?xml version="1.0"?>
<!DOCTYPE fontconfig SYSTEM "fonts.dtd">
<fontconfig>
  <dir>$DIR</dir>
  <cachedir>$DIR/.cache</cachedir>
</fontconfig>
EOF

export FONTCONFIG_FILE="$DIR/fonts.conf"
export FONTCONFIG_PATH="$DIR"

# Chromium braucht in der VM zusaetzlich die nachgeladenen Systemlibs
# (libfontconfig, libX11, ...). Auf normalen Rechnern existiert der Pfad nicht.
SYSROOT="${SW_SYSROOT:-/tmp/sysroot}"
if [ -d "$SYSROOT/usr/lib/x86_64-linux-gnu" ]; then
  export LD_LIBRARY_PATH="$SYSROOT/usr/lib/x86_64-linux-gnu:$SYSROOT/lib/x86_64-linux-gnu${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
fi

if [ "$#" -eq 0 ]; then
  echo "FONTCONFIG_FILE=$FONTCONFIG_FILE"
  echo "LD_LIBRARY_PATH=${LD_LIBRARY_PATH:-}"
  exit 0
fi

exec "$@"
