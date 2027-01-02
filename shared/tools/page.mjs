import { readFileSync } from 'node:fs';

const KINDS = { woff2: 'font/woff2', webp: 'image/webp', png: 'image/png' };

/** A game's page with the styles in it that it shares with others: `<style data-from="shared/content/cards.css"></style>` holds none of its own. With `media` it counts only there. */
export const pageOf = (id) => readFileSync(`games/${id}/page.html`, 'utf8').replace(/<style data-from="(shared\/[\w./-]+\.css)"( media="[^"]*")?><\/style>/g, (_, file, media = '') => `<style${media}>\n${readFileSync(file, 'utf8')}</style>`)
  // A file that is written into the page, because a game is one page and one script: `url(file:shared/…)` or `src="file:games/…"`.
  .replace(/(url\(|src=")file:([\w./-]+)/g, (_, before, file) => `${before}data:${KINDS[file.split('.').pop()]};base64,${readFileSync(file).toString('base64')}`);
