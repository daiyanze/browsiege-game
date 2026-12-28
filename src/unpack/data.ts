// All numbers of "拆包". Lengths are cells of the map, times are seconds.

export const HZ = 60;
export const DT = 1 / HZ;

export type Side = 'raid' | 'guard';
/** What a shot sounds like. `tone` of the gun raises or lowers it. */
export type Noise = 'swing' | 'small' | 'heavy' | 'shells' | 'fast' | 'rifle' | 'snipe' | 'beam' | 'throw';
/** Shelves of the shop, in the order of their number keys. */
export type Shelf = 'pistols' | 'shotguns' | 'smgs' | 'rifles' | 'snipers' | 'machine' | 'gear';

export interface Gun {
  /** Number key and place on the belt: 1 main weapon, 2 pistol, 3 hammer, 4 things to throw. */
  slot: 1 | 2 | 3 | 4;
  shelf: Shelf | null;
  price: number;
  /** Only this side can buy it. Anybody can pick it up. */
  only?: Side;
  /** Damage to the body. For shotguns, of one pellet. */
  dmg: number;
  /** What a hit to the head multiplies it by. */
  head: number;
  /** Share of the armour's help that this gun takes away. */
  bite: number;
  cd: number;
  mag: number;
  /** Rounds carried besides those in the weapon. */
  spare: number;
  reload: number;
  /** Keeps firing while the button is held. */
  auto?: boolean;
  /** Aiming error in radians: standing, what running adds, and what each shot adds. */
  spread: number; run: number; heat: number;
  /** How far each shot lifts the aim, in radians. */
  kick: number;
  /** Beyond this distance the damage falls off, to half at twice the distance. */
  far: number;
  pellets?: number;
  /** Holds its fire until the bar is full, for so many seconds. */
  charge?: number;
  /** Goes through covers and people, not through walls. */
  pierce?: boolean;
  /** Slows whom it hits. */
  lags?: boolean;
  /** Field of view in degrees while the right button is held. */
  zoom?: number;
  /** Error that is added as long as nobody looks through the scope. */
  blind?: number;
  /** What a click with the right button switches: a silencer, or three shots at a time. */
  alt?: 'quiet' | 'burst';
  /** Always quiet. */
  quiet?: boolean;
  /** How many of it one can carry, for things to throw. */
  most?: number;
  /** Pace while carrying it. */
  pace: number;
  /** Colour of the line that a shot leaves. */
  color: string;
  noise: Noise; tone: number;
}

const small = { slot: 2, shelf: 'pistols', head: 3.6, far: 13, pace: 1.04, noise: 'small', run: 0.03 } as const;
const shells = { slot: 1, shelf: 'shotguns', head: 1.5, bite: 0, far: 5, run: 0.015, heat: 0, noise: 'shells', color: '#ffc48a' } as const;
const fast = { slot: 1, shelf: 'smgs', head: 3.4, far: 11, auto: true, run: 0.022, noise: 'fast' } as const;
const rifle = { slot: 1, shelf: 'rifles', far: 18, auto: true, run: 0.045, noise: 'rifle' } as const;
const snipe = { slot: 1, shelf: 'snipers', far: 60, zoom: 20, blind: 0.035, run: 0.09, noise: 'snipe' } as const;
const toss = { slot: 4, shelf: 'gear', head: 1, bite: 0, cd: 0.7, mag: 0, spare: 0, reload: 0, spread: 0, run: 0, heat: 0, kick: 0, far: 9, pace: 1.04, noise: 'throw', color: '#fff' } as const;

/**
 * The shelves follow those of Counter-Strike 1.5, one weapon of ours for each of its 22 guns, with
 * its price, magazine and side. The comment behind each names the part it plays.
 */
const ALL = {
  hammer: { slot: 3, shelf: null, price: 0, dmg: 55, head: 1, bite: 0, cd: 0.6, mag: 0, spare: 0, reload: 0, auto: true, spread: 0, run: 0, heat: 0, kick: 0, far: 9, pace: 1.08, noise: 'swing', tone: 1, color: '#fff' }, // knife

  popGun: { ...small, price: 400, only: 'raid', dmg: 21, bite: 0.1, cd: 0.15, mag: 20, spare: 100, reload: 1.7, spread: 0.009, heat: 0.011, kick: 0.009, alt: 'burst', tone: 1.15, color: '#ff9ad0' }, // Glock
  pistol: { ...small, price: 500, only: 'guard', dmg: 25, bite: 0.1, cd: 0.17, mag: 12, spare: 72, reload: 1.8, spread: 0.007, heat: 0.012, kick: 0.012, alt: 'quiet', tone: 1, color: '#3df5ff' }, // USP
  tabGun: { ...small, price: 600, dmg: 27, bite: 0.25, cd: 0.16, mag: 13, spare: 52, reload: 1.9, spread: 0.007, heat: 0.013, kick: 0.013, tone: 0.92, color: '#b9d1ff' }, // P228
  capsLock: { ...small, price: 650, dmg: 46, bite: 0.55, cd: 0.25, mag: 7, spare: 35, reload: 1.8, spread: 0.008, heat: 0.034, kick: 0.045, run: 0.05, far: 16, noise: 'heavy', tone: 1, color: '#d9ffb0' }, // Desert Eagle
  cookieGun: { ...small, price: 750, only: 'guard', dmg: 20, bite: 0.8, cd: 0.14, mag: 20, spare: 100, reload: 1.9, spread: 0.006, heat: 0.009, kick: 0.007, tone: 1.25, color: '#ffd9a0' }, // Five-seveN
  copyPaste: { ...small, price: 800, only: 'raid', dmg: 27, bite: 0.1, cd: 0.12, mag: 30, spare: 120, reload: 3.1, spread: 0.013, heat: 0.011, kick: 0.01, tone: 1.05, color: '#8fb0ff' }, // Dual Elites

  spread: { ...shells, price: 1700, dmg: 21, cd: 0.9, mag: 8, spare: 32, reload: 2.6, spread: 0.06, kick: 0.05, pellets: 6, pace: 0.98, tone: 1 }, // M3
  massMail: { ...shells, price: 3000, dmg: 17, cd: 0.3, mag: 7, spare: 32, reload: 2.9, auto: true, spread: 0.07, kick: 0.03, pellets: 6, pace: 0.97, tone: 1.2 }, // XM1014

  noTrace: { ...fast, price: 1250, only: 'guard', dmg: 17, bite: 0.1, cd: 0.07, mag: 30, spare: 120, reload: 1.7, spread: 0.012, heat: 0.0045, kick: 0.005, quiet: true, pace: 1.03, tone: 1.3, color: '#7d86a8' }, // TMP
  spamGun: { ...fast, price: 1400, only: 'raid', dmg: 22, bite: 0, cd: 0.075, mag: 30, spare: 100, reload: 2.3, spread: 0.018, heat: 0.0065, kick: 0.007, pace: 1.03, tone: 0.95, color: '#ffb3a8' }, // MAC-10
  refresher: { ...fast, price: 1500, dmg: 21, bite: 0.1, cd: 0.08, mag: 30, spare: 120, reload: 2, spread: 0.009, heat: 0.005, kick: 0.006, pace: 1.02, tone: 1.1, color: '#8dffb0' }, // MP5
  loader: { ...fast, price: 1700, dmg: 25, bite: 0.1, cd: 0.1, mag: 25, spare: 100, reload: 2.5, spread: 0.01, heat: 0.0055, kick: 0.007, pace: 1.02, tone: 0.82, color: '#7fc0ff' }, // UMP45
  endless: { ...fast, price: 2350, dmg: 19, bite: 0.45, cd: 0.066, mag: 50, spare: 100, reload: 2.6, spread: 0.011, heat: 0.0045, kick: 0.005, pace: 1, tone: 1.18, color: '#ffd37a' }, // P90

  lagGun: { ...rifle, price: 2500, only: 'raid', dmg: 29, head: 4, bite: 0.6, cd: 0.105, mag: 30, spare: 90, reload: 2.1, spread: 0.005, heat: 0.0072, kick: 0.012, lags: true, pace: 0.96, tone: 0.9, color: '#c4b8ff' }, // AK-47
  patcher: { ...rifle, price: 3100, only: 'guard', dmg: 26, head: 3.9, bite: 0.45, cd: 0.092, mag: 30, spare: 90, reload: 2.4, spread: 0.0045, heat: 0.0055, kick: 0.009, alt: 'quiet', pace: 0.97, tone: 1.1, color: '#ffe0b8' }, // M4A1
  magnifier: { ...rifle, price: 3500, only: 'raid', dmg: 27, head: 3.9, bite: 0.55, cd: 0.092, mag: 30, spare: 90, reload: 2.4, spread: 0.0045, heat: 0.0056, kick: 0.009, zoom: 38, pace: 0.96, tone: 1, color: '#ffb47a' }, // SG 552
  searchBox: { ...rifle, price: 3500, only: 'guard', dmg: 26, head: 3.9, bite: 0.55, cd: 0.09, mag: 30, spare: 90, reload: 2.6, spread: 0.0042, heat: 0.0052, kick: 0.009, zoom: 38, pace: 0.97, tone: 1.05, color: '#a8c8ff' }, // AUG

  cursor: { ...snipe, price: 2750, dmg: 72, head: 4, bite: 0.5, cd: 1.15, mag: 10, spare: 60, reload: 1.8, spread: 0.001, run: 0.05, heat: 0, kick: 0.03, pace: 1.05, tone: 1.35, color: '#3df5ff' }, // Scout
  loadBeam: { ...snipe, price: 4750, dmg: 115, head: 2, bite: 0.7, cd: 1.3, mag: 10, spare: 30, reload: 2.9, spread: 0.001, heat: 0, kick: 0.07, charge: 0.4, pierce: true, pace: 0.9, noise: 'beam', tone: 1, color: '#5dff8f' }, // AWP
  crawler: { ...snipe, price: 5000, only: 'raid', dmg: 56, head: 3, bite: 0.65, cd: 0.27, mag: 20, spare: 60, reload: 3, auto: true, spread: 0.0025, heat: 0.016, kick: 0.018, pace: 0.86, tone: 0.95, color: '#c4b8ff' }, // G3SG1
  firewall: { ...snipe, price: 4200, only: 'guard', dmg: 50, head: 3, bite: 0.5, cd: 0.27, mag: 30, spare: 60, reload: 3, auto: true, spread: 0.0025, heat: 0.015, kick: 0.017, pace: 0.86, tone: 1.1, color: '#ff9a7a' }, // SG 550

  flooder: { ...rifle, shelf: 'machine', price: 5750, dmg: 25, head: 3.6, bite: 0.5, cd: 0.095, mag: 100, spare: 200, reload: 4.2, spread: 0.011, run: 0.055, heat: 0.0035, kick: 0.006, pace: 0.88, tone: 0.8, color: '#8ff0ff' }, // M249

  errorNade: { ...toss, price: 300, dmg: 98, most: 1, tone: 1 }, // HE grenade
  whitePage: { ...toss, price: 200, dmg: 0, most: 2, tone: 1.2 }, // flashbang
  mosaic: { ...toss, price: 300, dmg: 0, most: 1, tone: 0.8 }, // smoke grenade
  pinMine: { ...toss, price: 300, dmg: 105, most: 2, tone: 1.4 }, // ours, from the popup tide
} satisfies Record<string, Gun>;

export type GunId = keyof typeof ALL;
export const GUNS: Record<GunId, Gun> = ALL;
export type TossId = 'errorNade' | 'whitePage' | 'mosaic' | 'pinMine';
export const TOSSES: TossId[] = ['errorNade', 'whitePage', 'mosaic', 'pinMine'];
export const isToss = (g: string): g is TossId => (TOSSES as string[]).includes(g);
export const MAINS = (Object.keys(ALL) as GunId[]).filter((g) => GUNS[g].slot === 1);
export const PISTOLS = (Object.keys(ALL) as GunId[]).filter((g) => GUNS[g].slot === 2);
/** The pistol everybody of a side has for nothing. */
export const FIRST: Record<Side, GunId> = { raid: 'popGun', guard: 'pistol' };

export const HAMMER = { reach: 1.5, arc: 0.7, push: 5 };
export const PIN = { arm: 0.9, near: 0.75, blast: 2.3, throw: 2.4 };
/** Things that fly: pace of a full throw and of a short one, how it falls and bounces, seconds until it goes off. */
export const FLY = { full: 13.5, short: 6, gravity: 12, bounce: 0.42, rub: 0.6, fuse: 1.6 };
export const BLAST = { r: 3.6 };
/** The white page: how far it blinds, and for how long at most, looking at it and looking away. */
export const WHITE = { r: 15, secs: 4.2, away: 1 };
export const SMOKE = { r: 2.3, secs: 16, grow: 0.7 };
/** Three shots at a time: seconds between them and after them. */
export const BURST = { shots: 3, cd: 0.065, rest: 0.42 };
/** With the silencer on. */
export const QUIET = { dmg: 0.92, spread: 0.85, heard: 5 };
/** What a hit of the lag gun leaves of somebody's pace, and for how long. In the popup tide it is half. */
export const LAG = { pace: 0.7, secs: 0.4 };
/** Armour takes this share of the damage. Without the helmet it does nothing for the head. */
export const ARMOR = { price: 650, takes: 0.32 };
export const HELMET = { price: 1000, only: 350 };
/** The tool halves the time it takes to unplug the bomb. Only for those who guard. */
export const TOOL = { price: 200 };
/** Night mode: the white page lasts half as long, and smoke is thin while it is on. */
export const NIGHT = { price: 1250, white: 0.5 };

export type Gear = 'armor' | 'helmet' | 'tool' | 'night';
export type Buy = GunId | Gear;
export const PRICES: Record<Buy, number> = { ...(Object.fromEntries(Object.entries(GUNS).map(([k, g]) => [k, g.price])) as Record<GunId, number>), armor: ARMOR.price, helmet: HELMET.price, tool: TOOL.price, night: NIGHT.price };
/** What stands on each shelf, by number key. */
export const SHELVES: [Shelf, Buy[]][] = (['pistols', 'shotguns', 'smgs', 'rifles', 'snipers', 'machine', 'gear'] as Shelf[]).map((s) => [s, [...(s === 'gear' ? (['armor', 'helmet'] as Buy[]) : []), ...(Object.keys(ALL) as GunId[]).filter((g) => GUNS[g].shelf === s), ...(s === 'gear' ? (['tool', 'night'] as Buy[]) : [])]]);
export const forSide = (what: Buy, side: Side): boolean => (what === 'tool' ? side === 'guard' : !(what in GUNS) || !GUNS[what as GunId].only || GUNS[what as GunId].only === side);

export const BODY = {
  hp: 100, r: 0.3, speed: 3.5, walk: 0.5, duck: 0.45,
  /** Eyes, top of the head, and where the head begins; the same three when ducked. */
  eye: 1.05, top: 1.25, neck: 0.78, eyeLow: 0.68, topLow: 0.86, neckLow: 0.5,
  /** How wide a body and a head are for a shot, from the middle. */
  wide: 0.34, headWide: 0.3,
  jump: 4.4, gravity: 13,
};

export const RULES = {
  buy: 10, round: 105, after: 4.5, late: 15,
  bomb: 40, plant: 3, unplug: 8, unplugTool: 4,
  blast: 9, blastDmg: 220,
};
/** Rounds to win, and after how many the sides swap. */
export const LENGTHS = { short: { win: 4, swap: 3 }, long: { win: 7, swap: 6 } };
export type Length = keyof typeof LENGTHS;
/** People in each team that can be chosen. */
export const SIZES = [5, 10, 16];

export const MONEY = { start: 800, most: 16000, kill: 300, win: 3000, planted: 500, lose: 1400, loseMore: 500, loseMost: 2900 };

/** How good the computer's players are: seconds until they shoot, error of their aim, how fast they turn, and how wide they look. */
export interface Skill { react: number; err: number; turn: number; view: number }
export const SKILLS = {
  easy: { react: 0.75, err: 0.085, turn: 4, view: 0.9 },
  normal: { react: 0.48, err: 0.05, turn: 6, view: 1 },
  hard: { react: 0.28, err: 0.026, turn: 9, view: 1.1 },
} satisfies Record<string, Skill>;
export type Level = keyof typeof SKILLS;
