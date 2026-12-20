#!/usr/bin/env bash
# Feeds each test JSON to the hook exactly as Claude Code does (stdin) and prints the result.
cd "$(dirname "$0")"
for f in *.json; do
  start=$(date +%s%N)
  err=$(CLAUDE_PROJECT_DIR="$(cd ../../.. && pwd)" node ../guard.mjs < "$f" 2>&1 >/dev/null); code=$?
  ms=$(( ($(date +%s%N) - start) / 1000000 ))
  [ $code -eq 2 ] && verdict=BLOCK || verdict=allow
  printf '%-30s exit %s  %-5s %3sms  %s\n' "${f%.json}" "$code" "$verdict" "$ms" "$err"
done
