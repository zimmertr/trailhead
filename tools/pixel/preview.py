# Cuts the link preview out of the whole world (preview.sh renders it into /in/full.png) and writes /out/preview.png.
# usage: preview.py '<window.__info as JSON>'
#
# The world at its widest is 1920 by about 1000 pixels, and from Mount Monolith's crater down to the runner at
# the junction is taller than 630 of them, so the frame round them is taken at 1200 by 630's shape and scaled down
# by keeping the nearest pixel. A blend would make colours the game does not have; this way every pixel is one of
# the palette's, the PNG is indexed, and the file stays small.
import json
import sys
from PIL import Image

W, H = 1200, 630
info = json.loads(sys.argv[1])
world = Image.open('/in/full.png').convert('RGB')
# From just above Monolith's crater to just below the runner's feet, with the junction a little right of centre.
bottom = info['fy'] + 37
top = 150
tall = bottom - top
wide = round(tall * W / H)
left = max(0, min(world.width - wide, info['fx'] - wide // 2 - 60))
frame = world.crop((left, top, left + wide, bottom))
small = frame.resize((W, H), Image.Resampling.NEAREST)
colours = small.getcolors(256)
if colours is None: sys.exit('the frame has more colours than an indexed PNG holds')
index = {c: i for i, (_, c) in enumerate(colours)}
out = Image.new('P', (W, H))
out.putpalette([v for _, c in colours for v in c])
out.putdata([index[c] for c in small.get_flattened_data()])
out.save('/out/preview.png', optimize=True)
print(f'preview.png: {W} by {H}, from {wide} by {tall} at {left},{top}')
