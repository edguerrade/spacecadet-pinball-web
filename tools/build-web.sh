#!/usr/bin/env bash
# Builds the engine to WebAssembly and copies it into the web shell.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
BUILD_TYPE="${BUILD_TYPE:-Release}"
emcmake cmake -S "$ROOT" -B "$ROOT/${BUILD_DIR:-build-web}" -DCMAKE_BUILD_TYPE="$BUILD_TYPE" ${SCP_CMAKE_ARGS:-}
# bin/ is shared by every build dir: drop the old engine so this build always relinks it.
rm -f "$ROOT/bin/SpaceCadetPinball.js" "$ROOT/bin/SpaceCadetPinball.wasm"
cmake --build "$ROOT/${BUILD_DIR:-build-web}" -j"$(nproc)"
mkdir -p "$ROOT/web/public/engine"
cp "$ROOT/bin/SpaceCadetPinball.js" "$ROOT/bin/SpaceCadetPinball.wasm" "$ROOT/web/public/engine/"
echo "Engine copied to web/public/engine"
