"""Makes shared/assets/fonts/menu.woff2, the letters of the menus (Smiley Sans, OFL). Headings, tabs, names of options and the buttons
that begin are written in it, see shared/content/menu.css. `bun test/menus.mjs` says when one is missing: add it to menu.txt, then
  npm pack @fontsource/smiley-sans && tar xzf fontsource-smiley-sans-*.tgz && python3 shared/assets/fonts/make.py package
"""
import subprocess, sys
here = 'shared/assets/fonts'
subprocess.run(['pyftsubset', f'{sys.argv[1]}/files/smiley-sans-chinese-simplified-400-italic.woff2', f'--text-file={here}/menu.txt', '--flavor=woff2', '--name-IDs=0,13,14', f'--output-file={here}/menu.woff2'], check=True)
