"""The heads of all animals from five sides, for games that put them on a body of their own: python3 shared/tools/heads.py

Cut out of shared/assets/team.png and turned a little for the views in between, with light from the upper left. Writes
shared/assets/heads.png: a line for every animal in the order of shared/content/cast.ts and then those of MORE, with the front, front and side, side,
back and side, and back, CELL wide and TOP high each. In the last row is one pixel for each with the colour of its fur.
"""
import numpy as np
from PIL import Image

SW, SH = 58, 68                    # a frame of shared/assets/team.png
WIDE = 27                          # how wide a head is; Busy Line sets it to 32
LEAN = 3.8                         # how far the middle moves aside when a head is half turned
TOP = 48                           # how high the picture of a head is
CELL = 64
INK = (24, 27, 40)

# Where the head is in the views from the front, the side and the back, and what lies before it but is no part of it.
HEADS = [
    ((12, 24, 44, 48), (14, 29, 42, 49), (12, 24, 46, 51)), ((12, 19, 46, 50), (14, 19, 52, 50), (14, 19, 45, 50)),
    ((14, 17, 47, 46), (15, 16, 51, 46), (12, 17, 43, 44)), ((17, 12, 41, 43), (17, 12, 47, 40), (17, 12, 41, 42)),
    ((9, 23, 42, 50), (20, 23, 50, 48), (13, 23, 45, 40)), ((8, 20, 50, 52), (13, 20, 48, 50), (9, 20, 50, 48)),
    ((13, 19, 46, 56), (12, 19, 48, 55), (13, 19, 45, 55)), ((14, 19, 42, 48), (17, 19, 49, 47), (13, 19, 43, 48)),
    ((15, 20, 46, 50), (14, 20, 45, 50), (14, 20, 44, 50)), ((13, 13, 45, 44), (15, 13, 46, 44), (13, 13, 46, 44)),
    ((18, 14, 39, 36), (24, 11, 51, 32), (18, 14, 39, 36)), ((14, 16, 44, 49), (20, 15, 53, 48), (14, 16, 44, 48)),
    ((13, 18, 46, 48), (14, 18, 48, 46), (13, 18, 45, 47)), ((15, 26, 45, 53), (17, 24, 48, 50), (13, 26, 43, 50)),
    ((14, 14, 44, 48), (14, 14, 49, 48), (14, 14, 45, 48)), ((8, 27, 50, 54), (18, 27, 47, 53), (8, 27, 50, 54)),
    ((17, 27, 46, 52), (17, 27, 45, 51), (18, 27, 44, 52)), ((16, 16, 41, 48), (20, 16, 48, 46), (18, 16, 40, 44)),
    ((9, 20, 42, 48), (15, 20, 41, 46), (6, 20, 43, 48)), ((12, 16, 45, 44), (21, 18, 48, 44), (12, 16, 46, 42)),
    ((13, 30, 44, 56), (12, 30, 43, 56), (12, 30, 44, 56)), ((14, 10, 44, 48), (12, 15, 49, 48), (14, 10, 44, 46)),
    ((15, 18, 43, 49), (18, 18, 46, 49), (15, 18, 44, 48)), ((14, 26, 43, 49), (14, 26, 44, 48), (10, 26, 40, 48)),
    ((12, 24, 46, 51), (15, 24, 47, 50), (12, 24, 45, 50)), ((15, 13, 46, 49), (15, 13, 46, 49), (16, 13, 46, 49)),
    ((10, 9, 48, 50), (7, 12, 47, 50), (9, 9, 51, 50)), ((12, 23, 46, 51), (12, 23, 48, 51), (11, 23, 46, 50)),
    ((12, 19, 47, 47), (15, 19, 45, 47), (12, 19, 45, 47)), ((10, 24, 48, 51), (10, 24, 46, 50), (9, 25, 50, 50)),
    ((13, 20, 42, 49), (15, 20, 48, 49), (16, 20, 45, 47)), ((12, 21, 42, 49), (16, 20, 49, 50), (17, 21, 45, 49)),
    ((14, 16, 44, 49), (22, 16, 50, 48), (14, 16, 44, 49)), ((17, 14, 40, 45), (23, 14, 49, 44), (18, 14, 42, 44)),
    ((13, 16, 46, 50), (16, 16, 49, 49), (12, 16, 46, 48)), ((11, 16, 48, 50), (10, 16, 46, 49), (11, 16, 48, 48)),
]
AWAY = {2: (None, (44, 0, 60, 27), None), 4: ((35, 0, 60, 28), None, None), 6: ((32, 0, 60, 33), (12, 0, 26, 32), (32, 0, 60, 33)), 13: ((0, 0, 21, 34), (30, 0, 60, 34), (36, 0, 60, 33)),
        22: ((42, 0, 60, 60), None, None), 30: ((40, 0, 60, 60), (37, 20, 60, 37), (0, 0, 18, 37)),
        32: ((34, 0, 60, 31), (0, 0, 24, 35), (0, 0, 24, 31)), 33: ((38, 0, 60, 32), (0, 0, 24, 32), (0, 0, 19, 32))}

# More of them, straight from shared/assets/heroes: in this order after the others.
MORE = {
    'cat': ((14, 20, 45, 49), (15, 20, 46, 49), (14, 20, 45, 49)), 'tiger': ((12, 23, 47, 49), (14, 22, 48, 50), (12, 23, 47, 49)),
    'rhino': ((12, 15, 46, 50), (20, 17, 53, 50), (12, 13, 46, 44)), 'giraffe': ((10, 3, 48, 34), (17, 3, 50, 34), (10, 3, 48, 32)),
    'dog': ((9, 26, 49, 49), (15, 26, 49, 49), (9, 26, 49, 49)), 'monkey': ((10, 21, 49, 49), (15, 21, 41, 49), (10, 21, 48, 49)),
    'wolf': ((11, 16, 46, 49), (12, 16, 52, 49), (11, 16, 46, 47)), 'hippo': ((10, 16, 46, 46), (12, 15, 51, 46), (10, 16, 46, 46)),
}
AWAY[41] = (None, (41, 0, 58, 68), None)
AWAY[42] = (None, (36, 0, 58, 29), None)

# Where the most common colour is not the one for the arms: the wolf is grey, with a white front.
FUR = {42: (118, 130, 156)}


def biggest(mask):
    """The largest piece that hangs together."""
    left, best = mask.copy(), None
    while left.any():
        y, x = np.argwhere(left)[0]
        piece, todo = np.zeros_like(mask), [(y, x)]
        left[y, x] = False
        while todo:
            y, x = todo.pop()
            piece[y, x] = True
            for b in range(max(0, y - 1), min(mask.shape[0], y + 2)):
                for a in range(max(0, x - 1), min(mask.shape[1], x + 2)):
                    if left[b, a]:
                        left[b, a] = False
                        todo.append((b, a))
        if best is None or piece.sum() > best.sum():
            best = piece
    return best


def rim(img, ink=INK):
    """A dark line around what has none, inside of its edge."""
    a = img[..., 3] > 0
    p = np.pad(a, 1)
    edge = a & ~(p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:])
    img[edge, :3] = ink
    return img


# Where a half is hidden by what they hold up: the middle, and the half that is seen (-1 is the left one).
TWIN = {(1, 0): (29, -1), (4, 0): (27, -1), (23, 0): (28.5, -1), (23, 2): (25, 1), (18, 0): (28.5, -1), (16, 0): (30.5, -1), (16, 2): (31, -1), (13, 0): (29.5, 1), (31, 2): (31, 1), (41, 0): (29, -1), (41, 2): (29, 1), (42, 0): (29, -1), (42, 2): (29, 1)}


def empty(f, view):
    """The dog without what it carries: a chin where the disc was."""
    r, g, b = (f[..., i].astype(int) for i in range(3))
    disc = (f[..., 3] > 0) & (b > 150) & (b > r + 60)
    y, x = np.mgrid[0:SH, 0:SW]
    chin = ((x > 21) & (x < 37)) if view == 0 else ((x > 33) & (x < 45))
    f[disc & chin & (y < 48)] = (255, 243, 224, 255)
    f[(disc & ~(chin & (y < 48))) | ((y > 43) & (x > (44 if view == 1 else 37)))] = 0
    return f


def head(sheet, k, view, like):
    x0, y0, x1, y1 = HEADS[k][view]
    f = sheet[k * SH:(k + 1) * SH, view * 4 * SW:(view * 4 + 1) * SW].copy()
    if k == 40 and view < 2:
        f = empty(f, view)
    away = AWAY.get(k, (None,) * 3)[view]
    if away:
        f[away[1]:away[3], away[0]:away[2]] = 0
    if (k, view) in TWIN:
        mid, half = TWIN[k, view]
        for x in range(SW):
            if (x - mid) * half < 0 and 0 <= round(2 * mid - x) < SW:
                f[:, x] = f[:, int(round(2 * mid - x))]
        x0, x1 = (x0, int(2 * mid - x0) + 1) if half < 0 else (int(2 * mid - x1) + 1, x1)
    if k == 42:
        # A wolf has shorter ears than a cat.
        f[20:23] = f[17:20]
        f[:20] = 0
    if k == 43 and view == 0:
        # The eyes reach to the edge, and would be drawn out when the head turns.
        white = (f[..., :3].min(2) > 200) & (np.arange(SH)[:, None] < 36)
        for y in range(20, 36):
            xs = np.where(f[y, :, 3] > 0)[0]
            white[y, xs[:3]] = white[y, xs[-3:]] = True
        f[white] = (155, 134, 201, 255)
    f = f[y0:y1, x0:x1]
    f[~biggest(f[..., 3] > 128)] = 0
    xs = np.where((f[..., 3] > 0).any(0))[0]
    ys = np.where((f[..., 3] > 0).any(1))[0]
    f = f[ys[0]:ys[-1] + 1, xs[0]:xs[-1] + 1]
    # From the front and from behind all are as wide, and from the side as high as from the front.
    high, wide = f.shape[:2]
    if like is None:
        s = WIDE / wide
        tall = max(29, min(high * s, 44)) if high * s * 1.3 > 29 else high * s * 1.3
    else:
        tall = like.shape[0]
        s = tall / high if view == 1 else WIDE / wide
    # Enlarged first, so that the pixels stay sharp when they get smaller.
    big = Image.fromarray(f).resize((wide * 8, high * 8), 0)
    size = (max(1, min(43, round(wide * s))), round(tall))
    out = np.array(big.convert('RGBa').resize(size, Image.BOX).convert('RGBA'))
    out[..., 3] = np.where(out[..., 3] > 120, 255, 0)
    return rim(out)


def round_off(img, turn=0.0):
    """Light from the upper left, as on a ball."""
    h, w = img.shape[:2]
    y, x = np.mgrid[0:h, 0:w]
    nx, ny = (x + 0.5) / w * 2 - 1, (y + 0.5) / h * 2 - 1
    nz = np.sqrt(np.clip(1 - nx * nx * 0.9 - ny * ny * 0.7, 0, 1))
    light = np.clip(-nx * 0.42 - ny * 0.42 + nz * 0.8, 0, 1.2)
    tone = np.select([light < 0.2, light < 0.42, light < 0.9], [0.66, 0.83, 1.0], 1.1)
    out = img.astype(float)
    out[..., :3] = np.clip(out[..., :3] * tone[..., None], 0, 255)
    return out.astype(np.uint8)


def turned(img, by):
    """The head half turned: what is in the middle moves aside, the outline stays."""
    h, w = img.shape[:2]
    out, c, solid = img.copy(), (w - 1) / 2, np.pad(img[..., 3] > 0, 1)
    # The dark line of the outline is no colour of the head.
    inner = solid[1:-1, 1:-1] & solid[:-2, 1:-1] & solid[1:-1, :-2] & solid[1:-1, 2:]
    for y in range(h):
        xs = np.where(inner[y])[0]
        if not len(xs):
            continue
        for x in np.where(img[y, :, 3] > 0)[0]:
            q = (x - c) / (c + 0.5)
            at = x - by * (1 - q * q)
            out[y, x, :3] = img[y, xs[np.abs(xs - at).argmin()], :3]
    return rim(out)


def fur(sheet, k):
    f = sheet[k * SH + 24:k * SH + 64, :SW].reshape(-1, 4)
    f = f[(f[:, 3] > 128) & (f[:, :3].astype(int).sum(1) > 130)]
    c, n = np.unique(f[:, :3], axis=0, return_counts=True)
    return tuple(int(v) for v in c[n.argmax()])


def over(low, top, x, y):
    y0, x0 = max(0, y), max(0, x)
    t = top[y0 - y:low.shape[0] - y, x0 - x:low.shape[1] - x]
    part = low[y0:y0 + t.shape[0], x0:x0 + t.shape[1]]
    on = t[..., 3] > 0
    part[on] = t[on]


def views(sheet, k):
    """The five pictures of one head, each in a cell of its own."""
    front = head(sheet, k, 0, None)
    side, back = head(sheet, k, 1, front), head(sheet, k, 2, front)
    for v, h in enumerate((front, turned(front, 5.2 if k == 42 else LEAN), side, turned(back, -LEAN), back)):
        h, cell = round_off(h), np.zeros((TOP, CELL, 4), np.uint8)
        w = h.shape[1]
        # A snout or a beak sticks out ahead; what counts is the middle of the head.
        over(cell, h, CELL // 2 - w // 2 + (max(0, round((w - WIDE) * 0.5)) if v == 2 else 0) + (2 if v == 2 else 1 if v in (1, 3) else 0), TOP - h.shape[0])
        yield cell


if __name__ == '__main__':
    sheet = np.array(Image.open('shared/assets/team.png').convert('RGBA'))
    HEADS += MORE.values()
    for h in MORE:
        row = np.zeros((SH, sheet.shape[1], 4), np.uint8)
        for v, way in enumerate(('down', 'right', 'up')):
            row[:, v * 4 * SW:(v * 4 + 1) * SW] = np.array(Image.open(f'shared/assets/heroes/{h}/{way}-0.png').convert('RGBA'))
        sheet = np.concatenate([sheet[:SH * 36] if h == 'cat' else sheet, row])
    n = len(HEADS)
    out = np.zeros((n * TOP + 1, 5 * CELL, 4), np.uint8)
    for k in range(n):
        for v, cell in enumerate(views(sheet, k)):
            out[k * TOP:(k + 1) * TOP, v * CELL:(v + 1) * CELL] = cell
        out[-1, k] = (*(FUR.get(k) or fur(sheet, k)), 255)
    Image.fromarray(out).save('shared/assets/heads.png', optimize=True)
