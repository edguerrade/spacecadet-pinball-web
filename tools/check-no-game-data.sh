#!/usr/bin/env bash
# Fails if copyrighted game data (*.dat, *.wav, *.mid, *.mds) is present in the tree.
# Allowed: web/public/timidity/ (free instrument bank), node_modules, build outputs, .git.
set -u
DIR="${1:-.}"
found="$(find "$DIR" \
  \( -path '*/.git' -o -path '*/node_modules' -o -path '*/web/public/timidity' \
     -o -path '*/build-*' -o -path '*/.superpowers' \) -prune -o \
  -type f -iregex '.*\.\(dat\|wav\|mid\|mds\)$' -print)"
if [ -n "$found" ]; then
  echo "Game data files must not be committed:"
  echo "$found"
  exit 1
fi
exit 0
