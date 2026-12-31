// The numbers of "封锁端口": the ships, their guns and torpedoes, what they can call for, and the modes.
// All of it is our own. One unit is ten metres of a ship, 36 are a kilometre on the map: as in any
// game with ships, those are drawn larger and sail faster than the distances say.
export const HZ = 30;
export const KM = 36;
/** Half of the map. */
export const EDGE = 480;
/** Places on the maps are written down for one with 600 to each side. */
export const MAP = EDGE / 600;
export const GRAVITY = 12;
/** How many times as large as life a ship is: one looks down from high above and has to tell them apart. */
export const BIG = 1.8;
export type Kind = 'dd' | 'ca' | 'bb' | 'cv';
export const KINDS: Kind[] = ['dd', 'ca', 'bb', 'cv'];
export type Ammo = 'he' | 'ap';
export type Skill = 'smoke' | 'boost' | 'radar' | 'heal' | 'guard';

export interface Gun {
  /** Where the turrets stand along the ship, how high, and which way they rest: 0 ahead, 1 astern. */
  at: [ahead: number, up: number, astern: 0 | 1][];
  barrels: number;
  /** How far each turns from its rest, and how fast, in radians. */
  arc: number; turn: number;
  range: number; speed: number; reload: number;
  /** How far shells scatter at the full range: to the sides, and short or long. */
  wide: number; deep: number;
  ap: number; he: number;
  /** What armour each sort gets through, from close by. */
  apPen: number; hePen: number;
  fire: number;
}
export interface Tubes {
  /** Along the ship, and on which side: 0 for both. */
  at: [ahead: number, side: -1 | 0 | 1][];
  each: number; range: number; speed: number; reload: number; damage: number; flood: number;
}
export interface Hull {
  hp: number; knots: number; long: number; beam: number;
  /** How high the deck is, and the boxes above it: from, to, half as wide, how high. */
  deck: number; above: [from: number, to: number, half: number, top: number][];
  /** Radius of the turning circle, and seconds from rudder amidships to hard over. */
  circle: number; helm: number;
  /** Seconds from standing still to full speed. */
  gather: number;
  belt: number;
  /** From how far it is seen. */
  seen: number;
  /** Seconds until damage control is there again, and for how long it keeps everything out. */
  control: number; safe: number;
  guns: Gun; tubes: Tubes | null;
  /** Small guns that shoot by themselves. */
  second: { range: number; reload: number; shells: number; damage: number } | null;
  skills: [Skill, number][];
  /** What it throws up at planes, by itself: how far, how much a second, and what one burst does to who flies into it. */
  flak: { range: number; hit: number; burst: number };
}
const deg = Math.PI / 180;
export const HULL: Record<Kind, Hull> = {
  dd: {
    hp: 17000, knots: 36, long: 12, beam: 1.5, deck: 0.8, above: [[-3.4, 2.6, 0.5, 2.1], [0.9, 2.4, 0.6, 3]], circle: 40, helm: 2.4, gather: 9, belt: 1, seen: 6.4 * KM, control: 45, safe: 5,
    guns: { at: [[3.5, 0.86, 0], [-3, 1.15, 1], [-4.3, 0.78, 1]], barrels: 1, arc: 145 * deg, turn: 0.7, range: 9.5 * KM, speed: 104, reload: 3.6, wide: 5, deep: 6, ap: 3000, he: 2500, apPen: 4, hePen: 1.5, fire: 0.08 },
    tubes: { at: [[-0.65, 0], [-2.3, 0]], each: 4, range: 8.5 * KM, speed: 17, reload: 60, damage: 16500, flood: 0.5 },
    second: null, skills: [['smoke', 3], ['radar', 2]], flak: { range: 4 * KM, hit: 90, burst: 500 },
  },
  ca: {
    hp: 38000, knots: 32, long: 19, beam: 2.3, deck: 1.15, above: [[-4.4, 4, 0.85, 2.4], [1.4, 3.4, 0.9, 4.4], [-2.6, 0.9, 0.55, 3.4]], circle: 47, helm: 4.5, gather: 15, belt: 5, seen: 11 * KM, control: 60, safe: 6,
    guns: { at: [[5.9, 1.22, 0], [4.35, 1.62, 0], [-5.9, 1.05, 1]], barrels: 3, arc: 145 * deg, turn: 0.28, range: 14 * KM, speed: 117, reload: 9, wide: 8, deep: 9, ap: 6000, he: 3500, apPen: 11, hePen: 3, fire: 0.1 },
    tubes: { at: [[-1.6, -1], [-1.6, 1]], each: 3, range: 6 * KM, speed: 16.5, reload: 70, damage: 14500, flood: 0.4 },
    second: null, skills: [['heal', 3], ['boost', 3]], flak: { range: 5 * KM, hit: 200, burst: 900 },
  },
  bb: {
    hp: 62000, knots: 26, long: 26, beam: 3.9, deck: 1.45, above: [[-6.1, 5, 1.35, 2.7], [1.4, 4, 1, 6.3], [-4.8, -3, 0.8, 4.4], [-1.9, 0.2, 0.8, 5]], circle: 58, helm: 7.5, gather: 25, belt: 14, seen: 15.5 * KM, control: 80, safe: 10,
    guns: { at: [[8, 1.55, 0], [5.4, 2.25, 0], [-8, 1.35, 1]], barrels: 3, arc: 142 * deg, turn: 0.13, range: 19 * KM, speed: 128, reload: 22, wide: 13, deep: 13, ap: 13500, he: 6500, apPen: 25, hePen: 9, fire: 0.24 },
    tubes: null,
    second: { range: 5 * KM, reload: 3, shells: 3, damage: 1300 }, skills: [['heal', 4], ['guard', 2]], flak: { range: 4.6 * KM, hit: 160, burst: 800 },
  },
  // No guns of its own to speak of. Its planes are its guns.
  cv: {
    hp: 46000, knots: 30, long: 27, beam: 4, deck: 2, above: [[-0.6, 4.4, 1.9, 3.4]], circle: 58, helm: 7, gather: 22, belt: 5, seen: 13 * KM, control: 60, safe: 12,
    guns: { at: [], barrels: 0, arc: 0, turn: 0, range: 0, speed: 90, reload: 1, wide: 0, deep: 0, ap: 0, he: 0, apPen: 0, hePen: 0, fire: 0 },
    tubes: null,
    second: { range: 5 * KM, reload: 3.5, shells: 3, damage: 1300 }, skills: [['guard', 4], ['smoke', 2]], flak: { range: 4.6 * KM, hit: 170, burst: 800 },
  },
};
// Written down as they are built, and then all made larger, with what scatters round them.
for (const h of Object.values(HULL)) {
  h.long *= BIG; h.beam *= BIG; h.deck *= BIG;
  h.above = h.above.map((a) => a.map((v) => v * BIG) as [number, number, number, number]);
  h.guns.at = h.guns.at.map(([a, up, astern]) => [a * BIG, up * BIG, astern]);
  h.guns.wide *= BIG; h.guns.deep *= BIG;
  if (h.tubes) h.tubes.at = h.tubes.at.map(([a, side]) => [a * BIG, side]);
}
/** A knot in units a second. */
export const KNOT = 0.3;
/** Shares of the full speed: astern, stop, a quarter, a half, three quarters, full. */
export const BELLS = [-0.3, 0, 0.25, 0.5, 0.75, 1];
export const STOP = 1, FULL = 5;

export type Plane = 'rocket' | 'torp' | 'bomb';
export const PLANES: Plane[] = ['rocket', 'torp', 'bomb'];
export interface Wing {
  speed: number; turn: number;
  /** What one plane takes. */
  hp: number;
  /** Seconds of flying straight until the aim is as good as it gets, and how far ahead of them it lands. */
  steady: number; reach: number;
  /** How far it scatters when the run begins. At the end it is a quarter of that. */
  wide: number; deep: number;
  /** What each plane carries. */
  each: number; damage: number; pen: number; fire: number;
  /** How high they fly during the run. */
  low: number;
  /** Seconds to get a lost one ready again. */
  build: number;
}
export const WING: Record<Plane, Wing> = {
  rocket: { speed: 52, turn: 1.4, hp: 1350, steady: 1.2, reach: 46, wide: 9, deep: 12, each: 4, damage: 2000, pen: 3, fire: 0.05, low: 10, build: 14 },
  torp: { speed: 45, turn: 1.2, hp: 1650, steady: 2, reach: 12, wide: 0.16, deep: 0, each: 1, damage: 5400, pen: 0, fire: 0.35, low: 3.4, build: 20 },
  bomb: { speed: 48, turn: 1.3, hp: 1500, steady: 1.8, reach: 32, wide: 8, deep: 15, each: 2, damage: 5000, pen: 8, fire: 0.2, low: 25, build: 17 },
};
/** Torpedoes from the air: they need some way before they are live. */
export const DROP = { speed: 18, range: 165, live: 24 };
/** Planes in a squadron, how many attack at a time, how many of a sort the hangar holds, and how high they cruise. */
export const SQUAD = { size: 9, flight: 3, hangar: 12, high: 15, longest: 5, pause: 2.2, back: 12 };
/** Flying faster for a while, and slower. */
export const THROTTLE = { fast: 1.35, slow: 0.7, secs: 7, fill: 16 };
/** From where planes see a ship, as a share of what ships need, and from where ships see planes. */
export const ALOFT = { spots: 0.4, seen: 9.5 * KM };
/** Fighters circle over a place and go for the first planes that come. */
export const GUARD = { radius: 62, planes: 5, every: 0.8 };

/** How far apart two ships always see each other, even through an island. */
export const CLOSE = 2 * KM;
/** After its guns have spoken, a ship is seen as far as they reach, for so many seconds. */
export let BLOOM = 14;
/** One that shoots out of smoke is seen from here. */
export const FLASH = 5 * KM;
export const TORP_SEEN = 2.6 * KM;

export const FIRE = { secs: 30, share: 0.0032, most: 3 };
export const FLOOD = { secs: 35, share: 0.0045, most: 2, slow: 0.75 };
/** How often a hit on a turret, the rudder or the engine puts it out, and for how long. */
export const BREAK = { odds: 0.14, turret: 14, rudder: 9, engine: 9 };

export const SKILL: Record<Skill, { secs: number; wait: number }> = {
  smoke: { secs: 14, wait: 95 }, boost: { secs: 45, wait: 70 }, radar: { secs: 20, wait: 85 }, heal: { secs: 20, wait: 60 }, guard: { secs: 50, wait: 35 },
};
export const SMOKE = { radius: 30, every: 1.4, secs: 55 };
export const RADAR = 9 * KM;
/** Share of all it can take that a repair gives back. */
export const HEAL: Record<Kind, number> = { dd: 0.1, ca: 0.14, bb: 0.16, cv: 0.12 };
export let FASTER = 1.15;

/** Seconds of a round, when the ring begins to close and how small it gets. */
export let ROUND = 15 * 60;
export const RING = { secs: 180, from: 690, to: 220, burn: 0.008 };

export type Mode = 'duel' | 'few';
export const DUELS = [5, 9, 12] as const;
/** What fleets are made of. Both have the same. */
export const FLEETS: Record<number, Kind[]> = {
  5: ['dd', 'ca', 'ca', 'bb', 'bb'],
  9: ['dd', 'dd', 'dd', 'ca', 'ca', 'ca', 'bb', 'bb', 'cv'],
  12: ['dd', 'dd', 'dd', 'dd', 'ca', 'ca', 'ca', 'ca', 'bb', 'bb', 'bb', 'cv'],
};
/** The few against the many. `load` is how long their guns take, as a share, `hp` how much more they can take, `back` what sinking one gives back. */
export const FEWS: { us: number; them: Kind[][]; load: number; hp: number; back: number }[] = [
  { us: 1, them: [['ca', 'dd'], ['bb', 'ca']], load: 0.27, hp: 4, back: 0.45 },
  { us: 3, them: [['ca', 'dd', 'dd'], ['bb', 'ca', 'ca'], ['bb', 'bb', 'dd']], load: 0.33, hp: 3.3, back: 0.3 },
  { us: 4, them: [['ca', 'ca', 'dd', 'dd'], ['bb', 'ca', 'dd', 'dd'], ['bb', 'bb', 'ca', 'ca'], ['cv', 'bb', 'ca', 'dd']], load: 0.25, hp: 5, back: 0.33 },
];
/** What our carrier has on top of that there: it has to run from all of them while its planes are away. */
export const AID = { hp: 1.1, planes: 1.5, damage: 1.2 };
/** Who sails beside the player there. */
export const MATES: Kind[] = ['bb', 'ca', 'dd'];

/** The computer's captains: how far off they aim, how fast they notice, how well they dodge. */
export const LEVELS = [
  { off: 0.075, react: 2.6, dodge: 0.35, bold: 0.8 },
  { off: 0.045, react: 1.5, dodge: 0.7, bold: 1 },
  { off: 0.022, react: 0.8, dodge: 1, bold: 1.1 },
];
export const TEAM = ['#1f7bff', '#ff2b2b'];

/** For a mod, before anything has begun. */
export function tune(t: { bloom?: number; time?: number; boost?: number }): void { BLOOM = t.bloom ?? BLOOM; ROUND = t.time ?? ROUND; FASTER = t.boost ?? FASTER; }
