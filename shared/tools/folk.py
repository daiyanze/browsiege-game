"""Draws the fighters of Busy Line and Zip Bomb: python3 shared/tools/folk.py [preview.png]

Every animal keeps the head that was drawn for it and has legs of its own (legs.py), on the same slim body, so that all are as wide and as
tall as what a shot can hit. The body is worked out as round shapes with light from the upper left and
then set in pixels, seen from five sides; the game mirrors three of them. Nothing of this is a model in
the game, only pictures. Writes shared/assets/folk.png: on top the body in five views (front,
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
import heads
from heads import HEADS, INK, TOP, fur, over, rim, views

heads.WIDE, heads.LEAN = 32, 4.5   # bigger heads than in hoops

W, H, FOOT = 64, 104, 100          # as FRAME in shared/content/folk.ts
LOW = 30                           # how high the picture of the legs is
NECK = 49                          # how high the chin is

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
        for v, cell in enumerate(views(sheet, k)):
            at = k * 5 + v
            out[H + at // 20 * TOP:H + (at // 20 + 1) * TOP, at % 20 * W:(at % 20 + 1) * W] = cell
        for i, leg in enumerate(legs[k]):
            at = k * 15 + i
            out[below + at // 20 * tall:below + (at // 20 + 1) * tall, at % 20 * W:(at % 20 + 1) * W] = leg
        # A panda is white, but its arms are black, and arms are what this colour is for.
        out[-1, k] = (*((44, 42, 54) if k == 24 else fur(sheet, k)), 255)
    img = Image.fromarray(out)
    img.save('shared/assets/folk.png', optimize=True)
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
