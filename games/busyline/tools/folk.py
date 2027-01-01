"""Draws the fighters of Busy Line: python3 games/busyline/tools/folk.py [preview.png]

Every animal keeps the head that was drawn for it and has legs of its own (legs.py), on the same slim body, so that all are as wide and as
tall as what a shot can hit. The body is worked out as round shapes with light from the upper left and
then set in pixels, seen from five sides; the game mirrors three of them. Nothing of this is a model in
the game, only pictures. Writes games/busyline/assets/folk.png: on top the body in five views (front,
front and side, side, back and side, back) of four frames (stand, step, step, blow), below it the heads in the
same five views, in the order of shared/content/cast.ts, then the legs of each in the five views of three frames (stand,
step, step), which take the place of everything below LOW. What is magenta takes the colour of the team, what is cyan
that of the animal, which stands in the last line.
"""
import math, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image
from legs import HIPS, LEGS

W, H, FOOT = 64, 104, 100          # as FRAME in games/busyline/src/paint.ts
SW, SH = 58, 68                    # a frame of shared/assets/team.png
WIDE = 32                          # how wide a head is
TOP = 48                            # how high the picture of a head is
LOW = 30                           # how high the picture of the legs is
NECK = 49                          # how high the chin is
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
TWIN = {(4, 0): (27, -1), (23, 0): (28.5, -1), (23, 2): (25, 1), (18, 0): (28.5, -1), (16, 0): (30.5, -1), (16, 2): (31, -1), (13, 0): (29.5, 1), (31, 2): (31, 1)}


def head(sheet, k, view, like):
    x0, y0, x1, y1 = HEADS[k][view]
    f = sheet[k * SH:(k + 1) * SH, view * 4 * SW:(view * 4 + 1) * SW].copy()
    away = AWAY.get(k, (None,) * 3)[view]
    if away:
        f[away[1]:away[3], away[0]:away[2]] = 0
    if (k, view) in TWIN:
        mid, half = TWIN[k, view]
        for x in range(SW):
            if (x - mid) * half < 0 and 0 <= round(2 * mid - x) < SW:
                f[:, x] = f[:, int(round(2 * mid - x))]
        x0, x1 = (x0, int(2 * mid - x0) + 1) if half < 0 else (int(2 * mid - x1) + 1, x1)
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
    """The head half turned: what is in the middle moves aside, the edge stays."""
    h, w = img.shape[:2]
    out, c = np.zeros_like(img), (w - 1) / 2
    for x in range(w):
        q = (x - c) / (c + 0.5)
        out[:, x] = img[:, int(round(max(0, min(w - 1, x - by * (1 - q * q)))))]
    return rim(out)


def fur(sheet, k):
    f = sheet[k * SH + 24:k * SH + 64, :SW].reshape(-1, 4)
    f = f[(f[:, 3] > 128) & (f[:, :3].astype(int).sum(1) > 130)]
    c, n = np.unique(f[:, :3], axis=0, return_counts=True)
    return tuple(int(v) for v in c[n.argmax()])


class Solid:
    """Round shapes, seen from one side. x is to the right of who stands there, y up and z ahead."""

    def __init__(self, turn):
        self.c, self.s = math.cos(turn), math.sin(turn)
        self.z = np.full((H, W), -1e9)
        self.rgb = np.zeros((H, W, 3))
        self.part = np.zeros((H, W), int)
        self.n = 0

    def see(self, p):
        # turn 0 looks into the face, so that their right is on the left.
        x, y, z = p
        return (-x * self.c + z * self.s, y, x * self.s + z * self.c)

    def rod(self, a, b, r, colour, r2=None, line=True):
        if line:
            self.n += 1
        a, b, r2 = np.array(self.see(a), float), np.array(self.see(b), float), r if r2 is None else r2
        n = max(1, int(np.linalg.norm(b - a) * 1.5))
        for i in range(n + 1):
            t = i / n
            self.ball(a + (b - a) * t, r + (r2 - r) * t, colour)

    def ball(self, c, r, colour, seen=True, flat=(1, 1, 1)):
        yy, xx = np.mgrid[0:H, 0:W]
        px, py = xx + 0.5 - W / 2 - c[0], FOOT - yy - 0.5 - c[1]
        q = 1 - (px / (r * flat[0])) ** 2 - (py / (r * flat[1])) ** 2
        ok = q > 0
        depth = np.where(ok, c[2] + np.sqrt(np.clip(q, 0, 1)) * r * flat[2], -1e9)
        take = ok & (depth > self.z)
        nx, ny, nz = px / (r * flat[0]), py / (r * flat[1]), np.sqrt(np.clip(q, 0, 1))
        light = -nx * 0.45 + ny * 0.5 + nz * 0.72
        tone = np.select([light < 0.12, light < 0.45, light < 0.93], [0.55, 0.78, 1.0], 1.18)
        self.z[take] = depth[take]
        self.rgb[take] = (np.array(colour) * tone[..., None])[take]
        self.part[take] = self.n

    def blob(self, c, r, colour, flat):
        """An egg; how wide it looks depends on the side."""
        self.n += 1
        wide = math.hypot(flat[0] * self.c, flat[2] * self.s)
        deep = math.hypot(flat[0] * self.s, flat[2] * self.c)
        self.ball(self.see(c), r, colour, flat=(wide, flat[1], deep))

    def picture(self):
        on = self.z > -1e8
        out = np.zeros((H, W, 4), np.uint8)
        out[..., :3] = np.clip(self.rgb, 0, 255)
        out[..., 3] = on * 255
        # Lines where one part ends in front of another.
        for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)):
            z2, p2 = np.roll(self.z, (dy, dx), (0, 1)), np.roll(self.part, (dy, dx), (0, 1))
            edge = on & (p2 != self.part) & (z2 > self.z + 2.5)
            out[edge, :3] = (out[edge, :3] * 0.45).astype(np.uint8)
        return rim(out)


KEY, SKIN = (214, 0, 214), (0, 214, 214)
CLOTH, BOOT, STRAP, BAG = (74, 82, 104), (44, 48, 64), (52, 58, 78), (112, 106, 84)


def body(turn, frame, skin=SKIN, legs=None, hips=CLOTH):
    s, step = Solid(turn), {0: 0, 1: 1, 2: -1, 3: 0}[frame]
    for side in (-1, 1):
        k = side * step
        if legs:
            legs(s, side, k)
            continue
        knee, foot = (side * 6, 18, 4 + k * 5), (side * 6.5, 5 + max(0, -k) * 4, k * 9)
        s.rod((side * 5, 29, 0), knee, 5.6, CLOTH, 5)
        s.rod(knee, foot, 5, CLOTH, 4.3, line=False)
        s.rod((foot[0], foot[1] - 1, foot[2] - 1), (foot[0], foot[1] - 1.2, foot[2] + 5), 4.4, BOOT, 3.6)
    s.blob((0, 29, 0), 1, hips, (10.5, 6, 7.5))
    s.blob((0, 33, 0), 1, STRAP, (11.4, 3.4, 8.8))
    s.blob((0, 41, 0), 1, KEY, (11.6, 11.5, 8.6))
    for x in (-6, 0, 6):
        s.blob((x, 36.5, 7.4), 1, STRAP, (2.7, 3.4, 2.6))
    s.blob((0, 42, -9), 1, BAG, (8.6, 9.5, 5))
    s.blob((0, 48.5, -8.5), 1, STRAP, (8, 2.4, 3.6))
    push = 5 if frame == 3 else 0
    for side, hand in ((1, (6, 35, 14 + push)), (-1, (-1, 36, 21 + push))):
        elbow = (side * 14, 37, 5 + push / 2)
        s.rod((side * 11.6, 47, 0), elbow, 4.6, KEY, 4)
        s.rod(elbow, hand, 3.8, skin, 3.4)
    s.rod((0, 46, 0), (0, 51, 1), 5, skin)
    return s.picture()


def over(low, top, x, y):
    y0, x0 = max(0, y), max(0, x)
    t = top[y0 - y:low.shape[0] - y, x0 - x:low.shape[1] - x]
    part = low[y0:y0 + t.shape[0], x0:x0 + t.shape[1]]
    on = t[..., 3] > 0
    part[on] = t[on]


def legs_of(k):
    return [body(v * math.pi / 4, f, legs=LEGS[k], hips=HIPS[k])[FOOT - LOW:] for v in range(5) for f in range(3)]


def main():
    sheet = np.array(Image.open('shared/assets/team.png').convert('RGBA'))
    n = len(HEADS)
    # The body once, then the heads, twenty beside each other, and in the last line what colour each has.
    rows = -(-n * 5 // 20)
    below, tall = H + rows * TOP, H - FOOT + LOW
    out = np.zeros((below + -(-n * 15 // 20) * tall + 1, 20 * W, 4), np.uint8)
    bodies = [[body(v * math.pi / 4, f) for f in range(4)] for v in range(5)]
    with ProcessPoolExecutor() as pool:
        legs = list(pool.map(legs_of, range(n)))
    for v in range(5):
        for f in range(4):
            out[:H, (v * 4 + f) * W:(v * 4 + f + 1) * W] = bodies[v][f]
    for k in range(n):
        front = head(sheet, k, 0, None)
        side, back = head(sheet, k, 1, front), head(sheet, k, 2, front)
        for v, h in enumerate((front, turned(front, 4.5), side, turned(back, -4.5), back)):
            h, cell = round_off(h), np.zeros((TOP, W, 4), np.uint8)
            w = h.shape[1]
            # A snout or a beak sticks out ahead; what counts is the middle of the head.
            over(cell, h, W // 2 - w // 2 + (max(0, round((w - WIDE) * 0.5)) if v == 2 else 0) + (2 if v == 2 else 1 if v in (1, 3) else 0), TOP - h.shape[0])
            at = k * 5 + v
            out[H + at // 20 * TOP:H + (at // 20 + 1) * TOP, at % 20 * W:(at % 20 + 1) * W] = cell
        for i, leg in enumerate(legs[k]):
            at = k * 15 + i
            out[below + at // 20 * tall:below + (at // 20 + 1) * tall, at % 20 * W:(at % 20 + 1) * W] = leg
        out[-1, k] = (*fur(sheet, k), 255)
    img = Image.fromarray(out)
    img.save('games/busyline/assets/folk.png', optimize=True)
    if len(sys.argv) > 1:
        see = Image.new('RGBA', (15 * W, 12 * H), (150, 176, 140, 255))
        for k in range(n):
            for v in range(5):
                to, at, f = (((k % 3) * 5 + v) * W, k // 3 * H), k * 5 + v, int(v in (1, 2))
                leg = k * 15 + v * 3 + f
                see.alpha_composite(img.crop(((v * 4 + f) * W, 0, (v * 4 + f + 1) * W, FOOT - LOW)), to)
                see.alpha_composite(img.crop((leg % 20 * W, below + leg // 20 * tall, (leg % 20 + 1) * W, below + (leg // 20 + 1) * tall)), (to[0], to[1] + FOOT - LOW))
                see.alpha_composite(img.crop((at % 20 * W, H + at // 20 * TOP, (at % 20 + 1) * W, H + (at // 20 + 1) * TOP)), (to[0], to[1] + FOOT - NECK - TOP))
        see.save(sys.argv[1])


if __name__ == '__main__':
    main()
