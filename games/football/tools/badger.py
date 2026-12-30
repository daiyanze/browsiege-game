"""Makes games/football/assets/badger/: the badger without its hammer, standing, walking, kicking and sliding.
Its frames were drawn as pixels, so unlike draw.mjs this works on pixels too. The hammer is taken off
the way games/escape/tools/sheet.py does it. Run from the root of the repository: python3 games/football/tools/badger.py"""
import os
from PIL import Image

W, H = 58, 68
OUT = 'games/football/assets/badger'
MID = {'down': 53, 'up': 58}
os.makedirs(OUT, exist_ok=True)


def load(name):
    return Image.open(f'shared/assets/player/{name}.png').convert('RGBA')


def top(im, x0, x1):
    box = im.crop((x0, 0, x1, H)).getbbox()
    return box[1] if box else 0


def bare(d, n):
    im = load(f'{d}-{n}')
    px = im.load()
    if d != 'right':
        for y in range(0, 32):
            for x in range(29, W) if d == 'down' else range(0, 29):
                m = MID[d] - x
                px[x, y] = px[m, y] if 0 <= m < W else (0, 0, 0, 0)
        return im
    hit = load('right-hit')
    dy = top(im, 20, 34) - top(hit, 20, 34)
    hp = hit.load()
    for y in range(0, 43):
        for x in range(0, 29):
            px[x, y] = hp[x, y - dy] if 0 <= y - dy < H else (0, 0, 0, 0)
    return im


def turned(im, angle, dx=0, dy=0):
    return im.rotate(-angle, Image.NEAREST, center=(29, 60), translate=(dx, dy))


def leg(im, x, y):
    """Lifts the front foot off the ground and puts it at x, y, with a leg to it."""
    foot = im.crop((28, 57, 38, 66))
    out = im.copy()
    out.paste((0, 0, 0, 0), (30, 59, 38, 66))
    px = out.load()
    for i in range(21):
        cx, cy = 28 + (x + 2 - 28) * i / 20, 55 + (y + 3 - 55) * i / 20
        for v in range(-3, 4):
            for u in range(-3, 4):
                if u * u + v * v < 11 and 0 <= cx + u < W and 0 <= cy + v < H:
                    p = int(cx + u), int(cy + v)
                    px[p] = (11, 15, 26, 255) if u * u + v * v > 5 and not px[p][3] else (37, 35, 45, 255)
    out.paste(foot, (x, y), foot)
    return out


for d in ('down', 'right', 'up'):
    for n in range(3):
        bare(d, n).save(f'{OUT}/{d}-{n}.png')
still = bare('right', 0)
turned(leg(still, 14, 53), 7).save(f'{OUT}/right-back.png')
turned(leg(still, 44, 52), -11).save(f'{OUT}/right-kick.png')
turned(leg(still, 40, 57), -52, 10, 3).save(f'{OUT}/right-slide.png')
bare('down', 1).save(f'{OUT}/down-kick.png')
bare('up', 1).save(f'{OUT}/up-kick.png')
