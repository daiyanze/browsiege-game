// All numbers of the game. One unit is about as wide as a figure; `y` runs along the road, `x` across it.
import type { HeroId } from '../../../shared/content/cast';

export const HZ = 60;
export type Level = 'easy' | 'normal' | 'hard';
export const LEVELS: Level[] = ['easy', 'normal', 'hard'];
/** Shares of what foes hold out and of what they do to the team. */
export const HARD: Record<Level, { hp: number; hurt: number; crowd: number }> = {
  easy: { hp: 0.75, hurt: 0.7, crowd: 0.8 }, normal: { hp: 1.1, hurt: 1.08, crowd: 1 }, hard: { hp: 1.24, hurt: 1.22, crowd: 1.05 },
};

/** Half the width of the road, and the middle of each lane. */
export const HALF = 6;
export const LANES = [-4, 0, 4] as const;
export let WALK = 3.3;
/** How fast the team moves to the side. */
export let SIDE = 9.5;
/** How far ahead things wake up, and how far shots go. */
export const AHEAD = 36;
export const RANGE = 25;
export let HEALTH = 100;
/** Health the rest go on with after somebody has fallen. */
export let AGAIN = 65;
export const TEAM = 8;

export type GunId = 'pistol' | 'spread' | 'dart' | 'loadBeam' | 'rocket' | 'lagGun' | 'webCrawler' | 'scrollSaw' | 'pinMine' | 'wifiRouter' | 'massMail' | 'endless' | 'magnifier' | 'firewall' | 'flooder' | 'copyPaste' | 'capsLock';
/**
 * What makes the shots of a gun its own. back: out and home again. beam: a line that is there at once. home: runs after foes. roll: rolls
 * from one edge of the road to the other. pin: lies in wait. ring: gets wider. split: opens into three. weave: winds its way. copy: hits
 * may bring another one. grow: every third is a big one.
 */
export type Way = 'back' | 'beam' | 'home' | 'roll' | 'pin' | 'ring' | 'split' | 'weave' | 'copy' | 'grow';
export interface Gun {
  dmg: number; /** Shots a second. */ rate: number; n: number; /** How far apart those of one shot fly, as a share of the way. */ fan: number;
  /** So many foes it goes through. */ pierce: number; blast: number; speed: number; range: number;
  /** Half its width. */ r: number;
  way?: Way; /** Seconds a foe is slow after it. */ slow?: number; /** Units a foe is thrown back. */ push?: number; /** Damage a second for as long as a foe burns. */ burn?: number;
}
const gun = (dmg: number, rate: number, speed: number, range: number, more: Partial<Gun> = {}): Gun => ({ dmg, rate, speed, range, n: 1, fan: 0, pierce: 0, blast: 0, r: 0.12, ...more });
export const GUNS: Record<GunId, Gun> = {
  pistol: gun(1.5, 6, 30, RANGE),
  spread: gun(1.12, 3, 28, 17, { n: 5, fan: 0.07 }),
  dart: gun(1.8, 2.6, 24, 17, { pierce: 99, r: 0.3, way: 'back' }),
  loadBeam: gun(0.66, 10, 0, 21, { pierce: 99, r: 0.3, way: 'beam' }),
  rocket: gun(3.75, 1.9, 20, RANGE, { blast: 1.8, r: 0.2 }),
  lagGun: gun(1.55, 7.5, 22, RANGE, { slow: 1.6, r: 0.2 }),
  webCrawler: gun(2.7, 2.6, 13, 34, { pierce: 3, r: 0.25, way: 'home' }),
  scrollSaw: gun(4.7, 1.7, 13, 24, { pierce: 99, r: 0.6, way: 'roll' }),
  pinMine: gun(9, 1.7, 17, 8, { blast: 2.1, r: 0.3, way: 'pin' }),
  wifiRouter: gun(1.95, 2.3, 13, 16, { pierce: 99, r: 0.5, push: 0.7, way: 'ring' }),
  massMail: gun(2.1, 2.5, 20, RANGE, { r: 0.25, way: 'split' }),
  endless: gun(0.77, 14, 26, RANGE, { way: 'weave' }),
  magnifier: gun(5.2, 1.25, 60, 32, { pierce: 5, r: 0.2 }),
  firewall: gun(1.95, 4.6, 19, 18, { burn: 1.7, pierce: 1, r: 0.25 }),
  flooder: gun(0.7, 20, 24, 14, { fan: 0.05, push: 0.12, r: 0.15 }),
  copyPaste: gun(0.88, 5, 27, RANGE, { n: 2, way: 'copy' }),
  capsLock: gun(1.85, 3.3, 25, RANGE, { r: 0.25, way: 'grow' }),
};
export const ARMS = Object.keys(GUNS) as GunId[];
/** What a level of a gun adds to its damage, how high they go, and what each does when two or three are carried. */
export const GUN_UP = 0.28, GUN_TOP = 8, SHARE = [1, 1, 0.68, 0.55];
/** Guns one can carry. The oldest makes room for a new one. */
export const SLOTS = 2;
/** What the gun of a friend does, as a share of the player's. */
export let MATE = 0.24;
export const PIN = { secs: 7, near: 0.7 };
export let BURN = 2.5;
export let COPY = 0.4;
export let BIG = 2.5;

/** The figures of this game. The first four can be played, all of them can join. */
export const HEROES = ['croc', 'fox', 'duck', 'penguin', 'rabbit', 'lion', 'panda', 'owl'] as const satisfies readonly HeroId[];
export type Hero = (typeof HEROES)[number];
export const PLAYED = HEROES.slice(0, 4);
/** Seconds between two uses of a gift, for those that have one that goes off. */
export const GIFT: Partial<Record<Hero, number>> = { croc: 1.3, fox: 2.6, duck: 8.5, penguin: 5.5 };
export const BITE = { dmg: 14, near: 2.4 };
export const HOOK = { dmg: 11 };
export const DUCK = { dmg: 7, r: 2.6 };
export const ICE = { secs: 1.5, far: 11 };
/** Gifts that are always on, as shares. */
export const QUICK = 0.12, STRONG = 0.12, TOUGH = 0.16, SHARP = 0.12;
/** Every animal has a gun of its own. The player starts with that of the chosen one. */
export const OWN: Record<Hero, GunId> = { croc: 'spread', fox: 'dart', duck: 'massMail', penguin: 'lagGun', rabbit: 'endless', lion: 'capsLock', panda: 'copyPaste', owl: 'magnifier' };
/**
 * Levels of the animals. The player's rises with what is shot, that of a friend when the same one is freed again. Each level adds `dmg` to
 * the gun and the gift, `gift` to how often it comes and `rule` to what is always on. From `more` on the gun shoots one more, from `twice` on the gift goes off twice.
 */
export const LEVEL = { top: 6, dmg: 0.22, lead: 0.1, gift: 0.12, rule: 0.3, more: 3, twice: 5, first: 45, step: 32 };
export const need = (lv: number): number => LEVEL.first + LEVEL.step * lv;

export type FoeKind = 'popup' | 'crumb' | 'cookie' | 'timer' | 'note' | 'unread';
export interface Foe { /** What it is worth to the level of the player. */ xp: number; hp: number; speed: number; r: number; hurt: number; coin: number; odds: number }
/** `odds` is how often one drops coins, `coin` how many. */
export const FOES: Record<FoeKind, Foe> = {
  popup: { xp: 1, hp: 1.7, speed: 1.7, r: 0.46, hurt: 8, coin: 5, odds: 0.055 },
  crumb: { xp: 1, hp: 1.4, speed: 2.4, r: 0.34, hurt: 5, coin: 4, odds: 0.04 },
  cookie: { xp: 3, hp: 9, speed: 1.2, r: 0.85, hurt: 14, coin: 9, odds: 0.2 },
  timer: { xp: 2, hp: 5, speed: 2.1, r: 0.55, hurt: 18, coin: 8, odds: 0.3 },
  note: { xp: 2, hp: 2.4, speed: 3.4, r: 0.6, hurt: 8, coin: 6, odds: 0.18 },
  unread: { xp: 12, hp: 60, speed: 0.95, r: 1.25, hurt: 34, coin: 30, odds: 1 },
};
/** A timer goes off this wide, also among its own. */
export const BANG = { r: 2.2, dmg: 10 };
/** How much more foes hold out in each of the five parts of the way. */
export const GROW = [1.35, 2.9, 5.7, 10, 15.5];

export const PART = 82;
export const PARTS = 5;
export const CARD = { w: 3.3, hp: [11, 24, 46, 78, 120], step: 0.3 };
export const WALL = { w: 3.6, hp: [32, 80, 170, 310, 520], hurt: 30 };
export const GATE = { w: 3, swing: 3.6, pace: 0.75 };
export const BAR = { hurt: 24, deep: 1.1 };
export const FILM = { w: 2.6, hurt: 22, pace: 1.1 };

export type UpId = 'damage' | 'haste' | 'crit' | 'multi' | 'range' | 'shareBtn' | 'fanCount' | 'dockStation' | 'forceQuit'
  | 'maxHp' | 'regen' | 'recycleBin' | 'backupDisk' | 'hotKey' | 'saleCode' | 'deskLink' | 'forYou'
  | 'speed' | 'twoFactor' | 'highPing' | 'passLock' | 'sandBox' | 'dodge' | 'magnet' | 'muteKey' | 'cashBack';
export type UpClass = 'fire' | 'team' | 'dodge';
const up = (of: UpClass, by: number, top: number) => ({ of, by, top });
/** The items: what one adds each time, and how many one can have. They have the names and pictures of those in the popup tide. */
export const UPS: Record<UpId, { of: UpClass; by: number; top: number }> = {
  damage: up('fire', 0.18, 4), haste: up('fire', 0.15, 4), crit: up('fire', 0.12, 3), multi: up('fire', 1, 2), range: up('fire', 0.15, 2), shareBtn: up('fire', 0.2, 2), fanCount: up('fire', 0.01, 1), dockStation: up('fire', 1, 1), forceQuit: up('fire', 0.15, 1),
  maxHp: up('team', 20, 4), regen: up('team', 0.8, 3), recycleBin: up('team', 0.05, 3), backupDisk: up('team', 0.6, 1), hotKey: up('team', 0.35, 3), saleCode: up('team', 0.2, 2), deskLink: up('team', 0.25, 2), forYou: up('team', 0.35, 2),
  speed: up('dodge', 0.18, 2), twoFactor: up('dodge', 12, 2), highPing: up('dodge', 0.1, 3), passLock: up('dodge', 0.1, 3), sandBox: up('dodge', 0.25, 2), dodge: up('dodge', 0.1, 3), magnet: up('dodge', 1, 1), muteKey: up('dodge', 3.2, 1), cashBack: up('dodge', 0.25, 2),
};
export const CLASSES: UpClass[] = ['fire', 'team', 'dodge'];
/** How much more a critical hit does. */
export let CRIT = 2.2;

/** What lies on the road, and falls from foes now and then. One has to walk over it. */
export type FindId = 'patch' | 'coffee' | 'copy' | 'ghost' | 'freeze' | 'clear' | 'update';
export const FINDS: Record<FindId, { /** How often it is this one. */ of: number; by: number }> = {
  patch: { of: 5, by: 25 }, coffee: { of: 4, by: 7 }, copy: { of: 4, by: 7 }, ghost: { of: 2, by: 4 }, freeze: { of: 3, by: 3 }, clear: { of: 2, by: 30 }, update: { of: 2, by: 1 },
};
export const FIND = { odds: 0.012, r: 1, rate: 0.5 };

export const BOSS = {
  hp: 10500, off: 15, w: 6.4, slot: 1.9, glide: 0.8, best: 2.2,
  /** Seconds a lane blinks before it is struck, and between two tricks. */
  warn: 1.25, gap: [2.1, 1.5], strike: 30, ball: 13, touch: 40,
};

/** For a mod, before anything has begun. */
export function tune(t: { walk?: number; side?: number; health?: number; again?: number; mate?: number; burn?: number; copy?: number; big?: number; crit?: number }): void { WALK = t.walk ?? WALK; SIDE = t.side ?? SIDE; HEALTH = t.health ?? HEALTH; AGAIN = t.again ?? AGAIN; MATE = t.mate ?? MATE; BURN = t.burn ?? BURN; COPY = t.copy ?? COPY; BIG = t.big ?? BIG; CRIT = t.crit ?? CRIT; }
