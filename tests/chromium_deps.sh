#!/bin/sh
# Chromium-Systemlibs fuer die Regressionstests bereitstellen - auch ohne root.
#
#   sh tests/chromium_deps.sh            # Libs holen (falls noetig), Pfad ausgeben
#   eval "$(sh tests/chromium_deps.sh)"  # LD_LIBRARY_PATH in der Shell setzen
#   sh tests/chromium_deps.sh --check    # nur pruefen: Exit 1, wenn Libs fehlen
#
# Mit root (oder passendem sudo) laeuft "playwright install-deps". Ohne root
# werden die fehlenden debs per apt in einen Cache entpackt
# ($CHROMIUM_LIBS_DIR, Standard ~/.cache/samurai-chromium-libs) und nur ueber
# LD_LIBRARY_PATH eingebunden. Am System wird nichts veraendert.
CACHE=${CHROMIUM_LIBS_DIR:-$HOME/.cache/samurai-chromium-libs}
LIBDIRS="$CACHE/root/usr/lib/x86_64-linux-gnu:$CACHE/root/lib/x86_64-linux-gnu"
BROWSERS="chromium chromium-headless-shell"

if [ -x .venv/bin/python ]; then PY=.venv/bin/python; else PY=${PYTHON:-python3}; fi
CHECK=0
[ "${1:-}" = "--check" ] && CHECK=1

bins() {
  find "$HOME/.cache/ms-playwright" -maxdepth 3 -type f \
    \( -name chrome -o -name chrome-headless-shell \) 2>/dev/null
}
# Anzahl der Libs, die mit dem uebergebenen LD_LIBRARY_PATH fehlen.
missing() {
  n=0
  for b in $(bins); do
    c=$(LD_LIBRARY_PATH="$1" ldd "$b" 2>/dev/null | grep -c 'not found' || true)
    n=$((n + c))
  done
  echo "$n"
}

if [ -z "$(bins)" ]; then
  echo "chromium_deps: kein Chromium gefunden - erst '$PY -m playwright install chromium' laufen lassen" >&2
  exit 1
fi

# System hat schon alles (CI-Runner, root-Installation) oder Cache reicht.
if [ "$(missing '')" = 0 ] || [ "$(missing "$LIBDIRS")" = 0 ]; then
  [ "$CHECK" = 1 ] || echo "$LIBDIRS"
  exit 0
fi
if [ "$CHECK" = 1 ]; then
  echo "chromium_deps: Systemlibs fuer Chromium fehlen" >&2
  exit 1
fi

# Mit root/sudo: Playwright macht das komplett selbst.
if [ "$(id -u)" = 0 ] || sudo -n true 2>/dev/null; then
  $PY -m playwright install-deps $BROWSERS >&2 || exit 1
  [ "$(missing '')" = 0 ] && exit 0
  exit 1
fi

# Ohne root: eigene apt-Listen + eigener Cache, debs nur entpacken.
mkdir -p "$CACHE/lists/partial" "$CACHE/archives/partial" "$CACHE/root"
APT="-o Dir::State::lists=$CACHE/lists -o Dir::Cache=$CACHE -o Dir::Cache::archives=$CACHE/archives/ -o Dir::State::status=/var/lib/dpkg/status -o Acquire::Languages=none -o Debug::NoLocking=1"
if ! ls "$CACHE"/lists/*_Packages* >/dev/null 2>&1; then
  echo "chromium_deps: apt-Listen laden (einmalig, ~35 MB)" >&2
  apt-get $APT update >&2 || exit 1
fi

cat > "$CACHE/apt.conf" <<EOF
Dir::State::lists "$CACHE/lists";
Dir::Cache::archives "$CACHE/archives";
Debug::NoLocking "true";
Acquire::Languages "none";
EOF

# Playwright kennt die Paketnamen fuer die laufende Chromium-Version. Ohne Playwright im
# gewaehlten Python kam hier frueher "keine fehlenden Pakete" heraus, obwohl Libs fehlten -
# darum jetzt ein klarer Hinweis statt einer falschen Entwarnung.
if ! $PY -c 'import playwright' >/dev/null 2>&1; then
  echo "chromium_deps: $PY hat kein playwright - PYTHON=<python mit playwright> setzen (z. B. PYTHON=.venv/bin/python)" >&2
  exit 1
fi
PKGS=$(APT_CONFIG="$CACHE/apt.conf" $PY -m playwright install-deps --dry-run $BROWSERS 2>&1 |
  awk '/Missing system dependencies/ { f = 1; next } f && /^  [a-zA-Z0-9]/ { print $1 }') || true
if [ -z "$PKGS" ]; then
  echo "chromium_deps: Playwright meldet keine fehlenden Pakete" >&2
  echo "$LIBDIRS"
  exit 0
fi

echo "chromium_deps: $(echo "$PKGS" | wc -l) Pakete laden und nach $CACHE/root entpacken" >&2
# shellcheck disable=SC2086
apt-get $APT install --download-only -y --no-install-recommends $PKGS >&2 || exit 1
for d in "$CACHE"/archives/*.deb; do
  dpkg-deb -x "$d" "$CACHE/root" || exit 1
done

n=$(missing "$LIBDIRS")
if [ "$n" != 0 ]; then
  echo "chromium_deps: $n Libs fehlen weiterhin:" >&2
  for b in $(bins); do LD_LIBRARY_PATH="$LIBDIRS" ldd "$b" 2>/dev/null | grep 'not found'; done | sort -u >&2
  exit 1
fi
echo "$LIBDIRS"
