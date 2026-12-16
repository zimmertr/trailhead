#!/bin/sh
# usage: tools/fonts/subset.sh
# Cuts the four pixel fonts down to the letters the site can show (subset.py says which), from the whole
# Latin sets in tools/fonts/full/, and writes them to web/www/fonts/. Run it after a word in content/game/
# gains a letter they lack: tests/fonts.test.ts fails until you do.
set -eu
R="$(cd "$(dirname "$0")/../.." && pwd)"
docker run --rm -v "$R:/repo" -w /repo mirror.gcr.io/library/python:3.13-alpine@sha256:9ef1a599f863231c3d91e941389bfdc4a2d6070557243d54df1a4e57015b960e \
  sh -c 'pip install -q --root-user-action=ignore --disable-pip-version-check fonttools==4.69.1 brotli==1.2.1 && python -I tools/fonts/subset.py'
