// "弹窗潮" (popup tide): an arena mode on one locked screen of the page. Popups come in
// waves, weapons fire on their own, and between waves the player buys upgrades.
//
// The mode has its own rules, health and currency. It borrows the page (blocks, damage
// effects), the player figure and the particle effects from the city through `TideHost`.
// Everything that affects the outcome draws from one seeded generator; plain Math.random
// is only used for looks.
import { Block, COLORS, Pickup, angDiff, clamp, dist, footDist } from '../types';
import { World } from '../world';
import { HAND_Z, ModeLayer, PlayerView } from '../render';
import { Input, Rng } from '../../../../shared/engine';
import type { Sfx } from '../audio';
import type { Flecks } from '../bits';
import { Bridge, wordsOf } from '../mod/bridge';
import {
  BLOCK_DMG, BOOSTS, ECHO, HEROES, HeroId, BOSS, BOSS_TOUCH_HP, BoostId, CAPTCHA, CRAWLER, ENDLESS_DMG, FoeKind, ITEM, LAG, TRASH, LATE_FROM, LEVEL_MULT, MAX_FOES, MAX_FOES_TOUCH, MAX_LEVEL, MAX_REWARD, MELEE, MIN_ROOM, MIN_ROOM_TOUCH,
  MAX_DASH, PINS, PLAYER, RAISE_ODDS, ROCKET_BLAST, SLOTS, SNIP, SLOT_OFFER, LateFoe, SpecialFoe, BOSSES, SPECIAL_AT, PAYWALL, UPDATE, STAT_RANGE, STEAL_PER_SEC, Stat, TIMER, UPGRADE_PRICE, VIDEO, WHEEL, WeaponId, rerollPrice, tierOdds, waveBonus,
} from './data';
import type { Rally } from '../rally';
import { Rules, hpGrowth, swapped, waveSpec } from './rules';
import { Pic, foePic, latePic, ownPic, specialPic } from './art';
import { Specials, isSpecial } from './specials';
import { isNewSpecial } from './specials-new';
import { LateFoes, isLate, unseen } from './foes-late';
import { INK, armPic, leveled } from './arms';
import { itemPic } from './icons';
import { HeroAct, heroArt, portrait } from './heroes';
import type { PlayerArt } from '../pack';
import type { Dir, PlayerPose } from '../sprites';
import { T, dec, lang, pad, say } from '../../i18n/game';
import { coins } from '../../../../shared/content/coins';
import { COIN_WORDS } from '../../../../shared/content/coin-words';
import { TIDE_COINS, waveCoins } from '../coins';
import type { Choice, Hand } from '../hand';
import type { Binds } from '../keys';
import { Act, Card, Item, TideUi } from './ui';
import { Along, PLASTER } from '../../../../shared/content/kit';
import { wentOff } from '../../../../shared/content/kit-words';
import { scored } from '../../../../shared/content/scores';
import { times, use, type Boosts } from '../../../../shared/boosts';
import { ADDS, boosts } from './boosts';
import { hyp } from '../../../../shared/content/hyp';

export interface TideHost {
  /** Played on a page of our own, without a city around it. */
  readonly solo: boolean;
  /** Played with a thumb stick on a phone or tablet. */
  readonly touch: boolean;
  readonly rules: Rules;
  /** A mod did something wrong. The part that failed is switched off. */
  modFailed(text: string): void;
  /** Goes back to the page that lists the levels. Null where there is none. */
  readonly toHall: (() => void) | null;
  /** Height of the strip at the bottom of the window that belongs to the thumb. */
  readonly bar: number;
  time: number;
  world: World;
  player: PlayerView & { r: number };
  bits: Flecks;
  pickups: Pickup[];
  input: Input;
  readonly binds: Binds;
  /** Opens the page on which keys are changed. */
  controls(): void;
  readonly hand: Hand;
  audio: Sfx;
  banner(big: string, sub: string, bad?: boolean): void;
  toast(text: string, tone?: 'good' | 'bad' | 'info' | 'gold'): void;
  /** The look the player has chosen for the city. */
  readonly art: PlayerArt;
  /** Whom the player has chosen for the city. */
  readonly hero: HeroId;
  /** Changes the look for the time being. Null brings back the player's own. */
  dress(art: PlayerArt | null): void;
  /** The player's figure in a pose. */
  figure(dir: Dir, moving: boolean, walk: number, swinging: boolean): PlayerPose;
  burst(x: number, y: number, n: number, color: string, speed: number, size: number): void;
  puff(x: number, y: number, kind: 'smoke' | 'flash' | 'ring', size: number, color: string, life: number): void;
  knock(x: number, y: number, vx: number, vy: number, burn: boolean): boolean;
  /** Shows a hit on a block without deciding anything. */
  jolt(b: Block, dx: number, dy: number): void;
  /** Tears a block down, visually and in the world. */
  wreck(b: Block): void;
  /** Puts back everything the mode broke, for another run. */
  mend(): void;
  /** A run is over. Pays city money and keeps the best result; returns the best wave before this run. */
  record(waves: number, kills: number, reward: number): Promise<number>;
  /** Byte coins in tenths, seen to fall at a place of the page, and how many this run has brought. */
  coin(n: number, x: number, y: number): void;
  coinsMade: number;
  /** Friends who play the same waves on their own pages, or null. */
  readonly rally: Rally | null;
  pauseTide(): void;
  leaveTide(): void;
}

export interface Foe {
  id: number;
  /** A FoeKind, or one that a mod brought. */
  kind: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  vx: number;
  vy: number;
  /**
   * What it is doing. Banners aim, dash and rest. Countdowns, videos and wheels aim before they
   * act. The boss is on guard or open. A private
   * window on guard is out of sight. `t` is the time left in the state.
   */
  state: 'chase' | 'aim' | 'dash' | 'rest' | 'guard' | 'open';
  t: number;
  dir: number;
  cd: number;
  stuckT: number;
  wall: Block | null;
  detourT: number;
  detour: number;
  shieldT: number;
  /** Slowed down for so long. */
  lagT: number;
  /** Stands still for so long. */
  stunT?: number;
  /** Half of a pair, the letter ahead, or whose part it is. */
  mate?: Foe;
  /** The weapon a key unlocks. */
  arm?: { lockT?: number };
  /** Faster for so long, after an update. */
  fastT?: number;
  /** Someone protects it for so long. */
  wardT?: number;
  /** One-of-a-kind foes: a count of their own, where they go, and how big they are. */
  n?: number;
  to?: { x: number; y: number };
  size?: number;
  /** Which way a spinner charges, a private window jumps and a paywall looks. */
  face?: number;
  hitT: number;
  walk: number;
  text: string;
  dead: boolean;
  hitPlayer: boolean;
  /** Time until the next bullets, and until the boss calls for help. */
  fireT: number;
  addsT: number;
  /** What the wheel will land on: 0 bullets, 1 popups, 2 bytes. */
  prize: number;
  /** The boss used its trick with the countdown in this round. */
  tricked: boolean;
}

export interface Shot {
  kind: 'ball' | 'rocket' | 'dart';
  x: number;
  y: number;
  vx: number;
  vy: number;
  speed: number;
  life: number;
  dmg: number;
  mult: number;
  block: Block | null;
  /** Darts: on the way back, and whom they have hit on this leg. */
  back: boolean;
  seen: Set<number>;
  /** How far it explodes around it. */
  blast: number;
  /** Slows down whom it hits. */
  lag?: boolean;
  /** A pellet, smaller than a bullet. */
  small?: boolean;
  /** Passes over blocks. */
  over?: boolean;
  /** Mods: goes through foes, and how it looks. */
  pierce?: boolean;
  spin?: boolean;
  color?: string;
  pic?: Pic;
  /** Only looks: it leaves the picture of the weapon that fired it, this far from the player's hand. */
  off?: { x: number; y: number; t: number };
}

/** A foe's bullet. Always red, and stopped by cover and shields. */
export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  dmg: number;
  /** Looks like a heart. */
  heart?: boolean;
}

/** Squares on the ground that slow the player down. `t` runs from -CAPTCHA.warn. */
interface Zone {
  x: number;
  y: number;
  t: number;
}

/** A foe about to pop up. */
interface Warn {
  kind: string;
  x: number;
  y: number;
  t: number;
}

/** On the ground until a foe steps on it. */
interface Pin {
  x: number;
  y: number;
  t: number;
  r: number;
  dmg: number;
  mult: number;
}

interface Arm {
  /** A WeaponId, or one that a mod brought. */
  id: string;
  level: number;
  /** Locked by the last boss for so long. */
  lockT?: number;
  cd: number;
  /** Only looks: where it points, and when it last went off. */
  aim?: number;
  fireT?: number;
}

interface Ware {
  what: { weapon: string } | { boost: string };
  /** What it costs now, and before money off. */
  price: number;
  full: number;
  sold: boolean;
}

type Phase = 'pick' | 'fight' | 'sweep' | 'fall' | 'shop' | 'end';

const WARN_SECS = 0.75;
const LANE_SECS = 1.1;
const ORBIT = 44;
/** Height of the strip at the top of the screen that the panels cover. */
const TOP = 110;
/** A phone has them in a strip of their own. */
const TOP_TOUCH = 36;
/** Where weapons float around the player, by slot. The first two are in front, the others behind. */
const ARM_SPOTS = [{ x: 32, y: -8 }, { x: -32, y: -8 }, { x: 30, y: -42 }, { x: -30, y: -42 }, { x: 44, y: -25 }, { x: -44, y: -25 }, { x: 14, y: -62 }, { x: -14, y: -62 }];
/** These are out on the field, not beside the player. */
const AWAY = ['shield', 'webCrawler'];
/** One more shield or crawler at level 3, and another at level 5. */
const extra = (level: number): number => (level >= 5 ? 2 : level >= 3 ? 1 : 0);
/** The player's bullets. Yellow is for bytes, red for what hurts. */
const BULLET = '#2f9bff';
/** A drop with a tail that points back to where it came from, so nobody takes it for a byte. */
function drawBullet(c: CanvasRenderingContext2D, x: number, y: number, a: number, color: string, k: number): void {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.scale(k, k);
  for (const [r, tail, fill] of [[7, 21, INK], [4.6, 16, color], [2.2, 4, '#ffffff']] as const) {
    c.fillStyle = fill;
    c.beginPath();
    c.arc(0, 0, r, -1.571, 1.571);
    c.lineTo(-tail, 0);
    c.fill();
  }
  c.restore();
}
const SWING_SECS = 0.2;
/** Ranged weapons that don't need a clear line to their target. */
const BLIND = ['dart', 'loadBeam'];
/** Colour of the pieces a foe breaks into. */
const SPLASH: Record<Exclude<FoeKind, SpecialFoe>, string> = {
  popup: '#3f7be0', banner: '#ffe14d', note: '#aab3c5', timer: '#d43c2c', cookie: '#c98a4a', crumb: '#c98a4a', video: '#5b6478', captcha: '#5dbb6a',
  wheel: '#ffe14d', boss: '#ff5c8a', mailAsk: '#7a5cf0', rateUs: '#e8a100', allowBox: '#3f7be0', deadLink: '#4a7dff', noImage: '#dfe6f2', picBit: '#7ac07a', floatBall: '#28c3a2', toolTip: '#2b3042', dropMenu: '#cfe0ff', loudAd: '#ff9a3d', fakeMouse: '#ffffff', fillText: '#f7f3e8', lowPower: '#e9ecf4',
  autoUpdate: '#17b890', pageLoad: '#7c62d8', helpChat: '#37a8ff', chatLine: '#e0405a', payWall: '#6f86b4', privateTab: '#6a6f86',
};
/** Which items add to a stat, and how much each. */
const GIVERS = {} as Record<Stat, [id: string, n: number][]>;
for (const [id, b] of Object.entries(BOOSTS)) for (const [stat, n] of Object.entries(b.gives || {})) (GIVERS[stat as Stat] ||= []).push([id, n]);
/** The wheel's six fields: bullets, popups and bytes, twice each. */
const WHEEL_COLORS = ['#ff4d4d', '#3f7be0', '#ffd23f'];
const AD_FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';
const NUMBER_FONT = '800 15px ui-monospace,Menlo,"PingFang SC","Microsoft YaHei",monospace';

export class Tide implements ModeLayer {
  readonly ui: TideUi;
  phase: Phase = 'pick';
  hero: HeroId = 'badger';
  /** This run on the scoreboard. */
  private noted = 0;
  /** Whose tricks it does. The platypus borrows them. */
  role: HeroId = 'badger';
  /** What the hero does on its own. */
  private act = new HeroAct(this);
  private late = new LateFoes(this);
  private special = new Specials(this);
  /** Shows the current card screen again. */
  private redraw = () => {};
  wave = 0;
  /** What this run was made from. It also decides which of two foes each wave brings. */
  seed = 0;
  hp = PLAYER.hp;
  maxHp = PLAYER.hp;
  bytes = 0;
  earned = 0;
  kills = 0;
  left = 0;
  foes: Foe[] = [];
  arms: Arm[] = [];
  boosts = {} as Record<string, number>;
  /** What a mod's boosts count as, in boosts of the game's own. */
  private plus: Partial<Record<BoostId, number>> = {};
  wares: Ware[] = [];
  /** Items with a clock of their own: until the next block, since the last blow, and what lifesteal may still heal. */
  private blockT = 0;
  private calmT = 0;
  private stealLeft = STEAL_PER_SEC;
  /** Foes beaten since the fan counter was bought. */
  private fans = 0;
  /** The backup disk has been used. */
  private revived = false;
  /** The locked part of the page. */
  area = { x: 0, y: 0, w: 0, h: 0 };

  rng: Rng;
  readonly rules: Rules;
  private mods: Bridge | null;
  private weaponIds: string[];
  private boostIds: string[];
  /** Lightning between two points. Only a look. */
  bolts: { x1: number; y1: number; x2: number; y2: number; color: string; t: number }[] = [];
  shots: Shot[] = [];
  balls: Ball[] = [];
  private zones: Zone[] = [];
  /** Beaten foes that take their neighbours along. */
  private bursts: { x: number; y: number; r: number; dmg: number }[] = [];
  private pins: Pin[] = [];
  /** Whom the first crawler hunts. */
  private bugs: { x: number; y: number; cd: number; walk: number; left: boolean }[] = [];
  private beams: { x: number; y: number; a: number; len: number; t: number }[] = [];
  /** Foes that appear at the end of this step, so that one blow cannot hit them as well. */
  born: Foe[] = [];
  private boss: Foe | null = null;
  /** City money already paid for this run. */
  private paid = 0;
  private warns: Warn[] = [];
  private queue: { at: number; kind: string }[] = [];
  private keys: Record<string, () => void> = {};
  /** The bat is over a block. Foes and bullets get up there too, so that it is no place to hide. */
  private hovers = false;
  t = 0;
  private phaseT = 0;
  graceT = 0;
  private orbit = 0;
  private arcs: { a: number; t: number; r: number }[] = [];
  private nextId = 1;
  private rerolled = 0;
  /** Brought along from the lobby, and what of it is left. */
  private along: Along | null = null;
  kit: Boosts = {};
  /** Bytes a foe drops for each one in its data, and the fraction not dropped yet. */
  private worth = 1;
  private owed = 0;
  private locked = false;
  private flattened: Block[] = [];
  private near: Block[] = [];

  constructor(readonly g: TideHost, root: HTMLElement, private newSeed: () => number) {
    this.rules = g.rules;
    this.weaponIds = Object.keys(this.rules.weapons);
    this.boostIds = Object.keys(this.rules.boosts);
    for (const id of this.boostIds) this.boosts[id] = 0;
    this.hp = this.maxHp = this.rules.player.hp;
    this.bytes = this.rules.tune.startBytes;
    this.mods = Bridge.needed(this.rules) ? new Bridge(this) : null;
    this.ui = new TideUi(root, g.touch, (code, shop, grid) => g.hand.screenCap(code, shop, grid));
    this.rng = new Rng((this.seed = newSeed()));
    this.fitArea();
    this.pickHero(g.hero);
    this.openHeroes();
  }

  // ---- arena ------------------------------------------------------------------

  /** How far below the arena's edge things appear, to clear the panels. */
  get top(): number {
    return this.g.touch ? TOP_TOUCH : TOP;
  }

  /** Locks the mode to what is on screen now. Called again when the window changes size. */
  fitArea(): void {
    this.area = { x: Math.round(window.scrollX), y: Math.round(window.scrollY) + this.g.bar, w: document.documentElement.clientWidth || window.innerWidth, h: window.innerHeight - this.g.bar };
    for (const f of this.foes) this.keepIn(f, 14);
    this.keepIn(this.g.player, this.g.player.r);
  }

  keepIn(p: { x: number; y: number }, r: number): void {
    const a = this.area;
    p.x = clamp(p.x, a.x + r, a.x + a.w - r);
    p.y = clamp(p.y, a.y + r, a.y + a.h - r);
  }

  private onScreen(b: Block): boolean {
    const a = this.area;
    return b.x < a.x + a.w && b.x + b.w > a.x && b.y < a.y + a.h && b.y + b.h > a.y;
  }

  /** Pages packed with pictures leave no room to run, so the biggest ones become ground. */
  private clearRoom(): void {
    const { world: w } = this.g;
    const a = this.area;
    const open = (): number => {
      let n = 0;
      let all = 0;
      for (let y = a.y + 20; y < a.y + a.h; y += 32) {
        for (let x = a.x + 20; x < a.x + a.w; x += 32) {
          all++;
          if (w.circleFree(x, y, this.g.player.r + 2)) n++;
        }
      }
      return n / Math.max(1, all);
    };
    const solid = w.query(a.x, a.y, a.x + a.w, a.y + a.h, []).filter((b) => b.solid && !b.flat && b.alive && b.kind !== 'ad' && this.onScreen(b));
    solid.sort((p, q) => q.w * q.h - p.w * p.h);
    for (const b of solid) {
      if (open() >= 0.5) return;
      b.flat = true;
      this.flattened.push(b);
    }
  }

  private unflatten(): void {
    for (const b of this.flattened) b.flat = false;
    this.flattened = [];
  }

  // ---- runs and waves -----------------------------------------------------------

  private reset(): void {
    this.g.mend();
    this.unflatten();
    this.rng = new Rng((this.seed = this.newSeed()));
    this.wave = 0;
    this.pickHero(this.hero);
    this.bytes = this.rules.tune.startBytes;
    this.earned = this.kills = this.g.coinsMade = 0;
    this.arms = [];
    for (const id of this.boostIds) this.boosts[id] = 0;
    this.plus = {};
    this.revived = false;
    this.fans = 0;
    this.blockT = 0;
    this.wares = [];
    this.locked = false;
    this.paid = this.owed = this.noted = 0;
    this.clearField();
    this.g.player.dead = false;
  }

  /** Drops this run and asks for a hero and a first weapon again. */
  /** Word of the others has come, for the page at the end. */
  rallied(): void { if (this.phase === 'end') this.redraw(); }

  restart(): void {
    this.g.rally?.leave();
    this.reset();
    this.openHeroes();
  }

  /** The player is on the field, not on a card screen. */
  get running(): boolean {
    return this.phase === 'fight' || this.phase === 'sweep' || this.phase === 'fall';
  }

  /** Whether a finger put down here takes the thumb stick. */
  steers(x: number, y: number): boolean {
    return this.running && !this.ui.onPause(x, y);
  }

  private clearField(): void {
    this.foes = [];
    this.shots = [];
    this.balls = [];
    this.zones = [];
    this.bursts = [];
    this.pins = [];
    this.bugs = [];
    this.beams = [];
    this.born = [];
    this.boss = null;
    this.warns = [];
    this.queue = [];
    this.arcs = [];
    this.bolts = [];
    this.act.clear();
    this.special.clear();
    this.mods?.clear();
    this.g.pickups.length = 0;
  }

  private startRun(first: string): void {
    const { rally } = this.g;
    // With friends everybody gets the same waves, and begins when all do.
    if (rally) return rally.ready(this.hero, (seed) => { this.rng = new Rng((this.seed = seed)); this.beginRun(first); });
    this.beginRun(first);
  }
  private beginRun(first: string): void {
    // Not on somebody else's page, where the lobby's shelves are out of reach, nor in a race or with a mod.
    this.along = new Along(boosts, { off: !this.g.solo || !!this.g.rally || this.rules.modded });
    this.kit = { ...this.along.boosts };
    if (this.kit.health) this.hp = this.maxHp = Math.round(this.maxHp * times(this.kit, 'health'));
    this.mods?.runStart();
    this.arms = [{ id: first, level: 1, cd: 0 }];
    // Two hands more, so one more weapon to begin with.
    const second = HEROES[this.hero].slots ? this.rules.starters.filter((id) => id !== first) : [];
    if (second.length) this.arms.push({ id: this.rng.pick(second), level: 1, cd: 0 });
    this.clearRoom();
    const p = this.g.player;
    const a = this.area;
    const spot = this.g.world.findFree(a.x + a.w / 2, a.y + a.h / 2, p.r + 2, Math.max(a.w, a.h) / 2);
    if (spot) {
      p.x = spot.x;
      p.y = spot.y;
    }
    this.keepIn(p, p.r);
    this.startWave();
  }

  private startWave(): void {
    const spec = waveSpec(this.rules, this.wave, this.seed);
    const { tune } = this.rules;
    const secs = spec.secs * tune.waveTime;
    this.clearField();
    this.ui.screen(null);
    this.keys = {};
    this.phase = 'fight';
    this.t = 0;
    this.left = secs;
    this.graceT = 1;
    this.calmT = 9;
    if (this.count('hardReset')) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * ITEM.hardReset);
    const room = clamp((this.area.w * this.area.h) / (1360 * 820), this.g.touch ? MIN_ROOM_TOUCH : MIN_ROOM, 1);
    // On a phone the missing foes would leave too little to buy, so each one drops more.
    const cookies = this.count('thirdParty');
    this.worth = (this.g.touch ? 1 / Math.sqrt(room) : 1) * tune.bytes * (this.hero === 'raccoon' ? 1 + TRASH.bytes : 1) * (1 + cookies * ITEM.thirdParty.bytes);
    const crowd = tune.crowd * (1 + cookies * ITEM.thirdParty.crowd);
    const kinds: string[] = [];
    for (const kind of Object.keys(spec.foes)) {
      if (kind === 'boss' || kind === 'wheel' || isSpecial(kind) || !spec.foes[kind]) continue;
      for (let i = Math.max(1, Math.round(spec.foes[kind] * room * crowd)); i > 0; i--) kinds.push(kind);
    }
    this.rng.shuffle(kinds);
    // They come in small groups that get closer together, and the last one leaves time to fight.
    const span = secs * 0.82;
    let i = 0;
    while (i < kinds.length) {
      const at = 0.4 + span * Math.pow(i / kinds.length, 0.9);
      const n = 2 + this.rng.int(3);
      for (let k = 0; k < n && i < kinds.length; k++, i++) this.queue.push({ at: at + k * 0.12, kind: kinds[i] });
    }
    for (let i = 0; i < (spec.foes.wheel || 0); i++) this.queue.push({ at: WHEEL.at + i * 6, kind: 'wheel' });
    // The boss waits until the wave's title is gone.
    for (const kind of Object.keys(spec.foes)) {
      if (BOSSES.includes(kind)) this.queue.push({ at: 2.2, kind });
      else if (isSpecial(kind)) for (let i = 0; i < spec.foes[kind]; i++) this.queue.push({ at: SPECIAL_AT.first + i * SPECIAL_AT.next, kind });
    }
    this.queue.sort((p, q) => p.at - q.at);
    this.act.fresh.begin();
    this.g.banner(say(T.tide.wave, { n: this.wave + 1 }), this.hero === 'platypus' ? say(T.tide.borrowed, { name: T.tide.heroes[this.role].name, tag: T.tide.heroes[this.role].tag }) : this.hint());
    this.g.audio.play('siren');
    this.mods?.tell('waveStart');
  }

  /** How many foes there may be at once. */
  private get most(): number {
    const [from, to] = this.g.touch ? MAX_FOES_TOUCH : MAX_FOES;
    return Math.round(from + (to - from) * clamp((this.wave - LATE_FROM) / (this.rules.waves.length - 1 - LATE_FROM), 0, 1));
  }

  private bossWave(): boolean {
    const { foes } = waveSpec(this.rules, this.wave, this.seed);
    return BOSSES.some((k) => foes[k]);
  }

  private hint(): string {
    if (this.wave < this.rules.waves.length) return (swapped(this.rules, this.wave, this.seed) ? T.tide.newHints : T.tide.hints)[this.wave];
    return T.tide.endlessHint;
  }

  private endWave(): void {
    const g = this.g;
    this.phase = 'sweep';
    this.g.rally?.tell(this.wave + 1, this.kills);
    this.phaseT = 1.1;
    for (const f of this.foes) g.burst(f.x, f.y - HAND_Z, 6, COLORS.white, 160, 4);
    let lost = 0;
    for (const k of g.pickups) if (k.type === 'coin') lost += k.value;
    const bonus = waveBonus(this.wave) + Math.ceil(lost / 2) + this.count('cashBack') * ITEM.cashBack + (this.count('piggyBank') ? Math.min(ITEM.piggyBank.max, Math.floor(this.bytes * ITEM.piggyBank.share)) : 0);
    this.clearField();
    this.gain(bonus);
    g.coin(waveCoins(this.wave + 1), g.player.x, g.player.y - 40);
    g.banner(T.tide.cleared, say(T.tide.clearedSub, { n: this.wave + 1, bonus }));
    g.audio.play('ok');
    this.mods?.tell('waveEnd');
  }

  private gain(n: number): void {
    this.bytes += n;
    this.earned += n;
  }

  private finish(won: boolean): void {
    this.phase = 'end';
    const waves = won ? this.rules.waves.length : this.wave;
    // On somebody else's page there is no scoreboard. Whoever goes on after the last wave gets the later one written down.
    if (this.g.solo) this.noted = scored({ g: 'tide', r: won ? 'won' : 'lost', u: 'wave', n: [won ? waves : waves + 1], h: this.hero, ...(this.along?.any ? { k: true as const } : {}) }, this.noted);
    if (won) this.g.coin(TIDE_COINS.won, this.g.player.x, this.g.player.y - 40);
    const reward = Math.min(MAX_REWARD, Math.floor(this.earned / 10));
    const pay = reward - this.paid;
    this.paid = reward;
    let open = true;
    this.g.rally?.tell(waves, this.kills, true);
    this.clearField();
    const show = (best: number | null) => {
      this.redraw = () => show(best);
      this.keys = {
        KeyR: () => this.restart(),
      };
      if (!this.g.solo) this.keys.KeyE = () => this.g.leaveTide();
      Object.assign(this.keys, this.hallKeys());
      // Among friends the last wave is the last.
      if (won && !this.g.rally) {
        this.keys.KeyC = () => {
          open = false;
          this.openShop();
        };
      }
      this.ui.screen({
        title: won ? T.tide.wonTitle : say(T.tide.lostTitle, { n: this.wave + 1 }),
        lead: won ? T.tide.wonLead : T.tide.lostLead,
        lost: !won,
        notes: [
          ...(this.g.rally?.lines((n) => say(T.tide.wave, { n })) ?? []),
          say(T.tide.kills, { n: this.kills }),
          say(this.g.solo ? T.tide.soloIncome : T.tide.income, { bytes: this.earned, n: reward }),
          best === null ? '' : best > 0 ? say(this.g.solo ? T.tide.soloBest : T.tide.best, { n: best }) : this.g.solo ? T.tide.soloFirst : T.tide.first,
          this.rules.modded ? '' : `${COIN_WORDS[lang].got(this.g.coinsMade)} · ${COIN_WORDS[lang].have(coins())}`,
        ].filter(Boolean),
        acts: [...this.hallActs(), ...(won && !this.g.rally ? [{ key: 'KeyC', cap: 'C', label: T.tide.endless }] : []), { key: 'KeyR', cap: 'R', label: T.tide.again }, ...(this.g.solo ? [] : [{ key: 'KeyE', cap: 'E', label: T.tide.toCity }])],
      });
    };
    show(null);
    this.g.record(waves, this.kills, pay).then((best) => {
      if (open && this.phase === 'end') show(best);
    });
  }

  /** The way back to the level hall, on pages that have one. */
  private hallKeys(): Record<string, () => void> {
    return this.g.toHall ? { Escape: this.g.toHall } : {};
  }

  private hallActs(): Act[] {
    return this.g.toHall ? [{ key: 'Escape', cap: T.esc, label: T.tide.toHall, quiet: true }] : [];
  }

  /** The language changed. */
  relabel(): void {
    this.ui.relabel();
    if (this.phase === 'pick' || this.phase === 'shop' || this.phase === 'end') this.redraw();
  }

  // ---- card screens ---------------------------------------------------------------

  private openHeroes(): void {
    this.phase = 'pick';
    this.keys = this.g.solo ? this.hallKeys() : { Escape: () => this.g.leaveTide() };
    const ids = Object.keys(HEROES) as HeroId[];
    const at = ids.indexOf(this.hero);
    const go = (to: number) => () => {
      this.pickHero(ids[(to + ids.length) % ids.length]);
      this.g.audio.play('door');
      this.openHeroes();
    };
    const wide = this.ui.heroRow;
    const moves: [string[], number][] = [[['ArrowLeft', 'KeyA'], -1], [['ArrowRight', 'KeyD'], 1], [['ArrowUp', 'KeyW'], -wide], [['ArrowDown', 'KeyS'], wide]];
    for (const [codes, by] of moves) for (const code of codes) this.keys[code] = go(at + by);
    ids.forEach((id, i) => (this.keys['hero:' + id] = go(i)));
    this.keys.KeyO = () => this.g.controls();
    this.keys.KeyE = this.keys.Enter = this.keys.Space = () => {
      this.g.audio.play('ok');
      this.openPick();
      this.ui.unsettle();
    };
    this.redraw = () => this.openHeroes();
    const text = T.tide.heroes[this.hero];
    // A phone has no room for all of them at once.
    const size = this.ui.heroPage;
    const pages = Math.ceil(ids.length / size);
    const page = Math.floor(at / size);
    if (pages > 1) this.keys.KeyQ = go(at + size);
    this.ui.screen({
      title: T.tide.title,
      lead: pad ? say(T.pad.heroLead) : this.g.touch ? T.tide.heroTap : say(T.tide.heroLead),
      heroes: ids.slice(page * size, (page + 1) * size).map((id) => ({ id, pic: portrait(heroArt(id) || this.g.art), name: T.tide.heroes[id].name })),
      hero: { ...text, id: this.hero, cost: say(text.cost, { n: Math.round(HEROES[this.hero].damage * 100) + '%' }) },
      acts: [...(this.g.solo ? this.hallActs() : [{ key: 'Escape', cap: T.esc, label: T.tide.toCity, quiet: true }]), ...(pages > 1 ? [{ key: 'KeyQ', cap: 'Q', label: say(T.tide.heroPage, { n: page + 1, all: pages }), quiet: true }] : []), ...(pad || this.g.touch ? [] : [{ key: 'KeyO', cap: 'O', label: T.keys.title, quiet: true }]), { key: 'KeyE', cap: 'E', label: T.tide.heroNext }],
    });
  }

  private pickHero(id: HeroId): void {
    this.hero = this.role = id;
    this.g.dress(heroArt(id));
    this.hp = this.maxHp = Math.max(10, Math.round(this.rules.player.hp * HEROES[id].hp));
  }

  private openPick(): void {
    this.phase = 'pick';
    this.keys = {
      Escape: () => {
        this.openHeroes();
        this.ui.unsettle();
      },
    };
    this.redraw = () => this.openPick();
    const { starters } = this.rules;
    starters.forEach((id, i) => (this.keys['Digit' + (i + 1)] = () => this.startRun(id)));
    this.ui.screen({
      title: T.tide.title,
      lead: say(this.g.touch && !pad ? T.tide.touchLead : T.tide.pickLead),
      cards: starters.map((id, i) => ({ key: 'Digit' + (i + 1), tag: T.tide.weaponTag, tone: 'arm', level: 1, pic: this.armPic(id), name: this.weaponText(id).name, about: this.weaponText(id).about })),
      acts: [{ key: 'Escape', cap: T.esc, label: T.tide.otherHero, quiet: true }],
    });
  }

  private armPic(id: string): Pic {
    return armPic(id, this.rules.own.weapons[id]);
  }

  private weaponText(id: string): { name: string; short: string; about: string } {
    const w = this.rules.own.weapons[id];
    return w ? { name: wordsOf(w.name), short: wordsOf(w.short), about: wordsOf(w.about) } : T.tide.weapons[id as WeaponId];
  }

  private boostText(id: string): { name: string; about: string; cost?: string } {
    const b = this.rules.own.boosts[id];
    return b ? { name: wordsOf(b.name), about: wordsOf(b.about) } : T.tide.boosts[id as BoostId];
  }

  private itemPic(id: string): Pic {
    return itemPic(id, this.rules.own.boosts[id]);
  }

  /** How many of an item the player has, with those that mods' boosts stand for. */
  private count(id: BoostId): number {
    return this.boosts[id] + (this.plus[id] || 0);
  }

  /** The sum of what all items give to a stat. */
  stat(stat: Stat): number {
    let n = 0;
    for (const [id, each] of GIVERS[stat]) n += each * this.count(id as BoostId);
    n += this.kit[ADDS[stat]] ?? 0;
    if (stat === 'haste') n += this.act.last.haste + this.act.fresh.haste;
    if (stat === 'range') n += this.act.fresh.reach;
    const [low, high, modded] = STAT_RANGE[stat] || [-99, 99, 99];
    n = clamp(n, low, this.rules.modded ? modded : high);
    return stat === 'multi' ? Math.floor(n) : n;
  }

  /** The player passes over blocks. */
  get flies(): boolean {
    return !!HEROES[this.hero].flies || this.act.fresh.winged;
  }

  /** A hero's picture. */
  face(id: HeroId): Pic {
    return portrait(heroArt(id) || this.g.art);
  }

  /** Neither heavy nor one of a kind. */
  small(f: Foe): boolean {
    return !this.rules.foes[f.kind].heavy && !isSpecial(f.kind);
  }

  /** How much faster the player moves, with what helps only for a moment. */
  private pace(): number {
    const extra = (this.count('backKey') && this.calmT < ITEM.backKey.secs ? ITEM.backKey.speed : 0) + this.early() + (this.low() ? ITEM.lowBattery.speed : 0);
    return 1 + (extra ? Math.min(MAX_DASH, this.stat('speed') + extra) : this.stat('speed')) + this.act.rush;
  }

  /** Low battery mode is on. */
  private low(): boolean {
    return !!this.count('lowBattery') && this.hp < this.maxHp * ITEM.lowBattery.below;
  }

  /** All weapons are ready again. */
  rearm(): void {
    for (const a of this.arms) a.cd = Math.min(a.cd, 0);
  }

  /** Extra damage of all weapons. */
  power(): number {
    const { foes, damage, max } = ITEM.fanCount;
    const fans = this.count('fanCount') ? Math.min(max, Math.floor(this.fans / foes) * damage) : 0;
    return this.stat('damage') + HEROES[this.hero].damage + this.act.last.power + fans + (this.low() ? ITEM.lowBattery.damage : 0);
  }

  /** The bonus at the start of a wave. */
  early(): number {
    return this.phase === 'fight' && this.t < ITEM.preLoad.secs ? this.count('preLoad') * ITEM.preLoad.bonus : 0;
  }

  private priced(base: number): number {
    return Math.round(base * (1 + this.rules.tune.priceGrowth * this.wave));
  }

  private stock(): void {
    const arms = this.weaponIds.filter((id) => {
      const own = this.arms.find((a) => a.id === id);
      return own ? own.level < MAX_LEVEL : this.arms.length < this.slots;
    });
    // With many weapons to choose from, those at hand must still come up.
    const mine = this.rng.shuffle(arms.filter((id) => this.arms.some((a) => a.id === id)));
    const others = this.rng.shuffle(arms.filter((id) => !mine.includes(id)));
    const n = Math.min(arms.length, 1 + this.rng.int(2));
    const weapons: string[] = [];
    while (weapons.length < n) weapons.push((mine.length && (!others.length || this.rng.next() < RAISE_ODDS * this.arms.length) ? mine : others).pop()!);
    this.wares = [];
    for (const weapon of weapons) {
      const own = this.arms.find((a) => a.id === weapon);
      this.offer({ weapon }, own ? UPGRADE_PRICE[own.level + 1] : this.rules.tune.weaponPrice);
    }
    const taken = this.arms.length >= this.slots;
    if (this.boosts.dockStation < this.rules.boosts.dockStation.max && this.rng.next() < (taken ? SLOT_OFFER.full : SLOT_OFFER.free)) {
      this.offer({ boost: 'dockStation' }, this.rules.boosts.dockStation.price + SLOT_OFFER.step * this.boosts.dockStation);
    }
    for (const boost of this.pickItems(4 - this.wares.length)) this.offer({ boost }, this.rules.boosts[boost].price);
    this.reprice();
  }

  private offer(what: Ware['what'], base: number): void {
    this.wares.push({ what, price: 0, full: this.priced(base), sold: false });
  }

  /** Money off counts at once, also for what is on the counter. */
  private reprice(): void {
    for (const w of this.wares) if (!w.sold) w.price = Math.round(w.full * (1 - this.stat('sale')));
  }

  /** Different items: first how rare, then which one. */
  private pickItems(n: number): string[] {
    const tiers: string[][] = [[], [], []];
    // Weapon slots have odds of their own.
    for (const id of this.boostIds) if (id !== 'dockStation' && this.boosts[id] < this.rules.boosts[id].max) tiers[this.rules.boosts[id].tier].push(id);
    const odds = tierOdds(this.wave + 1);
    if (this.count('forYou')) for (const k of [1, 2]) odds[k] *= ITEM.forYou;
    for (const k of [1, 2]) odds[k] *= times(this.kit, 'rare');
    const out = this.rules.fresh.filter((id) => !this.boosts[id]).slice(0, n);
    for (const from of tiers) from.splice(0, from.length, ...from.filter((id) => !out.includes(id)));
    while (out.length < n) {
      const open = odds.map((w, k) => (tiers[k].length ? w : 0));
      let at = this.rng.next() * open.reduce((a, b) => a + b, 0);
      if (!at) break;
      const k = open.findIndex((w) => (at -= w) < 0);
      const from = tiers[Math.max(0, k)];
      out.push(...from.splice(this.rng.int(from.length), 1));
    }
    return out;
  }

  private openShop(): void {
    this.phase = 'shop';
    this.rerolled = 0;
    if (!this.locked || !this.wares.some((w) => !w.sold)) this.stock();
    this.locked = false;
    this.drawShop();
  }

  private drawShop(): void {
    this.redraw = () => this.drawShop();
    const cards = this.wares.map((w, i): Card => {
      const key = 'Digit' + (i + 1);
      const off = w.sold || w.price > this.bytes || !this.fits(w);
      const price = w.price;
      if ('boost' in w.what) {
        const id = w.what.boost;
        const { tier } = this.rules.boosts[id];
        return { key, tag: w.sold ? T.tide.soldTag : T.tide.tiers[tier], tone: 'boost', tier, pic: this.itemPic(id), ...this.boostText(id), price, off };
      }
      const id = w.what.weapon;
      const s = this.weaponText(id);
      const own = this.arms.find((a) => a.id === id);
      if (w.sold || !own) return { key, tag: w.sold ? T.tide.soldTag : T.tide.newTag, tone: 'arm', level: 1, pic: this.armPic(id), name: s.name, about: s.about, price, off };
      const d = (l: number) => Math.round(this.rules.weapons[id].dmg * LEVEL_MULT[l]);
      const one = extra(own.level + 1) > extra(own.level);
      const text = one && id === 'shield' ? T.tide.upgradeShield : one && id === 'webCrawler' ? T.tide.upgradeCrawler : T.tide.upgrade;
      return { key, tag: say(T.tide.levelTag, { n: own.level + 1 }), tone: 'up', level: own.level + 1, pic: this.armPic(id), name: s.name, about: say(text, { from: d(own.level), to: d(own.level + 1) }), price, off };
    });
    // Dice make one of them free.
    const free = this.kit.reroll >= 1, reroll = free ? 0 : rerollPrice(this.wave + 1) + this.rerolled * 2;
    this.keys = {
      KeyR: () => {
        if (this.bytes < reroll) return this.g.audio.play('fail');
        this.bytes -= reroll;
        if (free) { use(this.kit, 'reroll'); this.along!.used('reroll'); } else this.rerolled++;
        this.stock();
        this.g.audio.play('door');
        this.drawShop();
      },
      KeyL: () => {
        this.locked = !this.locked;
        this.g.audio.play('door');
        this.drawShop();
      },
      KeyE: () => {
        this.wave++;
        this.startWave();
      },
      KeyT: () => this.drawSheet(),
      Escape: () => this.g.pauseTide(),
    };
    this.wares.forEach((_, i) => (this.keys['Digit' + (i + 1)] = () => this.buy(i)));
    this.ui.screen({
      title: say(T.tide.shopTitle, { n: this.wave + 1 }),
      bytes: this.bytes,
      cards,
      notes: [
        say(T.tide.hp, { hp: Math.ceil(this.hp), max: this.maxHp }),
        this.slotNote(),
      ],
      weapons: this.g.touch ? undefined : this.ownArms(),
      items: this.owned(),
      acts: [
        { key: 'KeyR', cap: 'R', label: say(T.tide.reroll, { n: reroll }), off: this.bytes < reroll },
        { key: 'KeyL', cap: 'L', label: this.locked ? T.tide.locked : T.tide.lock },
        { key: 'KeyT', cap: 'T', label: T.tide.sheet },
        { key: 'KeyE', cap: 'E', label: say(T.tide.nextWave, { n: this.wave + 2 }) },
      ],
    });
  }

  private owned(): Item[] {
    return this.boostIds.filter((id) => this.boosts[id]).map((id) => ({ id, pic: this.itemPic(id), n: this.boosts[id], tier: this.rules.boosts[id].tier, ...this.boostText(id) }));
  }

  private ownArms(): Item[] {
    return this.arms.map((a) => {
      const s = this.weaponText(a.id);
      return { id: a.id, pic: this.armPic(a.id), n: 1, tier: a.level - 1, name: say(T.tide.ownWeapon, { name: s.name, n: a.level }), about: s.about };
    });
  }

  /** Health, weapons and items for the pause menu. */
  gear(): HTMLElement {
    return this.ui.gear(T.tide.heroes[this.hero].name + ' · ' + say(T.tide.hp, { hp: Math.max(0, Math.ceil(this.hp)), max: this.maxHp }) + ' · ' + this.slotNote(), this.ownArms(), this.owned());
  }

  private slotNote(): string {
    return say(T.tide.slots, { n: this.arms.length, max: this.slots });
  }

  /** What a gamepad can choose from, while cards are shown. */
  choice(): Choice | null {
    if (this.phase !== 'pick' && this.phase !== 'shop' && this.phase !== 'end') return null;
    const { kind } = this.ui, shop = this.phase === 'shop';
    return { id: kind + this.wave, ...this.ui.spots(), grid: 'ArrowLeft' in this.keys, shop, menu: shop };
  }

  /** What can be looked at in the pause menu. */
  gearSpots(): HTMLElement[] {
    return this.ui.gearSpots();
  }

  /** The mouse or a finger is here while the game is paused. */
  point(x: number, y: number): void {
    this.ui.pointGear(x, y);
  }

  /** What all items add up to. */
  private drawSheet(picked?: string): void {
    this.redraw = () => this.drawSheet(picked);
    const s = T.tide.stats;
    const share = (n: number) => (n > 0 ? '+' : '') + Math.round(n * 100) + '%';
    const back = () => this.drawShop();
    this.keys = { KeyT: back, Escape: back };
    this.ui.screen({
      title: T.tide.sheet,
      bytes: this.bytes,
      stats: [
        [s.health, `${Math.ceil(this.hp)} / ${this.maxHp}`],
        [s.damage, share(this.power())],
        [s.melee, share(this.power() + this.stat('melee'))],
        [s.far, share(this.power() + this.stat('far'))],
        [s.haste, share(this.stat('haste'))],
        [s.crit, share(this.stat('crit')).replace('+', '')],
        [s.range, share(this.stat('range'))],
        [s.armor, share(-this.stat('armor'))],
        [s.dodge, share(this.stat('dodge')).replace('+', '')],
        [s.regen, dec(this.stat('regen'), 1)],
        [s.steal, share(this.stat('steal')).replace('+', '')],
        [s.speed, share(this.stat('speed'))],
        [s.magnet, share(this.stat('magnet'))],
        [s.sale, share(-this.stat('sale'))],
      ],
      weapons: this.ownArms(),
      items: this.owned(),
      picked,
      acts: [{ key: 'KeyT', cap: 'T', label: T.tide.backToShop }],
    });
  }

  /** A new weapon needs an empty slot. */
  private fits(w: Ware): boolean {
    if ('boost' in w.what) return true;
    const id = w.what.weapon;
    return this.arms.length < this.slots || this.arms.some((a) => a.id === id);
  }

  private buy(i: number): void {
    const w = this.wares[i];
    if (w.sold || this.bytes < w.price || !this.fits(w)) return this.g.audio.play('fail');
    this.bytes -= w.price;
    w.sold = true;
    if ('weapon' in w.what) {
      const id = w.what.weapon;
      const own = this.arms.find((a) => a.id === id);
      if (own) own.level++;
      else this.arms.push({ id, level: 1, cd: 0 });
    } else {
      const id = w.what.boost;
      this.boosts[id]++;
      const more = BOOSTS[id as BoostId]?.gives?.maxHp || 0;
      this.maxHp = Math.max(10, this.maxHp + more);
      this.hp = Math.min(this.maxHp, this.hp + Math.max(0, more));
      this.reprice();
      const own = this.rules.own.boosts[id];
      for (const [k, n] of Object.entries(own?.like || {})) this.plus[k as BoostId] = (this.plus[k as BoostId] || 0) + n;
      if (own) this.mods!.bought(id, this.boosts[id]);
      if (id === 'dockStation') this.fillSlot(i);
    }
    this.g.audio.play('coin');
    this.drawShop();
  }

  /** A new slot is no use without a weapon, so the shop puts one where the slot was. */
  private fillSlot(i: number): void {
    const others = this.weaponIds.filter((id) => !this.arms.some((a) => a.id === id) && !this.wares.some((w) => !w.sold && 'weapon' in w.what && w.what.weapon === id));
    if (!others.length) return;
    this.offer({ weapon: this.rng.pick(others) }, this.rules.tune.weaponPrice);
    this.wares[i] = this.wares.pop()!;
    this.reprice();
    // The second click of a double click must not buy it.
    this.ui.unsettle();
  }

  /** Card screens take keys and clicks. */
  private screenInput(): void {
    const inp = this.g.input;
    const over = this.ui.under(inp.mouseX, inp.mouseY);
    if (inp.clicked && over && this.ui.settled()) {
      // A click on an item the player owns tells more about it.
      if (over.startsWith('item:')) return this.drawSheet(over.slice(5));
      if (this.keys[over]) return this.keys[over]();
    }
    if (inp.hit('KeyO')) return this.g.controls();
    for (const code of inp.pressed) {
      const fn = this.keys[code] ?? this.keys[this.g.binds.arrow(code)];
      if (fn) return fn();
    }
  }

  // ---- simulation -------------------------------------------------------------------

  update(dt: number): void {
    const g = this.g;
    g.time += dt;
    if (this.phase === 'pick' || this.phase === 'shop' || this.phase === 'end') this.screenInput();
    else {
      if (g.input.hit('KeyO')) return g.controls();
      if (g.input.hit('Escape') || (g.input.clicked && this.ui.onPause(g.input.mouseX, g.input.mouseY))) return g.pauseTide();
      if (g.binds.hit('mute')) g.audio.muted = !g.audio.muted;
      if (this.phase !== 'fall') this.movePlayer(dt);
      if (this.phase === 'fight') this.fight(dt);
      else if ((this.phaseT -= dt) <= 0) {
        if (this.phase === 'fall') this.finish(false);
        else if (this.wave + 1 === this.rules.waves.length) this.finish(true);
        else this.openShop();
      }
    }
    for (let i = this.arcs.length - 1; i >= 0; i--) if ((this.arcs[i].t -= dt) <= 0) this.arcs.splice(i, 1);
    for (let i = this.beams.length - 1; i >= 0; i--) if ((this.beams[i].t -= dt) <= 0) this.beams.splice(i, 1);
    for (let i = this.bolts.length - 1; i >= 0; i--) if ((this.bolts[i].t -= dt) <= 0) this.bolts.splice(i, 1);
    const names = this.arms.map((a) => ({ label: this.weaponText(a.id).short, level: a.level, pic: this.armPic(a.id) }));
    const n = this.wave + 1;
    const boss = this.phase === 'fight' && this.bossWave();
    const secs = boss ? this.t : this.phase === 'fight' ? this.left : this.phase === 'pick' ? this.rules.waves[0].secs * this.rules.tune.waveTime : 0;
    const label = n > this.rules.waves.length ? say(T.tide.waveEndless, { n }) : say(T.tide.waveOf, { n, total: this.rules.waves.length });
    this.ui.stats(this.hp, this.maxHp, this.bytes, label, secs, !boss && secs <= 5, names, this.slots);
    this.ui.stick(g.input.stick, this.running);
    const b = this.boss;
    this.ui.boss(b && this.phase === 'fight' ? { name: b.kind === 'boss' ? T.tide.boss : T.tide.names[b.kind as SpecialFoe], left: b.hp / b.maxHp, shut: b.state === 'guard' && b.kind !== 'trapSub' } : null);
  }

  private fight(dt: number): void {
    this.t += dt;
    this.left -= dt;
    this.graceT -= dt;
    this.calmT += dt;
    this.blockT -= dt;
    this.stealLeft = Math.min(STEAL_PER_SEC, this.stealLeft + STEAL_PER_SEC * dt);
    this.hp = Math.min(this.maxHp, this.hp + this.healing() * dt);
    this.mods?.step(dt);
    if (this.phase !== 'fight') return;
    this.spawn(dt);
    this.late.fresh.step(dt);
    this.moveFoes(dt);
    if (this.phase !== 'fight') return;
    this.special.step(dt);
    if (this.phase !== 'fight') return;
    if (!this.special.halt) this.moveBalls(dt);
    if (this.phase !== 'fight') return;
    if (!this.special.mute) this.fire(dt);
    if (this.phase !== 'fight') return;
    this.act.step(dt);
    if (this.phase !== 'fight') return;
    this.moveShots(dt);
    if (this.phase !== 'fight') return;
    this.watchPins(dt);
    const bursts = this.bursts;
    this.bursts = [];
    for (const b of bursts) for (const f of this.foes) if (!f.dead && this.gap(f, b.x, b.y) < b.r) this.hit(f, b.dmg, 120, f.x - b.x, f.y - b.y);
    this.foes = this.foes.filter((f) => !f.dead);
    this.foes.push(...this.born);
    this.born = [];
    this.collect(dt);
    if (this.bossWave() ? this.boss?.dead : this.left <= 0) this.endWave();
  }

  /** Health per second right now. */
  private healing(): number {
    const { heal, after } = ITEM.softReload;
    const rest = this.calmT > after ? this.count('softReload') * heal : 0;
    return Math.min(STAT_RANGE.regen![this.rules.modded ? 2 : 1], this.stat('regen') + rest);
  }

  private movePlayer(dt: number): void {
    const { binds } = this.g;
    const p = this.g.player;
    const push = this.g.hand.walk() ?? this.g.input.push();
    const side = push ? push.x : +binds.down('right') - +binds.down('left');
    const my = push ? push.y : +binds.down('down') - +binds.down('up');
    const mx = this.phase === 'fight' && this.special.fresh.mixed ? -side : side;
    p.moving = mx !== 0 || my !== 0;
    if (p.moving) {
      const sp = (this.rules.player.speed * HEROES[this.hero].speed * this.pace() * this.drag()) / Math.max(1, hyp(mx, my));
      p.x += mx * sp * (this.hero === 'crab' ? 1 + SNIP.side : 1) * dt;
      p.y += my * sp * dt;
      p.walk += dt;
      // Look where you walk unless a weapon has something to aim at.
      if (!this.foes.length) p.angle = Math.atan2(my, mx);
    }
    this.keepIn(p, p.r);
    p.flies = this.flies;
    if (!p.flies) this.g.world.resolve(p, p.r);
    this.hovers = !!p.flies && !!this.g.world.solidAt(p.x, p.y);
  }

  /** Less than 1 while the player stands on a captcha. */
  private drag(): number {
    const p = this.g.player;
    const h = CAPTCHA.size / 2;
    return this.zones.some((z) => z.t >= 0 && Math.abs(z.x - p.x) < h && Math.abs(z.y - p.y) < h) ? CAPTCHA.slow : this.special.drag * this.late.fresh.drag;
  }

  private spawn(dt: number): void {
    while (this.queue.length && this.queue[0].at <= this.t && this.foes.length + this.warns.length < this.most) {
      const { kind } = this.queue.shift()!;
      const at = this.place(kind);
      if (at) this.warns.push({ kind, x: at.x, y: at.y, t: WARN_SECS });
    }
    for (let i = this.warns.length - 1; i >= 0; i--) {
      const w = this.warns[i];
      if ((w.t -= dt) > 0) continue;
      this.warns.splice(i, 1);
      this.addFoe(w.kind, w.x, w.y);
      this.g.puff(w.x, w.y - 12, 'ring', 26, '#9db8ff', 0.25);
    }
  }

  /** Where a foe enters: an ad slot on the page, or the edge of the screen. */
  place(kind: string): { x: number; y: number } | null {
    const a = this.area;
    const p = this.g.player;
    const w = this.g.world;
    const r = this.rng;
    if (BOSSES.includes(kind)) return { x: a.x + a.w / 2, y: a.y + this.bossTop() };
    if (kind === 'note') return { x: a.x + a.w - 40 - r.range(0, 60), y: a.y + 110 + r.range(0, 40) };
    if (kind === 'banner') return { x: r.next() < 0.5 ? a.x + 70 : a.x + a.w - 70, y: clamp(p.y + r.range(-90, 90), a.y + 60, a.y + a.h - 24) };
    const ads = w.query(a.x, a.y, a.x + a.w, a.y + a.h, []).filter((b) => b.kind === 'ad' && b.alive && !b.gone && this.onScreen(b));
    for (let k = 0; k < 8; k++) {
      let x: number;
      let y: number;
      if (ads.length && k < 2 && r.next() < 0.45) {
        const b = r.pick(ads);
        x = b.x + r.next() * b.w;
        y = b.y + b.h + b.wall + 18;
      } else {
        const side = r.int(4);
        x = side === 0 ? a.x + 26 : side === 1 ? a.x + a.w - 26 : a.x + r.next() * a.w;
        // The top strip lies under the panels, so nobody pops up there.
        y = side === 2 ? a.y + this.top : side === 3 ? a.y + a.h - 16 : a.y + r.range(this.top, a.h);
      }
      const s = w.findFree(x, y, 15, 200);
      if (!s) continue;
      s.x = clamp(s.x, a.x + this.rules.foes[kind].rx + 6, a.x + a.w - this.rules.foes[kind].rx - 6);
      if (s.x < a.x + 14 || s.y < a.y + this.top - 10 || s.x > a.x + a.w - 14 || s.y > a.y + a.h - 10) continue;
      if (dist(s.x, s.y, p.x, p.y) > 180) return s;
    }
    return null;
  }

  addFoe(kind: string, x: number, y: number, later = false): Foe {
    // The elite and the boss have the health they need for the wave they first come in.
    const first = kind === 'wheel' || kind === 'lootBox' ? 4 : kind === 'boss' || kind === 'trapSub' ? LATE_FROM : 0;
    const hp = (this.rules.foes[kind].hp * (BOSSES.includes(kind) && this.g.touch ? BOSS_TOUCH_HP : 1) * hpGrowth(this.rules, this.wave)) / hpGrowth(this.rules, Math.min(first, this.wave));
    const f: Foe = {
      id: this.nextId++, kind, x, y, hp, maxHp: hp, vx: 0, vy: 0, state: kind === 'banner' ? 'aim' : kind === 'boss' ? 'guard' : 'chase',
      t: kind === 'boss' ? BOSS.guard : LANE_SECS, dir: 0, cd: 0, stuckT: 0, wall: null, detourT: 0, detour: 0, shieldT: 0, lagT: 0, hitT: -9, walk: Math.random(),
      text: kind === 'banner' ? this.rng.pick(T.tide.banners) : kind === 'chatLine' ? this.rng.pick(T.tide.chats) : '', dead: false, hitPlayer: false,
      fireT: this.rng.range(1, 2.2), addsT: BOSS.addsEvery, prize: 0, tricked: false,
    };
    if (BOSSES.includes(kind)) this.boss = f;
    if (isSpecial(kind)) this.special.born(f);
    if (isLate(kind)) this.late.born(f);
    if (kind === 'banner') f.dir = x < this.area.x + this.area.w / 2 ? 1 : -1;
    (later ? this.born : this.foes).push(f);
    return f;
  }

  private moveFoes(dt: number): void {
    const p = this.g.player;
    const foes = this.foes;
    this.special.calmDown();
    for (const f of foes) {
      if (this.special.halt && f.kind !== 'stopLight') continue;
      f.cd -= dt;
      f.shieldT -= dt;
      f.lagT -= dt;
      if (f.fastT) f.fastT = Math.max(0, f.fastT - dt);
      const s = this.rules.foes[f.kind];
      if (f.stunT && f.stunT > 0 && !s.heavy) {
        f.stunT -= dt;
        continue;
      }
      f.walk += dt;
      const own = this.rules.own.foes[f.kind];
      // A push from a hammer or shield wears off quickly.
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      const k = Math.max(0, 1 - 7 * dt);
      f.vx *= k;
      f.vy *= k;
      if (f.dead) continue;
      const fromX = f.x;
      const fromY = f.y;
      if (own?.step) {
        this.mods!.foeStep(f, own, dt);
        if (this.phase !== 'fight') return;
        if (f.dead) continue;
      }
      if (own?.move === 'none') {
        if (!s.flies && (f.x !== fromX || f.y !== fromY)) this.g.world.resolve(f, 12);
      } else if (f.kind === 'banner') this.moveBanner(f, dt);
      else if (f.kind === 'boss') this.moveBoss(f, dt);
      else if (f.kind === 'wheel') this.moveWheel(f, dt);
      else if (f.kind === 'timer' && f.state === 'aim') this.countDown(f, dt);
      else if (isSpecial(f.kind)) this.special.move(f, dt);
      else if (isLate(f.kind)) this.late.move(f, s.speed * this.foePace(f), this.act.more.seen || this.act.last.seen || this.act.fresh.seen || p, dt);
      else {
        let speed = s.speed * this.foePace(f);
        const seen = this.act.more.seen || this.act.last.seen || this.act.fresh.seen || p;
        let a = Math.atan2(seen.y - f.y, seen.x - f.x);
        if (f.kind === 'note') a += Math.sin(this.t * 3 + f.id) * 0.5;
        else if (f.detourT > 0) {
          f.detourT -= dt;
          a = f.detour;
        }
        const ox = f.x;
        const oy = f.y;
        const d = dist(f.x, f.y, seen.x, seen.y);
        if (f.kind === 'timer' && d < TIMER.near) {
          f.state = 'aim';
          f.t = TIMER.secs;
        }
        if (f.kind === 'video' || f.kind === 'captcha') {
          // These keep their distance and work from there.
          const far = f.kind === 'video' ? VIDEO.range : 230;
          if (f.kind === 'video') this.film(f, dt);
          else this.askCaptcha(f, dt);
          if (f.state === 'aim') speed = 0;
          else if (d < far - 70) a += Math.PI;
          else if (d < far) speed = 0;
        }
        if (d > 14 && speed) {
          f.x += Math.cos(a) * speed * dt;
          f.y += Math.sin(a) * speed * dt;
        }
        if (!s.flies && speed) this.bump(f, a, ox, oy, speed * dt, dt);
        else if (!s.flies && !this.hovers) this.g.world.resolve(f, 12);
      }
      if (this.phase !== 'fight') return;
      if (!s.heavy) this.keepIn(f, 12);
      if (s.touch && !f.dead && this.special.parts(f).some((q) => Math.abs(q.x - p.x) < s.rx * (f.size || 1) + 9 && Math.abs(q.y - p.y) < s.ry + 9) && f.cd <= 0 && !(f.kind === 'banner' && (f.state !== 'dash' || f.hitPlayer))) {
        f.cd = 0.8;
        f.hitPlayer = true;
        if (f.kind === 'chatLine') f.dead = true;
        this.hurt(s.touch * (f.size || 1));
        if (this.phase !== 'fight') return;
      }
    }
    // Popups push each other apart so a crowd stays readable. Sorted from left to right, each has
    // to look no further than the widest pair reaches.
    const light: { f: Foe; rx: number; note: boolean }[] = [];
    let widest = 0;
    for (const f of foes) {
      const { heavy, rx } = this.rules.foes[f.kind];
      if (heavy) continue;
      light.push({ f, rx, note: f.kind === 'note' });
      widest = Math.max(widest, rx);
    }
    light.sort((a, b) => a.f.x - b.f.x);
    const reach = Math.max(30, widest * 1.44) + 12;
    for (let i = 0; i < light.length; i++) {
      const { f: a, rx, note } = light[i];
      for (let j = i + 1; j < light.length && light[j].f.x - a.x < reach; j++) {
        if (light[j].note !== note) continue;
        const b = light[j].f;
        const dx = b.x - a.x;
        const dy = (b.y - a.y) * 1.3;
        const want = Math.max(30, (rx + light[j].rx) * 0.72);
        if (Math.abs(dx) >= want || Math.abs(dy) >= want) continue;
        const d = hyp(dx, dy);
        if (d >= want) continue;
        const push = ((want - d) / 2) * Math.min(1, dt * 12);
        const ux = d > 0.01 ? dx / d : i % 2 ? 1 : -1;
        const uy = d > 0.01 ? dy / d : 0;
        a.x -= ux * push;
        a.y -= uy * push;
        b.x += ux * push;
        b.y += uy * push;
      }
    }
  }

  /** Lag makes foes slower. */
  foePace(f: Foe): number {
    return (1 - ITEM.highPing * this.count('highPing')) * (f.lagT > 0 ? LAG.pace : 1) * (f.fastT ? UPDATE.pace : 1);
  }

  /** A step of a late foe in direction `a`, around blocks unless it flies. */
  stride(f: Foe, a: number, speed: number, dt: number): void {
    const { flies } = this.rules.foes[f.kind];
    if (f.detourT > 0) {
      f.detourT -= dt;
      a = f.detour;
    }
    const ox = f.x;
    const oy = f.y;
    f.x += Math.cos(a) * speed * dt;
    f.y += Math.sin(a) * speed * dt;
    if (!flies && speed) this.bump(f, a, ox, oy, speed * dt, dt);
    else if (!flies && !this.hovers) this.g.world.resolve(f, 12);
  }

  /** Walks around blocks. Whoever stays stuck starts to tear the block down. */
  private bump(f: Foe, a: number, ox: number, oy: number, way: number, dt: number): void {
    if (this.hovers) return;
    const w = this.g.world;
    const hit = w.resolve(f, 12);
    const slow = hyp(f.x - ox, f.y - oy) < way * 0.55;
    if (!hit || !slow) {
      f.stuckT = Math.max(0, f.stuckT - dt * 0.5);
      return;
    }
    f.wall = hit;
    f.stuckT += dt;
    if (f.detourT <= 0) {
      const side = this.rng.next() < 0.5 ? 1 : -1;
      f.detour = a + side * this.rng.range(1.2, 1.8);
      f.detourT = this.rng.range(0.4, 0.8);
    }
    if (f.stuckT > 1.5) {
      f.stuckT = 0.9;
      this.damageBlock(f.wall, 16, Math.cos(a), Math.sin(a), false);
    }
  }

  private moveBanner(f: Foe, dt: number): void {
    const a = this.area;
    const p = this.g.player;
    f.t -= dt;
    if (f.state === 'aim') {
      if (f.t <= 0) {
        f.state = 'dash';
        f.hitPlayer = false;
        this.g.audio.play('rocket');
      }
    } else if (f.state === 'dash') {
      f.x += f.dir * this.rules.foes.banner.speed * dt;
      if (Math.random() < dt * 30) this.g.knock(f.x, f.y - 6, f.dir * 160, -60, false);
      if (f.dir > 0 ? f.x >= a.x + a.w - 70 : f.x <= a.x + 70) {
        f.x = f.dir > 0 ? a.x + a.w - 70 : a.x + 70;
        f.dir = -f.dir;
        f.state = 'rest';
        f.t = 1.3;
      }
    } else {
      // Slides along the edge to the player's height, then aims again.
      f.y += clamp(p.y - f.y, -150 * dt, 150 * dt);
      if (f.t <= 0) {
        f.state = 'aim';
        f.t = LANE_SECS;
      }
    }
    f.x = clamp(f.x, a.x + 70, a.x + a.w - 70);
    f.y = clamp(f.y, a.y + 50, a.y + a.h - 12);
  }

  /** The countdown popup: creeps on while it counts, then takes everyone near it along. */
  private countDown(f: Foe, dt: number): void {
    const p = this.g.player;
    const a = Math.atan2(p.y - f.y, p.x - f.x);
    if (dist(f.x, f.y, p.x, p.y) > 24) {
      f.x += Math.cos(a) * this.rules.foes.timer.speed * 0.35 * dt;
      f.y += Math.sin(a) * this.rules.foes.timer.speed * 0.35 * dt;
      this.g.world.resolve(f, 12);
    }
    const last = Math.ceil(f.t);
    f.t -= dt;
    if (f.t > 0) {
      if (Math.ceil(f.t) !== last) this.g.audio.play('hit');
      return;
    }
    f.dead = true;
    this.blast(f.x, f.y, TIMER.radius, TIMER.foeDmg * hpGrowth(this.rules, this.wave), 1.5, false);
    if (dist(f.x, f.y, p.x, p.y) < TIMER.radius) this.hurt(TIMER.dmg);
  }

  private film(f: Foe, dt: number): void {
    if ((f.fireT -= dt) > 0) {
      if (f.fireT < VIDEO.warn) f.state = 'aim';
      return;
    }
    f.state = 'chase';
    f.fireT = VIDEO.every;
    this.ring(f.x, f.y, VIDEO.shots, this.rng.next() * 6.283, VIDEO.speed, VIDEO.dmg);
  }

  private askCaptcha(f: Foe, dt: number): void {
    if ((f.fireT -= dt) > 0) return;
    f.fireT = CAPTCHA.every;
    const p = this.g.player;
    // One patch at a place is enough.
    if (this.zones.length >= 5 || this.zones.some((z) => dist(z.x, z.y, p.x, p.y) < CAPTCHA.size)) return;
    this.zones.push({ x: p.x, y: p.y, t: -CAPTCHA.warn });
  }

  /** The wheel drifts after the player, stops to spin, and gives what it lands on. */
  private moveWheel(f: Foe, dt: number): void {
    const p = this.g.player;
    const a = this.area;
    if (f.state === 'aim') {
      f.t -= dt;
      if (f.t > 0) return;
      f.state = 'chase';
      f.fireT = WHEEL.every;
      if (f.prize === 0) this.ring(f.x, f.y, 16, this.rng.next() * 6.283, 150, 9);
      else if (f.prize === 1) this.call(f.x, f.y, 5);
      else this.drop(f.x, f.y + 24, 6);
      this.g.audio.play(f.prize === 2 ? 'ok' : 'door');
      return;
    }
    const d = dist(f.x, f.y, p.x, p.y) || 1;
    if (d > 60) {
      f.x += ((p.x - f.x) / d) * this.rules.foes.wheel.speed * dt;
      f.y += ((p.y - f.y) / d) * this.rules.foes.wheel.speed * dt;
    }
    f.x = clamp(f.x, a.x + 44, a.x + a.w - 44);
    f.y = clamp(f.y, a.y + this.top, a.y + a.h - 14);
    if ((f.fireT -= dt) > 0) return;
    f.state = 'aim';
    f.t = WHEEL.spin;
    f.prize = this.rng.int(3);
  }

  /** Where the boss's feet are on guard: just low enough to clear its health bar. */
  private bossTop(): number {
    return Math.min(this.top + 175, this.area.h * 0.45);
  }

  /** On guard it follows the player from above and fires. Open, it comes down and can be hurt. */
  private moveBoss(f: Foe, dt: number): void {
    const p = this.g.player;
    const a = this.area;
    const half = f.hp < f.maxHp / 2;
    const angry = this.t > BOSS.rageAt ? 0.65 : 1;
    const guard = f.state === 'guard';
    f.t -= dt;
    const tx = clamp(p.x, a.x + 120, a.x + a.w - 120);
    const ty = guard ? a.y + this.bossTop() : clamp(p.y - 20, a.y + this.bossTop(), a.y + a.h - 40);
    const d = hyp(tx - f.x, ty - f.y);
    const step = Math.min(d, (guard ? this.rules.foes.boss.speed : 48) * dt);
    if (d > 4) {
      f.x += ((tx - f.x) / d) * step;
      f.y += ((ty - f.y) / d) * step;
    }
    // Past half its health the countdown jumps back up just before it is over.
    if (guard && half && !f.tricked && f.t < 0.6) {
      f.tricked = true;
      f.t += BOSS.extra;
      this.g.audio.play('fail');
      this.number(f.x, f.y - 150, '+' + BOSS.extra, COLORS.red);
    }
    if (f.t <= 0) {
      f.state = guard ? 'open' : 'guard';
      f.t = guard ? BOSS.open : BOSS.guard;
      f.tricked = false;
      f.fireT = 1.2;
      this.g.audio.play(guard ? 'ok' : 'siren');
      return;
    }
    if ((f.addsT -= dt) <= 0) {
      f.addsT = BOSS.addsEvery * angry;
      for (let i = half ? 4 : 3; i > 0; i--) {
        const at = this.place('popup');
        if (at && this.foes.length + this.warns.length < this.most) this.warns.push({ kind: i === 1 && half ? 'note' : 'popup', x: at.x, y: at.y, t: WARN_SECS });
      }
    }
    if ((f.fireT -= dt) > 0) return;
    const y = f.y - 10;
    const aim = Math.atan2(p.y - y, p.x - f.x);
    if (!guard) {
      f.fireT = 2 * angry;
      this.fan(f.x, y, 5, aim, 0.9, 165, 9);
    } else if (this.rng.next() < 0.5) {
      f.fireT = 1.35 * angry;
      this.ring(f.x, y, half ? 22 : 18, this.rng.next() * 6.283, 145, 9);
    } else {
      f.fireT = 1 * angry;
      this.fan(f.x, y, half ? 9 : 7, aim, 1.3, 185, 9);
    }
  }

  /** Puts popups in a circle around a point. */
  call(x: number, y: number, n: number): void {
    for (let i = 0; i < n && this.foes.length + this.warns.length < this.most; i++) {
      const s = this.g.world.findFree(x + Math.cos((i / n) * 6.283) * 70, y + Math.sin((i / n) * 6.283) * 50, 15, 120);
      if (!s) continue;
      this.keepIn(s, 14);
      this.warns.push({ kind: 'popup', x: s.x, y: s.y, t: WARN_SECS });
    }
  }

  // ---- foes' bullets --------------------------------------------------------------------

  /** What the player's boosts leave of a bullet's speed. */
  calm(): number {
    return 1 - this.stat('calm');
  }

  ring(x: number, y: number, n: number, from: number, speed: number, dmg: number): void {
    this.fan(x, y, n, from, 6.283 * (1 - 1 / n), speed, dmg);
  }

  /** n bullets spread evenly over `width` radians around direction `mid`. */
  fan(x: number, y: number, n: number, mid: number, width: number, speed: number, dmg: number): void {
    const v = speed * this.calm();
    for (let i = 0; i < n; i++) {
      const a = mid + width * (i / (n - 1) - 0.5);
      this.balls.push({ x: x + Math.cos(a) * 14, y: y + Math.sin(a) * 10, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1400 / v, dmg });
    }
    this.g.puff(x, y - HAND_Z, 'ring', 30, '#ff4d4d', 0.25);
    this.g.audio.play('shot');
  }

  private moveBalls(dt: number): void {
    const g = this.g;
    const p = g.player;
    const a = this.area;
    const own = this.arms.find((m) => m.id === 'shield');
    const shields = own ? this.shieldSpots(own.level) : [];
    for (let i = this.balls.length - 1; i >= 0; i--) {
      const b = this.balls[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      let gone = (b.life -= dt) <= 0 || b.x < a.x || b.y < a.y || b.x > a.x + a.w || b.y > a.y + a.h;
      if (!gone && Math.abs(b.x - p.x) < 12 && Math.abs(b.y - p.y) < 11) {
        gone = true;
        this.hurt(b.dmg * (1 - this.stat('ball')));
        if (this.phase !== 'fight') return;
      }
      if (!gone && shields.some((q) => Math.abs(q.x - b.x) < 16 && Math.abs(q.y - b.y) < 16)) {
        gone = true;
        g.burst(b.x, b.y - HAND_Z, 3, COLORS.cyan, 130, 3);
      }
      const wall = gone || this.hovers ? null : g.world.solidAt(b.x, b.y);
      if (wall) {
        gone = true;
        this.damageBlock(wall, 3, 0, 0, false);
        g.burst(b.x, b.y - HAND_Z, 2, '#ff8f8f', 110, 3);
      }
      if (gone) {
        this.balls[i] = this.balls[this.balls.length - 1];
        this.balls.pop();
      }
    }
    for (let i = this.zones.length - 1; i >= 0; i--) if ((this.zones[i].t += dt) > CAPTCHA.secs) this.zones.splice(i, 1);
  }

  hurt(raw: number): void {
    const g = this.g;
    const p = g.player;
    if (this.graceT > 0 || this.phase !== 'fight' || this.act.more.safe || this.act.last.safe || this.act.fresh.safe) return;
    this.graceT = PLAYER.graceSecs;
    if (this.rng.next() < this.stat('dodge')) {
      this.number(p.x, p.y - 58, '0', COLORS.cyan);
      return;
    }
    if (this.mods) raw = this.mods.playerHurt(raw);
    if (raw <= 0 || this.act.fresh.block()) return;
    const codes = this.count('twoFactor');
    if (codes && this.blockT <= 0) {
      this.blockT = ITEM.twoFactor[Math.min(codes, 2) - 1];
      g.puff(p.x, p.y - HAND_Z, 'ring', 44, COLORS.green, 0.3);
      g.audio.play('door');
      return;
    }
    const over = Math.max(0, this.wave + 1 - this.rules.waves.length);
    const dmg = this.act.fresh.soak(Math.max(1, Math.round(raw * (1 + this.rules.tune.dmgGrowth * this.wave + ENDLESS_DMG * over) * (1 - this.stat('armor')))));
    this.calmT = 0;
    this.hp -= dmg;
    p.hitT = g.time;
    this.number(p.x, p.y - 58, '-' + dmg, '#ff8f8f');
    g.audio.play('punch');
    if (this.count('muteKey')) this.mute();
    this.act.hurt();
    if (this.hp > 0) {
      if (this.hp < this.maxHp * PLASTER.below && use(this.kit, 'heal')) {
        const more = Math.round(this.maxHp * PLASTER.back);
        this.hp += more;
        this.along!.used('heal');
        this.number(p.x, p.y - 72, '+' + more, COLORS.green);
        g.toast(wentOff('heal', lang), 'gold');
        g.puff(p.x, p.y - HAND_Z, 'ring', 60, COLORS.green, 0.4);
        g.audio.play('ok');
      }
      return;
    }
    if (this.count('backupDisk') && !this.revived) {
      this.revived = true;
      this.hp = Math.ceil(this.maxHp * ITEM.backupDisk);
      this.graceT = 2;
      // This may run while the bullets are being moved, so they end by themselves.
      for (const b of this.balls) b.life = 0;
      g.puff(p.x, p.y - HAND_Z, 'ring', 150, COLORS.green, 0.5);
      g.burst(p.x, p.y - HAND_Z, 20, COLORS.green, 220, 5);
      g.banner(T.tide.restored, '');
      g.audio.play('ok');
      return;
    }
    this.hp = 0;
    p.dead = true;
    this.phase = 'fall';
    this.phaseT = 1.6;
    g.burst(p.x, p.y - HAND_Z, 26, COLORS.cyan, 220, 5);
    g.banner(T.tide.flooded, '', true);
    g.audio.play('fail');
  }

  /** The mute key clears the air after a blow. */
  private mute(): void {
    const p = this.g.player;
    const { balls, foes, push } = ITEM.muteKey;
    for (const b of this.balls) if (dist(b.x, b.y, p.x, p.y) < balls) b.life = 0;
    for (const f of this.foes) {
      const d = dist(f.x, f.y, p.x, p.y) || 1;
      if (this.rules.foes[f.kind].heavy || d > foes) continue;
      f.vx += ((f.x - p.x) / d) * push;
      f.vy += ((f.y - p.y) / d) * push;
    }
    this.g.puff(p.x, p.y - HAND_Z, 'ring', balls, COLORS.white, 0.3);
  }

  // ---- weapons ------------------------------------------------------------------------

  /** How far a foe's body is from a point. Tall ones reach up from their feet. */
  gap(f: Foe, x: number, y: number): number {
    const s = this.rules.foes[f.kind];
    if (!s.up) return Math.max(0, dist(f.x, f.y, x, y) - s.rx * 0.5);
    const k = f.size || 1;
    let best = 1e9;
    for (const q of this.special.parts(f)) best = Math.min(best, hyp(Math.max(0, Math.abs(q.x - x) - s.rx * k), y > q.y ? Math.max(0, y - q.y - s.ry) : Math.max(0, q.y - s.up * k - y)));
    return best;
  }

  /** Where to aim at a foe from height y. */
  mark(f: Foe, y: number): { x: number; y: number } {
    let at: { x: number; y: number } = f;
    if (f.kind === 'textTrain') for (const q of this.special.parts(f)) if (dist(q.x, q.y, this.g.player.x, this.g.player.y) < dist(at.x, at.y, this.g.player.x, this.g.player.y)) at = q;
    return { x: at.x, y: clamp(y, at.y - this.rules.foes[f.kind].up * (f.size || 1), at.y) };
  }

  /** Inside a foe's body, with some room for the size of what hits it. */
  private inside(f: Foe, x: number, y: number, rx: number, ry: number): boolean {
    const s = this.rules.foes[f.kind];
    const k = f.size || 1;
    return this.special.parts(f).some((q) => Math.abs(q.x - x) <= s.rx * k + rx && y <= q.y + s.ry + ry && y >= q.y - s.ry - s.up * k - ry);
  }

  nearest(range: number, sight: boolean): Foe | null {
    const p = this.g.player;
    let best: Foe | null = null;
    let bd = range;
    for (const f of this.foes) {
      if (f.dead || f.state === 'guard') continue;
      const d = this.gap(f, p.x, p.y);
      if (d < bd && (!sight || this.flies || this.rules.foes[f.kind].up || this.g.world.segClear(p.x, p.y, f.x, f.y))) {
        bd = d;
        best = f;
      }
    }
    return best;
  }

  /** An ad slot or button the player stands next to. Weapons turn to it when no foe is close. */
  private nearBlock(range: number): Block | null {
    const p = this.g.player;
    let best: Block | null = null;
    let bd = range;
    for (const b of this.g.world.query(p.x - range, p.y - range, p.x + range, p.y + range, this.near)) {
      if (!b.solid || !b.alive || (b.kind !== 'ad' && b.kind !== 'facility')) continue;
      const d = footDist(p.x, p.y, b);
      if (d < bd) {
        bd = d;
        best = b;
      }
    }
    return best;
  }

  private fire(dt: number): void {
    const g = this.g;
    const p = g.player;
    const haste = (1 + this.stat('haste') + this.early()) * this.late.fresh.power;
    const near = 1 + this.power() + this.stat('melee');
    const away = 1 + this.power() + this.stat('far');
    const look = this.nearest(this.rules.weapons.pistol.range, false);
    if (look) p.angle = Math.atan2(this.mark(look, p.y).y - p.y, look.x - p.x);
    // The mode draws every weapon itself, so the player's hands stay empty.
    p.weapon = 0;
    const wide = 1 + this.stat('range');
    const more = this.stat('multi');
    for (const arm of this.arms) {
      if (arm.lockT! > 0) continue;
      const s = this.rules.weapons[arm.id];
      const echo = this.act.fresh.echo(arm);
      const mult = LEVEL_MULT[arm.level] * Math.max(0.2, this.melee(arm.id) ? near : away) * (echo ? ECHO.power : 1);
      arm.cd -= dt;
      if (g.time - (arm.fireT ?? -9) > 0.25) arm.aim = p.angle;
      if (arm.id === 'shield') {
        this.orbit += dt * 3.4 * haste;
        this.spinShield(s.dmg * mult, arm.level, s.cd / haste);
        continue;
      }
      if (arm.id === 'webCrawler') {
        this.crawl(arm, s.dmg * mult, s.cd / haste, dt);
        continue;
      }
      if (arm.cd > 0 && !echo) continue;
      const range = s.range * wide;
      const gun = !MELEE.includes(arm.id);
      if (arm.id === 'pinMine') {
        if (this.foes.length && this.pins.length < PINS.max) {
          if (echo) this.act.fresh.echoed();
          else {
            arm.cd = s.cd / haste;
            this.act.fresh.heard(arm);
          }
          arm.fireT = g.time;
          this.pins.push({ x: p.x, y: p.y, t: 0, r: range, dmg: s.dmg * mult, mult });
        }
        continue;
      }
      const own = this.rules.own.weapons[arm.id];
      const foe = this.nearest(range, own ? own.sight !== false : gun && !BLIND.includes(arm.id));
      const block = foe ? null : this.nearBlock(gun ? 90 : 44);
      if (!foe && !block) continue;
      if (echo) this.act.fresh.echoed();
      else {
        arm.cd = this.rng.next() < this.count('doubleClick') * ITEM.doubleClick ? Math.min(0.07, s.cd / haste) : s.cd / haste;
        this.act.fresh.heard(arm);
      }
      const at = foe && this.mark(foe, p.y);
      const tx = at ? at.x : clamp(p.x, block!.x, block!.x + block!.w);
      const ty = at ? at.y : clamp(p.y, block!.y + block!.wall, block!.y + block!.wall + block!.h);
      const a = hyp(tx - p.x, ty - p.y) > 1 ? Math.atan2(ty - p.y, tx - p.x) : p.angle;
      p.angle = arm.aim = a;
      arm.fireT = g.time;
      const from = this.armSpot(arm);
      const before = this.shots.length;
      if (own) {
        if (foe) this.mods!.fire(arm.id, own, foe, a, s.dmg * mult, range, arm.level);
        else {
          this.damageBlock(block!, BLOCK_DMG * mult, Math.cos(a), Math.sin(a), true);
          g.burst(tx, ty - HAND_Z, 3, '#fff6a8', 130, 3);
        }
        if (own.hold === 'hammer') p.swingT = g.time;
        else p.fireT = g.time;
        for (const b of this.shots.slice(before)) if (hyp(b.x - p.x, b.y - p.y) < 30) b.off = from;
        if (this.phase !== 'fight') return;
        continue;
      }
      if (arm.id === 'wifiRouter') {
        this.pulse(s.dmg * mult, range, mult, block);
        continue;
      }
      if (arm.id === 'scrollSaw') {
        this.saw(tx, ty, a, s.dmg * mult, mult, block);
        continue;
      }
      if (arm.id === 'loadBeam') {
        this.beam(a, s.dmg * mult, range, mult, block, from);
        continue;
      }
      if (!gun) {
        this.swing(a, s.dmg * mult, range, mult, block);
        continue;
      }
      // More shots, each a fifth weaker.
      const each = Math.pow(0.8, more);
      const n = arm.id === 'spread' ? 5 + 3 * more : 1 + more;
      const apart = arm.id === 'spread' ? 0.8 / (n - 1) : arm.id === 'pistol' || arm.id === 'lagGun' ? 0.12 : 0.3;
      const kind = arm.id === 'rocket' ? 'rocket' : arm.id === 'dart' ? 'dart' : 'ball';
      const sp = kind === 'rocket' ? 430 : kind === 'dart' ? 460 : 720;
      for (let i = 0; i < n; i++) {
        const aim = a + (i - (n - 1) / 2) * apart + this.rng.range(-0.03, 0.03);
        const life = block && kind !== 'dart' ? Math.max(0.02, (dist(p.x, p.y, tx, ty) - 12) / sp) : (range + (arm.id === 'spread' ? 0 : 40)) / sp;
        this.shots.push({
          kind, x: p.x + Math.cos(a) * 16, y: p.y + Math.sin(a) * 16, vx: Math.cos(aim) * sp, vy: Math.sin(aim) * sp, speed: sp, life,
          dmg: s.dmg * mult * each, mult: mult * each * (arm.id === 'spread' ? 0.4 : 1), block: i ? null : block, back: false, seen: new Set(), blast: kind === 'rocket' ? ROCKET_BLAST : 0, off: from, lag: arm.id === 'lagGun', color: arm.id === 'lagGun' ? '#8f7bff' : arm.id === 'spread' ? '#ffffff' : undefined, small: arm.id === 'spread',
        });
      }
      if (p.flies) for (const b of this.shots.slice(before)) b.over = true;
      p.fireT = g.time;
      g.audio.play(kind === 'rocket' ? 'rocket' : 'shot');
    }
  }

  private get slots(): number {
    return SLOTS + (HEROES[this.hero].slots || 0) + this.count('dockStation');
  }

  private melee(id: string): boolean {
    return MELEE.includes(id) || this.rules.own.weapons[id]?.hold === 'hammer';
  }

  /** The middle of a weapon's picture, from the player's hand, and the time. */
  private armSpot(arm: Arm): { x: number; y: number; t: number } {
    const s = this.beside(this.arms.filter((a) => !AWAY.includes(a.id)).indexOf(arm));
    return { x: s.x, y: s.y + HAND_Z, t: this.g.time };
  }

  /** Where the weapon in slot i floats, further out beside a wide hero. */
  private beside(i: number): { x: number; y: number } {
    const s = ARM_SPOTS[i % ARM_SPOTS.length];
    return { x: s.x + Math.sign(s.x) * HEROES[this.hero].apart, y: s.y };
  }

  private swing(a: number, dmg: number, range: number, mult: number, block: Block | null): void {
    const g = this.g;
    const p = g.player;
    p.swingT = g.time;
    this.arcs.push({ a, t: 0.16, r: range - 12 });
    g.audio.play('punch');
    for (const f of this.foes) {
      if (f.dead || this.gap(f, p.x, p.y) > range) continue;
      const at = this.mark(f, p.y);
      if (!this.rules.foes[f.kind].up && Math.abs(angDiff(Math.atan2(at.y - p.y, at.x - p.x), a)) > 1.25) continue;
      this.hit(f, dmg, 330);
    }
    if (block) this.damageBlock(block, BLOCK_DMG * mult, Math.cos(a), Math.sin(a), true);
  }

  /** The router: a ring around the player that hits and pushes everyone in it. */
  private pulse(dmg: number, range: number, mult: number, block: Block | null): void {
    const g = this.g;
    const p = g.player;
    g.puff(p.x, p.y - 10, 'ring', range, COLORS.cyan, 0.3);
    g.puff(p.x, p.y - 10, 'ring', range * 0.6, COLORS.white, 0.24);
    g.audio.play('door');
    for (const f of this.foes) if (!f.dead && this.gap(f, p.x, p.y) <= range) this.hit(f, dmg, 380);
    if (block) this.damageBlock(block, BLOCK_DMG * mult, 0, 1, true);
  }

  /** The saw: small bites, many of them, at one spot. */
  private saw(x: number, y: number, a: number, dmg: number, mult: number, block: Block | null): void {
    const g = this.g;
    g.burst(x, y - HAND_Z, 2, '#fff6a8', 150, 3);
    if (block) return this.damageBlock(block, BLOCK_DMG * mult * 0.25, Math.cos(a), Math.sin(a), true);
    for (const f of this.foes) if (!f.dead && this.gap(f, x, y) < 20) this.hit(f, dmg, 26);
  }

  /** The loading bar: a line through everyone, and through cover. */
  private beam(a: number, dmg: number, range: number, mult: number, block: Block | null, from: { x: number; y: number }): void {
    const g = this.g;
    const p = g.player;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    // A paywall in the way ends it.
    const cut = Math.max(
      0,
      Math.min(range, ...this.foes.filter((f) => !f.dead && this.late.blocks(f, dx, dy)).map((f) => ({ f, k: (f.x - p.x) * dx + (f.y - p.y) * dy })).filter(({ f, k }) => k > 0 && this.gap(f, p.x + dx * k, p.y + dy * k) < 13).map(({ k }) => k + 4)),
    );
    this.beams.push({ x: p.x + from.x * 0.5, y: p.y - HAND_Z + from.y * 0.5, a, len: cut, t: 0.22 });
    g.audio.play('rocket');
    for (const f of this.foes) {
      const at = this.mark(f, p.y);
      const k = clamp((at.x - p.x) * dx + (at.y - p.y) * dy, 0, cut);
      if (!f.dead && this.gap(f, p.x + dx * k, p.y + dy * k) < 13) this.hit(f, dmg, 90, dx, dy);
    }
    if (block) this.damageBlock(block, BLOCK_DMG * mult * 1.5, dx, dy, true);
  }

  private watchPins(dt: number): void {
    for (let i = this.pins.length - 1; i >= 0; i--) {
      const m = this.pins[i];
      m.t += dt;
      const hit = m.t > PINS.arm && this.foes.some((f) => !f.dead && f.state !== 'guard' && this.gap(f, m.x, m.y) < 14);
      if (!hit && m.t < PINS.secs) continue;
      this.pins.splice(i, 1);
      if (hit) this.blast(m.x, m.y, m.r, m.dmg, m.mult * 0.3, true);
    }
  }

  /** The crawlers go for whoever is nearest to them, over blocks too. */
  private crawl(arm: Arm, dmg: number, cd: number, dt: number): void {
    const p = this.g.player;
    const n = 1 + extra(arm.level);
    while (this.bugs.length < n) this.bugs.push({ x: p.x + (this.bugs.length ? 24 : -24), y: p.y + 8, cd: 0, walk: 0, left: false });
    // Each looks for one of its own.
    const taken: Foe[] = [];
    this.bugs.forEach((b, i) => {
      b.cd -= dt;
      let foe: Foe | null = null;
      let bd = 1e9;
      for (const f of this.foes) {
        if (f.dead || f.state === 'guard') continue;
        const d = this.gap(f, b.x, b.y) + (taken.includes(f) ? 160 : 0);
        if (d < bd) {
          bd = d;
          foe = f;
        }
      }
      if (foe) taken.push(foe);
      const to = foe ? this.mark(foe, b.y) : { x: p.x + [-34, 34, 0][i % 3], y: p.y + 10 + (i > 1 ? 14 : 0) };
      const d = dist(b.x, b.y, to.x, to.y);
      if (foe && this.gap(foe, b.x, b.y) < CRAWLER.reach) {
        if (b.cd > 0) return;
        b.cd = cd;
        this.hit(foe, dmg, 40, foe.x - b.x, foe.y - b.y);
      } else if (d > 6) {
        const step = Math.min(d, CRAWLER.speed * dt);
        b.x += ((to.x - b.x) / d) * step;
        b.y += ((to.y - b.y) / d) * step;
        b.walk += dt;
        b.left = to.x < b.x;
      }
    });
  }

  private shieldSpots(level: number): { x: number; y: number }[] {
    const p = this.g.player;
    const n = 2 + extra(level);
    return Array.from({ length: n }, (_, i) => {
      const a = this.orbit + (i / n) * 6.283;
      return { x: p.x + Math.cos(a) * ORBIT, y: p.y + Math.sin(a) * ORBIT * 0.86 };
    });
  }

  private spinShield(dmg: number, level: number, gap: number): void {
    for (const q of this.shieldSpots(level)) {
      for (const f of this.foes) {
        if (f.dead || f.shieldT > 0 || !this.inside(f, q.x, q.y, 14, 16)) continue;
        f.shieldT = gap;
        this.hit(f, dmg, 260);
      }
    }
  }

  private moveShots(dt: number): void {
    const g = this.g;
    const a = this.area;
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const b = this.shots[i];
      if (b.kind === 'dart') {
        if (this.moveDart(b, dt)) this.shots.splice(i, 1);
        continue;
      }
      const steps = Math.max(1, Math.ceil((b.speed * dt) / 9));
      let gone = false;
      for (let s = 0; s < steps && !gone; s++) {
        b.x += (b.vx * dt) / steps;
        b.y += (b.vy * dt) / steps;
        for (const f of this.foes) {
          if (f.dead || unseen(f) || !this.inside(f, b.x, b.y, 3, 4) || (b.pierce && b.seen.has(f.id))) continue;
          if (b.lag) f.lagT = LAG.secs;
          const stopped = this.late.blocks(f, b.vx, b.vy);
          if (!b.blast) this.hit(f, b.dmg, 60, b.vx, b.vy);
          if (b.pierce && !stopped) {
            b.seen.add(f.id);
            continue;
          }
          gone = true;
          break;
        }
        if (gone) break;
        const wall = b.over ? null : g.world.solidAt(b.x, b.y);
        if (wall) {
          if (!b.blast) this.damageBlock(wall, BLOCK_DMG * b.mult, b.vx / b.speed, b.vy / b.speed, true);
          b.block = null;
          g.burst(b.x, b.y - HAND_Z, 3, b.color || BULLET, 130, 3);
          gone = true;
        } else if (b.x < a.x || b.y < a.y || b.x > a.x + a.w || b.y > a.y + a.h) gone = true;
      }
      if (!gone && (b.life -= dt) <= 0) {
        gone = true;
        if (b.blast) b.block = null;
        else if (b.block) this.damageBlock(b.block, BLOCK_DMG * b.mult, 0, 1, true);
        else g.knock(b.x, b.y - HAND_Z, b.vx * 0.25, b.vy * 0.25, false);
      }
      if (gone) {
        if (b.blast) this.blast(b.x, b.y, b.blast, b.dmg, b.mult, true);
        this.shots[i] = this.shots[this.shots.length - 1];
        this.shots.pop();
      }
    }
  }

  /** Flies out, turns round and comes back to the hand. Returns true once it is caught. */
  private moveDart(b: Shot, dt: number): boolean {
    const p = this.g.player;
    b.life -= dt;
    if (!b.back && b.life <= 0) {
      b.back = true;
      b.seen.clear();
      if (b.block) this.damageBlock(b.block, BLOCK_DMG * b.mult * 2, 0, 1, true);
    }
    if (b.back) {
      const d = dist(b.x, b.y, p.x, p.y);
      if (d < 18 || b.life < -4) return true;
      b.vx = ((p.x - b.x) / d) * b.speed;
      b.vy = ((p.y - b.y) / d) * b.speed;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    for (const f of this.foes) {
      if (f.dead || unseen(f) || b.seen.has(f.id) || !this.inside(f, b.x, b.y, 7, 7)) continue;
      b.seen.add(f.id);
      const stopped = this.late.blocks(f, b.vx, b.vy);
      this.hit(f, b.dmg, 40, b.vx, b.vy);
      // A paywall sends it home early.
      if (!stopped || b.back) continue;
      b.back = true;
      b.seen.clear();
      b.seen.add(f.id);
      break;
    }
    return false;
  }

  /** An explosion. It hits every foe and block around it; the player is up to the caller. */
  blast(x: number, y: number, r: number, dmg: number, mult: number, mine: boolean): void {
    const g = this.g;
    g.puff(x, y - 8, 'flash', r * 0.7, '#fff6a8', 0.12);
    g.puff(x, y - 8, 'ring', r, '#ff9a3d', 0.3);
    g.burst(x, y - HAND_Z, 14, '#ff9a3d', 260, 5);
    for (let i = 0; i < 4; i++) g.puff(x + (Math.random() - 0.5) * r, y - 8 + (Math.random() - 0.5) * r * 0.7, 'smoke', 16, '#5b6478', 0.5);
    for (let i = 0; i < 8; i++) g.knock(x + (Math.random() - 0.5) * r * 1.6, y + (Math.random() - 0.5) * r * 1.6, (Math.random() - 0.5) * 320, -140, true);
    g.audio.play('boom');
    for (const f of this.foes) if (!f.dead && this.gap(f, x, y) < r) this.hit(f, dmg, 240, f.x - x, f.y - y);
    for (const b of g.world.query(x - r, y - r, x + r, y + r, [])) {
      if (b.solid && b.alive && footDist(x, y, b) < r) this.damageBlock(b, BLOCK_DMG * mult * 1.5, 0, 1, mine);
    }
  }

  hit(f: Foe, dmg: number, push: number, dx = f.x - this.g.player.x, dy = f.y - this.g.player.y): void {
    const g = this.g;
    if (f.state === 'guard') {
      if (f.kind === 'boss') g.burst(f.x + (Math.random() - 0.5) * 120, f.y - 40, 2, '#aab3c5', 120, 3);
      return;
    }
    const stopped = this.late.blocks(f, dx, dy);
    if (stopped) {
      dmg *= PAYWALL.front;
      push *= PAYWALL.push;
      g.burst(f.x + Math.cos(f.face!) * 30, f.y - HAND_Z + Math.sin(f.face!) * 18, 2, '#8ea5d2', 130, 3);
    }
    const crit = this.rng.next() < this.stat('crit');
    if (crit) dmg *= 2;
    dmg *= this.act.last.found(f) * this.act.fresh.found(f);
    dmg *= this.late.fresh.taken(f);
    if (f.wardT || isSpecial(f.kind)) dmg = this.special.taken(f, dmg);
    if (f.dead) return;
    if (f.hp >= f.maxHp) dmg *= 1 + ITEM.redDot * this.count('redDot');
    f.hp -= dmg;
    if (f.hp > 0 && f.hp < f.maxHp * ITEM.forceQuit && this.count('forceQuit') && this.closable(f)) f.hp = 0;
    if (dmg > 0) this.suck();
    f.hitT = g.time;
    this.number(f.x + (Math.random() - 0.5) * (16 + this.rules.foes[f.kind].up), f.y - 48 - this.rules.foes[f.kind].up * 0.6, Math.round(dmg) + (crit ? '!' : ''), stopped ? '#8ea5d2' : crit ? COLORS.yellow : COLORS.white);
    if (f.hp > 0) {
      if (!this.rules.foes[f.kind].heavy) {
        const d = hyp(dx, dy) || 1;
        f.vx += (dx / d) * push;
        f.vy += (dy / d) * push;
      }
      if (isSpecial(f.kind)) this.special.struck(f);
      g.audio.play('hit');
      return;
    }
    f.dead = true;
    this.kills++;
    this.act.fresh.died(f);
    if (isSpecial(f.kind) || BOSSES.includes(f.kind)) g.coin(BOSSES.includes(f.kind) ? TIDE_COINS.boss : TIDE_COINS.special, f.x, f.y);
    if (isSpecial(f.kind)) this.special.died(f);
    else this.special.fresh.gone(f);
    if (isLate(f.kind)) this.late.fresh.died(f);
    if (this.count('fanCount')) this.fans++;
    const own = this.rules.own.foes[f.kind];
    const color = own ? own.color || '#5b6478' : isSpecial(f.kind) ? COLORS.cyan : SPLASH[f.kind as Exclude<FoeKind, SpecialFoe>];
    if (this.rules.foes[f.kind].up) this.blast(f.x, f.y - 30, 120, 0, 0, false);
    g.burst(f.x, f.y - HAND_Z, 9, color, 190, 5);
    g.burst(f.x, f.y - HAND_Z, 5, COLORS.white, 130, 4);
    g.puff(f.x, f.y - HAND_Z, 'ring', 24, '#ffffff', 0.2);
    g.audio.play('crash');
    for (let i = 0; i < 3; i++) g.knock(f.x + (Math.random() - 0.5) * 40, f.y - 4 + (Math.random() - 0.5) * 20, (Math.random() - 0.5) * 260, -90, false);
    if (f.kind === 'cookie') {
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * 6.283 + 0.5;
        const c = this.addFoe('crumb', f.x + Math.cos(a) * 16, f.y + Math.sin(a) * 10, true);
        c.vx = Math.cos(a) * 260;
        c.vy = Math.sin(a) * 260;
        c.cd = 0.4;
      }
    }
    const { odds, share, range } = ITEM.shareBtn;
    if (this.count('shareBtn') && this.closable(f) && this.rng.next() < this.count('shareBtn') * odds) {
      g.puff(f.x, f.y - HAND_Z, 'ring', range, COLORS.cyan, 0.25);
      // On the next step, so that a crowd bursts one after the other.
      this.bursts.push({ x: f.x, y: f.y, r: range, dmg: f.maxHp * share });
    }
    // The run may end with the boss, so its bytes don't have to be picked up.
    if (BOSSES.includes(f.kind)) this.gain(this.rules.foes[f.kind].bytes);
    else {
      this.owed += this.rules.foes[f.kind].bytes * this.worth;
      const n = Math.floor(this.owed + 1e-6);
      this.owed -= n;
      this.drop(f.x, f.y, n);
    }
    this.mods?.foeDied(f, own);
  }

  /** Everything but the big ones can be shut early. */
  private closable(f: Foe): boolean {
    return f.kind !== 'boss' && f.kind !== 'wheel' && !isSpecial(f.kind) && !(this.rules.own.foes[f.kind] && this.rules.foes[f.kind].heavy);
  }

  /** Lifesteal, on a hit. */
  private suck(): void {
    const luck = this.stat('steal');
    if (!luck || this.rng.next() >= luck || this.stealLeft < 1 || this.hp >= this.maxHp) return;
    this.stealLeft--;
    this.hp = Math.min(this.maxHp, this.hp + 1);
    const p = this.g.player;
    this.number(p.x + (Math.random() - 0.5) * 24, p.y - 52, '+1', COLORS.green);
  }

  number(x: number, y: number, text: string, color: string): void {
    if (this.g.bits.count > 420) return;
    this.g.bits.add({ kind: 'text', word: text, font: NUMBER_FONT, color, edge: '#0b0f1a', x, y, vy: -90, t: 0.55, drag: 3 });
  }

  /** A foe a mod asked for. Not while the field is full. */
  summon(kind: string, x: number, y: number, now: boolean): boolean {
    if (this.phase !== 'fight' || this.foes.length + this.born.length + this.warns.length >= this.most) return false;
    const at = { x, y };
    this.keepIn(at, 14);
    if (now) this.addFoe(kind, at.x, at.y, true);
    else this.warns.push({ kind, x: at.x, y: at.y, t: WARN_SECS });
    return true;
  }

  /** Bytes fall where the foe stood, but never under a block. */
  drop(x: number, y: number, n: number): void {
    const a = this.area;
    const s = this.g.world.findFree(clamp(x, a.x + 20, a.x + a.w - 20), clamp(y, a.y + 20, a.y + a.h - 16), 9, 160) || { x, y };
    for (let i = 0; i < n; i++) this.g.pickups.push({ x: clamp(s.x + ((i % 8) - (Math.min(n, 8) - 1) / 2) * 12, a.x + 10, a.x + a.w - 10), y: s.y + Math.floor(i / 8) * 10, type: 'coin', value: 1, t: 0, vx: 0, vy: 0 });
  }

  damageBlock(b: Block, dmg: number, dx: number, dy: number, mine: boolean): void {
    if (!b.alive || b.gone || !b.solid) return;
    b.hp -= dmg;
    b.hitT = this.g.time;
    this.g.jolt(b, dx, dy);
    if (b.hp > 0) return;
    this.g.wreck(b);
    if (!mine) return;
    const x = b.x + b.w / 2;
    const y = Math.min(b.y + b.h + b.wall, this.area.y + this.area.h - 24);
    if (b.kind === 'ad') {
      this.drop(x, y, 8);
      this.g.toast(T.tide.sealed, 'gold');
    } else if (b.kind === 'facility') {
      this.g.pickups.push({ x, y, type: 'health', value: 15, t: 0, vx: 0, vy: 0 });
    }
  }

  private collect(dt: number): void {
    const g = this.g;
    const p = g.player;
    const reach = this.rules.player.magnet * (1 + this.stat('magnet') + (this.hero === 'raccoon' ? TRASH.magnet : 0) + this.act.more.magnet);
    for (let i = g.pickups.length - 1; i >= 0; i--) {
      const k = g.pickups[i];
      k.t += dt;
      const d = dist(k.x, k.y, p.x, p.y);
      if (k.t > 0.2 && d < reach) {
        const pull = Math.min(d, (460 * (1 - d / reach) + 140) * dt);
        k.x += ((p.x - k.x) / (d || 1)) * pull;
        k.y += ((p.y - k.y) / (d || 1)) * pull;
      }
      if (d > 18) continue;
      if (k.type === 'coin') {
        this.gain(k.value);
        this.act.found(k.value);
        const luck = this.count('cloudSync') * ITEM.cloudSync;
        if (luck && this.rng.next() < luck) this.hp = Math.min(this.maxHp, this.hp + 1);
      }
      else {
        this.hp = Math.min(this.maxHp, this.hp + k.value);
        this.number(p.x, p.y - 58, '+' + k.value, COLORS.green);
      }
      g.audio.play('coin');
      g.pickups[i] = g.pickups[g.pickups.length - 1];
      g.pickups.pop();
    }
  }

  // ---- drawing (called by the renderer) ---------------------------------------------------

  ground(c: CanvasRenderingContext2D): void {
    const a = this.area;
    this.act.ground(c);
    for (const z of this.zones) this.drawZone(c, z);
    for (const m of this.pins) {
      const pic = this.armPic('pinMine');
      const up = m.t < 0.15 ? 14 * (1 - m.t / 0.15) : 0;
      // The last seconds blink.
      if (PINS.secs - m.t < 2 && Math.floor(m.t * 8) % 2) continue;
      c.fillStyle = 'rgba(8,8,24,.25)';
      c.fillRect(m.x - 6, m.y + 3, 14, 4);
      c.drawImage(pic.img, Math.round(m.x - pic.w * 0.4), Math.round(m.y + 6 - pic.h * 0.8 - up), pic.w * 0.8, pic.h * 0.8);
    }
    this.special.ground(c);
    this.late.ground(c);
    for (const f of this.foes) {
      if (f.kind === 'timer' && f.state === 'aim') {
        c.fillStyle = `rgba(255,61,60,${0.1 + 0.12 * (1 - f.t / TIMER.secs)})`;
        c.strokeStyle = '#ff3d3c';
        c.lineWidth = 2;
        c.setLineDash([8, 6]);
        c.beginPath();
        c.arc(f.x, f.y, TIMER.radius, 0, 6.283);
        c.fill();
        c.stroke();
        c.setLineDash([]);
        c.beginPath();
        c.arc(f.x, f.y, TIMER.radius * (1 - f.t / TIMER.secs), 0, 6.283);
        c.stroke();
      }
      if (f.kind !== 'banner' || f.state !== 'aim') continue;
      const x0 = f.dir > 0 ? f.x : a.x;
      const x1 = f.dir > 0 ? a.x + a.w : f.x;
      const k = 1 - f.t / LANE_SECS;
      c.fillStyle = `rgba(255,61,100,${0.12 + 0.16 * k})`;
      c.fillRect(x0, f.y - 20, x1 - x0, 36);
      c.fillStyle = `rgba(255,61,100,${0.2 + 0.2 * k})`;
      const fill = (x1 - x0) * k;
      c.fillRect(f.dir > 0 ? x0 : x1 - fill, f.y - 20, fill, 36);
      c.strokeStyle = '#ff3d64';
      c.lineWidth = 2;
      c.setLineDash([10, 8]);
      c.strokeRect(x0, f.y - 20, x1 - x0, 36);
      c.setLineDash([]);
    }
    for (const w of this.warns) {
      const on = Math.floor(w.t * 12) % 2 === 0;
      const rx = this.rules.foes[w.kind].rx + 4;
      c.strokeStyle = 'rgba(11,15,26,.75)';
      c.lineWidth = 5;
      c.strokeRect(w.x - rx, w.y - 26, rx * 2, 30);
      c.strokeStyle = on ? '#ff4d4d' : '#ffb3b3';
      c.lineWidth = 2;
      c.strokeRect(w.x - rx, w.y - 26, rx * 2, 30);
      c.fillStyle = on ? '#ff4d4d' : '#ffb3b3';
      c.fillRect(w.x - 2, w.y - 20, 4, 11);
      c.fillRect(w.x - 2, w.y - 6, 4, 4);
    }
  }

  private drawZone(c: CanvasRenderingContext2D, z: Zone): void {
    const s = CAPTCHA.size;
    const cell = s / 3;
    const live = z.t >= 0;
    const left = CAPTCHA.secs - z.t;
    c.globalAlpha = live ? clamp(left, 0, 1) : 0.6;
    for (let i = 0; i < 9; i++) {
      const x = z.x - s / 2 + (i % 3) * cell + 2;
      const y = z.y - s / 2 + Math.floor(i / 3) * cell + 2;
      if (live) {
        c.fillStyle = (i * 7 + Math.round(z.x)) % 4 === 0 ? 'rgba(93,187,106,.5)' : 'rgba(61,122,176,.42)';
        c.fillRect(x, y, cell - 4, cell - 4);
      }
      c.strokeStyle = '#3d7ab0';
      c.lineWidth = 2;
      c.strokeRect(x, y, cell - 4, cell - 4);
    }
    c.globalAlpha = 1;
  }

  /** The spinning disc above the wheel's stand, with a pointer on top. */
  private drawDisc(c: CanvasRenderingContext2D, x: number, y: number, f: Foe): void {
    // Slows down so that the prize ends up under the pointer.
    const k = f.state === 'aim' ? f.t / WHEEL.spin : 0;
    const turn = -Math.PI / 2 - (f.prize + 0.5) * (6.283 / 6) - k * k * 18;
    c.fillStyle = '#0b0f1a';
    c.beginPath();
    c.arc(x, y, 38, 0, 6.283);
    c.fill();
    for (let i = 0; i < 6; i++) {
      c.fillStyle = WHEEL_COLORS[i % 3];
      c.beginPath();
      c.moveTo(x, y);
      c.arc(x, y, 34, turn + (i / 6) * 6.283, turn + ((i + 1) / 6) * 6.283);
      c.fill();
    }
    c.fillStyle = '#0b0f1a';
    c.fillRect(x - 13, y - 9, 26, 18);
    c.fillStyle = '#ffffff';
    c.fillRect(x - 11, y - 7, 22, 14);
    c.fillStyle = '#0b0f1a';
    c.fillRect(x - 7, y - 4, 4, 6);
    c.fillRect(x + 3, y - 4, 4, 6);
    c.beginPath();
    c.moveTo(x - 10, y - 46);
    c.lineTo(x + 10, y - 46);
    c.lineTo(x, y - 26);
    c.fill();
  }

  /** The words on the full-screen ad and its skip button, which is also its shield. */
  private drawAd(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, f: Foe): void {
    const shut = f.state === 'guard';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `900 24px ${AD_FONT}`;
    c.lineWidth = 6;
    c.lineJoin = 'round';
    c.strokeStyle = '#0b0f1a';
    c.strokeText(T.tide.bossAd, f.x, y + 95, w - 20);
    c.fillStyle = '#ffffff';
    c.fillText(T.tide.bossAd, f.x, y + 95, w - 20);
    const bw = 128;
    c.fillStyle = '#0b0f1a';
    c.fillRect(f.x - bw / 2, y + h - 22, bw, 24);
    c.fillStyle = shut ? '#5b6478' : Math.floor(this.t * 5) % 2 ? '#5dff8f' : '#2fd46a';
    c.fillRect(f.x - bw / 2 + 2, y + h - 20, bw - 4, 20);
    c.font = `700 13px ${AD_FONT}`;
    c.fillStyle = shut ? '#ffffff' : '#0b0f1a';
    c.fillText(shut ? say(T.tide.skipIn, { n: Math.max(1, Math.ceil(f.t)) }) : T.tide.skip, f.x, y + h - 10, bw - 12);
    if (!shut) return;
    c.strokeStyle = `rgba(120,200,255,${0.65 + 0.25 * Math.sin(this.t * 8)})`;
    c.lineWidth = 5;
    c.strokeRect(x - 7, y - 7, w + 14, h + 14);
  }

  /** A one-of-a-kind foe, part by part, with its name. */
  private drawSpecial(add: Parameters<ModeLayer['standing']>[0], f: Foe): void {
    const s = this.rules.foes[f.kind];
    const size = f.size || 1;
    const step = f.state === 'guard' || this.special.halt ? 0 : 1 + (Math.floor(f.walk * 6) & 1);
    const p = this.g.player;
    if (this.special.fresh.hidden(f)) {
      if (f.kind === 'mapPin') add(f.x, f.y, 60, 360, true, (c) => this.special.fresh.flying(c, f));
      return;
    }
    this.special.parts(f).forEach((at, i) => {
      const pic = specialPic(f.kind as SpecialFoe, step, f.kind === 'textTrain' ? i : this.special.look(f), this.special.words(f));
      const w = pic.w * size;
      const h = pic.h * size;
      add(at.x, at.y, w / 2 + 4, h + 34, true, (c, flash) => {
        const y = Math.round(at.y + 7 - h);
        c.fillStyle = 'rgba(8,8,24,.26)';
        c.beginPath();
        c.ellipse(at.x + 3, at.y + 5, s.rx * size, 7, 0, 0, 6.283);
        c.fill();
        // Big ones turn to glass while the player is behind them.
        if (s.up > 60 && p.y < at.y && p.y > y && Math.abs(p.x - at.x) < w / 2) c.globalAlpha = 0.5;
        c.drawImage(this.g.time - f.hitT < 0.08 ? flash(pic.img) : pic.img, Math.round(at.x - w / 2), y, w, h);
        c.globalAlpha = 1;
        this.special.over(c, f, s.rx * 2, h);
        if (i || BOSSES.includes(f.kind)) return;
        this.special.tag(c, f, y - 6);
        c.fillStyle = 'rgba(11,15,26,.85)';
        c.fillRect(f.x - 34, y - 5, 68, 6);
        c.fillStyle = COLORS.red;
        c.fillRect(f.x - 33, y - 4, 66 * clamp(f.hp / f.maxHp, 0, 1), 4);
      });
    });
  }

  standing(add: (x: number, y: number, half: number, tall: number, flies: boolean, draw: (c: CanvasRenderingContext2D, flash: (img: HTMLCanvasElement) => HTMLCanvasElement) => void) => void): void {
    for (const f of this.foes) {
      if (isSpecial(f.kind)) {
        this.drawSpecial(add, f);
        continue;
      }
      const s = this.rules.foes[f.kind];
      const late = isLate(f.kind) ? this.late.look(f) : null;
      const ghost = unseen(f);
      const still = f.kind === 'banner' ? f.state !== 'dash' : f.kind === 'wheel' && f.state === 'aim';
      const step = f.kind === 'note' || f.kind === 'boss' || still ? 0 : 1 + (Math.floor(f.walk * (f.kind === 'banner' ? 14 : 7)) & 1);
      const own = this.rules.own.foes[f.kind];
      const pic = own ? ownPic(f.kind, own.look, Math.floor(f.walk * 7)) : late ? latePic(f.kind as LateFoe, late.step, late.act, f.text) : foePic(f.kind as Exclude<FoeKind, LateFoe | SpecialFoe>, step, f.text);
      const lift = f.kind === 'note' || (late && s.flies) || (own && s.flies) ? 16 + Math.sin(this.t * 6 + f.id) * 4 : f.kind === 'boss' ? 12 + Math.sin(this.t * 2) * 5 : 0;
      add(f.x, f.y, Math.max(pic.w / 2, s.rx) + 8, pic.h + lift + (f.kind === 'wheel' ? 90 : 12), s.flies, (c, flash) => {
        // Out of sight, but a sharp eye finds it.
        if (ghost) c.globalAlpha = 0.16;
        c.fillStyle = 'rgba(8,8,24,.26)';
        c.beginPath();
        c.ellipse(f.x + 3, f.y + 5, s.rx, 5, 0, 0, 6.283);
        c.fill();
        const img = this.g.time - f.hitT < 0.08 ? flash(pic.img) : pic.img;
        const shake = f.state === 'aim' && f.kind !== 'wheel' ? Math.sin(this.t * 70) * (f.kind === 'banner' ? 2 : 1) : 0;
        const k = f.size || 1;
        const x = Math.round(f.x - (pic.w * k) / 2 + shake);
        const y = Math.round(f.y + 7 - pic.h * k - lift);
        // The boss turns to glass while the player is behind it.
        const p = this.g.player;
        const hides = f.kind === 'boss' && p.y < f.y && p.y > y && Math.abs(p.x - f.x) < pic.w / 2 + 10;
        if (hides) c.globalAlpha = 0.45;
        if (f.kind !== 'toolTip' || !ghost) c.drawImage(img, x, y, pic.w * k, pic.h * k);
        c.globalAlpha = 1;
        if (ghost) return;
        this.special.fresh.medal(c, f, y);
        if (late || f.fastT) this.late.over(c, f, x, y);
        this.special.over(c, f, s.rx * 2, pic.h);
        if (f.kind === 'boss') return this.drawAd(c, x, y, pic.w, pic.h, f);
        if (f.kind === 'wheel') this.drawDisc(c, f.x, y - 30, f);
        if (f.kind === 'timer') {
          const n = String(f.state === 'aim' ? Math.max(1, Math.ceil(f.t)) : TIMER.secs);
          c.font = `900 13px ${AD_FONT}`;
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillStyle = f.state === 'aim' && Math.floor(f.t * 8) % 2 ? '#ff3d3c' : '#7a1210';
          c.fillText(n, f.x + shake, y + 33);
        }
        if (f.lagT > 0) {
          // A spinner, as on a page that hangs.
          for (let i = 0; i < 3; i++) {
            const a = this.t * 9 + i * 2.09;
            c.fillStyle = i ? '#c4b8ff' : '#8f7bff';
            c.fillRect(Math.round(f.x + Math.cos(a) * 7 - 2), Math.round(y - 18 + Math.sin(a) * 5 - 2), 4, 4);
          }
        }
        if (f.hp < f.maxHp) {
          const top = f.kind === 'wheel' ? y - 86 : y - 8;
          const w = f.kind === 'wheel' ? 40 : 16;
          c.fillStyle = 'rgba(11,15,26,.85)';
          c.fillRect(f.x - w, top, w * 2, 5);
          c.fillStyle = COLORS.red;
          c.fillRect(f.x - w + 1, top + 1, (w * 2 - 2) * clamp(f.hp / f.maxHp, 0, 1), 3);
        }
      });
    }
    if (this.g.player.dead) return;
    this.act.standing(add);
    this.arms.filter((a) => !AWAY.includes(a.id)).forEach((arm, i) => this.drawArm(add, arm, i));
    const crawler = this.arms.find((a) => a.id === 'webCrawler');
    if (crawler) {
      const pic = leveled(this.armPic('webCrawler'), crawler.level);
      for (const b of this.bugs) {
        add(b.x, b.y, 18, 26, true, (c) => {
          c.fillStyle = 'rgba(8,8,24,.24)';
          c.fillRect(b.x - 10, b.y - 1, 22, 4);
          c.save();
          c.translate(b.x, b.y - pic.h / 2 + 4 - Math.abs(Math.sin(b.walk * 22)) * 3);
          if (b.left) c.scale(-1, 1);
          c.drawImage(pic.img, -pic.w / 2, -pic.h / 2, pic.w, pic.h);
          c.restore();
        });
      }
    }
    const shield = this.arms.find((a) => a.id === 'shield');
    if (!shield) return;
    const plate = leveled(this.armPic('shield'), shield.level);
    for (const q of this.shieldSpots(shield.level)) {
      add(q.x, q.y, 14, 40, true, (c) => {
        c.fillStyle = 'rgba(8,8,24,.2)';
        c.fillRect(q.x - 6, q.y + 2, 14, 4);
        c.drawImage(plate.img, Math.round(q.x - plate.w / 2), Math.round(q.y - HAND_Z - plate.h / 2), plate.w, plate.h);
      });
    }
  }

  /** One weapon beside the player. It points at what it fires at, kicks back or swings. */
  private drawArm(add: Parameters<ModeLayer['standing']>[0], arm: Arm, i: number): void {
    // A thrown dart is gone until it comes back.
    if (arm.id === 'dart' && this.shots.some((b) => b.kind === 'dart' && !b.pic)) return;
    const { player: p, time } = this.g;
    const pic = leveled(this.armPic(arm.id), arm.level);
    const spot = this.beside(i);
    const own = this.rules.own.weapons[arm.id];
    const swings = own ? own.hold === 'hammer' : arm.id === 'hammer';
    const flash = own || !['dart', 'pinMine', 'wifiRouter', 'scrollSaw'].includes(arm.id);
    const since = time - (arm.fireT ?? -9);
    const aim = arm.aim ?? p.angle;
    let turn = aim;
    let push = 0;
    if (swings && since < SWING_SECS) {
      const k = since / SWING_SECS;
      turn += (k - 0.5) * 2.6;
      push = 16 * Math.sin(k * Math.PI);
    } else if (!swings && since < 0.1) push = -6 * (1 - since / 0.1);
    const x = p.x + spot.x + Math.cos(aim) * push;
    const bob = Math.sin(time * 4 + i * 1.7) * 1.5;
    // Sorted with the player: the front pair just before, the back pair just behind.
    add(x, p.y + (i < 2 ? 1 : -1), pic.w / 2 + 8, 80, !!p.flies, (c) => {
      c.save();
      c.translate(x, p.y + spot.y + bob + Math.sin(aim) * push);
      c.rotate(turn);
      // Never upside down.
      if (Math.cos(aim) < 0) c.scale(1, -1);
      c.imageSmoothingEnabled = false;
      c.drawImage(pic.img, -pic.w / 2, -pic.h / 2, pic.w, pic.h);
      if (!swings && flash && since < 0.06) {
        c.fillStyle = '#fff6a8';
        c.beginPath();
        c.arc(pic.w / 2 + 5, -2, 6, 0, 6.283);
        c.fill();
      }
      c.restore();
    });
  }

  above(c: CanvasRenderingContext2D): void {
    const p = this.g.player;
    if (this.phase === 'fight' && this.count('twoFactor') && this.blockT <= 0) {
      c.strokeStyle = COLORS.green;
      c.lineWidth = 2;
      c.setLineDash([7, 5]);
      c.beginPath();
      c.ellipse(p.x, p.y - HAND_Z, 25, 29, 0, 0, 6.283);
      c.stroke();
      c.setLineDash([]);
    }
    for (const s of this.arcs) {
      c.globalAlpha = clamp(s.t / 0.16, 0, 1) * 0.8;
      c.strokeStyle = '#fff6a8';
      c.lineWidth = 9;
      c.beginPath();
      c.ellipse(p.x, p.y - 12, s.r, s.r * 0.9, 0, s.a - 1.15, s.a + 1.15);
      c.stroke();
      c.globalAlpha = 1;
    }
    for (const b of this.beams) {
      const k = b.t / 0.22;
      c.save();
      c.translate(b.x, b.y);
      c.rotate(b.a);
      for (const [w, color] of [[20, INK], [14, '#5dff8f'], [6, '#ffffff']] as const) {
        c.fillStyle = color;
        c.fillRect(0, (-w * k) / 2, b.len, w * k);
      }
      c.restore();
    }
    for (const l of this.bolts) {
      c.lineJoin = 'round';
      for (const [width, color] of [[7, '#0b0f1a'], [3, l.color]] as const) {
        c.strokeStyle = color;
        c.lineWidth = width;
        c.beginPath();
        c.moveTo(l.x1, l.y1 - HAND_Z);
        for (let i = 1; i < 6; i++) {
          // The zigzag jumps a few times while the bolt lasts.
          const off = Math.sin(i * 12.9 + Math.floor(l.t * 30) * 4.1 + l.x1) * 9;
          c.lineTo(l.x1 + ((l.x2 - l.x1) * i) / 6 + off, l.y1 + ((l.y2 - l.y1) * i) / 6 - HAND_Z - off);
        }
        c.lineTo(l.x2, l.y2 - HAND_Z);
        c.stroke();
      }
    }
    for (const b of this.shots) {
      // It starts at the weapon and slides onto its real path.
      const k = b.off ? Math.max(0, 1 - (this.g.time - b.off.t) / 0.15) : 0;
      const x = b.x + (k && b.off!.x * k);
      const y = b.y - HAND_Z + (k && b.off!.y * k);
      c.fillStyle = 'rgba(0,0,0,.18)';
      c.fillRect(x - 3, b.y - 1, 6, 3);
      if (b.pic) {
        c.save();
        c.translate(x, y);
        if (b.spin) c.rotate(this.t * 14);
        c.drawImage(b.pic.img, -b.pic.w / 2, -b.pic.h / 2, b.pic.w, b.pic.h);
        c.restore();
        continue;
      }
      if (b.kind !== 'ball' && !b.color) {
        // Rockets point forward, darts spin.
        c.save();
        c.translate(x, y);
        c.rotate(b.kind === 'dart' ? this.t * 22 : Math.atan2(b.vy, b.vx));
        if (b.kind === 'rocket') {
          c.fillStyle = '#0b0f1a';
          c.fillRect(-12, -6, 25, 12);
          c.fillStyle = '#5dff8f';
          c.fillRect(-10, -4, 15, 8);
          c.fillStyle = '#ff9a3d';
          c.fillRect(5, -4, 6, 8);
        } else {
          c.fillStyle = '#0b0f1a';
          c.beginPath();
          c.moveTo(-10, -12);
          c.lineTo(14, 2);
          c.lineTo(1, 4);
          c.lineTo(-5, 14);
          c.fill();
          c.fillStyle = COLORS.cyan;
          c.beginPath();
          c.moveTo(-7, -7);
          c.lineTo(8, 1);
          c.lineTo(-1, 2);
          c.lineTo(-5, 8);
          c.fill();
        }
        c.restore();
        continue;
      }
      drawBullet(c, x, y, Math.atan2(b.vy, b.vx), b.color || BULLET, b.small ? 0.72 : 1);
    }
    this.act.above(c);
    this.special.above(c);
    for (const b of this.balls) {
      const y = b.y - HAND_Z + 6;
      if (b.heart) {
        for (const [g, color] of [[2, '#4a0010'], [0, '#ff3d6e']] as const) {
          c.fillStyle = color;
          c.fillRect(b.x - 8 - g, y - 6 - g, 6 + g, 8 + 2 * g);
          c.fillRect(b.x + 2, y - 6 - g, 6 + g, 8 + 2 * g);
          c.fillRect(b.x - 5 - g, y - 3 - g, 10 + 2 * g, 9 + 2 * g);
        }
        c.fillStyle = '#ffd9dc';
        c.fillRect(b.x - 6, y - 4, 3, 3);
        continue;
      }
      c.fillStyle = 'rgba(0,0,0,.2)';
      c.fillRect(b.x - 4, b.y + 3, 8, 3);
      c.fillStyle = '#4a0010';
      c.beginPath();
      c.arc(b.x, y, 7.5, 0, 6.283);
      c.fill();
      c.fillStyle = '#ff2f45';
      c.beginPath();
      c.arc(b.x, y, 5.5, 0, 6.283);
      c.fill();
      c.fillStyle = '#ffd9dc';
      c.fillRect(b.x - 2, y - 3, 3, 3);
    }
  }

  dispose(): void {
    this.unflatten();
    this.clearField();
    this.g.dress(null);
    this.g.player.flies = false;
    this.act.clear();
    this.ui.dispose();
  }

  debug(): Record<string, unknown> {
    return {
      phase: this.phase, hero: this.hero, clones: this.act.clones.length, wave: this.wave + 1, left: this.left, hp: this.hp, bytes: this.bytes, earned: this.earned, kills: this.kills,
      foes: this.foes.length, waiting: this.queue.length + this.warns.length, arms: this.arms.map((a) => a.id + a.level), boosts: { ...this.boosts },
      wares: this.wares.map((w) => ({ ...w.what, price: w.price, sold: w.sold })), flattened: this.flattened.length, area: { ...this.area },
    };
  }
}
