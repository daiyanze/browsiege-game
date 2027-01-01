#!/usr/bin/env python3
"""Puts the frames of all animals of the siege on one sheet, games/siege/assets/animals.png.

python3 games/siege/tools/sheet.py
One row an animal, in the order of KINDS in games/siege/src/data.ts; one column a frame. Needs Pillow."""
from PIL import Image

ANIMALS = ['badger', 'kangaroo', 'fox', 'flamingo', 'armadillo', 'puffer',
           'croc', 'raccoon', 'goat', 'penguin', 'octopus', 'bat', 'beaver', 'opossum', 'capybara',
           'hamster', 'sloth', 'rooster', 'elephant', 'chameleon', 'crab', 'shark', 'squirrel', 'gorilla',
           'panda', 'rabbit', 'turtle', 'frog', 'owl', 'peacock', 'otter', 'lemur', 'duck', 'llama', 'pig', 'lion']
FRAMES = ['down-0', 'down-1', 'down-hit', 'right-0', 'right-hit', 'up-0', 'up-hit']
W, H = 58, 68
sheet = Image.new('RGBA', (W * len(FRAMES), H * len(ANIMALS)))
for r, who in enumerate(ANIMALS):
    for c, frame in enumerate(FRAMES):
        path = f'shared/assets/player/{frame}.png' if who == 'badger' else f'shared/assets/heroes/{who}/{frame}.png'
        im = Image.open(path).convert('RGBA')
        assert im.size == (W, H), (path, im.size)
        sheet.paste(im, (c * W, r * H))
sheet.save('games/siege/assets/animals.png')
