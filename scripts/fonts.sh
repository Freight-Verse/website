#!/usr/bin/env bash
# Subsets Inter and JetBrains Mono to Latin woff2.
# Needs: pip install fonttools brotli. Usage: scripts/fonts.sh <Inter variable ttf> <JetBrains Mono variable ttf>
# Sources: github.com/google/fonts, ofl/inter and ofl/jetbrainsmono.
set -euo pipefail
cd "$(dirname "$0")/.."
out=src/assets/fonts tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
latin='U+0020-007E,U+00A0-00FF,U+0131,U+0152-0153,U+2013-2014,U+2018-201A,U+201C-201E,U+2022,U+2026,U+2039-203A,U+20AC,U+2122,U+2190-2193,U+2212,U+2318,U+2713'
fonttools varLib.instancer -q "$1" opsz=14 wght=400:600 -o "$tmp/inter.ttf"
fonttools varLib.instancer -q "$2" wght=400:500 -o "$tmp/jbm.ttf"
pyftsubset "$tmp/inter.ttf" --unicodes="$latin" --flavor=woff2 --output-file="$out/inter-latin.woff2"
pyftsubset "$tmp/jbm.ttf" --unicodes="$latin" --flavor=woff2 --output-file="$out/jetbrains-mono-latin.woff2"
