// What a mod may contain and what it may do. This file holds types only. It is the whole
// contract with mod authors: `node build.mjs --web` ships it as browsiege-mod.d.ts.
//
// A mod is one object. Without functions it is a number mod and can be a plain JSON file.
// With functions it is a code mod: a script that calls Browsiege.mod({ ... }) once.
//
// Distances are CSS pixels, times are seconds, angles are radians (0 is right, positive is
// down). Everything that affects the outcome of a run must use game.random() and its
// relatives, never Math.random(), so that a seed always gives the same run.

/** Raised when a mod written for the old version would no longer work. */
export const API_VERSION = 1;

/** One text for every language, or one per language. Missing languages show English, then any. */
export type Words = string | { zh?: string; en?: string; fr?: string; de?: string; pt?: string };

export type BaseFoe = 'popup' | 'banner' | 'note' | 'timer' | 'cookie' | 'crumb' | 'video' | 'captcha' | 'wheel' | 'boss' | 'autoUpdate' | 'pageLoad' | 'helpChat' | 'chatLine' | 'payWall' | 'privateTab'
  | 'mailAsk' | 'rateUs' | 'allowBox' | 'deadLink' | 'noImage' | 'picBit' | 'floatBall' | 'toolTip' | 'dropMenu' | 'loudAd' | 'fakeMouse' | 'fillText' | 'lowPower' | SpecialFoe;
/** One of a kind. The game has one in every wave, picked from two. `setupWizard`, `popKing`, `trapSub`, `dataHall` and `lockGang` are bosses. Those that begin with `app` come with one of the big ones. */
export type SpecialFoe =
  | 'tourGuide' | 'fakeClose' | 'unreadDot' | 'grabCart' | 'liveRoom' | 'slideLock' | 'blueScreen'
  | 'hungWindow' | 'textTrain' | 'stuckBar' | 'miniPlayer' | 'stopLight' | 'tabHoard' | 'flyText'
  | 'nightMode' | 'copyPaste' | 'offLine' | 'memLeak' | 'fakeScan' | 'endlessFeed' | 'spamStorm'
  | 'setupWizard' | 'popKing' | 'appShot' | 'appFast' | 'appWall'
  | 'dateBook' | 'mapPin' | 'weakPass' | 'trashCan' | 'rainApp' | 'survey' | 'brokeDisk' | 'jamPrint' | 'voiceBot' | 'zoomLens'
  | 'zipPack' | 'groupCall' | 'mixLang' | 'topThree' | 'adWall' | 'hotServer' | 'badCert' | 'sendAway' | 'undoArrow'
  | 'lootBox' | 'lostRoute' | 'botNet' | 'trapSub' | 'dataHall' | 'lockGang' | 'appQuit' | 'appNode' | 'appKey' | 'appBit';
export type BaseWeapon = 'hammer' | 'pistol' | 'shield' | 'rocket' | 'spread' | 'dart' | 'loadBeam' | 'pinMine' | 'webCrawler' | 'wifiRouter' | 'scrollSaw' | 'lagGun';
export type BaseBoost = 'damage' | 'haste' | 'crit' | 'multi' | 'maxHp' | 'regen' | 'armor' | 'dodge' | 'speed' | 'range' | 'magnet' | 'calm';

/** Everything the shop sells. */
export type BaseItem =
  | BaseBoost | 'boldLine' | 'hotKey' | 'autoClick' | 'redDot' | 'forceQuit' | 'adminMode' | 'passLock' | 'twoFactor' | 'sandBox' | 'fireWall' | 'backupDisk'
  | 'recycleBin' | 'autoFill' | 'softReload' | 'hardReset' | 'deskLink' | 'turboMode' | 'backKey' | 'preLoad' | 'saleCode' | 'cashBack' | 'thirdParty' | 'forYou' | 'popupSub'
  | 'zoomIn' | 'doubleClick' | 'shareBtn' | 'fanCount' | 'lowBattery' | 'dockStation' | 'bookMark' | 'muteKey' | 'highPing' | 'cloudSync' | 'mousePad' | 'piggyBank';

export interface ModDef {
  api: 1;
  /** Lower-case letters, digits and dashes. Never changes once the mod is out. */
  id: string;
  /** Like 1.0.0. Results are kept per version. */
  version: string;
  name: Words;
  about: Words;
  author?: string;
  numbers?: Numbers;
  /** New weapons, by id. */
  weapons?: Record<string, WeaponDef>;
  foes?: Record<string, FoeDef>;
  boosts?: Record<string, BoostDef>;
  on?: Hooks;
}

/** Changes to what is already in the game. Everything left out stays as it is. */
export interface Numbers {
  player?: { hp?: number; speed?: number; magnet?: number };
  foes?: Partial<Record<BaseFoe, { hp?: number; speed?: number; touch?: number; bytes?: number }>>;
  weapons?: Partial<Record<BaseWeapon, { dmg?: number; cd?: number; range?: number }>>;
  boosts?: Partial<Record<BaseItem, { price?: number; max?: number }>>;
  rules?: {
    /** Multiplies the number of foes in every wave. */
    crowd?: number;
    /** Multiplies the length of every wave. */
    waveTime?: number;
    /** Multiplies the bytes foes drop. */
    bytes?: number;
    /** How much stronger foes get with every wave. */
    hpGrowth?: number;
    dmgGrowth?: number;
    weaponPrice?: number;
    /** How much dearer the shop gets with every wave. */
    priceGrowth?: number;
    startBytes?: number;
  };
  /** Which weapons a run can start with: one to four. */
  starters?: BaseWeapon[];
  /** Replaces the foes of single waves. The key is the number of the wave, from 1 to 29. Waves 10, 20 and 30 have a boss and stay as they are. */
  waves?: Record<string, { secs?: number; foes?: Partial<Record<Exclude<BaseFoe, 'crumb' | 'chatLine' | 'boss' | 'setupWizard' | 'appShot' | 'appFast' | 'appWall' | 'popKing'>, number>> }>;
}

/**
 * Pixel art. Each frame is a list of rows, each character is a pixel, and '.' is empty.
 * The feet stand at the middle of the lower edge. Two to four frames make it walk.
 */
export interface Picture {
  colors: Record<string, string>;
  frames: string[][];
  /** Size of one pixel. Default 2. */
  scale?: number;
}

/** The usual look of a foe: a little window with a face. */
export interface WindowLook {
  w: number;
  h: number;
  bar: string;
  body: string;
}

export interface WeaponDef {
  name: Words;
  /** For the weapon slot: one Chinese character, up to about 7 Latin letters. */
  short: Words;
  about: Words;
  /** Damage per hit at level 1. Levels 2 to 5 multiply it by 1.6, 2.4, 3.3 and 4.4. */
  dmg: number;
  /** Seconds between two shots. */
  cd: number;
  /** It fires when a foe is this near. */
  range: number;
  /** Offered at the start of a run as well as in the shop. */
  starter?: boolean;
  /** Foes behind blocks do not count as targets. Default true. */
  sight?: boolean;
  /** One frame, pointing right. Shown beside the player and in the shop. Without it, one that fits `hold` is borrowed. */
  picture?: Picture;
  /** How it moves when it fires: guns kick back, hammers swing. Default 'gun'. */
  hold?: 'gun' | 'hammer' | 'launcher';
  fire(game: GameApi, shot: Aim): void;
}

export interface Aim {
  target: FoeApi;
  angle: number;
  /** Level and boosts are already counted in, also for range. */
  dmg: number;
  range: number;
  level: number;
}

export interface FoeDef {
  name: Words;
  hp: number;
  speed: number;
  /** Damage when it touches the player. */
  touch: number;
  /** Bytes it drops. */
  bytes: number;
  look: Picture | WindowLook;
  /** Colour of the pieces it breaks into. */
  color?: string;
  /** Passes over blocks. */
  flies?: boolean;
  /** Cannot be pushed around. */
  heavy?: boolean;
  /** 'chase' runs at the player. With 'none', step() does all the moving. Default 'chase'. */
  move?: 'chase' | 'none';
  /** How many come in a wave. The key is the number of the wave, or 'endless' for all after 10 that have no number of their own. */
  waves?: Record<string, number>;
  /** Called on every step of the simulation, 60 times a second or less. */
  step?(game: GameApi, foe: FoeApi, dt: number): void;
  /** Called when the player has beaten it. */
  dies?(game: GameApi, foe: FoeApi): void;
}

export interface BoostDef {
  name: Words;
  about: Words;
  price: number;
  /** How often it can be bought. Default 5. */
  max?: number;
  /** How seldom the shop has it. Rare ones turn up from the third wave on. Default 'common'. */
  tier?: 'common' | 'uncommon' | 'rare';
  /** Shown in the shop, about 16 by 16 pixels. Without one it gets a plain box. */
  picture?: Picture;
  /** Counts as this many of the game's own boosts, for example { damage: 2, armor: -1 }. */
  like?: Partial<Record<Exclude<BaseBoost, 'maxHp'>, number>>;
  /** Called when it is bought. `count` is how many the player has now. */
  buy?(game: GameApi, count: number): void;
}

export interface Hooks {
  runStart?(game: GameApi): void;
  waveStart?(game: GameApi): void;
  waveEnd?(game: GameApi): void;
  /** Called on every step while a wave is on. */
  step?(game: GameApi, dt: number): void;
  foeDies?(game: GameApi, foe: FoeApi): void;
  /** Return another number to change the damage. 0 means none. */
  playerHurt?(game: GameApi, dmg: number): number | void;
}

export interface FoeApi {
  readonly id: number;
  readonly kind: string;
  x: number;
  y: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly dead: boolean;
  /** For the mod's own notes about this foe. */
  readonly data: Record<string, unknown>;
}

export interface ShotOptions {
  /** Default: from the player's hand. */
  x?: number;
  y?: number;
  angle: number;
  dmg: number;
  /** Pixels per second, 60 to 1500. Default 600. */
  speed?: number;
  /** How far it flies. Default 320. */
  range?: number;
  /** Goes through foes. */
  pierce?: boolean;
  /** Explodes this far around it when it lands. */
  blast?: number;
  color?: string;
  /** Turns round itself while it flies. */
  spin?: boolean;
  picture?: Picture;
}

export type Sound = 'shot' | 'rocket' | 'hit' | 'punch' | 'boom' | 'crash' | 'coin' | 'ok' | 'fail' | 'door' | 'siren';

export interface GameApi {
  /** Counted from 1. */
  readonly wave: number;
  /** Seconds since this wave began, and until it ends. */
  readonly time: number;
  readonly left: number;
  readonly kills: number;
  /** Bytes in the player's pocket. */
  readonly bytes: number;
  readonly field: { readonly x: number; readonly y: number; readonly w: number; readonly h: number };
  readonly player: { readonly x: number; readonly y: number; readonly hp: number; readonly maxHp: number; readonly angle: number };
  /** For the mod's own notes. Empty at the start of every run. */
  readonly run: Record<string, unknown>;

  /** From 0 up to 1. Always the same for the same seed. */
  random(): number;
  between(low: number, high: number): number;
  pick<T>(list: readonly T[]): T;

  /** Foes on the field, nearest first. Without a range, all of them. */
  foes(range?: number, from?: { x: number; y: number }): FoeApi[];
  /** Whether nothing solid lies between two points. */
  clear(a: { x: number; y: number }, b: { x: number; y: number }): boolean;
  /** How often the player has bought a boost, or the level of a weapon. */
  has(id: string): number;

  /** Puts a foe on the field, after the usual warning unless `now`. Returns false when it is full. */
  spawn(kind: string, at?: { x: number; y: number }, now?: boolean): boolean;
  shoot(shot: ShotOptions): void;
  /** A red bullet that hurts the player. */
  bullet(b: { x: number; y: number; angle: number; speed?: number; dmg: number }): void;
  damage(foe: FoeApi, dmg: number, push?: number): void;
  blast(x: number, y: number, range: number, dmg: number): void;
  hurtPlayer(dmg: number): void;
  heal(hp: number): void;
  drop(x: number, y: number, bytes: number): void;
  /** Calls fn later in the same wave. */
  after(secs: number, fn: () => void): void;

  // Only looks and sounds.
  bolt(a: { x: number; y: number }, b: { x: number; y: number }, color?: string): void;
  burst(x: number, y: number, color?: string, pieces?: number): void;
  text(x: number, y: number, words: Words, color?: string): void;
  banner(big: Words, small?: Words): void;
  sound(name: Sound): void;
}

declare global {
  // eslint-disable-next-line no-var
  var Browsiege: { mod(def: ModDef): void };
}
