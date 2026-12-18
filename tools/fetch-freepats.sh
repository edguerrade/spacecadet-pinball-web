#!/usr/bin/env bash
# Downloads the FreePats General MIDI bank (GPL-2+ with a composition exception)
# into web/public/timidity and generates manifest.json for the web shell.
# The bank is not committed: it is fetched at build time.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/web/public/timidity"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

cd "$WORK"
apt-get download freepats >/dev/null
dpkg-deb -x freepats_*.deb x

rm -rf "$OUT"
mkdir -p "$OUT"
cp -r x/usr/share/midi/freepats/Tone_000 x/usr/share/midi/freepats/Drum_000 "$OUT/"
find "$OUT" -name '*.txt' -delete
cp x/usr/share/doc/freepats/copyright "$OUT/LICENSE"
node "$ROOT/tools/gen-timidity-manifest.mjs" x/etc/timidity/freepats.cfg > "$OUT/manifest.json"
echo "FreePats bank written to $OUT"
