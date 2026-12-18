#!/usr/bin/env bash
# Re-encodes the demo clips to MP4 (H.264) and WebM (VP9) and writes poster images. Needs ffmpeg.
set -euo pipefail
cd "$(dirname "$0")/.."
in=design/demo-clips out=src/assets/video tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$out"
encode() {
  ffmpeg -v error -y -i "$in/$1.webm" -an -c:v libx264 -preset slow -crf 27 -pix_fmt yuv420p -movflags +faststart "$out/$1.mp4"
  ffmpeg -v error -y -i "$in/$1.webm" -an -c:v libvpx-vp9 -b:v 0 -crf 38 -row-mt 1 -cpu-used 2 -threads 4 "$out/$1.webm"
  ffmpeg -v error -y -ss "$2" -i "$in/$1.webm" -frames:v 1 "$tmp/$1.png"
  node --input-type=module -e "
    import sharp from 'sharp';
    await Promise.all([720, 1440].flatMap((w) => [
      sharp('$tmp/$1.png').resize(w).avif({ quality: 55 }).toFile('$out/$1-' + w + '.avif'),
      sharp('$tmp/$1.png').resize(w).webp({ quality: 80 }).toFile('$out/$1-' + w + '.webp')]));"
}
pids=()
# clip name, poster time in seconds
encode load-management 7.8 & pids+=($!)
encode tendering-dispatch 9.2 & pids+=($!)
encode billing 9.2 & pids+=($!)
for p in "${pids[@]}"; do wait "$p"; done
