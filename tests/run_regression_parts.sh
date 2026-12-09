#!/bin/sh
# Alle 10 Teile von tests/regression.py nacheinander (im Repo-Root: sh tests/run_regression_parts.sh).
# Zeigt je Teil PASS/FAIL und Dauer; der Exit-Code ist ungleich 0, sobald ein Teil fehlschlaegt.
# Chromium-Systemlibs holt tests/chromium_deps.sh (ohne root in einen Cache).
PY=python3
[ -x .venv/bin/python ] && PY=.venv/bin/python
if libs=$(sh tests/chromium_deps.sh 2>/dev/null); then
  [ -n "$libs" ] && LD_LIBRARY_PATH="$libs${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
  export LD_LIBRARY_PATH
fi
status=0
for n in 1 2 3 4 5 6 7 8 9 10; do
  s=$(date +%s)
  out=$("$PY" tests/regression.py "$n" 2>&1)
  rc=$?
  pass=$(printf '%s\n' "$out" | grep -c '^PASS' || true)
  fail=$(printf '%s\n' "$out" | grep -c '^FAIL' || true)
  echo "Teil $n: $pass PASS, $fail FAIL, exit $rc, $(( $(date +%s) - s )) s"
  printf '%s\n' "$out" | grep '^FAIL' || true
  if [ "$rc" -ne 0 ] || [ "$fail" -gt 0 ]; then
    status=1
  fi
done
exit "$status"
