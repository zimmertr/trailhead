# Writes the link previews' pictures, 1200 by 630, each pixel one of the game's own colours: a frame is only ever made
# larger or smaller by keeping the nearest pixel, since a blend would make colours the game does not have. So the PNG
# is indexed, and the file stays small.
# usage: preview.py '<window.__info as JSON>'   cuts the site's own out of the whole world (preview.sh renders it into
#                                               /in/full.png) and writes /out/preview.png
#        preview.py                             writes every picture under /in, 1200 by 630 or half that, to its place
#                                               under /out (previews.sh)
import json
import sys
from pathlib import Path
from PIL import Image

W, H = 1200, 630


def save(frame, path):
    small = frame.resize((W, H), Image.Resampling.NEAREST)
    colours = small.getcolors(256)
    if colours is None: sys.exit(f'{path} has more colours than an indexed PNG holds')
    index = {c: i for i, (_, c) in enumerate(colours)}
    out = Image.new('P', (W, H))
    out.putpalette([v for _, c in colours for v in c])
    out.putdata([index[c] for c in small.get_flattened_data()])
    path.parent.mkdir(parents=True, exist_ok=True)
    out.save(path, optimize=True)


if len(sys.argv) > 1:
    # The world at its widest is 1920 by about 1000 pixels, and from Mount Monolith's crater down to the runner at the
    # junction is taller than 630 of them, so the frame round them is taken at 1200 by 630's shape and scaled down.
    # From just above Monolith's crater to just below the runner's feet, with the junction a little right of centre.
    info = json.loads(sys.argv[1])
    world = Image.open('/in/full.png').convert('RGB')
    bottom = info['fy'] + 37
    top = 150
    tall = bottom - top
    wide = round(tall * W / H)
    left = max(0, min(world.width - wide, info['fx'] - wide // 2 - 60))
    save(world.crop((left, top, left + wide, bottom)), Path('/out/preview.png'))
    print(f'preview.png: {W} by {H}, from {wide} by {tall} at {left},{top}')
else:
    total = 0
    for path in sorted(Path('/in').rglob('*.png')):
        frame, name = Image.open(path).convert('RGB'), path.relative_to('/in')
        if frame.size not in ((W, H), (W // 2, H // 2)): sys.exit(f'{name} is {frame.width} by {frame.height}')
        save(frame, Path('/out') / name)
        size = (Path('/out') / name).stat().st_size
        total += size
        print(f'{size:>8} B  {name}')
    print(f'{total:>8} B  in all')
