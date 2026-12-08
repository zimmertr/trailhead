# Writes web/www/fonts/<name>.woff2 for each pixel font, cut down from tools/fonts/full/<name>.woff2 by
# fontTools' subsetter. Run through subset.sh, in Docker.
#
# Every font keeps the whole of basic Latin (letters, digits and punctuation, U+0020 to U+007E) and the
# no-break space. Jersey 10, Jersey 15 and Tiny5 draw text the site does not write itself (release tags and
# star counts from GitHub, the date the site was deployed, the debug panel's numbers), and for Silkscreen it
# means a new word in plain English never needs this run again. On top of that each keeps every letter the
# site's own words use (words.js, from content/game/, and index.html). Jersey 15 also keeps the rest of
# Latin-1, because the trail conditions board writes the date it was deployed in the visitor's own
# language with it ("4 déc. 2026").
#
# Everything else a glyph needs stays as it was: the hinting, every layout feature, and every name in the
# name table, which holds the copyright line and the licence's address the SIL Open Font License asks a
# modified font to keep.
from fontTools import subset

FULL, OUT = 'tools/fonts/full', 'web/www/fonts'
BASIC, LATIN1 = range(0x20, 0x7F), range(0xA0, 0x100)
FONTS = {'jersey-10': (), 'jersey-15': LATIN1, 'tiny5': (), 'silkscreen': ()}

words = ''.join(open(p, encoding='utf-8').read() for p in ('web/www/words.js', 'web/www/index.html'))
own = {ord(c) for c in words if ord(c) >= 0x20}

for name, extra in FONTS.items():
    keep = sorted(set(BASIC) | {0xA0} | own | set(extra))
    opts = subset.Options(flavor='woff2', name_IDs=['*'], name_languages=['*'], name_legacy=True, layout_features=['*'], notdef_outline=True, hinting=True)
    font = subset.load_font(f'{FULL}/{name}.woff2', opts)
    cut = subset.Subsetter(opts)
    cut.populate(unicodes=keep)
    cut.subset(font)
    subset.save_font(font, f'{OUT}/{name}.woff2', opts)
    print(f'{name}: {len(font.getBestCmap())} characters')
