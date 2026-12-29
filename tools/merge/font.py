"""Cuts the font of the game down to the letters it uses. Run it again after changing words.ts or a hero's name.

    npm pack @fontsource/smiley-sans && tar xf fontsource-smiley-sans-*.tgz
    pip install fonttools brotli
    python3 tools/merge/font.py package/files
"""
import subprocess, sys, tempfile, os
from fontTools import merge, subset
from fontTools.ttLib import TTFont

src = sys.argv[1]
text = subprocess.run(['node', 'tools/merge/letters.mjs'], capture_output=True, text=True, check=True).stdout
want = {ord(c) for c in text if ord(c) >= 32}
parts, left = [], set(want)
with tempfile.TemporaryDirectory() as tmp:
    for name in ('latin', 'chinese-simplified', 'extra', 'greek', 'cyrillic'):
        font = TTFont(f'{src}/smiley-sans-{name}-400-italic.woff2')
        take = left & set(font.getBestCmap())
        if not take: continue
        left -= take
        opts = subset.Options(); opts.layout_features = []; opts.hinting = False; opts.drop_tables += ['GSUB', 'GPOS', 'GDEF', 'DSIG', 'vhea', 'vmtx', 'VORG']; opts.name_IDs = [0, 1, 2, 13, 14]
        s = subset.Subsetter(opts); s.populate(unicodes=take); s.subset(font); font.flavor = None
        parts.append(f'{tmp}/{name}.ttf'); font.save(parts[-1])
    font = merge.Merger().merge(parts) if len(parts) > 1 else TTFont(parts[0])
# The licence keeps the name of the original for the original.
for r in font['name'].names:
    if r.nameID in (1, 3, 4, 6, 16): r.string = 'MergeWindows'
font.flavor = 'woff2'
font.save('assets/merge/font.woff2')
print(len(want) - len(left), 'letters,', os.path.getsize('assets/merge/font.woff2') // 1024, 'KB, not in the font:', ''.join(map(chr, sorted(left))) or 'none')
