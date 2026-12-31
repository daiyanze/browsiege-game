// What a mod may change in the bubbles. No page in here: the tests look at mods with it too.
import { ModKind, group, list, num, text, type ModOf } from '../../../shared/engine/mods';
import { change, like } from '../../../shared/mods/like';
import { amount, hooks } from '../../../shared/mods/rules';
import type { Ruling } from '../../../shared/mods/ruled';
import { BASE, COOL, EXTRA, HAUL, HZ, ITEMS, MOST, ODDS, PLANS, isTool, tune, type Item, type Plan } from './data';
import type { GameEvent, Sim } from './sim';

const IDS = ['comments', 'footer', 'album', 'header'] as const satisfies readonly Plan['id'][], ROW = /^[.A#bcap~>12L]{8}$/;
const rows = list(text(8), 11, 11);
export const KIND = new ModKind({
  call: 'Bubbles', api: 1,
  parts: {
    /** Seconds until a bubble goes off, that its messages stay in the air, that one hangs, and that one is safe after having been helped. */
    fuse: num(0.5, 15), flame: num(0.1, 3), hang: num(1, 30), safe: num(0, 10),
    /** Fields a second: walking, each step of speed, a bubble that was pushed. */
    walk: num(1, 9), faster: num(0, 1.5), slide: num(2, 25),
    /** Seconds of a round, and between two fields that close after it. Rounds to win. */
    time: num(10, 900, true), close: num(0.03, 5), wins: num(1, 9, true),
    /** The most one can have, what one begins with, and what the skills add. */
    most: like(MOST), base: group({}, { more: num(1, 10, true), far: num(1, 14, true), fast: num(0, 10, true) }), extra: like(EXTRA),
    /** How often each thing lies there, against the others. */
    odds: group({}, Object.fromEntries(ITEMS.map((i) => [i, num(0, 100)])) as Record<Item, ReturnType<typeof num>>),
    cool: like(COOL), haul: like(HAUL),
    /** Maps as in data.ts: the left half with the middle column. */
    maps: group({}, { comments: rows, footer: rows, album: rows, header: rows }),
    on: hooks('start', 'second', 'round', 'item', 'hung', 'out', 'saved'),
  },
  check(mod) {
    return IDS.flatMap((id) => {
      const m = mod.maps?.[id], count = (sign: string) => m!.join('').split(sign).length - 1;
      if (!m) return [];
      const text = m.some((r) => !ROW.test(r)) ? 'has 8 signs in a row, each one of .A#bcap~>12L' : count('A') !== 4 ? 'needs four A, where people begin' : count('L') !== 1 ? 'needs one L, the folder' : count('1') > 1 || count('2') > 1 ? 'can have 1 and 2 only once' : '';
      return text ? [{ at: `maps.${id}`, text }] : [];
    });
  },
});
export function apply(m: ModOf<typeof KIND>): void {
  tune(m);
  for (const [table, part] of [[MOST, m.most], [BASE, m.base], [EXTRA, m.extra], [ODDS, m.odds], [COOL, m.cool], [HAUL, m.haul]] as const) change(table, part);
  // They are out of a hundred.
  const all = ITEMS.reduce((n, i) => n + ODDS[i], 0);
  for (const i of ITEMS) ODDS[i] = all ? (ODDS[i] / all) * 100 : 100 / ITEMS.length;
  for (const p of PLANS) p.rows = m.maps?.[p.id] ?? p.rows;
}

type Side = 'mine' | 'theirs';
export const RULES: Ruling<Sim, GameEvent, object> = {
  hz: HZ,
  names: (e, sim) => { const whose = (id: number): Side => (sim.s.people[id]?.team === sim.s.people[0].team ? 'mine' : 'theirs'); return e.e === 'count' ? (e.n ? null : ['round', sim.s.round]) : e.e === 'item' ? ['item', e.kind, e.id === 0] : e.e === 'hung' || e.e === 'out' ? [e.e, whose(e.id), e.by === 0] : e.e === 'saved' ? ['saved'] : null; },
  game: (sim) => {
    const s = () => sim.s, of = (who: unknown) => s().people.filter((p) => !p.out && (who === undefined ? p.id === 0 : (p.team === s().people[0].team) === (who !== 'theirs'))), up = () => s().phase === 'play';
    return {
      get round() { return s().round; }, get clock() { return s().clock / HZ; }, get mine() { return of('mine').length; }, get theirs() { return of('theirs').length; }, get more() { return s().people[0].more; }, get far() { return s().people[0].far; }, get fast() { return s().people[0].fast; },
      /** Something for the player, or for everybody of a side. */
      give(item: Item, who?: Side) { if (up() && ITEMS.includes(item)) for (const p of of(who)) { if (isTool(item)) p.tool = item; else if (item === 'push') p.push = true; else p[item] = Math.min(MOST[item], p[item] + 1); } },
      /** Nothing happens to them for so long. */
      safe(secs: number, who?: Side) { if (up()) for (const p of of(who)) p.safe = Math.max(p.safe, amount(secs, 0, 20)); },
      /** They can send nothing for so long. */
      mute(secs: number, who?: Side) { if (up()) for (const p of of(who)) p.mute = Math.max(p.mute, amount(secs, 0, 20)); },
    };
  },
};
