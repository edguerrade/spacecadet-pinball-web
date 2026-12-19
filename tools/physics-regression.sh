#!/usr/bin/env bash
# Compares the physics of the desktop and web builds: both run a seeded demo
# game for N fixed steps and must print the same REGRESSION line.
# Needs your own game files: TEST_DATA_DIR=/path/to/files bash tools/physics-regression.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
FRAMES="${REGRESSION_FRAMES:-20000}"
: "${TEST_DATA_DIR:?Set TEST_DATA_DIR to the folder with your game files}"
WORK="$(mktemp -d)"
restore_engine() { BUILD_DIR=build-web bash "$ROOT/tools/build-web.sh" >/dev/null; }
trap 'rm -rf "$WORK"' EXIT

# Desktop: binary next to the data, fresh settings.
cmake -S "$ROOT" -B "$ROOT/build-regression" -DCMAKE_BUILD_TYPE=Release -DSCP_TEST_HOOKS=ON >/dev/null
# bin/ is shared by every build dir: drop it so the hook build always relinks.
rm -f "$ROOT/bin/SpaceCadetPinball"
cmake --build "$ROOT/build-regression" -j"$(nproc)" >/dev/null
mkdir -p "$WORK/desktop" "$WORK/home"
cp "$ROOT/bin/SpaceCadetPinball" "$WORK/desktop/"
cp -r "$TEST_DATA_DIR"/. "$WORK/desktop/"
DESKTOP="$(cd "$WORK/desktop" && HOME="$WORK/home" XDG_DATA_HOME="$WORK/home" \
  SDL_VIDEODRIVER=dummy SDL_AUDIODRIVER=dummy \
  ./SpaceCadetPinball -regression="$FRAMES" | grep '^REGRESSION ' || true)"

# Web: engine built with the hook, driven by Playwright. The normal engine
# is rebuilt afterwards so the hook never ships.
trap 'restore_engine; rm -rf "$WORK"' EXIT
BUILD_DIR=build-web-regression SCP_CMAKE_ARGS=-DSCP_TEST_HOOKS=ON bash "$ROOT/tools/build-web.sh" >/dev/null
(cd "$ROOT/web" && REGRESSION_FRAMES="$FRAMES" REGRESSION_OUT="$WORK/web.txt" \
  npx playwright test tests/e2e/physics-regression.spec.ts --trace off >/dev/null)
WEB="$(cat "$WORK/web.txt")"

echo "desktop: ${DESKTOP:-<none>}"
echo "web:     $WEB"
if [ -n "$DESKTOP" ] && [ "$DESKTOP" = "$WEB" ]; then
  echo MATCH
else
  echo MISMATCH
  exit 1
fi
