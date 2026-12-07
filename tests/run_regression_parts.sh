#!/bin/sh
# Alle 8 Teile von tests/regression.py nacheinander (im Repo-Root: sh tests/run_regression_parts.sh).
# Zeigt je Teil PASS/FAIL und Dauer; der Exit-Code ist ungleich 0, sobald ein Teil fehlschlaegt.
status=0
for n in 1 2 3 4 5 6 7 8; do
  s=$(date +%s)
  out=$(python3 tests/regression.py "$n" 2>&1)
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
