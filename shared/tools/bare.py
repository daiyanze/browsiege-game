"""The badger without its hammer, for games in which its hands are needed: shared/assets/player/bare-down-0.png and so on.
Its frames were drawn as pixels and have no drawing to leave the hammer out of. python3 shared/tools/bare.py"""
from PIL import Image

W, H = 58, 68
OF = 'shared/assets/player'
MID = {'down': 53, 'up': 58}


def load(name):
    return Image.open(f'{OF}/{name}.png').convert('RGBA')


def top(im, x0, x1):
    box = im.crop((x0, 0, x1, H)).getbbox()
    return box[1] if box else 0


def bare(d, n):
    im = load(f'{d}-{n}')
    px = im.load()
    if d != 'right':
        # Face on, one half of the head is hidden by the hammer and the other is not.
        for y in range(0, 32):
            for x in range(29, W) if d == 'down' else range(0, 29):
                m = MID[d] - x
                px[x, y] = px[m, y] if 0 <= m < W else (0, 0, 0, 0)
        return im
    # From the side, the frame of the blow has the hammer in front and the back of the head free.
    hit = load('right-hit')
    dy = top(im, 20, 34) - top(hit, 20, 34)
    hp = hit.load()
    for y in range(0, 43):
        for x in range(0, 29):
            px[x, y] = hp[x, y - dy] if 0 <= y - dy < H else (0, 0, 0, 0)
    return im


if __name__ == '__main__':
    for d in ('down', 'right', 'up'):
        for n in range(3):
            bare(d, n).save(f'{OF}/bare-{d}-{n}.png')
