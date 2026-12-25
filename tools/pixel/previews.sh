#!/bin/sh
# usage: previews.sh [slug ...]
# Makes web/previews/<slug>.png, the picture a shared link to each address shows (1200 by 630): the address opened by
# Day with the panels hidden. All of them unless some are named. frames.sh takes them on its held clock with the
# dice seeded, so a rerun of the same code writes the same files. Run it after a change to a place's look, or when the
# build says an address has no picture, and commit what it writes. The site's own picture is preview.sh's.
set -eu
D="$(cd "$(dirname "$0")" && pwd)"; WEB="$(cd "$D/../../web" && pwd)"; RAW=previews/raw
docker image inspect trailhead-pixel-lab >/dev/null 2>&1 || docker build -q -t trailhead-pixel-lab "$D" >/dev/null
rm -r "$D/out/$RAW" 2>/dev/null || true
# Films one address. frames.sh is kept from the list of names the loop below reads.
shoot() {
  slug="$1"; hash="#$slug"; go=''; clip=''
  case "$slug" in
    # A place opens at the junction, so the map's view is sent on to the place itself.
    reflection-lake) hash=''; go="eval=window.__api.showPlace(['scene:lakeside']);wait=8000;";;
    proficiency-peak) hash=''; go="eval=window.__api.showPlace(['scene:wall']);wait=8000;";;
    # On a summit he stands low in a great deal of sky, where the card is: the half of the view round him, twice the size.
    sideproject-spires/*|proficiency-peak/summit) clip='me:300x157.5';;
  esac
  "$D/frames.sh" previews/unused.png "seed=1&arrive=0$hash" 1200 630 "wait=3000;${go}eval=document.documentElement.classList.add('photo');wait=1000;shot=$RAW/$slug.png" 1 "$clip" </dev/null | grep -v '^frames: 0' || true
}
if [ $# -gt 0 ]; then
  for slug in "$@"; do shoot "$slug"; done
else
  # Every address with a picture of its own (web/previews.mjs says which share one), a line each.
  docker run --rm -v "$WEB:/web:ro" --entrypoint node trailhead-pixel-lab --input-type=module -e "
    const { ADDRESSES } = await import('/web/www/addresses.js'), { previewOf } = await import('/web/previews.mjs')
    console.log([...ADDRESSES.keys()].filter(s => previewOf(s).picture === 'previews/' + s + '.png').join('\n'))" |
    while read -r slug; do shoot "$slug"; done
fi
mkdir -p "$WEB/previews"
docker run --rm -v "$D/out/$RAW:/in:ro" -v "$WEB/previews:/out" -v "$D/preview.py:/lab/preview.py:ro" \
  mirror.gcr.io/library/python:3.13-alpine@sha256:9ef1a599f863231c3d91e941389bfdc4a2d6070557243d54df1a4e57015b960e \
  sh -c 'pip install -q --root-user-action=ignore --disable-pip-version-check pillow==13.0.0 && python -I /lab/preview.py'
