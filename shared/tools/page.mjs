import { readFileSync } from 'node:fs';

/** A game's page with the styles in it that it shares with others: `<style data-from="shared/content/cards.css"></style>` holds none of its own. With `media` it counts only there. */
export const pageOf = (id) => readFileSync(`games/${id}/page.html`, 'utf8').replace(/<style data-from="(shared\/[\w./-]+\.css)"( media="[^"]*")?><\/style>/g, (_, file, media = '') => `<style${media}>\n${readFileSync(file, 'utf8')}</style>`);
