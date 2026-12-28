// All numbers of the "弹窗潮" (popup tide) mode in one place, so balancing never means
// touching the simulation. A run reads them through `Rules` (rules.ts), which is where a mod's
// changes go in. Damage is per hit, times are seconds, distances are CSS px.

export type FoeKind = 'popup' | 'banner' | 'note' | 'timer' | 'cookie' | 'crumb' | 'video' | 'captcha' | 'wheel' | 'boss' | LateFoe | SpecialFoe;
/** Those that come in after wave 10. They have a capital letter for the same reason as new items, see below. */
export type LateFoe = 'autoUpdate' | 'pageLoad' | 'helpChat' | 'chatLine' | 'payWall' | 'privateTab';
/** One of a kind: each has a wave of its own. The three apps belong to the boss of wave 20. */
export type SpecialFoe =
  | 'tourGuide' | 'fakeClose' | 'unreadDot' | 'grabCart' | 'liveRoom' | 'slideLock' | 'blueScreen'
  | 'hungWindow' | 'textTrain' | 'stuckBar' | 'miniPlayer' | 'stopLight' | 'tabHoard' | 'flyText'
  | 'nightMode' | 'copyPaste' | 'offLine' | 'memLeak' | 'fakeScan' | 'endlessFeed' | 'spamStorm'
  | 'setupWizard' | 'popKing' | 'appShot' | 'appFast' | 'appWall';
export type WeaponId = 'hammer' | 'pistol' | 'shield' | 'rocket' | 'spread' | 'dart' | 'loadBeam' | 'pinMine' | 'webCrawler' | 'wifiRouter' | 'scrollSaw' | 'lagGun';
/** New ones need a capital letter: mods can't have one in their ids, so the two never clash. */
export type BoostId =
  | 'damage' | 'haste' | 'crit' | 'range' | 'boldLine' | 'hotKey' | 'multi' | 'autoClick' | 'redDot' | 'forceQuit' | 'adminMode'
  | 'maxHp' | 'armor' | 'dodge' | 'calm' | 'passLock' | 'twoFactor' | 'sandBox' | 'fireWall' | 'backupDisk'
  | 'regen' | 'recycleBin' | 'autoFill' | 'softReload' | 'hardReset'
  | 'speed' | 'deskLink' | 'turboMode' | 'backKey' | 'preLoad'
  | 'magnet' | 'saleCode' | 'cashBack' | 'thirdParty' | 'forYou' | 'popupSub'
  | 'zoomIn' | 'doubleClick' | 'shareBtn' | 'fanCount' | 'lowBattery' | 'dockStation' | 'bookMark' | 'muteKey' | 'highPing' | 'cloudSync' | 'mousePad' | 'piggyBank';

export interface FoeSpec {
  hp: number;
  speed: number;
  /** Damage when it touches the player. */
  touch: number;
  /** Half width and half depth of its footprint. */
  rx: number;
  ry: number;
  /** Tall foes can also be hit this far above their footprint. */
  up: number;
  bytes: number;
  /** Passes over blocks. */
  flies: boolean;
  /** Too heavy to be pushed around. */
  heavy: boolean;
}

export const SPECIALS: Record<SpecialFoe, FoeSpec> = {
  tourGuide: { hp: 100, speed: 150, touch: 0, rx: 42, ry: 14, up: 40, bytes: 10, flies: true, heavy: true },
  fakeClose: { hp: 95, speed: 72, touch: 9, rx: 38, ry: 14, up: 38, bytes: 8, flies: true, heavy: true },
  unreadDot: { hp: 90, speed: 58, touch: 9, rx: 40, ry: 14, up: 36, bytes: 8, flies: true, heavy: true },
  grabCart: { hp: 110, speed: 135, touch: 6, rx: 46, ry: 14, up: 36, bytes: 6, flies: true, heavy: true },
  liveRoom: { hp: 210, speed: 60, touch: 10, rx: 36, ry: 14, up: 55, bytes: 12, flies: true, heavy: true },
  slideLock: { hp: 210, speed: 62, touch: 10, rx: 50, ry: 14, up: 36, bytes: 12, flies: true, heavy: true },
  blueScreen: { hp: 220, speed: 52, touch: 10, rx: 48, ry: 14, up: 42, bytes: 12, flies: true, heavy: true },
  hungWindow: { hp: 230, speed: 128, touch: 12, rx: 46, ry: 16, up: 42, bytes: 12, flies: true, heavy: true },
  textTrain: { hp: 240, speed: 330, touch: 15, rx: 18, ry: 14, up: 16, bytes: 14, flies: true, heavy: true },
  stuckBar: { hp: 230, speed: 70, touch: 12, rx: 50, ry: 14, up: 38, bytes: 14, flies: true, heavy: true },
  miniPlayer: { hp: 240, speed: 0, touch: 10, rx: 46, ry: 14, up: 40, bytes: 14, flies: true, heavy: true },
  stopLight: { hp: 240, speed: 46, touch: 10, rx: 28, ry: 14, up: 66, bytes: 14, flies: true, heavy: true },
  tabHoard: { hp: 280, speed: 56, touch: 12, rx: 58, ry: 14, up: 40, bytes: 10, flies: true, heavy: true },
  flyText: { hp: 260, speed: 56, touch: 10, rx: 54, ry: 14, up: 46, bytes: 15, flies: true, heavy: true },
  nightMode: { hp: 240, speed: 66, touch: 10, rx: 42, ry: 14, up: 46, bytes: 15, flies: true, heavy: true },
  copyPaste: { hp: 250, speed: 64, touch: 10, rx: 50, ry: 14, up: 42, bytes: 15, flies: true, heavy: true },
  offLine: { hp: 260, speed: 66, touch: 10, rx: 46, ry: 14, up: 46, bytes: 16, flies: true, heavy: true },
  memLeak: { hp: 280, speed: 64, touch: 12, rx: 52, ry: 16, up: 40, bytes: 16, flies: true, heavy: true },
  fakeScan: { hp: 270, speed: 70, touch: 10, rx: 42, ry: 14, up: 50, bytes: 16, flies: true, heavy: true },
  endlessFeed: { hp: 300, speed: 120, touch: 14, rx: 58, ry: 16, up: 90, bytes: 25, flies: true, heavy: true },
  spamStorm: { hp: 300, speed: 70, touch: 14, rx: 54, ry: 16, up: 86, bytes: 25, flies: true, heavy: true },
  setupWizard: { hp: 620, speed: 60, touch: 14, rx: 84, ry: 20, up: 90, bytes: 60, flies: true, heavy: true },
  popKing: { hp: 1050, speed: 44, touch: 16, rx: 110, ry: 22, up: 110, bytes: 80, flies: true, heavy: true },
  appShot: { hp: 62, speed: 80, touch: 8, rx: 21, ry: 11, up: 20, bytes: 3, flies: true, heavy: true },
  appFast: { hp: 62, speed: 96, touch: 10, rx: 21, ry: 11, up: 20, bytes: 3, flies: true, heavy: true },
  appWall: { hp: 62, speed: 84, touch: 8, rx: 21, ry: 11, up: 20, bytes: 3, flies: true, heavy: true },
};
/** A wave with one of these ends when it is gone. */
export const BOSSES = ['boss', 'setupWizard', 'popKing'];
/** Endless waves take turns: every tenth a boss, every other fifth an elite, and one of the others in the rest. */
export const ELITES = ['wheel', 'endlessFeed', 'spamStorm'] as const;
export const ODD_ONES = Object.keys(SPECIALS).slice(0, 19) as SpecialFoe[];
/** When the wave's own foe comes in, and how much later the next if a mod asks for more. */
export const SPECIAL_AT = { first: 4, next: 6 };

export const FOES: Record<FoeKind, FoeSpec> = {
  ...SPECIALS,
  popup: { hp: 10, speed: 92, touch: 8, rx: 15, ry: 9, up: 0, bytes: 1, flies: false, heavy: false },
  banner: { hp: 22, speed: 560, touch: 16, rx: 62, ry: 15, up: 0, bytes: 2, flies: true, heavy: true },
  note: { hp: 8, speed: 135, touch: 6, rx: 26, ry: 10, up: 0, bytes: 1, flies: true, heavy: false },
  timer: { hp: 14, speed: 120, touch: 0, rx: 20, ry: 10, up: 0, bytes: 2, flies: false, heavy: false },
  cookie: { hp: 45, speed: 58, touch: 12, rx: 32, ry: 12, up: 0, bytes: 3, flies: false, heavy: false },
  crumb: { hp: 6, speed: 125, touch: 5, rx: 11, ry: 7, up: 0, bytes: 0, flies: false, heavy: false },
  video: { hp: 30, speed: 72, touch: 8, rx: 32, ry: 12, up: 0, bytes: 3, flies: false, heavy: false },
  captcha: { hp: 36, speed: 60, touch: 8, rx: 26, ry: 12, up: 0, bytes: 3, flies: false, heavy: false },
  autoUpdate: { hp: 34, speed: 80, touch: 8, rx: 26, ry: 12, up: 0, bytes: 3, flies: false, heavy: false },
  pageLoad: { hp: 34, speed: 88, touch: 12, rx: 24, ry: 12, up: 0, bytes: 3, flies: false, heavy: false },
  helpChat: { hp: 28, speed: 84, touch: 8, rx: 26, ry: 12, up: 0, bytes: 3, flies: true, heavy: false },
  chatLine: { hp: 2, speed: 104, touch: 8, rx: 17, ry: 10, up: 0, bytes: 0, flies: true, heavy: false },
  payWall: { hp: 60, speed: 50, touch: 12, rx: 29, ry: 13, up: 0, bytes: 4, flies: false, heavy: false },
  privateTab: { hp: 24, speed: 112, touch: 0, rx: 23, ry: 11, up: 0, bytes: 3, flies: false, heavy: false },
  wheel: { hp: 900, speed: 42, touch: 14, rx: 40, ry: 14, up: 50, bytes: 25, flies: true, heavy: true },
  boss: { hp: 8000, speed: 170, touch: 14, rx: 108, ry: 20, up: 90, bytes: 60, flies: true, heavy: true },
};

/**
 * Foe health in wave n (from 0) is the base value times 1 + HP_GROWTH n + HP_CURVE n². The square
 * keeps up with weapons that are bought, raised and boosted at the same time. The elite and the
 * first boss are exempt. By wave 10 most of what a player can have is bought, so from then on it
 * is multiplied by LATE_HP every wave instead.
 */
export const HP_GROWTH = 0.35;
export const HP_CURVE = 0.04;
export const LATE_FROM = 9;
export const LATE_HP = 1.14;
/** Foes hit harder by this share with every wave. */
export const DMG_GROWTH = 0.04;
/** After the last planned wave health is multiplied by this every wave, and damage grows too. */
export const ENDLESS_HP = 1.16;
export const ENDLESS_DMG = 0.07;
/**
 * How many foes there can be at once: the first number up to wave 10, then more and more until
 * the last planned wave. A phone's screen is full much sooner. See README for how many a device
 * can take.
 */
export const MAX_FOES = [60, 120];
export const MAX_FOES_TOUCH = [60, 90];
/** Small arenas get fewer foes, but at least this share. A phone held upright is much smaller than a window. */
export const MIN_ROOM = 0.7;
export const MIN_ROOM_TOUCH = 0.85;

/** The countdown popup: how close it gets before it starts to count, for how long, and its blast. */
export const TIMER = { near: 75, secs: 3, radius: 88, dmg: 24, foeDmg: 40 };
export const VIDEO = { range: 300, every: 2.8, warn: 0.6, shots: 12, speed: 150, dmg: 8 };
export const CAPTCHA = { every: 4.2, warn: 0.8, secs: 6, size: 126, slow: 0.5 };
/** The update stays back and loads for `every` seconds. Then everyone near it heals by a share and is faster for a while. */
export const UPDATE = { keep: 330, first: 4, every: 6.5, r: 175, heal: 0.3, pace: 1.4, secs: 5 };
/** The spinner marks a lane, which stands still for the last `lock` seconds, and charges down it. */
export const SPINNER = { near: 270, aim: 1, lock: 0.45, len: 370, speed: 640, rest: 1.5, half: 17, blockDmg: 30 };
/** Help writes from afar. Its lines follow the player for `secs` and can be shot down. */
export const HELP = { keep: 320, first: 1.5, every: 3.6, secs: 7, max: 26 };
/** The paywall lets `front` of the damage through from the side it faces, `cone` radians to each side. It turns slowly. */
export const PAYWALL = { front: 0.22, cone: 1.15, turn: 0.9, push: 0.2 };
/** The private window can't be seen or hit until it is `near`. It shows itself, jumps, and stays open for a while. */
export const PRIVATE = { near: 105, aim: 0.6, jump: 0.32, speed: 330, dmg: 13, open: 2.8, pace: 0.45 };
/** The tricks of the one-of-a-kind foes. */
export const BIG = {
  /** Seconds at each of its three stops. */
  tour: { stay: 2.8 },
  /** Jumps away when hit, at most this often. */
  fake: { every: 1.1 },
  /** Grows from one size to the other, and gains this share of its health on the way. */
  unread: { from: 0.55, to: 1.5, secs: 20, hp: 1.1 },
  live: { secs: 3.6, rest: 2.4, every: 0.17, arms: 2, turn: 1.9, speed: 125, dmg: 8 },
  slide: { every: 3.4, warn: 0.95, half: 190, dmg: 16 },
  blue: { every: 2.9, n: 7, w: 92, h: 66, warn: 1, dmg: 15 },
  hung: { every: 0.3, secs: 3.2, dmg: 9 },
  train: { cars: 7, warn: 0.9 },
  /** At one percent nothing hurts it for a while, and it runs wild. */
  stuck: { secs: 5, speed: 165, every: 0.95 },
  mini: { stay: 4.2, every: 1.15, speed: 270, dmg: 10 },
  /** Green, yellow and red. */
  light: { secs: [4.2, 0.9, 1.9], grace: 0.3, dmg: 13 },
  tabs: { n: 7, popups: 3 },
  text: { every: 3.1, row: 54, share: 0.62, speed: 235, dmg: 11 },
  night: { r: 230 },
  paste: { every: 3.6, range: 520, n: 2 },
  offline: { r: 150, on: 3.6, off: 2.8 },
  leak: { every: 0.85, secs: 22, max: 26, slow: 0.62, dmg: 6, again: 0.9 },
  /** `left` of a blow gets through to whom it protects. */
  scan: { r: 330, n: 9, left: 0.12 },
  feed: { rest: 3.6, secs: 4, flow: 92, every: 0.42, speed: 310, dmg: 12 },
  rain: { rest: 2.2, secs: 5, every: 0.24, spread: 300, warn: 1.05, r: 44, dmg: 14, bombs: 0.6, bytes: 2 },
  wizard: { open: 11 },
  king: { pause: 2.2, adds: [5, 6, 4] },
};
export const WHEEL = { every: 4.6, spin: 1.5, at: 4 };
/** The boss is shielded while its ad counts down, then it can be hurt for a while. */
export const BOSS = { guard: 5, open: 10, extra: 3, addsEvery: 4, rageAt: 120 };

/** The boss's share of health on a phone, where there is less room to stay away from it. */
export const BOSS_TOUCH_HP = 0.92;

export interface WaveSpec {
  secs: number;
  /** By kind. A mod can add kinds of its own. */
  foes: Record<string, number>;
}

/** T.tide.hints has one line for each wave. One with a boss ends when the boss is gone. From wave 11 on each has a theme. */
export const WAVES: WaveSpec[] = [
  { secs: 20, foes: { popup: 24, tourGuide: 1 } },
  { secs: 25, foes: { popup: 28, banner: 4, fakeClose: 1 } },
  { secs: 30, foes: { popup: 32, banner: 4, note: 11, unreadDot: 1 } },
  { secs: 35, foes: { popup: 46, timer: 9, note: 14, grabCart: 1 } },
  { secs: 40, foes: { popup: 44, banner: 6, cookie: 6, wheel: 1 } },
  { secs: 45, foes: { popup: 58, note: 18, video: 8, timer: 9, liveRoom: 1 } },
  { secs: 50, foes: { popup: 64, banner: 9, cookie: 10, captcha: 6, slideLock: 1 } },
  { secs: 55, foes: { popup: 72, timer: 14, video: 11, note: 22, blueScreen: 1 } },
  { secs: 60, foes: { popup: 66, banner: 9, cookie: 8, video: 10, captcha: 6, hungWindow: 1 } },
  { secs: 0, foes: { boss: 1 } },
  { secs: 45, foes: { popup: 60, note: 30, autoUpdate: 5 } },
  { secs: 45, foes: { popup: 64, banner: 24, textTrain: 1 } },
  { secs: 45, foes: { popup: 60, timer: 28, autoUpdate: 4, stuckBar: 1 } },
  { secs: 50, foes: { popup: 60, pageLoad: 14, cookie: 8 } },
  { secs: 50, foes: { popup: 84, note: 14, video: 6, pageLoad: 5, endlessFeed: 1 } },
  { secs: 50, foes: { popup: 60, video: 17, autoUpdate: 4, miniPlayer: 1 } },
  { secs: 50, foes: { popup: 90, captcha: 10, banner: 8, pageLoad: 5, stopLight: 1 } },
  { secs: 50, foes: { popup: 110, helpChat: 13 } },
  { secs: 55, foes: { popup: 84, banner: 8, note: 14, timer: 8, cookie: 6, video: 6, captcha: 4, autoUpdate: 3, pageLoad: 4, helpChat: 3, tabHoard: 1 } },
  { secs: 0, foes: { setupWizard: 1 } },
  { secs: 50, foes: { popup: 80, banner: 18, timer: 16, helpChat: 5, flyText: 1 } },
  { secs: 50, foes: { popup: 90, note: 24, payWall: 11 } },
  { secs: 50, foes: { popup: 80, video: 14, captcha: 9, payWall: 5, nightMode: 1 } },
  { secs: 50, foes: { popup: 210, note: 16, autoUpdate: 4, copyPaste: 1 } },
  { secs: 55, foes: { popup: 100, cookie: 12, spamStorm: 1 } },
  { secs: 55, foes: { popup: 90, privateTab: 22, timer: 8 } },
  { secs: 55, foes: { popup: 80, banner: 24, note: 30, privateTab: 7, offLine: 1 } },
  { secs: 55, foes: { popup: 90, cookie: 12, video: 6, captcha: 6, payWall: 7, helpChat: 5, memLeak: 1 } },
  { secs: 60, foes: { popup: 120, banner: 10, note: 18, timer: 10, cookie: 8, video: 6, captcha: 5, autoUpdate: 3, pageLoad: 5, helpChat: 4, payWall: 4, privateTab: 7, fakeScan: 1 } },
  { secs: 0, foes: { popKing: 1 } },
];

/** Bytes for surviving wave n (counted from 0). */
export const waveBonus = (n: number): number => 6 + n * 2;

/** Names and descriptions are in T.tide.weapons and T.tide.boosts. */
export interface WeaponSpec {
  dmg: number;
  cd: number;
  range: number;
}

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  hammer: { dmg: 20, cd: 0.6, range: 74 },
  pistol: { dmg: 8, cd: 0.35, range: 320 },
  shield: { dmg: 11, cd: 0.32, range: 56 },
  rocket: { dmg: 30, cd: 1.8, range: 340 },
  /** Damage of each of the five pellets. */
  spread: { dmg: 6, cd: 0.9, range: 185 },
  dart: { dmg: 12, cd: 1.1, range: 240 },
  /** Goes through everything in a line. */
  loadBeam: { dmg: 24, cd: 1.5, range: 300 },
  /** `range` is how far a pin's explosion reaches. */
  pinMine: { dmg: 34, cd: 1.5, range: 58 },
  /** `cd` is between two bites. It hunts on its own, so range means nothing. */
  webCrawler: { dmg: 15, cd: 0.5, range: 420 },
  wifiRouter: { dmg: 18, cd: 1.7, range: 125 },
  scrollSaw: { dmg: 6, cd: 0.13, range: 66 },
  lagGun: { dmg: 11, cd: 0.45, range: 270 },
};
/** Weapons that count as melee for items. The others are ranged. */
export const MELEE: string[] = ['hammer', 'shield', 'wifiRouter', 'scrollSaw'];
/** Pins on the ground: how many, how long, and how soon they are sharp. */
export const PINS = { max: 8, secs: 14, arm: 0.35 };
export const CRAWLER = { speed: 230, reach: 16 };
/** What the lag gun leaves of a foe's speed, and for how long. */
export const LAG = { pace: 0.5, secs: 1.6 };
/** Colours of the weapon levels. The first three are those of common, uncommon and rare items. */
export const LEVEL_COLORS = ['', '#c9d2e6', '#3df5ff', '#ffe14d', '#c58cff', '#ff6a3d'];
/** With room for another weapon, how often the shop shows one to raise instead: this much for each weapon at hand. */
export const RAISE_ODDS = 0.25;
/** How far a rocket's explosion reaches. */
export const ROCKET_BLAST = 70;
/** What a run can start with. The others come from the shop. */
export const STARTERS: WeaponId[] = ['hammer', 'pistol', 'shield'];
export const LEVEL_MULT = [0, 1, 1.6, 2.4, 3.3, 4.4];
export const MAX_LEVEL = 5;
/** Weapon slots at the start. More are bought in the shop, as the item dockStation. */
export const SLOTS = 2;
/** How often the shop has a slot: with every slot taken, and with one still free. Each slot costs `step` more than the last. */
export const SLOT_OFFER = { full: 0.7, free: 0.15, step: 5 };
/** What a weapon does to the page's blocks, before the level multiplier. */
export const BLOCK_DMG = 14;

/** What items change, in shares: 0.15 is 15%. `regen` is health per second, `multi` and `maxHp` are counts. */
export type Stat = 'damage' | 'melee' | 'far' | 'haste' | 'crit' | 'multi' | 'range' | 'maxHp' | 'armor' | 'dodge' | 'calm' | 'ball' | 'regen' | 'steal' | 'speed' | 'magnet' | 'sale';

export interface BoostSpec {
  price: number;
  /** How often it can be bought. */
  max: number;
  /** 0 common, 1 uncommon, 2 rare. */
  tier: number;
}

/**
 * The items of the shop. The code calls them boosts, as mods do. `gives` adds up over everything
 * bought; items without it have a rule of their own, with its numbers in ITEM below.
 */
export const BOOSTS: Record<BoostId, BoostSpec & { gives?: Partial<Record<Stat, number>> }> = {
  // Attack
  damage: { price: 18, max: 99, tier: 0, gives: { damage: 0.15 } },
  haste: { price: 18, max: 8, tier: 0, gives: { haste: 0.15 } },
  crit: { price: 18, max: 6, tier: 0, gives: { crit: 0.1 } },
  range: { price: 15, max: 4, tier: 0, gives: { range: 0.15 } },
  boldLine: { price: 17, max: 5, tier: 0, gives: { melee: 0.22 } },
  hotKey: { price: 17, max: 5, tier: 0, gives: { far: 0.22 } },
  multi: { price: 24, max: 3, tier: 1, gives: { multi: 1 } },
  autoClick: { price: 24, max: 3, tier: 1, gives: { haste: 0.25, damage: -0.06 } },
  redDot: { price: 25, max: 3, tier: 1 },
  forceQuit: { price: 36, max: 1, tier: 2 },
  adminMode: { price: 36, max: 1, tier: 2, gives: { damage: 0.4, maxHp: -20 } },
  // Defence
  maxHp: { price: 15, max: 99, tier: 0, gives: { maxHp: 20 } },
  armor: { price: 17, max: 5, tier: 0, gives: { armor: 0.1 } },
  dodge: { price: 17, max: 5, tier: 0, gives: { dodge: 0.08 } },
  calm: { price: 14, max: 4, tier: 0, gives: { calm: 0.1 } },
  passLock: { price: 16, max: 4, tier: 0, gives: { maxHp: 10, armor: 0.05 } },
  twoFactor: { price: 26, max: 2, tier: 1 },
  sandBox: { price: 22, max: 2, tier: 1, gives: { ball: 0.2 } },
  fireWall: { price: 24, max: 2, tier: 1, gives: { armor: 0.18, speed: -0.06 } },
  backupDisk: { price: 40, max: 1, tier: 2 },
  // Healing
  regen: { price: 15, max: 6, tier: 0, gives: { regen: 0.5 } },
  recycleBin: { price: 17, max: 5, tier: 0, gives: { steal: 0.03 } },
  autoFill: { price: 25, max: 2, tier: 1, gives: { steal: 0.07, damage: -0.06 } },
  softReload: { price: 25, max: 2, tier: 1 },
  hardReset: { price: 34, max: 1, tier: 2 },
  // Moving
  speed: { price: 15, max: 5, tier: 0, gives: { speed: 0.08 } },
  deskLink: { price: 15, max: 4, tier: 0, gives: { speed: 0.05, magnet: 0.2 } },
  turboMode: { price: 19, max: 2, tier: 1, gives: { speed: 0.15, armor: -0.05 } },
  backKey: { price: 17, max: 1, tier: 1 },
  preLoad: { price: 22, max: 2, tier: 1 },
  // Bytes and risks
  magnet: { price: 12, max: 4, tier: 0, gives: { magnet: 0.5 } },
  saleCode: { price: 16, max: 3, tier: 0, gives: { sale: 0.06 } },
  cashBack: { price: 22, max: 2, tier: 1 },
  thirdParty: { price: 22, max: 2, tier: 1 },
  forYou: { price: 30, max: 1, tier: 2 },
  popupSub: { price: 36, max: 1, tier: 2, gives: { damage: 0.25, haste: 0.2, calm: -0.15 } },
  // The second batch, in the same order: attack, defence, healing, moving, bytes
  zoomIn: { price: 17, max: 4, tier: 0, gives: { range: 0.08, crit: 0.07 } },
  doubleClick: { price: 26, max: 2, tier: 1 },
  shareBtn: { price: 26, max: 3, tier: 1 },
  fanCount: { price: 34, max: 1, tier: 2 },
  lowBattery: { price: 32, max: 1, tier: 2 },
  dockStation: { price: 8, max: 4, tier: 1 },
  bookMark: { price: 16, max: 5, tier: 0, gives: { maxHp: 10, regen: 0.3 } },
  muteKey: { price: 18, max: 1, tier: 1 },
  highPing: { price: 24, max: 3, tier: 1 },
  cloudSync: { price: 22, max: 3, tier: 1 },
  mousePad: { price: 16, max: 5, tier: 0, gives: { speed: 0.05, dodge: 0.04 } },
  piggyBank: { price: 24, max: 1, tier: 1 },
};

/** Numbers of the items with a rule of their own. "Each" is per copy. */
export const ITEM = {
  /** Extra damage to foes nothing has hit yet, each. */
  redDot: 0.4,
  /** Foes with less than this share of health left are closed by any hit. */
  forceQuit: 0.12,
  /** Seconds until the next blow is blocked, with one and with two. */
  twoFactor: [20, 12],
  /** Share of health to get up with, once in a run. */
  backupDisk: 0.4,
  /** Health per second, each, after this many seconds unhurt. */
  softReload: { heal: 2, after: 3 },
  /** Share of health healed when a wave starts. */
  hardReset: 0.35,
  backKey: { speed: 0.4, secs: 1.5 },
  /** Speed and attack speed, each, in the first seconds of a wave. */
  preLoad: { bonus: 0.25, secs: 10 },
  /** Bytes after a wave, each. */
  cashBack: 8,
  thirdParty: { bytes: 0.2, crowd: 0.1 },
  /** How much more often better items turn up. */
  forYou: 2,
  /** Chance that an attack is followed by another at once, each. */
  doubleClick: 0.15,
  /** Chance that a beaten foe bursts, each, and how much of its health its neighbours lose. */
  shareBtn: { odds: 0.25, share: 0.4, range: 70 },
  /** One share of damage for so many foes, up to a limit. */
  fanCount: { foes: 20, damage: 0.01, max: 0.3 },
  /** Below this share of health. */
  lowBattery: { below: 0.4, damage: 0.4, speed: 0.15 },
  /** What is swept away around the player after a blow: bullets, and foes by a push. */
  muteKey: { balls: 170, foes: 110, push: 420 },
  /** Foes are slower by this, each. Not the banner, the wheel and the boss. */
  highPing: 0.08,
  /** Chance that a byte heals one health, each. */
  cloudSync: 0.1,
  /** Share of the bytes in hand paid after a wave, and the most. */
  piggyBank: { share: 0.15, max: 12 },
};

/** Lowest and highest sum of a stat. The third number is the highest with a mod, which may go further. */
export const STAT_RANGE: Partial<Record<Stat, [low: number, high: number, modded: number]>> = {
  damage: [-0.45, 99, 99],
  melee: [-0.45, 99, 99],
  far: [-0.45, 99, 99],
  haste: [-0.45, 99, 99],
  crit: [0, 1, 1],
  multi: [0, 6, 6],
  range: [-0.45, 99, 99],
  armor: [-0.3, 0.5, 0.8],
  dodge: [0, 0.4, 0.64],
  calm: [-0.3, 0.4, 0.8],
  ball: [0, 0.4, 0.4],
  regen: [-1.5, 5, 50],
  steal: [0, 0.2, 0.2],
  speed: [-0.24, 0.4, 0.4],
  magnet: [-0.9, 99, 99],
  sale: [0, 0.18, 0.18],
};
/** With the short boosts of single items the player may be this much faster. */
export const MAX_DASH = 0.6;
/** Lifesteal heals one health per lucky hit, and at most this much per second. */
export const STEAL_PER_SEC = 3;

/** Chance of a common, uncommon and rare item in the shop, by the number of waves held. */
export const tierOdds = (held: number): [number, number, number] => (held <= 2 ? [90, 10, 0] : held <= 5 ? [68, 28, 4] : [50, 38, 12]);

export const WEAPON_PRICE = 18;
/** Price of raising a weapon to level 2, 3, 4 and 5. */
export const UPGRADE_PRICE = [0, 0, 15, 20, 30, 42];
export const PRICE_GROWTH = 0.15;
export const rerollPrice = (wave: number): number => 3 + wave;

export const PLAYER = { hp: 100, speed: 190, magnet: 90, graceSecs: 0.35 };

export type HeroId = 'badger' | 'croc' | 'fox' | 'kangaroo' | 'raccoon' | 'goat' | 'puffer' | 'penguin' | 'octopus' | 'bat' | 'flamingo' | 'snail'
  | 'beaver' | 'opossum' | 'capybara' | 'hamster' | 'sloth' | 'rooster' | 'elephant' | 'chameleon' | 'crab' | 'shark' | 'bee' | 'gorilla'
  | 'panda' | 'rabbit' | 'turtle' | 'frog' | 'owl' | 'peacock' | 'spider' | 'snake' | 'duck' | 'llama' | 'pig' | 'lion';

/**
 * Who a run can be played with. Health and speed are shares of the player's, `damage` is added to
 * that of all weapons, and `apart` moves the weapons away from wide figures. The badger is the
 * measure for the others. What each does on its own is in heroes.ts.
 */
export const HEROES: Record<HeroId, { hp: number; speed: number; damage: number; apart: number; slots?: number; flies?: boolean }> = {
  badger: { hp: 1, speed: 1, damage: 0, apart: 0 },
  croc: { hp: 1.25, speed: 0.88, damage: -0.15, apart: 10 },
  fox: { hp: 0.85, speed: 1.05, damage: -0.15, apart: 10 },
  kangaroo: { hp: 0.9, speed: 1, damage: -0.2, apart: 10 },
  raccoon: { hp: 0.95, speed: 1.05, damage: -0.1, apart: 12 },
  goat: { hp: 1.15, speed: 1, damage: -0.1, apart: 12 },
  puffer: { hp: 1.1, speed: 0.95, damage: -0.2, apart: 12 },
  penguin: { hp: 1, speed: 1, damage: -0.2, apart: 10 },
  /** `slots` more weapons, and one more to begin with. */
  octopus: { hp: 0.95, speed: 0.95, damage: -0.15, apart: 14, slots: 2 },
  bat: { hp: 0.65, speed: 1.05, damage: -0.25, apart: 14, flies: true },
  flamingo: { hp: 0.85, speed: 1.05, damage: -0.1, apart: 8 },
  snail: { hp: 1.15, speed: 0.8, damage: -0.2, apart: 10 },
  beaver: { hp: 1.05, speed: 0.95, damage: -0.1, apart: 12 },
  opossum: { hp: 0.85, speed: 1.05, damage: -0.1, apart: 14 },
  capybara: { hp: 1.2, speed: 0.82, damage: -0.2, apart: 10 },
  hamster: { hp: 0.8, speed: 1.1, damage: -0.15, apart: 12 },
  sloth: { hp: 1.15, speed: 0.85, damage: -0.1, apart: 14 },
  rooster: { hp: 0.95, speed: 1.05, damage: -0.1, apart: 12 },
  elephant: { hp: 1.1, speed: 0.85, damage: -0.2, apart: 14 },
  chameleon: { hp: 0.8, speed: 1, damage: -0.1, apart: 12 },
  crab: { hp: 1.15, speed: 0.92, damage: -0.15, apart: 16 },
  shark: { hp: 1.15, speed: 1, damage: -0.15, apart: 14 },
  bee: { hp: 0.6, speed: 1.1, damage: -0.25, apart: 14, flies: true },
  gorilla: { hp: 1.25, speed: 0.88, damage: -0.15, apart: 14 },
  panda: { hp: 1.1, speed: 0.95, damage: -0.15, apart: 12 },
  rabbit: { hp: 0.75, speed: 1.1, damage: -0.15, apart: 12 },
  turtle: { hp: 1.2, speed: 0.82, damage: -0.2, apart: 16 },
  frog: { hp: 0.85, speed: 1, damage: -0.25, apart: 14 },
  owl: { hp: 0.9, speed: 1, damage: -0.15, apart: 14 },
  peacock: { hp: 0.9, speed: 1, damage: -0.15, apart: 18 },
  spider: { hp: 0.95, speed: 1, damage: -0.15, apart: 18 },
  snake: { hp: 1, speed: 1.05, damage: -0.2, apart: 14 },
  duck: { hp: 0.95, speed: 0.95, damage: -0.1, apart: 14 },
  llama: { hp: 1, speed: 1, damage: -0.1, apart: 12 },
  pig: { hp: 1.15, speed: 0.9, damage: -0.2, apart: 14 },
  lion: { hp: 1.1, speed: 1, damage: -0.15, apart: 14 },
};
/** The crocodile's bite. `heal` is for each foe it finishes. `growth` is what every hero's own attack gains with a wave. */
export const BITE = { dmg: 40, cd: 1.5, range: 70, heal: 2, growth: 0.12 };
/** The fox's line: whom it reaches, how near it pulls them, and what those in the way get of its damage. */
export const HOOK = { dmg: 24, cd: 2, range: 330, min: 80, near: 44, speed: 900, sweep: 0.6, stun: 1.2 };
/** The kangaroo's copies. */
export const CLONE = { every: 6, secs: 5, max: 2, dmg: 10, cd: 0.45, speed: 260, reach: 20, splash: 22, size: 0.8 };
/** The raccoon throws a bag for every so many bytes picked up. `bytes` and `magnet` are shares on top. */
export const TRASH = { every: 5, dmg: 24, range: 340, blast: 62, bytes: 0.1, magnet: 0.5 };
/** The goat rams once it has walked for `after` seconds without a stop or a blow. `again` is between two hits on the same foe. */
export const RAM = { after: 1.2, dmg: 26, push: 420, speed: 0.2, reach: 24, again: 0.7 };
/** The puffer fish's spikes: by itself, and `hurt` as many after a blow. */
export const SPIKES = { every: 3.6, shots: 10, hurt: 18, dmg: 12, speed: 520, range: 190 };
/** The penguin's button: how many foes one throw hits, and how far apart they may be. */
export const BOUNCE = { cd: 2.4, dmg: 19, hits: 5, range: 300, hop: 190, speed: 640 };
/** The bat's cry: half the angle of the cone, and health for each foe in it, up to `most`. */
export const CRY = { cd: 2.8, dmg: 14, range: 150, half: 0.75, heal: 1, most: 2, push: 130 };
/** The flamingo's hearts: seconds between two while walking, and after standing still for `full` seconds. */
export const LIKES = { slow: 0.9, fast: 0.24, full: 2, dmg: 9, range: 340, speed: 560 };
/** The snail's trail: a patch every `step` px, how long it lasts, and what it does to whoever stands in it. */
export const SLIME = { step: 16, secs: 4.5, r: 24, dmg: 7, again: 0.5, lag: 0.35 };
/** The beaver's dams: how far ahead they go up, half their width and depth, and what whoever runs into the saw gets. */
export const DAM = { every: 6, secs: 5, max: 2, ahead: 64, w: 46, d: 11, dmg: 12, again: 0.6 };
/** The opossum shrieks now and then. After a blow it plays dead for `dead` seconds, then shrieks `loud` times as hard. `rest` is until it can do that again. */
export const SHRIEK = { every: 3.6, dmg: 17, range: 125, dead: 1.2, rest: 7, loud: 2, stun: 1.2 };
/** The capybara's loading ring: seconds for a round, and the share of health and the push at its end. */
export const LOADER = { secs: 5.5, heal: 0.015, dmg: 12, range: 100, push: 260 };
/** The hamster's cheeks: how many cookies fit, seconds to fill them, and seconds between two when it spits. */
export const COOKIES = { cheeks: 14, refill: 2.4, gap: 0.08, dmg: 7, range: 290, speed: 620 };
/** The sloth's cable: half the angle it sweeps, and how long it slows. */
export const WHIP = { cd: 2.3, dmg: 24, range: 150, half: 1.3, lag: 2.5, push: 60 };
/** The rooster's crow. Whoever hears it stands still for `stun` seconds. */
export const CROW = { cd: 4.2, dmg: 15, range: 165, stun: 1.5 };
/** The elephant breathes in for `secs`, then blows. `each` is extra damage for everyone it caught, up to `most` of them. */
export const VACUUM = { cd: 7, secs: 1, range: 180, pull: 330, near: 50, dmg: 12, each: 1.5, most: 10, blast: 125, push: 460 };
/** The chameleon: how often and how long nobody sees it, and its tongue, `sneak` times as strong meanwhile. */
export const HIDE = { every: 7, secs: 2.4, cd: 1.4, dmg: 22, range: 170, sneak: 2.5 };
/** The crab cuts to its left and right, and walks sideways faster by `side`. */
export const SNIP = { cd: 1.15, dmg: 22, reach: 82, tall: 34, push: 140, side: 0.25 };
/** The shark's dash. It needs someone ahead within `sight`, and nothing hurts it on the way, nor for `after` seconds more. */
export const SURF = { cd: 3.3, secs: 0.36, speed: 640, dmg: 33, reach: 28, push: 260, sight: 230, after: 0.35 };
/** The bee's helpers: how many at first, and after how many waves there is one more. */
export const SWARM = { first: 2, waves: 4, dmg: 7, cd: 0.5, speed: 270, reach: 16 };
/** The gorilla's enter key comes down `ahead` of it. */
export const SMASH = { cd: 2.5, dmg: 38, range: 98, ahead: 36, push: 420, near: 110 };
/** The panda flips its switch: how much faster its weapons fire in light mode and how much harder they hit in dark mode, and the wave that goes out. */
export const THEME = { every: 5, light: 0.22, dark: 0.26, dmg: 12, range: 120, push: 120 };
/** The rabbit reloads all weapons. A blow takes it back to where, and how well, it was `back` seconds ago. `rest` is until it can do that again. */
export const RELOAD = { every: 3.4, dmg: 13, range: 95, back: 2.5, rest: 18, grace: 0.8 };
/** The turtle's wall of fire: how long it burns, how far out, and what whoever touches it gets. */
export const FIREWALL = { every: 5.5, secs: 3, r: 66, thick: 20, dmg: 7.5, again: 0.45, push: 150 };
/** The frog's jumps: how many in a row, how far each may be, and what it does where it lands. */
export const HOPS = { cd: 6, jumps: 3, near: 230, hop: 180, secs: 0.24, dmg: 18, r: 46, push: 160, after: 0.15 };
/** The owl's glass. Whoever is found takes `more` damage from everything for `secs`. */
export const SEARCH = { every: 4, secs: 3.2, range: 330, dmg: 22, more: 0.55 };
/** The peacock's feathers, spread over `width` radians. */
export const FEATHERS = { cd: 2.6, n: 7, width: 1.5, dmg: 11, range: 250, speed: 520 };
/** The spider's webs: where one goes, how wide it is, and what it does to whoever is stuck in it. */
export const WEB = { every: 4.2, secs: 5, max: 2, range: 250, r: 66, lag: 0.3, dmg: 5, again: 0.5, line: 190 };
/** The snake's body: squares at first, one more for every `bytes`, and at most. */
export const TAIL = { first: 5, waves: 4, bytes: 5, max: 16, step: 19, r: 17, dmg: 9, again: 0.6, push: 110 };
/** The duck it leaves behind. Everyone goes for it until it blows up. */
export const DECOY = { every: 7.5, secs: 2.2, dmg: 34, r: 96, push: 260 };
/** The llama's tricks: a spray of spit, a blast somewhere, a stun around it, a ring of words. */
export const MADEUP = { cd: 2.1, range: 260, spit: 9, blast: 30, blastR: 70, stun: 1, stunR: 130, ring: 10, words: 10, speed: 460 };
/** The pig throws its card. `full` bytes in the bank give the most: `more` on the card, `power` on all weapons. */
export const BANK = { cd: 1.7, dmg: 14, range: 300, speed: 560, full: 80, more: 1, power: 0.24 };
/** The lion pins `n` foes down for `secs`. Its bite is `more` times as hard on them. */
export const PINNED = { every: 4.6, n: 3, range: 210, secs: 1.7, dmg: 9, bite: 28, cd: 1.3, reach: 74, more: 1.7 };
/** City money earned per ten bytes, and the most one run can bring home. */
export const MAX_REWARD = 300;
