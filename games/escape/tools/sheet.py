"""Makes shared/assets/team.png: one row a hero, in the order of games/escape/src/heroes.ts; columns
down 0 1 2 hit, right 0 1 2 hit, up 0 1 2 hit. Left is right in a mirror. The badger comes from
shared/assets/player and loses its hammer, because its hands are needed for guns.
Needs shared/assets/heroes/ from the popup tide. Run from the root of the repository:
python3 games/escape/tools/sheet.py [preview.png]"""
import re
import sys
from PIL import Image

W, H = 58, 68
CAST = re.findall(r'^  (\w+): hero\(', open('games/escape/src/heroes.ts').read(), re.M)


def load(folder, name):
    return Image.open(f'{folder}/{name}.png').convert('RGBA')


def top(im, x0, x1):
    box = im.crop((x0, 0, x1, H)).getbbox()
    return box[1] if box else 0


def bare(folder, d, n):
    im = load(folder, f'{d}-{n}')
    px = im.load()
    if d in ('down', 'up'):
        # Face on, one half of the head is hidden by the hammer and the other is not.
        for y in range(0, 32):
            for x in range(29, W) if d == 'down' else range(0, 29):
                m = MID[d] - x
                px[x, y] = px[m, y] if 0 <= m < W else (0, 0, 0, 0)
    else:
        # From the side, the frame of the blow has the hammer in front and the back of the head free.
        hit = load(folder, f'{d}-hit')
        xs = range(0, 29) if d == 'right' else range(29, W)
        free = (20, 34) if d == 'right' else (24, 38)
        dy = top(im, *free) - top(hit, *free)
        hp = hit.load()
        for y in range(0, 43):
            for x in xs:
                px[x, y] = hp[x, y - dy] if 0 <= y - dy < H else (0, 0, 0, 0)
    return im


MID = {'down': 53, 'up': 58}
sheet = Image.new('RGBA', (W * 12, H * len(CAST)))
for r, name in enumerate(CAST):
    for c in range(12):
        d, n = ('down', 'right', 'up')[c // 4], c % 4
        if name == 'badger':
            im = bare('shared/assets/player', d, n % 3)
        else:
            im = load(f'shared/assets/heroes/{name}', f"{d}-{'hit' if n == 3 else n}")
        sheet.paste(im, (c * W, r * H))
# Few enough colours for a palette, which halves the file. Only if nothing changes, though.
colors = sheet.getcolors(1 << 16)
print(len(CAST), 'heroes,', len(colors), 'colours')
if len(colors) <= 256 and all(c[3] in (0, 255) for _, c in colors):
    order = sorted({c if c[3] else (0, 0, 0, 0) for _, c in colors})
    at = {c: n for n, c in enumerate(order)}
    flat = Image.new('P', sheet.size)
    flat.putpalette([v for c in order for v in c[:3]])
    flat.putdata([at[c if c[3] else (0, 0, 0, 0)] for c in sheet.getdata()])
    flat.save('shared/assets/team.png', optimize=True, transparency=0)
else:
    sheet.save('shared/assets/team.png', optimize=True)
if len(sys.argv) > 1:
    big = Image.new('RGBA', sheet.size, (150, 90, 80, 255))
    big.alpha_composite(sheet)
    big.save(sys.argv[1])
