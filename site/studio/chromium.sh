#!/bin/bash
# The studio's Chromium: the tests' own flags, but drawing on the graphics card and as large as the film wants. With the
# memory it takes for itself, a picture 3840 wide has holes in it.
#   CHROMIUM_APP: a whole Chromium (the headless shell draws without the card) · STUDIO_SCALE: 1.5 for 1920 wide
args=()
for each in "$@"; do case "$each" in --headless* | --disable-gpu*) ;; *) args+=("$each") ;; esac; done
exec "$CHROMIUM_APP" --headless=new --use-angle=metal --enable-gpu-rasterization --ignore-gpu-blocklist \
	--force-gpu-mem-available-mb=8192 --force-device-scale-factor="${STUDIO_SCALE:-1.5}" "${args[@]}"
