#!/usr/bin/env python3
"""Puts the frames of all animals of the siege on one sheet, games/siege/assets/animals.png.

python3 games/siege/tools/sheet.py [git ref that has shared/assets/heroes, default HEAD]
One row an animal, in the order of KINDS in games/siege/src/data.ts; one column a frame. Needs Pillow."""
import io, subprocess, sys
from PIL import Image

REF = sys.argv[1] if len(sys.argv) > 1 else 'HEAD'
ANIMALS = ['badger', 'kangaroo', 'fox', 'flamingo', 'snail', 'puffer',
           'croc', 'raccoon', 'goat', 'penguin', 'octopus', 'bat', 'beaver', 'opossum', 'capybara',
           'hamster', 'sloth', 'rooster', 'elephant', 'chameleon', 'crab', 'shark', 'bee', 'gorilla',
           'panda', 'rabbit', 'turtle', 'frog', 'owl', 'peacock', 'spider', 'snake', 'duck', 'llama', 'pig', 'lion']
FRAMES = ['down-0', 'down-1', 'down-hit', 'right-0', 'right-hit', 'up-0', 'up-hit']
W, H = 58, 68
sheet = Image.new('RGBA', (W * len(FRAMES), H * len(ANIMALS)))
for r, who in enumerate(ANIMALS):
    for c, frame in enumerate(FRAMES):
        path = f'shared/assets/player/{frame}.png' if who == 'badger' else f'shared/assets/heroes/{who}/{frame}.png'
        data = subprocess.run(['git', 'show', f'{REF}:{path}'], capture_output=True, check=True).stdout
        im = Image.open(io.BytesIO(data)).convert('RGBA')
        assert im.size == (W, H), (path, im.size)
        sheet.paste(im, (c * W, r * H))
sheet.save('games/siege/assets/animals.png')
