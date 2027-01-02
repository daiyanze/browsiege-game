"""The cast as one picture, for heads.py and folk.py: a row for each in the order of shared/content/cast.ts; columns down 0 1 2 hit,
right 0 1 2 hit, up 0 1 2 hit. Nobody else needs it: games get theirs from pool.mjs."""
import re
from PIL import Image

W, H = 58, 68


def team():
    cast = re.findall(r"'(\w+)'", open('shared/content/cast.ts').read().split('] as const')[0])
    sheet = Image.new('RGBA', (W * 12, H * len(cast)))
    for r, who in enumerate(cast):
        for c in range(12):
            d, n = ('down', 'right', 'up')[c // 4], c % 4
            file = f'player/bare-{d}-{n % 3}' if who == 'badger' else f"heroes/{who}/{d}-{'hit' if n == 3 else n}"
            sheet.paste(Image.open(f'shared/assets/{file}.png').convert('RGBA'), (c * W, r * H))
    return sheet
