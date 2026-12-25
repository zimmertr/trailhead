#!/bin/sh
# usage: check.sh <item> [earlier item]
# One command for the checks every change to the game gets (docs/DEVELOPMENT.md, The bar):
#   1. every file in www/ parses,
#   2. the game opens on every route with nothing on its console (make browser in Chromium, against the built web
#      image; CI runs Firefox and WebKit too),
#   3. the slowest view there is, the whole map zoomed out at Dusk with every event running, draws inside a frame,
#   4. where every trail, sign and animal is, written to out/check/<item>.json and compared with the check before,
#      and every stream shows water all along its line,
#   5. the sound is in balance: every tune through every set at one loudness, every effect heard and as loud
#      whichever set plays it, no bed too loud or too quiet, and nothing clips (sound.mjs has the numbers).
# It ends with one line, "check <item>: passed" or what failed, and its exit code says the same.
D="$(cd "$(dirname "$0")" && pwd)"; G="$(cd "$D/../../web/www" && pwd)"; ITEM="$1"
[ -n "$ITEM" ] || { echo "usage: check.sh <item> [earlier item]"; exit 2; }
docker image inspect trailhead-pixel-lab >/dev/null 2>&1 || docker build -q -t trailhead-pixel-lab "$D" >/dev/null
mkdir -p "$D/out/check"; FAILED=""

BAD=$(docker run --rm -v "$G:/www:ro" --entrypoint sh trailhead-pixel-lab -c 'for f in /www/*.js; do node --input-type=module --check < "$f" 2>&1 | sed "s#^#$f: #" | head -3; done')
if [ -z "$BAD" ]; then echo "syntax: every file parses"; else echo "syntax:"; echo "$BAD"; FAILED="$FAILED syntax"; fi

SMOKE=$(make -C "$D/../.." browser PROJECT=chromium 2>&1)
if echo "$SMOKE" | grep -q '^ *[0-9]* passed' && ! echo "$SMOKE" | grep -q '^ *[0-9]* failed'; then echo "browser:$(echo "$SMOKE" | grep '^ *[0-9]* passed')"; else echo "browser:"; echo "$SMOKE" | grep -v '^npm\|^$' | tail -40; FAILED="$FAILED browser"; fi

# 13.5 ms is what round 4's final build took here, 16.7 ms is one frame at 60 a second.
EV='start=shower,breach,blow,ferry,tide,orcas,eagle,osprey,serac,avalanche,squall,lens,tumble,devil,star&dusk=1'
OUT='wheel=720,200,240;wheel=720,200,240;wheel=720,200,240;wheel=720,200,240;wheel=720,200,240;wait=1500'
MS=$("$D/frames.sh" check/time.png "$EV" 1440 900 "wait=4000;$OUT;time=800" 1 '0,0,10,10' 1 10 2>&1 | sed -n 's/^time: \([0-9.]*\) ms.*/\1/p')
case "$MS" in
  '') echo "frame time: could not be measured"; FAILED="$FAILED frame-time";;
  *) echo "frame time: $MS ms a frame, zoomed out at Dusk (round 4: 13.5, the limit: 16.7)"
     [ "$(echo "$MS" | awk '{ print ($1 > 16.7) }')" = 1 ] && FAILED="$FAILED frame-time";;
esac

docker run --rm --ipc=host -v "$G:/www:ro" -v "$D/out:/out" -v "$D/check.mjs:/lab/check.mjs:ro" --entrypoint node trailhead-pixel-lab /lab/check.mjs "$@" || FAILED="$FAILED places"

SOUND=$(docker run --rm --ipc=host -v "$G:/www:ro" -v "$D/out:/out" -v "$D/sound.mjs:/lab/sound.mjs:ro" -v "$D/lib:/lab/lib:ro" --entrypoint node trailhead-pixel-lab /lab/sound.mjs "$@" 2>&1) || FAILED="$FAILED sound"
echo "$SOUND" | sed -n '/^sound:/,$p'

if [ -z "$FAILED" ]; then echo "check $ITEM: passed"; else echo "check $ITEM: FAILED ($(echo "$FAILED" | sed 's/ /, /g'))"; exit 1; fi
