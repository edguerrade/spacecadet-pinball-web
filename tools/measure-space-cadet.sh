#!/usr/bin/env bash
# Prints behaviour measurements (MEASURE lines: numbers only) from the desktop
# build with the test hooks. Needs your own game files:
#   TEST_DATA_DIR=/path/to/files bash tools/measure-space-cadet.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
: "${TEST_DATA_DIR:?Set TEST_DATA_DIR to the folder with your game files}"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

# bin/ is shared by every build dir: drop it so the hook build always relinks.
rm -f "$ROOT/bin/SpaceCadetPinball"
cmake -S "$ROOT" -B "$ROOT/build-regression" -DCMAKE_BUILD_TYPE=Release -DSCP_TEST_HOOKS=ON >/dev/null
cmake --build "$ROOT/build-regression" -j"$(nproc)" >/dev/null
mkdir -p "$WORK/desktop" "$WORK/home"
cp "$ROOT/bin/SpaceCadetPinball" "$WORK/desktop/"
cp -r "$TEST_DATA_DIR"/. "$WORK/desktop/"
cd "$WORK/desktop"
HOME="$WORK/home" XDG_DATA_HOME="$WORK/home" SDL_VIDEODRIVER=dummy SDL_AUDIODRIVER=dummy \
  ./SpaceCadetPinball -measure | grep '^MEASURE '
