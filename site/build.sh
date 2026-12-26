#!/bin/bash
# Builds the page from the studio's footage: pictures for the web, the script, and the press folder.
# Needs ffmpeg, cwebp and the plugin's node_modules. Run the studio first (see studio/studio.ts).
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p assets
# What stands there before a film plays is the moment it is about. The page shows these nine; the others are in the press folder.
film() {
	ffmpeg -y -loglevel error -i "footage/$1.mp4" -c:v libx264 -preset slow -crf 25 -pix_fmt yuv420p -movflags +faststart -an "assets/$1.mp4"
	ffmpeg -y -loglevel error -ss "$2" -i "footage/$1.mp4" -frames:v 1 /tmp/poster.png && cwebp -quiet -q 86 -resize 1600 0 /tmp/poster.png -o "assets/$1.webp"
}
film map 6.4; film scale 6.5; film draw 17.5; film shape 11.5; film sectors 17; film cell 9; film guardrails 7.6; film memory 10.5; film notes 3.4
# The short ones beside the ideas and the concepts (studio/scenes/short.ts) end on the picture that stands there before and after.
short() {
	ffmpeg -y -loglevel error -i "footage/$1.mp4" -c:v libx264 -preset slower -crf 26 -aq-mode 3 -pix_fmt yuv420p -movflags +faststart -an "assets/$1.mp4"
	ffmpeg -y -loglevel error -sseof -0.3 -i "assets/$1.mp4" -update 1 /tmp/poster.png && cwebp -quiet -q 84 /tmp/poster.png -o "assets/$1.webp"
}
for each in idea-attempts idea-opinions idea-watch idea-room is-agent is-operator is-uplink is-cell is-sector is-note is-protocol is-daemon; do short "$each"; done
# promo/render.ts, promo/score.py and promo/takes.py make the film. The page has a lighter one than the press folder.
if [ -f promo/out/opening-day.mp4 ]; then
	ffmpeg -y -loglevel error -i promo/out/opening-day.mp4 -c:v libx264 -preset slow -crf 25 -aq-mode 3 -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart -c:a aac -b:a 192k assets/promo.mp4
	# For a phone: a third of that.
	ffmpeg -y -loglevel error -i promo/out/opening-day.mp4 -vf "fps=30,scale=1280:-2:flags=lanczos" -c:v libx264 -preset slow -crf 26 -aq-mode 3 -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart -c:a aac -b:a 128k assets/promo-small.mp4
	ffmpeg -y -loglevel error -ss 100.4 -i promo/out/opening-day.mp4 -frames:v 1 /tmp/poster.png && cwebp -quiet -q 88 -resize 1600 0 /tmp/poster.png -o assets/promo.webp
fi
mkdir -p press/screenshots press/films/short
rm -f press/films/*.mp4 press/films/short/*.mp4
for each in footage/*.mp4; do case "$each" in */launch-* | */promo-*) ;; */is-* | */idea-*) cp "$each" press/films/short/ ;; *) cp "$each" press/films/ ;; esac; done
for film in opening-day opening-day-4k; do if [ -f "promo/out/$film.mp4" ]; then cp "promo/out/$film.mp4" press/films/; fi; done
cp footage/still-*.png press/screenshots/
# The README's pictures.
readme() { cwebp -quiet -q 80 -resize "$2" 0 "footage/still-$1.png" -o "../.github/media/$1.webp"; }
readme map 1280; readme light 1280; readme neon 1280; readme cell 1000; readme guardrails 1000; readme memory 1000; readme sectors 1000
moves="$(mktemp -d)"
ffmpeg -y -loglevel error -i footage/crew.mp4 -vf "fps=12,scale=1280:-1:flags=lanczos" "$moves/%04d.png"
img2webp -loop 0 -min_size -lossy -q 62 -m 6 -d 83 "$moves"/*.png -o ../.github/media/crew.webp >/dev/null
rm -rf "$moves"
# Kuro: in each pose, and its faces for the guide.
node press/kuro.ts
../node_modules/.bin/esbuild src/main.ts --bundle --minify --format=esm --target=es2022 --outfile=app.js --log-level=warning

# The press folder: films as GIFs, the social card, the icon.
mkdir -p press/gif
gif() { ffmpeg -y -loglevel error -ss "$2" -t "$3" -i "footage/$1.mp4" -vf "fps=${4:-12},scale=${5:-960}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=${6:-128}:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle" "press/gif/$1.gif"; }
gif map 0.6 11; gif draw 0.5 18; gif build 0.5 16; gif shape 0.5 16; gif guardrails 0.5 13; gif crew 0.8 14; gif research 0.8 14; gif memory 0 13; gif notes 0 15; gif cell 0 14; gif sectors 4 14; gif uplink 0 13; gif merge 0 8; gif protocol 0 6; gif scale 0 10 10 800 64; gif neon 0 6
if [ -n "${CHROMIUM_BIN:-}" ]; then
	"$CHROMIUM_BIN" --headless --virtual-time-budget=2500 --allow-file-access-from-files --hide-scrollbars --window-size=1200,630 --screenshot="$PWD/press/social-card.png" "file://$PWD/press/social-card.html" 2>/dev/null
	"$CHROMIUM_BIN" --headless --hide-scrollbars --window-size=512,512 --screenshot="$PWD/press/kurowire-icon.png" "file://$PWD/press/kurowire-icon.svg" 2>/dev/null
	ffmpeg -y -loglevel error -i press/kurowire-icon.png -vf scale=180:180:flags=lanczos press/apple-touch-icon.png
	# Kuro for whoever can't use an SVG: with nothing behind it, but on its red.
	png() { "$CHROMIUM_BIN" --headless --hide-scrollbars --default-background-color=00000000 --force-device-scale-factor=2 --window-size="$2" --screenshot="$PWD/press/kuro/$1.png" "file://$PWD/press/kuro/$1.svg" 2>/dev/null; }
	for pose in asleep awake working waiting needs-you done failed; do png "kuro-$pose" 1300,880; png "kuro-$pose-neon" 1300,880; done
	png kuro-on-red 1500,1500
	ffmpeg -y -loglevel error -i press/kurowire-icon.png -vf scale=48:48:flags=lanczos favicon.ico
fi
# Last: the page has every file's content in its address.
node build.ts
