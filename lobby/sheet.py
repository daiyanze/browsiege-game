"""Makes lobby/art/cast.webp: everybody one can be, a row each, in the order of the tide's list; columns down 0 1 2,
right 0 1 2, up 0 1 2. Left is right in a mirror. Run from the root of the repository: python3 lobby/sheet.py"""
import json
from PIL import Image

W, H = 58, 68
# Taking the hammer out of the badger's hands is what games/escape/tools/sheet.py knows how to do.
source = open('games/escape/tools/sheet.py').read().split("sheet = Image.new")[0]
exec(source)
IDS = json.loads(open('lobby/cast.json').read())
sheet = Image.new('RGBA', (W * 9, H * len(IDS)))
for r, name in enumerate(IDS):
    for c in range(9):
        d, n = ('down', 'right', 'up')[c // 3], c % 3
        im = bare('shared/assets/player', d, n) if name == 'badger' else load(f'shared/assets/heroes/{name}', f'{d}-{n}')
        sheet.paste(im, (c * W, r * H))
sheet.save('lobby/art/cast.webp', lossless=True, quality=100, method=6, exact=False)
print(len(IDS), sheet.size)
