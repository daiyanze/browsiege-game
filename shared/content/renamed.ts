// Seven heroes had more legs than four or none, and made way for animals with four limbs. Whoever had chosen one of them, or had
// a game with one lying about, goes on with the animal that took over its tricks.
const NOW: Record<string, string> = { bee: 'squirrel', spider: 'otter', butterfly: 'dragon', mantis: 'redpanda', scorpion: 'skunk', snail: 'armadillo', snake: 'lemur' };

/** The hero that goes by this name today. */
export const heroNow = (id: string): string => (Object.hasOwn(NOW, id) ? NOW[id] : id);

/** The same for everything in `v`, but for what the player typed as a name. */
function walk(v: unknown): unknown {
  if (typeof v === 'string') return heroNow(v);
  if (Array.isArray(v)) return v.map(walk);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'name' ? x : walk(x)]));
  return v;
}

/** Puts today's names into what the games have kept. Two of the solitaires are called Spider and Scorpion, so that game is left alone. */
export function rename(kept: Storage): void {
  for (const key of Object.keys(kept)) {
    const was = kept.getItem(key) ?? '';
    if (key.startsWith('patience') || !/bee|spider|butterfly|mantis|scorpion|snail|snake/.test(was)) continue;
    let now = heroNow(was);
    if (now === was) try { now = JSON.stringify(walk(JSON.parse(was))); } catch { continue; }
    if (now !== was) kept.setItem(key, now);
  }
}
// The tests of the rules have no page, and a page in a closed frame may not even ask.
try { if (typeof localStorage !== 'undefined') rename(localStorage); } catch { /* As it comes. */ }
