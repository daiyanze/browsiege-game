// The four cups: who is in them, who meets whom, and what came of it. Plain data, so that a cup can wait until tomorrow.
// The games one does not play oneself are drawn: the better team wins more often.
import { Rng } from '../../../shared/engine';
import { HEROES, type Ground, type HeroId, type Size } from './data';
import { lineup } from './sim';

export interface Cup { size: Size; ground: Ground; teams: 4 | 8; /** How good the others are, round by round. */ foes: number[] }
export const CUPS: Cup[] = [
  { size: 2, ground: 'half', teams: 4, foes: [0.25, 0.5] },
  { size: 3, ground: 'half', teams: 8, foes: [0.15, 0.4, 0.62] },
  { size: 3, ground: 'full', teams: 8, foes: [0.25, 0.5, 0.72] },
  { size: 4, ground: 'full', teams: 8, foes: [0.35, 0.6, 0.85] },
];
export interface Match { a: number; b: number; x: number; y: number }
export interface Run {
  cup: number; seed: number; hero: HeroId; mates: HeroId[]; minutes: number;
  /** Which teams are still in, in the order in which they meet; 0 is one's own, the others are their name. */
  alive: number[];
  /** What was played, a list for each round. */
  past: Match[][];
  end: '' | 'won' | 'lost';
}
export function enter(cup: number, hero: HeroId, minutes: number, seed: number): Run {
  const rng = new Rng(seed), { teams, size } = CUPS[cup], names = [1, 2, 3, 4, 5, 6, 7, 8], alive = [0];
  while (alive.length < teams) alive.push(names.splice(rng.int(names.length), 1)[0]);
  for (let i = alive.length - 1; i > 0; i--) { const k = rng.int(i + 1); [alive[i], alive[k]] = [alive[k], alive[i]]; }
  return { cup, seed, hero, minutes, mates: lineup(hero, rng, size)[0].filter((h) => h !== hero), alive, past: [], end: '' };
}
/** How many rounds there are, and in which one one is: 0 is the final. */
export const toGo = (r: Run): number => Math.log2(CUPS[r.cup].teams) - 1 - r.past.length;
export const foeOf = (r: Run): number => { const i = r.alive.indexOf(0); return r.alive[i ^ 1]; };
export const squad = (r: Run, team: number): HeroId[] => { const rng = new Rng(r.seed + team * 97); return lineup(rng.pick(HEROES), rng, CUPS[r.cup].size)[0]; };
/** One's own game is over: the others are drawn, and the winners go on. */
export function report(r: Run, own: number, foe: number): void {
  const rng = new Rng(r.seed + 7919 * (r.past.length + 1)), round: Match[] = [], on: number[] = [];
  for (let i = 0; i < r.alive.length; i += 2) {
    const [a, b] = [r.alive[i], r.alive[i + 1]];
    let [x, y] = a === 0 ? [own, foe] : [foe, own];
    if (a && b) {
      const good = (t: number) => new Rng(r.seed + t * 97).next() * 6;
      x = Math.round(rng.range(12, 24) + good(a)); y = Math.round(rng.range(12, 24) + good(b));
      if (x === y) x += rng.next() < 0.5 ? 2 : -2;
    }
    round.push({ a, b, x, y });
    on.push(x > y ? a : b);
  }
  r.past.push(round);
  r.alive = on;
  if (!on.includes(0)) r.end = 'lost'; else if (on.length === 1) r.end = 'won';
}
/** What was kept, if it still makes sense. */
export function resumed(raw: unknown): Run | null {
  const r = raw as Run | null;
  return r && CUPS[r.cup] && HEROES.includes(r.hero) && Array.isArray(r.mates) && r.mates.length === CUPS[r.cup].size - 1 && r.mates.every((h) => HEROES.includes(h)) && Array.isArray(r.alive) && Array.isArray(r.past) && Number.isFinite(r.seed) ? r : null;
}
