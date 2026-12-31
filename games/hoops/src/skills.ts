// The forty skills: eight for each position, and everybody takes up to three of their own position onto the court.
// Only what they are called and who can have them stands here. What they do stands where the rules ask for them, in sim.ts.
import { HEROES, HERO_OF, ROLES, type HeroId, type Role, type Stats } from './data';

export const SKILLS = {
  PG: ['tab', 'chain', 'link', 'forward', 'popup', 'scroll', 'float', 'broken'],
  SG: ['quick', 'back', 'tilt', 'trend', 'corner', 'remote', 'hide', 'undo'],
  SF: ['drag', 'full', 'page', 'patch', 'adapt', 'chase', 'fast', 'spin'],
  PF: ['refresh', 'pin', 'hook', 'pop', 'wall', 'push', 'brute', 'again'],
  C: ['blocker', 'root', 'magnet', 'wide', 'upload', 'top', 'shock', 'guard'],
} as const satisfies Record<Role, readonly string[]>;
export type SkillId = (typeof SKILLS)[Role][number];
export const MOST = 3;
/** What each of them leans on, to find out whom it suits. */
const LEAN: Record<SkillId, keyof Stats> = {
  tab: 'run', chain: 'dribble', link: 'pass', forward: 'pass', popup: 'steal', scroll: 'steal', float: 'close', broken: 'dribble',
  quick: 'three', back: 'dribble', tilt: 'middle', trend: 'three', corner: 'three', remote: 'three', hide: 'run', undo: 'pass',
  drag: 'close', full: 'jump', page: 'middle', patch: 'board', adapt: 'pass', chase: 'block', fast: 'run', spin: 'dribble',
  refresh: 'board', pin: 'board', hook: 'close', pop: 'middle', wall: 'steal', push: 'pass', brute: 'power', again: 'jump',
  blocker: 'block', root: 'power', magnet: 'board', wide: 'power', upload: 'pass', top: 'close', shock: 'jump', guard: 'block',
};
const all = (h: HeroId): readonly SkillId[] => SKILLS[HERO_OF[h].role];
/** The three that suit an animal best, not the same for two who are much alike. */
export function usual(h: HeroId): SkillId[] {
  const { role, stats } = HERO_OF[h], n = HEROES.filter((o) => HERO_OF[o].role === role).indexOf(h);
  const list = [...all(h)], worth = (s: SkillId) => stats[LEAN[s]] + ((list.indexOf(s) * 3 + n * 5) % 8) * 0.45;
  return list.sort((a, b) => worth(b) - worth(a)).slice(0, MOST);
}
/** Only what this animal may take, each once and not too many. */
export function allowed(h: HeroId, picks: unknown): SkillId[] {
  return Array.isArray(picks) ? [...new Set(picks)].filter((s): s is SkillId => all(h).includes(s as SkillId)).slice(0, MOST) : usual(h);
}
export const COUNT = ROLES.reduce((n, r) => n + SKILLS[r].length, 0);
