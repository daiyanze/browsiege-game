// The numbers of the football match: the pitch, the two teams, what every animal is good at, the formations.
// One unit is about half a metre of a real pitch: the animals are big, so the pitch is short for its players.
import type { BallRules, Solid } from '../../../shared/engine';

export const HZ = 60;
export const L = 96;
export const D = 62;
/** Half the width of the goal, and its height. */
export let GW = 5;
export let GH = 4.2;
export const BOX = { deep: 15, half: 18 };
export const SIX = { deep: 5.5, half: 9 };
export const SPOT = 10.5;
export const RING = 9;
export const BALL: BallRules = { r: 0.42, gravity: 17, bounce: 0.56, grip: 0.86, roll: 5.5, air: 0.0058, curl: 0.9, calm: 0.35 };

const goal = (x: number, out: number): Solid[] => {
  const [y0, y1] = [D / 2 - GW, D / 2 + GW];
  const back = x + out * 3.2;
  const box = (id: string, xa: number, ya: number, xb: number, yb: number, z0 = 0, z1 = GH): Solid => ({ id, kind: 'box', bounce: 0.05, x0: Math.min(xa, xb), x1: Math.max(xa, xb), y0: ya, y1: yb, z0, z1 });
  return [
    { id: 'post', kind: 'bar', ax: x, ay: y0, az: 0, bx: x, by: y0, bz: GH, r: 0.16, bounce: 0.62 },
    { id: 'post', kind: 'bar', ax: x, ay: y1, az: 0, bx: x, by: y1, bz: GH, r: 0.16, bounce: 0.62 },
    { id: 'post', kind: 'bar', ax: x, ay: y0, az: GH, bx: x, by: y1, bz: GH, r: 0.16, bounce: 0.62 },
    box('net', back, y0, back + out * 0.2, y1),
    box('net', x + out * 0.3, y0 - 0.1, back, y0),
    box('net', x + out * 0.3, y1, back, y1 + 0.1),
    box('net', x + out * 0.3, y0, back, y1, GH, GH + 0.1),
  ];
};
export const SOLIDS: Solid[] = [...goal(0, -1), ...goal(L, 1)];
/** For a mod, before anything has begun: a goal of another size. */
export function tune(t: { goal?: { half?: number; high?: number } }): void { GW = t.goal?.half ?? GW; GH = t.goal?.high ?? GH; SOLIDS.splice(0, SOLIDS.length, ...goal(0, -1), ...goal(L, 1)); }
/** How fast everybody runs and what a quick one has more, how hard a shot is at least and what holding the button adds, how often a tackle works, and how strict the referee is. */
export const PLAY = { pace: 11.6, quick: 2.6, shot: 30, power: 15, tackle: 0.4, fouls: 1, cards: 1 };

export type Role = 'gk' | 'df' | 'mf' | 'fw';
/** Where a player belongs: `u` from the own goal (0) to the other (1), `v` from the left (-1) to the right (1) looking forward. */
export interface Slot { u: number; v: number; role: Role }
const line = (role: Role, u: number, ...vs: number[]): Slot[] => vs.map((v) => ({ role, u: u + (Math.abs(v) > 0.6 ? 0.03 : 0), v }));
const GK: Slot = { role: 'gk', u: 0.02, v: 0 };
export const FORMATIONS: Record<string, Slot[]> = {
  '4-3-3': [GK, ...line('df', 0.19, -0.78, -0.27, 0.27, 0.78), ...line('mf', 0.46, -0.42, 0, 0.42), ...line('fw', 0.76, -0.74, 0, 0.74)],
  '4-4-2': [GK, ...line('df', 0.19, -0.78, -0.27, 0.27, 0.78), ...line('mf', 0.47, -0.78, -0.26, 0.26, 0.78), ...line('fw', 0.77, -0.24, 0.24)],
  '3-5-2': [GK, ...line('df', 0.18, -0.48, 0, 0.48), ...line('mf', 0.46, -0.84, -0.36, 0, 0.36, 0.84), ...line('fw', 0.77, -0.24, 0.24)],
  '4-2-3-1': [GK, ...line('df', 0.19, -0.78, -0.27, 0.27, 0.78), ...line('mf', 0.4, -0.28, 0.28), ...line('mf', 0.62, -0.72, 0, 0.72), ...line('fw', 0.79, 0)],
};
/** How far the whole team stands up the pitch: holding back, even, going forward. */
export const MINDS = [-0.07, 0, 0.07] as const;

/** From 0 to 1; 0.5 is the ordinary player. They lie close together on purpose. */
export interface Skill { pace: number; pass: number; shot: number; duel: number; air: number }
const k = (pace: number, pass: number, shot: number, duel: number, air: number): Skill => ({ pace, pass, shot, duel, air });
export const SKILLS = {
  // Blue, in the order of 4-3-3. Animals that are blue themselves play here and reddish ones over there, so that nobody is taken for a foe.
  gorilla: k(0.4, 0.45, 0.3, 0.6, 0.7), croc: k(0.5, 0.45, 0.4, 0.68, 0.5), elephant: k(0.32, 0.45, 0.4, 0.78, 0.75), turtle: k(0.3, 0.55, 0.35, 0.8, 0.5), beaver: k(0.56, 0.5, 0.4, 0.6, 0.45),
  raccoon: k(0.6, 0.68, 0.55, 0.5, 0.4), badger: k(0.55, 0.62, 0.55, 0.7, 0.45), shark: k(0.52, 0.55, 0.6, 0.72, 0.5),
  penguin: k(0.7, 0.55, 0.52, 0.35, 0.35), kangaroo: k(0.65, 0.48, 0.68, 0.45, 0.8), frog: k(0.76, 0.48, 0.54, 0.32, 0.6),
  // Red.
  panda: k(0.38, 0.5, 0.3, 0.62, 0.66), pig: k(0.55, 0.48, 0.42, 0.6, 0.45), lion: k(0.5, 0.45, 0.45, 0.75, 0.68), llama: k(0.45, 0.58, 0.38, 0.65, 0.72), goat: k(0.58, 0.48, 0.4, 0.62, 0.5),
  fox: k(0.6, 0.7, 0.55, 0.48, 0.4), octopus: k(0.45, 0.78, 0.5, 0.5, 0.4), rooster: k(0.6, 0.72, 0.48, 0.45, 0.45),
  squirrel: k(0.75, 0.52, 0.52, 0.3, 0.35), hamster: k(0.68, 0.5, 0.7, 0.38, 0.5), rabbit: k(0.8, 0.5, 0.5, 0.3, 0.4),
} satisfies Record<string, Skill>;
export type AnimalId = keyof typeof SKILLS;
const IDS = Object.keys(SKILLS) as AnimalId[];
/** Who stands in which slot: 0 keeper, then the defenders and so on. Only blue can change its formation. */
export const TEAMS: [AnimalId[], AnimalId[]] = [IDS.slice(0, 11), IDS.slice(11)];
export const SHIRTS = [1, 2, 4, 5, 3, 8, 6, 10, 11, 9, 7];

/** The pictures every animal has. Those on the second line were drawn for the football. */
export const LOOKS = [
  'right-0', 'right-1', 'right-2', 'down-0', 'down-1', 'down-2', 'up-0', 'up-1', 'up-2',
  'right-back', 'right-kick', 'right-slide', 'down-kick', 'up-kick',
] as const;
export type Look = (typeof LOOKS)[number];
