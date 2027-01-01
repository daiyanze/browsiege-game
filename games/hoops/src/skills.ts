// The fifty skills: ten for each position, and everybody takes up to three of their own position onto the court.
// Only what they are called and who can have them stands here. What they do stands where the rules ask for them, in sim.ts.
import { HEROES, HERO_OF, ROLES, type HeroId, type Role, type Stats } from './data';

export const SKILLS = {
  PG: ['tab', 'chain', 'link', 'forward', 'popup', 'scroll', 'float', 'broken', 'tunnel', 'loop'],
  SG: ['quick', 'back', 'tilt', 'trend', 'corner', 'remote', 'hide', 'undo', 'hop', 'buffer'],
  SF: ['drag', 'full', 'page', 'patch', 'adapt', 'chase', 'fast', 'spin', 'hover', 'split'],
  PF: ['refresh', 'pin', 'hook', 'pop', 'wall', 'push', 'brute', 'again', 'roller', 'whirl'],
  C: ['blocker', 'root', 'magnet', 'wide', 'upload', 'top', 'shock', 'guard', 'bounce', 'rewind'],
} as const satisfies Record<Role, readonly string[]>;
export type SkillId = (typeof SKILLS)[Role][number];
export const MOST = 3;
/** What each of them leans on, to find out whom it suits. */
const LEAN: Record<SkillId, keyof Stats> = {
  tab: 'run', chain: 'dribble', link: 'pass', forward: 'pass', popup: 'steal', scroll: 'steal', float: 'close', broken: 'dribble',
  quick: 'three', back: 'dribble', tilt: 'middle', trend: 'three', corner: 'three', remote: 'three', hide: 'run', undo: 'pass',
  drag: 'close', full: 'jump', page: 'middle', patch: 'board', adapt: 'pass', chase: 'block', fast: 'run', spin: 'dribble',
  refresh: 'board', pin: 'board', hook: 'close', pop: 'middle', wall: 'steal', push: 'pass', brute: 'power', again: 'jump',
  tunnel: 'dribble', loop: 'pass', hop: 'run', buffer: 'dribble', hover: 'pass', split: 'jump', roller: 'dribble', whirl: 'close', bounce: 'power', rewind: 'middle',
  blocker: 'block', root: 'power', magnet: 'board', wide: 'power', upload: 'pass', top: 'close', shock: 'jump', guard: 'block',
};
/** How often a skill comes, out of 1: it is drawn anew for every action, and about once a second for what lasts. */
export const ODDS: Record<SkillId, number> = {
  tab: 0.5, chain: 0.5, link: 0.5, forward: 0.5, popup: 0.35, scroll: 0.6, float: 0.5, broken: 0.4,
  quick: 0.4, back: 0.5, tilt: 0.5, trend: 0.5, corner: 0.5, remote: 0.5, hide: 0.5, undo: 0.4,
  drag: 0.5, full: 0.4, page: 0.5, patch: 0.5, adapt: 0.5, chase: 0.5, fast: 0.5, spin: 0.5,
  refresh: 0.35, pin: 0.5, hook: 0.5, pop: 0.5, wall: 0.4, push: 0.4, brute: 0.4, again: 0.5,
  blocker: 0.4, root: 0.5, magnet: 0.45, wide: 0.5, upload: 0.5, top: 0.4, shock: 0.5, guard: 0.45,
  tunnel: 0.35, loop: 0.35, hop: 0.35, buffer: 0.35, hover: 0.35, split: 0.35, roller: 0.35, whirl: 0.35, bounce: 0.35, rewind: 0.35,
};
const all = (h: HeroId): readonly SkillId[] => SKILLS[HERO_OF[h].role];
/** The three that suit an animal best, not the same for two who are much alike. */
export function usual(h: HeroId): SkillId[] {
  const { role, stats } = HERO_OF[h], n = HEROES.filter((o) => HERO_OF[o].role === role).indexOf(h);
  const list = [...all(h)], worth = (s: SkillId) => stats[LEAN[s]] + ((list.indexOf(s) * 3 + n * 7) % 10) * 0.45;
  return list.sort((a, b) => worth(b) - worth(a)).slice(0, MOST);
}
/** Only what this animal may take, each once and not too many. */
export function allowed(h: HeroId, picks: unknown): SkillId[] {
  return Array.isArray(picks) ? [...new Set(picks)].filter((s): s is SkillId => all(h).includes(s as SkillId)).slice(0, MOST) : usual(h);
}
export const COUNT = ROLES.reduce((n, r) => n + SKILLS[r].length, 0);
