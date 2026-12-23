#!/bin/bash
# Builds the page from the studio's footage: pictures for the web, the script, and the press folder.
# Needs ffmpeg, cwebp and the plugin's node_modules. Run the studio first (see studio/studio.ts).
set -euo pipefail
cd "$(dirname "$0")"
for each in footage/still-*.png; do
	cwebp -quiet -q 86 -resize 1600 0 "$each" -o "assets/$(basename "$each" .png).webp"
done
# A film's first picture is the moment it is about.
poster() { ffmpeg -y -loglevel error -ss "$2" -i "footage/$1.mp4" -frames:v 1 /tmp/poster.png && cwebp -quiet -q 86 -resize 1600 0 /tmp/poster.png -o "assets/$1.webp"; }
poster crew 6; poster everyday 13; poster cell 9; poster sectors 17; poster uplink 3; poster merge 3; poster protocol 5; poster scale 6
for each in footage/*.mp4; do cp "$each" assets/; done
# The promo: the master for posting, a lighter one for the page. promo/render.mjs and promo/score.py make it.
if [ -f promo/out/promo.mp4 ]; then
	ffmpeg -y -loglevel error -i promo/out/promo.mp4 -c:v libx264 -preset slow -crf 24 -pix_fmt yuv420p -movflags +faststart -c:a copy assets/promo.mp4
	ffmpeg -y -loglevel error -ss 9 -i promo/out/promo.mp4 -frames:v 1 /tmp/poster.png && cwebp -quiet -q 88 -resize 1600 0 /tmp/poster.png -o assets/promo.webp
fi
mkdir -p press/screenshots

cp footage/still-*.png press/screenshots/
../node_modules/.bin/esbuild src/main.ts --bundle --minify --format=esm --target=es2022 --outfile=app.js --log-level=warning

# The press folder: films as GIFs, the social card, the icon.
mkdir -p press/gif
gif() { ffmpeg -y -loglevel error -ss "$2" -t "$3" -i "footage/$1.mp4" -vf "fps=${4:-12},scale=${5:-960}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=${6:-128}:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle" "press/gif/$1.gif"; }
gif crew 0.8 14; gif everyday 0.8 14; gif cell 0 14; gif sectors 4 14; gif uplink 0 13; gif merge 0 8; gif protocol 0 6; gif scale 0 10 10 800 64; gif neon 0 6
if [ -n "${CHROMIUM_BIN:-}" ]; then
	"$CHROMIUM_BIN" --headless --virtual-time-budget=2500 --allow-file-access-from-files --hide-scrollbars --window-size=1200,630 --screenshot="$PWD/press/social-card.png" "file://$PWD/press/social-card.html" 2>/dev/null
	"$CHROMIUM_BIN" --headless --hide-scrollbars --window-size=512,512 --screenshot="$PWD/press/kurowire-icon.png" "file://$PWD/press/kurowire-icon.svg" 2>/dev/null
fi
# Last: the page has every file's content in its address.
node build.mjs
