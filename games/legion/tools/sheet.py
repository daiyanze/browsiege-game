#!/usr/bin/env python3
"""Puts the frames of the legion's animals on one sheet, games/legion/assets/animals.png.

python3 games/legion/tools/sheet.py
One row an animal, in the order of KINDS in games/legion/src/data.ts; one column a frame, as in FRAMES in games/legion/src/draw.ts. Needs Pillow."""
from PIL import Image

ANIMALS = ['pig', 'beaver', 'goat', 'crab', 'badger', 'elephant', 'hamster', 'frog', 'owl', 'bat', 'octopus', 'shark',
           'duck', 'rabbit', 'squirrel', 'penguin', 'kangaroo', 'lion']
FRAMES = ['down-0', 'down-1', 'down-hit', 'right-0', 'right-1', 'right-hit', 'up-0', 'up-1', 'up-hit']
W, H = 58, 68
sheet = Image.new('RGBA', (W * len(FRAMES), H * len(ANIMALS)))
for r, who in enumerate(ANIMALS):
    for c, frame in enumerate(FRAMES):
        im = Image.open(f"{'shared/assets/player' if who == 'badger' else f'shared/assets/heroes/{who}'}/{frame}.png").convert('RGBA')
        assert im.size == (W, H), (who, frame, im.size)
        sheet.paste(im, (c * W, r * H))
sheet.save('games/legion/assets/animals.png', optimize=True)
