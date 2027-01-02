import { readFileSync } from 'node:fs';
import { buildSync } from 'esbuild';

const KINDS = { woff2: 'font/woff2', webp: 'image/webp', png: 'image/png' };

/** A game's page with the styles in it that it shares with others: `<style data-from="shared/content/cards.css"></style>` holds none of its own. With `media` it counts only there. Styles of the game's own that `@import` those of a package stand in `<style data-bundle="games/…/src/menu.css"></style>`. */
export const pageOf = (id) => readFileSync(`games/${id}/page.html`, 'utf8').replace(/<style data-from="(shared\/[\w./-]+\.css)"( media="[^"]*")?><\/style>/g, (_, file, media = '') => `<style${media}>\n${readFileSync(file, 'utf8')}</style>`)
  .replace(/<style data-bundle="(games\/[\w./-]+\.css)"><\/style>/g, (_, file) => `<style>${buildSync({ entryPoints: [file], bundle: true, minify: true, legalComments: 'none', target: ['chrome111', 'safari16.4'], write: false }).outputFiles[0].text}</style>`)
  // A file that is written into the page, because a game is one page and one script: `url(file:shared/…)` or `src="file:games/…"`.
  .replace(/(url\(|src=")file:([\w./-]+)/g, (_, before, file) => `${before}data:${KINDS[file.split('.').pop()]};base64,${readFileSync(file).toString('base64')}`);
