#!/bin/sh
# usage: preview.sh
# Makes web/www/preview.png, the picture a shared link to the site shows (1200 by 630): the opening view by
# Day, zoomed all the way out with the page's panels hidden, cut round the Trailhead junction with the lake,
# the Spires and Mount Monolith beyond (preview.py). Run it after the land changes, and commit the picture.
set -eu
D="$(cd "$(dirname "$0")" && pwd)"
HIDE="eval=document.querySelectorAll('#top,#bar,#fork,#card,#toast,#tab,#names,#tip').forEach(e => { e.style.visibility = 'hidden' })"
info="$("$D/shot.sh" preview/full.png 'arrive=0' 1920 1080 "wait=1500;wheel=960,540,2400;wait=1500;$HIDE" 1 | sed -n 's/^info: //p')"
docker run --rm -v "$D/out/preview:/in:ro" -v "$D/../../web/www:/out" -v "$D/preview.py:/lab/preview.py:ro" \
  mirror.gcr.io/library/python:3.13-alpine@sha256:9ef1a599f863231c3d91e941389bfdc4a2d6070557243d54df1a4e57015b960e \
  sh -c 'pip install -q --root-user-action=ignore --disable-pip-version-check pillow==13.0.0 && python -I /lab/preview.py "$1"' sh "$info"
