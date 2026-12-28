#!/usr/bin/env bash
# Build a Chrome Web Store / sideload zip without store screenshots or repo metadata.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="${1:-"$ROOT/highlight-zen.zip"}"
cd "$ROOT"
rm -f "$OUT"
zip -r "$OUT" \
  manifest.json \
  newtab.html \
  popup.html \
  css \
  js \
  icons \
  README.md \
  -x "*.DS_Store"
echo "Packaged: $OUT"
