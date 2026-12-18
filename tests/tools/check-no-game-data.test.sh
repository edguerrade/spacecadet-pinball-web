#!/usr/bin/env bash
# Tests for tools/check-no-game-data.sh
set -u
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
SCRIPT="$ROOT/tools/check-no-game-data.sh"
fail=0

run_case() { # name, expected_exit, expected_substring, files...
  local name="$1" want="$2" substr="$3"; shift 3
  local dir; dir="$(mktemp -d)"
  for f in "$@"; do mkdir -p "$dir/$(dirname "$f")"; : > "$dir/$f"; done
  local out; out="$(bash "$SCRIPT" "$dir" 2>&1)"; local code=$?
  rm -rf "$dir"
  if [ "$code" != "$want" ]; then echo "FAIL $name: exit $code, want $want"; fail=1; return; fi
  if [ -n "$substr" ] && [[ "$out" != *"$substr"* ]]; then echo "FAIL $name: output lacks $substr"; fail=1; return; fi
  echo "ok   $name"
}

run_case "dat detected"            1 "PINBALL.DAT" x/PINBALL.DAT
run_case "lowercase wav detected"  1 "sound1.wav"  x/sound1.wav
run_case "mds detected"            1 "TABA1.MDS"   x/SOUND/TABA1.MDS
run_case "timidity patches allowed" 0 ""           web/public/timidity/a.pat
run_case "node_modules ignored"    0 ""            web/node_modules/pkg/test.wav
run_case "clean tree"              0 ""            src/main.cpp

[ $fail = 0 ] && echo OK
exit $fail
