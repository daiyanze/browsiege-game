// Every number of the game: the land, the officers, the formations and what things cost.
import type { HeroId } from '../content/cast';

export const LAND = { w: 1040, h: 660 };
export const DAYS = 10;
/** Steps of the rules in a day. */
export const TICKS = 12;

export type Skill = 'rush' | 'melee' | 'shoot' | 'plan';
export const SKILLS: Skill[] = ['rush', 'melee', 'shoot', 'plan'];
export type Form = 'arrow' | 'ring' | 'slash' | 'block';
/** `speed`, attack, defence, and how well it breaks walls. `skills` are the moves officers can use in it. */
export const FORMS: Record<Form, { speed: number; atk: number; def: number; siege: number; skills: Skill[] }> = {
  arrow: { speed: 1.3, atk: 1.2, def: 0.85, siege: 0.9, skills: ['rush', 'melee'] },
  ring: { speed: 0.8, atk: 0.85, def: 1.35, siege: 0.8, skills: ['melee', 'plan'] },
  slash: { speed: 1, atk: 1.02, def: 1, siege: 0.95, skills: ['shoot', 'rush'] },
  block: { speed: 0.8, atk: 0.98, def: 1.1, siege: 1.6, skills: ['plan', 'shoot'] },
};
export const FORM_IDS = Object.keys(FORMS) as Form[];

export type Job = 'shop' | 'plant' | 'wall' | 'recruit' | 'drill' | 'search';
export type Stat = 'lead' | 'might' | 'wit' | 'craft';
export const JOBS: Record<Job, { stat: Stat; cost: number }> = {
  shop: { stat: 'craft', cost: 100 },
  plant: { stat: 'craft', cost: 100 },
  wall: { stat: 'craft', cost: 80 },
  recruit: { stat: 'lead', cost: 0 },
  drill: { stat: 'lead', cost: 40 },
  search: { stat: 'wit', cost: 30 },
};
export const JOB_IDS = Object.keys(JOBS) as Job[];

export type CityId = 'post' | 'album' | 'recipes' | 'forum' | 'mall' | 'library' | 'bank' | 'code';
/** Where, how big (1 to 3), and whose it is at the start: a side or nobody. */
export const CITIES: { id: CityId; x: number; y: number; size: number; side: number }[] = [
  { id: 'post', x: 150, y: 190, size: 2, side: 0 },
  { id: 'album', x: 215, y: 415, size: 3, side: 0 },
  { id: 'recipes', x: 455, y: 540, size: 1, side: -1 },
  { id: 'forum', x: 390, y: 130, size: 2, side: 1 },
  { id: 'mall', x: 500, y: 330, size: 2, side: -1 },
  { id: 'library', x: 690, y: 150, size: 3, side: 1 },
  { id: 'bank', x: 860, y: 320, size: 2, side: 2 },
  { id: 'code', x: 720, y: 500, size: 3, side: 2 },
];
export const ROADS: [number, number][] = [[0, 1], [0, 3], [1, 2], [1, 4], [2, 7], [2, 4], [3, 4], [3, 5], [4, 5], [4, 7], [5, 6], [6, 7]];

/** The lords, in the order of the sides. */
export const LORDS: HeroId[] = ['badger', 'lion', 'fox'];
export const COLORS = ['#3f74ff', '#ff3d5f', '#ff8a2b'];
export const NOBODY = '#b9b2a0';

export interface Person { hero: HeroId; lead: number; might: number; wit: number; craft: number; skills: [number, number, number, number]; /** A side, a city without a lord as 10 + its number, or 99 for one who has to be found. */ at: number }
const p = (hero: HeroId, at: number, lead: number, might: number, wit: number, craft: number, rush: number, melee: number, shoot: number, plan: number): Person => ({ hero, at, lead, might, wit, craft, skills: [rush, melee, shoot, plan] });
export const PEOPLE: Person[] = [
  p('badger', 0, 86, 91, 64, 58, 2, 2, 0, 0),
  p('kangaroo', 0, 70, 88, 48, 36, 2, 2, 0, 0),
  p('goat', 0, 74, 80, 46, 44, 2, 0, 1, 0),
  p('hamster', 0, 40, 34, 66, 88, 0, 0, 1, 1),
  p('beaver', 0, 62, 55, 78, 80, 0, 1, 0, 2),
  p('lion', 1, 88, 89, 60, 60, 2, 2, 0, 0),
  p('elephant', 1, 78, 85, 52, 56, 1, 2, 0, 0),
  p('gorilla', 1, 68, 93, 38, 30, 1, 2, 0, 0),
  p('rooster', 1, 66, 60, 62, 76, 0, 0, 2, 1),
  p('owl', 1, 64, 32, 92, 82, 0, 0, 1, 2),
  p('fox', 2, 83, 76, 88, 66, 1, 0, 2, 2),
  p('croc', 2, 73, 90, 42, 32, 2, 2, 0, 0),
  p('raccoon', 2, 65, 68, 72, 70, 0, 1, 2, 0),
  p('octopus', 2, 60, 64, 80, 78, 0, 0, 2, 2),
  p('bee', 2, 70, 79, 50, 48, 2, 0, 2, 0),
  p('turtle', 14, 80, 62, 66, 64, 0, 2, 0, 1),
  p('crab', 14, 66, 82, 44, 46, 0, 2, 0, 0),
  p('penguin', 12, 69, 66, 60, 68, 0, 0, 2, 0),
  p('pig', 12, 48, 50, 58, 84, 0, 1, 0, 0),
  p('rabbit', 99, 58, 60, 84, 77, 1, 0, 1, 2),
  p('shark', 99, 79, 92, 50, 34, 2, 2, 0, 0),
  p('frog', 99, 67, 78, 56, 52, 2, 0, 1, 0),
  p('snake', 99, 72, 74, 82, 50, 0, 1, 0, 2),
  p('bat', 99, 63, 65, 76, 62, 1, 0, 2, 1),
];
/** Friends follow each other's moves more often. */
export const FRIENDS: [HeroId, HeroId][] = [
  ['badger', 'kangaroo'], ['kangaroo', 'goat'], ['hamster', 'beaver'], ['lion', 'elephant'], ['elephant', 'gorilla'], ['rooster', 'owl'], ['fox', 'raccoon'], ['raccoon', 'octopus'], ['croc', 'bee'], ['turtle', 'crab'], ['penguin', 'pig'], ['shark', 'croc'], ['frog', 'snake'], ['rabbit', 'bat'], ['rabbit', 'badger'], ['shark', 'badger'],
];

export const START = { bytes: 900, power: 9000, troops: 3800, perSize: 1500, shop: 110, plant: 110, perShop: 45, /* The lion has neighbours on both sides. */ extra: [0, 1800, 0] };
export const NEUTRAL = { troops: 4200, perSize: 1000 };
export const CAP = { shop: 260, wall: 1400, spirit: 100 };
/** The most soldiers one can lead. */
export const HOLDS = 130;
/** Days an army can live on what it carries, and the power for each soldier. */
export const CARRY = { days: 30, cost: 0.12 };
export const PRICES = { gift: 300, reward: 150, lure: 250, soldier: 0.13 };
export const INCOME = { bytes: 0.95, power: 7.5, eats: 0.045 };
export const TRUCE = 6;
/** What the lords played by the computer earn, easy, normal and hard. The screen says so. */
export const EARNS = [0.7, 1, 1.3];
/** And how many orders they may give more or fewer than the player. */
export const EXTRA = [-2, 0, 1];
/** Turns of peace between them and the player at the start. */
export const CALM = [6, 3, 0];

export const WAR = {
  /** Pixels in a day, and how near is a fight. */
  speed: 34, reach: 54, gate: 46,
  hit: 0.62, wall: 0.62, inside: 0.42, skill: 3.1, chance: 0.028,
  chain: [1, 1.3, 1.65, 2.1, 2.7],
  rout: 22,
};
export const PLOTS = ['fake', 'freeze', 'cheer'] as const;
export type Plot = (typeof PLOTS)[number];
