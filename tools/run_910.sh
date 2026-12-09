#!/bin/sh
# Regressionsteile im Headless-Chromium (Standard 9 und 10, Log nach /tmp/t910.log).
# Aufruf: sh tools/run_910.sh [Teilnummer ...]
cd "$(dirname "$0")/.." || exit 1
PARTS=${*:-9 10}
LIBS=$(PYTHON=/tmp/pw/bin/python sh tests/chromium_deps.sh 2>/dev/null | tail -1)
LD_LIBRARY_PATH="$LIBS" /tmp/pw/bin/python tests/regression.py $PARTS > /tmp/t910.log 2>&1
echo "EXIT=$?"
grep -E "^(FAIL|ERGEBNIS)" /tmp/t910.log
