"""The legs of the fighters of Busy Line, one pair for every animal, for games/busyline/tools/folk.py.

All reach from the same hip to the same ground and stay as narrow as the body, because how wide somebody is must not
depend on the animal. x is to the right, y up and z ahead; `side` is -1 or 1, and `k` how far that leg is ahead, -1 to 1.
Nothing here is as blue or as red as the teams.
"""
import math

DARK, NAIL, HORN = (46, 44, 56), (240, 232, 208), (70, 62, 66)


def shade(c, by):
    return tuple(max(0, min(255, v * by)) for v in c)


def line(s, points, radii, colours):
    """One limb through all points; it gets thicker or thinner from each to the next."""
    for i in range(len(points) - 1):
        s.rod(points[i], points[i + 1], radii[i], colours[i], radii[i + 1], line=i == 0)


def bands(s, a, b, r, colours, r2=None, n=6):
    """A piece of a limb with rings in turn."""
    r2 = r if r2 is None else r2
    at = lambda t: tuple(a[i] + (b[i] - a[i]) * t for i in range(3))
    for i in range(n):
        s.rod(at(i / n), at((i + 0.7) / n), r + (r2 - r) * i / n, colours[i % len(colours)], line=i == 0)


def dots(s, a, b, r, colour, size=1.5, n=4):
    """Spots around a limb."""
    for i in range(n * 3):
        t, w = (i + 0.5) / (n * 3), i * 2.4
        s.ball(s.see((a[0] + (b[0] - a[0]) * t + math.sin(w) * r * 0.86, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t + math.cos(w) * r * 0.86)), size, colour)


def lift(k):
    return max(0, -k) * 4


def flat(side, k, wide=6.5):
    """Hip, knee and heel of somebody who walks on the whole foot."""
    return (side * 5, 29, 0), (side * (wide - 0.5), 18, 4 + k * 5), (side * wide, 5 + lift(k), k * 9)


def high(side, k, back=5, wide=6):
    """Hip, knee, heel up in the air behind, and toes."""
    return (side * 5, 29, 0), (side * wide, 20, 5 + k * 4), (side * wide, 11 + lift(k), k * 7 - back), (side * (wide + 0.3), 3.5 + lift(k), k * 9)


def paw(s, at, colour, r=4.2, long=5, toes=None, claws=None, n=3):
    x, y, z = at
    y = r + lift_of(y, 5)
    s.rod((x, y, z - 1), (x, y - 0.4, z + long), r, colour, r * 0.86)
    for i in range(n):
        dx = (i - (n - 1) / 2) * r * 0.62
        s.ball(s.see((x + dx, y - r * 0.4, z + long + r * 0.5)), r * 0.5, toes or shade(colour, 1.12))
        if claws:
            s.rod((x + dx, y - r * 0.4, z + long + r * 0.8), (x + dx * 1.1, y - r * 0.7, z + long + r * 1.5), 1.1, claws, 0.7, line=False)


def lift_of(y, rest):
    return max(0, y - rest)


def hoof(s, at, colour=HORN, r=2.6):
    x, y, z = at
    y = lift_of(y, 3.5)
    for dx in (-1.7, 1.7):
        s.rod((x + dx, y + 5, z), (x + dx * 1.15, y + r, z + 2.6), r, colour, r * 1.05)


def claw(s, at, colour, long=8, r=1.5, web=None, back=True, wide=5, nail=None):
    """The foot of a bird, or of a frog: three toes, and what is between them."""
    x, y, z = at
    y = r + 0.3 + lift_of(y, 3.5)
    ends = [(x + dx, y - 0.2, z + long - abs(dx) * 0.35) for dx in (-wide, 0, wide)]
    if web:
        for i in range(9):
            t = i / 8 * 2 - 1
            s.rod((x, y, z), (x + wide * t, y - 0.3, z + long * 0.86 - abs(t) * 1.5), 1.3, web, line=i == 0)
    for e in ends:
        s.rod((x, y, z), e, r, colour, r * 0.9, line=not web)
        if nail:
            s.ball(s.see((e[0], e[1], e[2] + 1)), r * 0.9, nail)
    if back:
        s.rod((x, y, z), (x, y, z - 4), r, colour, r * 0.8, line=False)


# ---- one for each --------------------------------------------------------------------------------------
def plain(upper, lower, foot, r=(5.6, 4.8, 4.2), **more):
    """Walks on the whole foot."""
    def leg(s, side, k):
        a, b, c = flat(side, k)
        line(s, (a, b, c), r, (upper, lower))
        paw(s, c, foot, **more)
    return leg


def tiptoe(upper, lower, foot, r=(5.8, 4.4, 2.9, 3), back=5, **more):
    """Walks on the toes, with the heel up behind."""
    def leg(s, side, k):
        p = high(side, k, back)
        line(s, p, r, (upper, upper, lower))
        paw(s, (p[3][0], p[3][1] + 1.5, p[3][2]), foot, **{'r': 3.6, 'long': 4, **more})
    return leg


def bird(down, shank, web=None, thin=1.7, fluff=5.4, low=17, **more):
    """Feathers as far as `low`, and a bare shank below."""
    def leg(s, side, k):
        a, b, c, d = high(side, k, 3)
        t = (29 - low) / 18
        knee = (b[0], max(low, 12), b[2] * (1 - t) + c[2] * t)
        line(s, (knee, c, d), (thin, thin * 1.35, thin), (shank, shank))
        line(s, (a, knee), (5.8, fluff * 0.72), (down,))
        s.ball(s.see((c[0], c[1], c[2])), thin * 1.5, shade(shank, 0.9))
        claw(s, d, shank, web=web, **more)
    return leg


def badger(s, side, k):
    a, b, c = flat(side, k)
    line(s, (a, b, c), (5.8, 5, 4.4), ((58, 54, 64), (44, 42, 52)))
    # The light coat of the back runs down on the outside.
    s.rod((a[0] + side * 3.6, 27, a[2]), (b[0] + side * 3.4, 17, b[2]), 2.6, (236, 230, 220), 1.4)
    paw(s, c, (44, 42, 52), claws=NAIL)


def croc(s, side, k):
    a, b, c = flat(side, k)
    line(s, (a, b, c), (6, 5.2, 4.2), ((53, 176, 74), (44, 150, 64)))
    for t in (0.15, 0.45, 0.75):
        for p, q in ((a, b), (b, c)):
            y, z = p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t
            s.rod((p[0] - 2, y, z + 4.2), (p[0] + 2, y, z + 4.2), 1.2, (214, 226, 132))
            s.ball(s.see((p[0] + side * 4.4, y, z - 1.5)), 1.7, (244, 205, 70))
    paw(s, c, (44, 150, 64), claws=NAIL, long=6)


def kangaroo(s, side, k):
    fur, pale = (201, 96, 58), (232, 158, 110)
    a, b, c = (side * 5, 28, -1), (side * 6.4, 19, 6 + k * 3), (side * 6.4, 6 + lift(k), k * 7 - 7)
    line(s, (a, b, c), (7, 5.4, 2.8), (fur, fur))
    y = 3 + lift(k)
    s.rod((c[0], y + 1, c[2]), (c[0], y, c[2] + 17), 2.9, pale, 2.6)
    for dx in (-1.5, 1.5):
        s.rod((c[0] + dx, y - 0.6, c[2] + 18), (c[0] + dx, y - 1, c[2] + 20), 1.4, DARK, 1)


def raccoon(s, side, k):
    a, b, c = flat(side, k)
    s.rod(a, b, 5.6, (125, 136, 163), 5)
    bands(s, b, c, 4.8, ((58, 62, 82), (172, 182, 204)), 4, 5)
    paw(s, c, (50, 52, 70), n=4, r=3.9, toes=(84, 88, 110))


def goat(s, side, k):
    p, wool = high(side, k, 4), (243, 227, 201)
    line(s, p, (6, 4.4, 2.6, 2.4), (wool, wool, shade(wool, 0.86)))
    # Long hair behind the knee and over the hoof.
    for i in range(3):
        s.rod((p[1][0] + (i - 1) * 2.4, 19, p[1][2] - 2), (p[1][0] + (i - 1) * 3, 12.5, p[1][2] - 4), 1.8, shade(wool, 0.93), 0.8)
    hoof(s, p[3], (96, 74, 62))


def puffer(s, side, k):
    a, b, c = (side * 5, 28, 0), (side * 6, 19, 2 + k * 5), (side * 6.2, 9 + lift(k), k * 8)
    line(s, (a, b, c), (6.4, 5.8, 3), ((20, 168, 157), (20, 150, 142)))
    for i, y in enumerate((25, 21, 17, 13)):
        z = k * 4 + (3 if i % 2 else -2)
        s.rod((side * 10, y, z), (side * 13.4, y + 1.6, z), 1.5, (255, 176, 66), 0.6)
        s.rod((side * 6, y - 1, z + 5), (side * 6, y, z + 9), 1.4, (255, 176, 66), 0.6)
    fan(s, c, (255, 154, 61), (214, 112, 40))


def fan(s, at, fin, ray, long=8):
    """A foot that is a fin."""
    x, y, z = at[0], 2 + lift_of(at[1], 9), at[2]
    for i in range(9):
        t = i / 4 - 1
        s.rod((x, y + 6, z), (x + t * 5.4, y, z + long - abs(t) * 2), 1.7, ray if i % 2 else fin, 1.5, line=i == 0)


def octopus(s, side, k):
    skin, pale = (226, 74, 112), (255, 196, 208)
    for n, (x, z, turn) in enumerate(((4, 5, 1), (8.5, 0, -1), (5, -5, 1))):
        k2 = k if n != 1 else -k
        last = (side * x * 0.7, 28, z * 0.5)
        for i in range(1, 9):
            t = i / 8
            now = (side * (x + math.sin(t * 5 + n * 2) * 1.8 * turn), 28 - 25.4 * min(1, t * 1.12), z + k2 * 7 * t * t + math.sin(t * 6 + n) * 1.2 + max(0, t - 0.8) * 12)
            s.rod(last, now, 3.9 - 2 * (t - 0.12), skin, 3.9 - 2 * t, line=i == 1)
            if i > 1:
                s.ball(s.see((now[0], now[1], now[2] + 3.3 - 1.8 * t)), 1.15, pale)
            last = now


def bat(s, side, k):
    p, fur, skin = high(side, k, 4), (113, 70, 184), (62, 44, 88)
    line(s, p, (5.4, 2.8, 1.9, 1.9), (fur, skin, skin))
    # Skin like that of the wing, from the hip to the heel.
    for i in range(7):
        t = i / 6
        s.rod((p[0][0] + side * 2, 26 - t * 6, -2), (p[2][0] + side * (4 - 3 * t), 22 - t * 11, p[2][2] * t - 2), 1.2, (150, 96, 206), line=i == 0)
    claw(s, p[3], skin, long=5, r=1.4, wide=3.6, nail=NAIL)


def flamingo(s, side, k):
    a, b, c, d = (side * 4.6, 28, 0), (side * 5, 24, 2 + k), (side * 5.4, 14.5 + lift(k), k * 5 - 3), (side * 5.6, 3.5 + lift(k), k * 9)
    line(s, (b, c, d), (1.6, 1.6, 1.5), ((255, 128, 178), (255, 128, 178)))
    line(s, (a, b), (5.2, 3), ((255, 92, 158),))
    s.ball(s.see(c), 2.7, (214, 62, 122))
    claw(s, d, (214, 62, 122), web=(255, 150, 192), long=7, wide=4.6)


def snail(s, side, k):
    # One foot for both: it glides, and draws itself together with every step.
    if side < 0:
        return
    skin, pale, pull = (255, 211, 107), (255, 236, 178), abs(k)
    s.rod((0, 28, 0), (0, 9, -1), 8.6, skin, 9)
    for i in range(3):
        s.rod((-6, 23 - i * 5, 5.4), (6, 23 - i * 5, 5.4), 1.9, shade(skin, 0.86))
    s.rod((0, 5, -10 + pull * 3), (0, 5, 9 - pull * 2), 5, skin, 6)
    for i in range(7):
        s.ball(s.see((-9 + i * 3, 2.4, 11 - abs(i - 3) * 1.6 - pull * 2 + (i + k) % 2)), 2.4, pale)
    for i in range(6):
        for x in (-1, 1):
            s.ball(s.see((x * (8.5 - max(0, 1 - i) * 3), 2.2, 6 - i * 3.6 + pull)), 2.2, pale)


def beaver(s, side, k):
    a, b, c = flat(side, k)
    line(s, (a, b, c), (6.8, 5.8, 3.4), ((154, 90, 51), (132, 74, 42)))
    claw(s, (c[0], 3.5 + lift(k), c[2]), (66, 50, 46), web=(98, 74, 64), long=9, r=1.9, back=False, wide=4.6)


def hamster(s, side, k):
    a, b, c = (side * 5.4, 27, 0), (side * 6.4, 16, 2 + k * 5), (side * 6, 8 + lift(k), k * 8)
    line(s, (a, b, c), (7, 6.6, 3), ((250, 240, 226), (250, 240, 226)))
    s.rod((a[0] + side * 3.4, 26, -1), (b[0] + side * 3.6, 17, b[2] - 1), 3.6, (246, 160, 66), 3)
    paw(s, (c[0], 5 + lift(k), c[2]), (255, 164, 172), r=2.9, long=5, n=4)


def sloth(s, side, k):
    a, b, c = flat(side, k)
    line(s, (a, b, c), (5.8, 5.2, 4.8), ((142, 160, 95), (122, 138, 82)))
    # Hair that hangs, and three long hooks.
    for i in range(4):
        s.rod((b[0] - 4 + i * 2.7, 17, b[2] + 3), (b[0] - 4 + i * 2.7, 10.5 + i % 2 * 2, b[2] * 0.6 + c[2] * 0.4 + 4), 1.7, (164, 182, 116), 0.9)
    y = 4 + lift(k)
    s.rod((c[0], y, c[2] - 1), (c[0], y, c[2] + 3), 4, (106, 92, 72))
    for dx in (-2.8, 0, 2.8):
        s.rod((c[0] + dx, y, c[2] + 5), (c[0] + dx, y - 2.6, c[2] + 12), 1.4, NAIL, 1)


def rooster(s, side, k):
    bird((255, 246, 234), (255, 178, 40), thin=1.9, low=18, long=8)(s, side, k)
    c = high(side, k, 3)[2]
    s.rod((c[0], c[1] - 3, c[2] + 1), (c[0] - side, c[1] - 2.4, c[2] - 5), 1.4, NAIL, 0.8)


def elephant(s, side, k):
    skin = (147, 183, 230)
    foot = (side * 6.2, 5 + lift(k), k * 7)
    line(s, ((side * 5.4, 29, 0), (side * 6, 17, 1 + k * 4), foot), (7, 6, 6), (skin, skin))
    for t in (0.35, 0.6):
        y, z = 29 - 24 * t, k * 6 * t
        s.rod((side * 6 - 3, y, z + 5.8), (side * 6 + 3, y - 0.6, z + 5.8), 0.9, shade(skin, 0.7))
    s.rod((foot[0], foot[1] - 1.2, foot[2]), (foot[0], foot[1] - 1.4, foot[2] + 1), 6.2, shade(skin, 0.94))
    for dx in (-3.6, 0, 3.6):
        s.ball(s.see((foot[0] + dx, foot[1] - 3, foot[2] + 6.4 - abs(dx) * 0.4)), 1.7, NAIL)


def chameleon(s, side, k):
    p = ((side * 5, 28, 0), (side * 8.6, 19, 4 + k * 4), (side * 5, 9 + lift(k), k * 7 - 1), (side * 6, 4 + lift(k), k * 9))
    bands(s, p[0], p[1], 4.8, ((195, 224, 44), (240, 150, 44)), 4, 4)
    bands(s, p[1], p[2], 3.8, ((195, 224, 44), (118, 168, 40)), 2.6, 5)
    # Two thick toes, one each way, like tongs.
    for dx in (-1, 1):
        s.rod((p[3][0], p[3][1] + 1, p[3][2]), (p[3][0] + dx * 4.6, p[3][1] - 1.6, p[3][2] + 4.6), 2.6, (150, 190, 42), 2.2)


def crab(s, side, k):
    shell, tip = (236, 122, 52), (255, 214, 160)
    for n, (z, out, high_) in enumerate(((5, 7, 1), (0, 11, -1), (-5, 8, 1))):
        k2 = k * high_
        a, b, c = (side * 4, 28, z * 0.6), (side * (out + 0.6), 21 - n % 2, z + k2 * 3), (side * out, 10 + max(0, -k2) * 3, z * 1.2 + k2 * 5)
        s.rod(a, b, 3.6, shell, 3)
        s.rod(b, c, 3, shade(shell, 0.92), 2.2)
        s.rod(c, (side * (out - 2.4), 1.2 + max(0, -k2) * 3, z * 1.3 + k2 * 6 + 1), 2.1, tip, 0.8)


def shark(s, side, k):
    a, b, c = (side * 5, 28, 0), (side * 6, 19, 3 + k * 5), (side * 6, 9 + lift(k), k * 8)
    line(s, (a, b, c), (6, 4.8, 3), ((86, 118, 146), (86, 118, 146)))
    s.rod((a[0] - side, 26, 4), (b[0] - side, 14, b[2] + 3.4), 2.8, (232, 238, 244), 1.6)
    # A fin at the calf, and one to stand on.
    for i in range(5):
        s.rod((b[0] + side * 2, 18 - i * 1.6, b[2] - 3), (b[0] + side * 3, 12.5 - i * 0.2, b[2] - 9 + i * 1.6), 1.3, (62, 88, 112), 0.9, line=i == 0)
    fan(s, c, (86, 118, 146), (62, 88, 112), 9)


def bee(s, side, k):
    p = high(side, k, 3)
    bands(s, p[0], p[1], 4.8, ((255, 210, 31), (48, 42, 44)), 3.8, 4)
    line(s, (p[1], p[2], p[3]), (2.4, 2, 1.6), ((48, 42, 44), (48, 42, 44)))
    # A basket full of pollen.
    s.blob((p[2][0] + side * 1.4, p[2][1] + 2.4, p[2][2] - 0.5), 1, (255, 170, 40), (3.8, 4.6, 3.8))
    for dx in (-2, 2):
        s.rod(p[3], (p[3][0] + dx, 1.4 + lift(k), p[3][2] + 4), 1.4, (48, 42, 44), 0.9)


def gorilla(s, side, k):
    fur, skin = (79, 85, 124), (46, 46, 62)
    a, b, c = (side * 5.4, 28, 0), (side * 8, 18, 4 + k * 4), (side * 6.4, 7 + lift(k), k * 8)
    line(s, (a, b, c), (7, 6.2, 4.6), (fur, fur))
    for i in range(3):
        s.rod((b[0] - 3 + i * 3, 15, b[2] + 3), (b[0] - 3 + i * 2.6, 9.5, c[2] + 4), 1.7, shade(fur, 1.2), 0.9)
    # A foot like a hand, with the thumb to the inside.
    y = 3 + lift(k)
    s.rod((c[0], y, c[2] - 2), (c[0], y, c[2] + 5), 3.4, skin)
    for i in range(3):
        s.rod((c[0] - 2.4 + i * 2.4, y - 0.6, c[2] + 6), (c[0] - 2.6 + i * 2.6, y - 1.2, c[2] + 10), 1.6, (74, 72, 92))
    s.rod((c[0] - side * 2, y, c[2] + 1), (c[0] - side * 5.4, y - 1, c[2] + 5), 1.7, (74, 72, 92))


def panda(s, side, k):
    a, b, c = (side * 5.2, 28, 0), (side * 6.2, 17, 3 + k * 4), (side * 6.2, 6 + lift(k), k * 8)
    line(s, (a, b, c), (6.8, 6.4, 5.4), ((44, 42, 54), (44, 42, 54)))
    paw(s, c, (44, 42, 54), r=4.8, long=3.4, toes=(238, 228, 220))


def rabbit(s, side, k):
    fur = (244, 241, 250)
    a, b, c = (side * 5, 27, -1), (side * 6.4, 19, 5 + k * 3), (side * 6.4, 7 + lift(k), k * 7 - 6)
    line(s, (a, b, c), (7.2, 6, 3.2), (fur, fur))
    y = 3.4 + lift(k)
    s.rod((c[0], y + 0.6, c[2]), (c[0], y, c[2] + 14), 3.4, fur, 3.6)
    for dx in (-2, 0, 2):
        s.ball(s.see((c[0] + dx, y, c[2] + 17)), 1.6, (255, 168, 190))


def turtle(s, side, k):
    skin = (112, 164, 72)
    a, b, c = (side * 5.4, 27, 0), (side * 7, 16, 2 + k * 5), (side * 6.8, 6 + lift(k), k * 8)
    line(s, (a, b, c), (6.6, 6, 5.4), (skin, skin))
    dots(s, a, c, 5.8, (206, 220, 128), 1.7, 5)
    paw(s, c, shade(skin, 0.9), r=4.9, long=2.6, claws=NAIL)


def frog(s, side, k):
    skin = (38, 72, 140)
    # The knee stands out, and the shin folds back below it.
    a, b, c, d = (side * 4, 27, -1), (side * 10, 21, 6 + k * 4), (side * 5.6, 10 + lift(k), k * 6 - 4), (side * 6.4, 3.5 + lift(k), k * 8)
    line(s, (a, b, c, d), (6, 4.4, 2.8, 2.4), (skin, skin, skin))
    dots(s, a, b, 5, (16, 24, 58), 1.6, 3)
    claw(s, d, (255, 160, 52), long=10, r=1.6, web=(255, 206, 110), back=False, wide=5.4, nail=(255, 160, 52))


def owl(s, side, k):
    down, pale = (150, 101, 77), (232, 206, 170)
    a, b, c = (side * 5, 28, 0), (side * 6.2, 18, 2 + k * 4), (side * 6.2, 7 + lift(k), k * 8)
    line(s, (a, b, c), (6.6, 6.4, 4), (down, pale))
    # Trousers of feathers, row by row.
    for n, y in enumerate((24, 19.5, 15, 10.5)):
        t = (28 - y) / 21
        for dx in (-3.6, 0, 3.6):
            s.rod((6.2 * side + dx, y, c[2] * t + 5.4 - t * 1.6), (6.2 * side + dx, y - 2.4, c[2] * t + 5.6 - t * 1.6), 1.7, pale if n % 2 else down, 1)
    claw(s, (c[0], 3.5 + lift(k), c[2]), (240, 186, 66), long=6, r=2, wide=4.4, nail=DARK)


def spider(s, side, k):
    shell, ring = (81, 68, 122), (255, 96, 168)
    for n, (z, out) in enumerate(((6, 6), (2, 10.5), (-2, 12), (-6, 7))):
        k2 = k * (1 if n % 2 else -1)
        a, b, c = (side * 3.4, 27, z * 0.5), (side * out, 23 - n % 2 * 2, z + k2 * 3), (side * (out - 0.5), 12 + max(0, -k2) * 2, z * 1.3 + k2 * 4)
        s.rod(a, b, 2.4, shell, 2.1)
        bands(s, b, c, 2, (shell, ring, shell), 1.8, 3)
        s.rod(c, (side * (out - 2), 1 + max(0, -k2) * 2.4, z * 1.4 + k2 * 6), 1.7, shade(shell, 0.8), 0.8, line=False)


def snake(s, side, k):
    # No legs at all: the body goes down and lies in a coil, which turns as it moves.
    if side < 0:
        return
    skin, mark, turn = (255, 207, 47), (232, 142, 40), k * 0.9
    last = None
    for i in range(65):
        t = i / 64
        if t < 0.34:
            u = t / 0.34
            now, r = (math.sin(u * 3 + turn) * 2.6, 29 - u * 17, math.cos(u * 3) * 1.4), 6.4 - u * 0.8
        else:
            u = (t - 0.34) / 0.66
            w = u * 11.4 + turn
            now, r = (math.sin(w) * (4 + u * 4.4), 12 - u * 8.8, 1 + math.cos(w) * (4 + u * 5)), 5.4 - u * 2.6
        if last:
            s.rod(last, now, r, mark if i // 4 % 2 else skin, line=i % 8 == 1)
        last = now
    s.rod(last, (last[0] * 1.1, 2, last[2] + 4), 2.2, mark, 0.8)


def llama(s, side, k):
    wool, p = (255, 246, 234), high(side, k, 3)
    line(s, (p[1], p[2], p[3]), (2.8, 2.5, 2.4), ((196, 158, 122), (196, 158, 122)))
    # Curls down to the shin.
    for i in range(12):
        t, w = i / 11, i * 2.3
        s.ball(s.see((side * 6 + math.sin(w) * 3.2, 28 - t * 14, (p[1][2] * (t * 1.6) if t < 0.6 else p[1][2]) + math.cos(w) * 3.2)), 4 - t * 0.9, wool if i % 3 else shade(wool, 0.9))
    hoof(s, p[3], (120, 92, 80), 2.5)


def pig(s, side, k):
    skin = (255, 157, 181)
    a, b, c = (side * 5.4, 27, 0), (side * 6.4, 17, 2 + k * 5), (side * 6.2, 6.5 + lift(k), k * 8)
    line(s, (a, b, c), (7.2, 5.6, 3.6), (skin, shade(skin, 0.95)))
    s.rod((a[0] - 4, 20.5, b[2] * 0.8 + 4), (a[0] + 5, 20.5, b[2] * 0.8 + 4), 0.8, shade(skin, 0.72))
    hoof(s, (c[0], 3.5 + lift(k), c[2]), (150, 88, 96), 2.9)


def lion(s, side, k):
    fur, p = (240, 178, 78), high(side, k, 4)
    line(s, p, (6.8, 5.2, 3.6, 3.6), (fur, fur, fur))
    # A tuft at the heel.
    s.rod((p[2][0], p[2][1] + 1, p[2][2] - 2), (p[2][0], p[2][1] - 3, p[2][2] - 5), 2.4, (190, 92, 40), 1)
    paw(s, (p[3][0], p[3][1] + 1.5, p[3][2]), (252, 208, 132), r=4.6, long=4, claws=(110, 70, 50))


LEGS = [
    badger, croc,
    tiptoe((242, 98, 42), (48, 40, 50), (48, 40, 50), toes=(82, 70, 82)),  # a fox in black socks
    kangaroo, raccoon, goat, puffer,
    bird((38, 46, 84), (255, 154, 50), web=(255, 186, 92), thin=2.4, fluff=7.4, low=13, long=9, back=False),  # a penguin
    octopus, bat, flamingo, snail, beaver,
    plain((150, 148, 166), (112, 108, 128), (255, 176, 188), r=(5.2, 4, 3), n=4, long=5),  # an opossum with bare feet
    plain((201, 133, 73), (168, 106, 58), (92, 66, 56), r=(6.8, 5.6, 4.4), long=5, toes=(126, 92, 74)),  # a capybara
    hamster, sloth, rooster, elephant, chameleon, crab, shark, bee, gorilla, panda, rabbit, turtle, frog, owl,
    bird((36, 150, 150), (156, 146, 132), thin=1.8, low=16, long=8, nail=DARK),  # a peacock
    spider, snake,
    bird((255, 210, 31), (255, 138, 40), web=(255, 164, 70), thin=2.6, fluff=7, low=15, long=10, back=False, wide=5.6),  # a duck
    llama, pig, lion,
]
# What is between the legs and the belt.
HIPS = [
    (58, 54, 64), (53, 176, 74), (242, 98, 42), (201, 96, 58), (125, 136, 163), (243, 227, 201), (20, 168, 157), (38, 46, 84), (226, 74, 112),
    (113, 70, 184), (255, 92, 158), (255, 211, 107), (154, 90, 51), (150, 148, 166), (201, 133, 73), (250, 240, 226), (142, 160, 95), (255, 246, 234),
    (147, 183, 230), (195, 224, 44), (236, 122, 52), (86, 118, 146), (255, 210, 31), (79, 85, 124), (44, 42, 54), (244, 241, 250), (112, 164, 72),
    (38, 72, 140), (150, 101, 77), (36, 150, 150), (81, 68, 122), (255, 207, 47), (255, 210, 31), (255, 246, 234), (255, 157, 181), (240, 178, 78),
]
