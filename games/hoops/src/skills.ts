// The sixty skills in five groups of twelve. Everybody takes up to five of them onto the court, whatever their position.
// Only what they are called and who can have them stands here. What they do stands where the rules ask for them, in sim.ts.
import { CAN, HEROES, HERO_OF, ROLES, type HeroId, type Role, type Stats } from './data';

/** By the position each suits best, and for which they were made. */
export const SKILLS = {
  PG: ['tab', 'chain', 'link', 'forward', 'popup', 'scroll', 'float', 'broken', 'tunnel', 'loop', 'cutin', 'resume'],
  SG: ['quick', 'back', 'tilt', 'trend', 'corner', 'remote', 'hide', 'undo', 'hop', 'buffer', 'mirror', 'second'],
  SF: ['drag', 'full', 'page', 'patch', 'adapt', 'chase', 'fast', 'spin', 'hover', 'split', 'runback', 'skip'],
  PF: ['refresh', 'pin', 'hook', 'pop', 'wall', 'push', 'brute', 'again', 'roller', 'whirl', 'snip', 'takeover'],
  C: ['blocker', 'root', 'magnet', 'wide', 'upload', 'top', 'shock', 'guard', 'bounce', 'rewind', 'sandbox', 'vault'],
} as const satisfies Record<Role, readonly string[]>;
export type SkillId = (typeof SKILLS)[Role][number];
export const MOST = 5;
/** What each of them adds to what its owner is good at, out of 100, all of the time. Those that do less by themselves add more. */
export const BONUS: Record<SkillId, Partial<Stats>> = {
  tab: { run: 6 }, chain: { dribble: 8 }, link: { pass: 8 }, forward: { pass: 12 }, popup: { steal: 6 }, scroll: { steal: 10, run: 4 }, float: { close: 8 }, broken: { dribble: 10 }, tunnel: { dribble: 6 }, loop: { dribble: 8, pass: 4 }, cutin: { block: 8, pass: 4 }, resume: { close: 4, dribble: 4 },
  quick: { three: 5 }, back: { middle: 8 }, tilt: { middle: 7 }, trend: { three: 8 }, corner: { three: 10 }, remote: { three: 7 }, hide: { run: 5, three: 5 }, undo: { pass: 15, middle: 5 }, hop: { dribble: 6, jump: 4 }, buffer: { dribble: 9 }, mirror: { block: 6, three: 3 }, second: { run: 4, steal: 4 },
  drag: { close: 9 }, full: { jump: 5, dunk: 12 }, page: { middle: 9 }, patch: { close: 6, board: 6 }, adapt: { run: 3, pass: 3, dribble: 3, middle: 3, close: 3 }, chase: { block: 12 }, fast: { run: 7 }, spin: { dribble: 7, power: 5 }, hover: { dribble: 7 }, split: { jump: 8, dribble: 4 }, runback: { block: 8, run: 3 }, skip: { block: 6, jump: 4 },
  refresh: { board: 7, jump: 5 }, pin: { board: 9 }, hook: { close: 7 }, pop: { middle: 12 }, wall: { power: 6, steal: 4 }, push: { pass: 10, board: 5 }, brute: { power: 6, dunk: 8 }, again: { jump: 10 }, roller: { dribble: 12 }, whirl: { dribble: 8, close: 4 }, snip: { block: 7 }, takeover: { block: 4, run: 4 },
  blocker: { block: 5 }, root: { power: 10 }, magnet: { board: 5 }, wide: { power: 12 }, upload: { pass: 14 }, top: { close: 7 }, shock: { power: 6, jump: 4, dunk: 6 }, guard: { block: 8 }, bounce: { dribble: 8, power: 6 }, rewind: { dribble: 10, middle: 4 }, sandbox: { block: 6, power: 3 }, vault: { block: 4, board: 4 },
};
/** What somebody is good at together with what the skills add. Asked for all the time, so each is worked out once. */
const sums = new Map<string, Stats>();
export function raised(h: HeroId, skills: readonly SkillId[]): Stats {
  const key = `${h} ${skills.join()}`, old = sums.get(key);
  if (old) return old;
  const s = { ...HERO_OF[h].stats };
  for (const k of skills) for (const [a, n] of Object.entries(BONUS[k])) s[a as keyof Stats] += n / 10;
  if (sums.size > 400) sums.clear();
  sums.set(key, s);
  return s;
}
/** What a position can do, and what a skill from another one teaches it. */
export function canOf(role: Role, skills: readonly SkillId[]): (typeof CAN)[Role] {
  const can = CAN[role], own = (...k: SkillId[]) => k.some((x) => skills.includes(x));
  return { ...can, through: can.through || own('link'), float: can.float || own('float'), hook: can.hook || own('hook', 'top'), box: can.box || own('pin'), dunk: can.dunk || own('full', 'brute', 'refresh', 'shock') };
}
/** What each of them leans on, to find out whom it suits. */
const LEAN: Record<SkillId, keyof Stats> = {
  tab: 'run', chain: 'dribble', link: 'pass', forward: 'pass', popup: 'steal', scroll: 'steal', float: 'close', broken: 'dribble',
  quick: 'three', back: 'dribble', tilt: 'middle', trend: 'three', corner: 'three', remote: 'three', hide: 'run', undo: 'pass',
  drag: 'close', full: 'dunk', page: 'middle', patch: 'board', adapt: 'pass', chase: 'block', fast: 'run', spin: 'dribble',
  refresh: 'board', pin: 'board', hook: 'close', pop: 'middle', wall: 'steal', push: 'pass', brute: 'dunk', again: 'jump',
  tunnel: 'dribble', loop: 'pass', hop: 'run', buffer: 'dribble', hover: 'pass', split: 'jump', roller: 'dribble', whirl: 'close', bounce: 'power', rewind: 'middle',
  blocker: 'block', root: 'power', magnet: 'board', wide: 'power', upload: 'pass', top: 'close', shock: 'jump', guard: 'block',
  snip: 'block', takeover: 'run', sandbox: 'block', vault: 'board',
  cutin: 'block', resume: 'close', mirror: 'three', second: 'steal', runback: 'block', skip: 'block',
};
/** How often a skill comes, out of 1: it is drawn anew for every action, and about once a second for what lasts. */
export const ODDS: Record<SkillId, number> = {
  tab: 0.5, chain: 0.5, link: 0.5, forward: 0.5, popup: 0.35, scroll: 0.6, float: 0.5, broken: 0.4,
  quick: 0.4, back: 0.5, tilt: 0.5, trend: 0.5, corner: 0.5, remote: 0.5, hide: 0.5, undo: 0.4,
  drag: 0.5, full: 0.4, page: 0.5, patch: 0.5, adapt: 0.5, chase: 0.5, fast: 0.5, spin: 0.5,
  refresh: 0.35, pin: 0.5, hook: 0.5, pop: 0.5, wall: 0.4, push: 0.4, brute: 0.4, again: 0.5,
  blocker: 0.4, root: 0.5, magnet: 0.45, wide: 0.5, upload: 0.5, top: 0.4, shock: 0.5, guard: 0.45,
  tunnel: 0.35, loop: 0.35, hop: 0.35, buffer: 0.35, hover: 0.35, split: 0.35, roller: 0.35, whirl: 0.35, bounce: 0.35, rewind: 0.35,
  snip: 0.5, takeover: 0.4, sandbox: 0.5, vault: 0.35,
  cutin: 0.45, resume: 0.45, mirror: 0.5, second: 0.5, runback: 0.5, skip: 0.35,
};
const all = (h: HeroId): readonly SkillId[] => SKILLS[HERO_OF[h].role];
/** Those that suit an animal best, not the same for two who are much alike. */
export function usual(h: HeroId): SkillId[] {
  const { role, stats } = HERO_OF[h], n = HEROES.filter((o) => HERO_OF[o].role === role).indexOf(h);
  const list = [...all(h)], worth = (s: SkillId) => stats[LEAN[s]] + ((list.indexOf(s) * 3 + n * 7) % 10) * 0.45;
  return list.sort((a, b) => worth(b) - worth(a)).slice(0, MOST);
}
/** Only what there is, each once and not too many. */
export function allowed(h: HeroId, picks: unknown): SkillId[] {
  return Array.isArray(picks) ? [...new Set(picks)].filter((s): s is SkillId => Object.hasOwn(ODDS, s as string)).slice(0, MOST) : usual(h);
}
export const COUNT = ROLES.reduce((n, r) => n + SKILLS[r].length, 0);
