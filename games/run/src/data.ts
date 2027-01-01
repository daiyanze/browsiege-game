// Every number of the side-scrolling shooter. Lengths are in the world's own pixels: a view is
// about 900 of them high on a computer. x goes right, y goes down, seconds are seconds.
export const HZ = 60;

export const HEROES = ['badger', 'kangaroo', 'gorilla', 'fox'] as const;
export type HeroId = (typeof HEROES)[number];

/** Everybody runs and shoots alike. They differ in their blow and in one thing each. */
export const HERO: Record<HeroId, { jump: number; blast: number; blow: { reach: number; dmg: number; all: boolean; cd: number } }> = {
  badger: { jump: 1, blast: 1, blow: { reach: 105, dmg: 45, all: true, cd: 0.42 } },
  kangaroo: { jump: 1.14, blast: 1, blow: { reach: 88, dmg: 38, all: false, cd: 0.26 } },
  gorilla: { jump: 0.98, blast: 1.35, blow: { reach: 100, dmg: 70, all: true, cd: 0.6 } },
  fox: { jump: 1.04, blast: 1, blow: { reach: 170, dmg: 38, all: false, cd: 0.4 } },
};

export const MOVE = {
  run: 330, crawl: 110, ground: 3200, air: 2300, jump: 960, gravity: 2650, fall: 1150,
  /** Ticks a jump still counts after walking off an edge, and a press before landing. */
  late: 6, early: 8,
};
export const BODY = { w: 56, h: 92, low: 54 };
/** Where the gun is held above the feet, standing and crouching, and how far out it ends. */
export const HOLD = { up: 46, low: 27, out: 62 };

export const LEVELS = {
  easy: { hearts: 5, aims: 2, shot: 0.85, wait: 1.35 },
  normal: { hearts: 3, aims: 3, shot: 1, wait: 1 },
};
export type Level = keyof typeof LEVELS;
export let LIVES = 3;
/** For a mod, before anything has begun. */
export const tune = (t: { lives?: number }): void => { LIVES = t.lives ?? LIVES; };
export const BOMBS = { start: 10, most: 30, more: 5, flying: 2, dmg: 65, blast: 125, vx: 520, vy: -620, g: 1700 };
export const SAFE = { hurt: 1.5, back: 3 };

export const GUNS = {
  pistol: { cd: 0.19, dmg: 10, speed: 1050, ammo: 0 },
  rapid: { cd: 0.07, dmg: 8, speed: 1250, ammo: 200 },
  spread: { cd: 0.5, dmg: 13, speed: 1150, ammo: 30, pellets: 7, range: 0.3 },
  beam: { cd: 0.5, dmg: 46, speed: 0, ammo: 30, length: 1000, wide: 17 },
  rocket: { cd: 0.62, dmg: 55, speed: 420, ammo: 25, blast: 105, more: 1500, top: 1150 },
};
export type GunId = keyof typeof GUNS;

/** The mouse one can drive. */
export const CAR = {
  hp: 3, w: 250, h: 118, run: 390, jump: 820, step: 76, cd: 0.095, dmg: 11, speed: 1300,
  /** Damage of running somebody over, and how often. */
  ram: 60, ramEvery: 0.5,
};

export type FoeId = 'popup' | 'wall' | 'timer' | 'bell' | 'scrap';
export const FOES: Record<FoeId, { hp: number; w: number; h: number; speed: number; score: number }> = {
  popup: { hp: 20, w: 84, h: 100, speed: 105, score: 100 },
  wall: { hp: 60, w: 84, h: 100, speed: 60, score: 200 },
  timer: { hp: 16, w: 76, h: 86, speed: 270, score: 150 },
  bell: { hp: 26, w: 84, h: 76, speed: 190, score: 150 },
  scrap: { hp: 8, w: 56, h: 52, speed: 170, score: 50 },
};
export const SLAP = { near: 74, wait: 0.42 };
export const TIMER = { near: 105, wait: 0.75, blast: 120 };

export const BOSS = {
  hp: 2300, w: 560, h: 420,
  /** Share of the damage its case lets through, and what the open mouth takes instead. */
  shell: 0.55, mouth: 2.1, bomb: 3,
  jam: 4.2,
};
export const SCORE = { saved: 1000, broken: 20, boss: 5000 };
