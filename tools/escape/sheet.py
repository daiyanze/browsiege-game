"""Makes assets/escape/team.png, the badger in five outfits without the hammer: its hands are
needed for guns. One row an outfit; columns down 0 1 2, right 0 1 2, left 0 1 2, up 0 1 2.
Run from the root of the repository: python3 tools/escape/sheet.py [preview.png]"""
import sys
from PIL import Image

W, H = 58, 68
OUTFITS = ['assets/player'] + [f'packs/badger-{n}/player' for n in ('crime', 'cyber', 'knight', 'odyssey')]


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
sheet = Image.new('RGBA', (W * 12, H * len(OUTFITS)))
for r, folder in enumerate(OUTFITS):
    for c in range(12):
        sheet.paste(bare(folder, ('down', 'right', 'left', 'up')[c // 3], c % 3), (c * W, r * H))
sheet.save('assets/escape/team.png')
if len(sys.argv) > 1:
    big = Image.new('RGBA', sheet.size, (150, 90, 80, 255))
    big.alpha_composite(sheet)
    big.resize((sheet.width * 2, sheet.height * 2), 0).save(sys.argv[1])
