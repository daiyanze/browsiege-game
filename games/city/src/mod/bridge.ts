// The only door between mods and a running game. It builds the `game` object that mods get,
// calls their functions, and switches off a function that throws, so that a broken mod never
// stops the game. Values from mods are cut to sane ranges here.
import { Aim, FoeApi, FoeDef, GameApi, Picture, Sound, WeaponDef, Words } from './api';
import { Pic, pixelPic } from '../tide/art';
import { Rules } from '../tide/rules';
import type { Foe, Tide } from '../tide/tide';
import { COLORS, clamp } from '../types';
import { HAND_Z } from '../render';
import { lang } from '../../i18n/game';

const MAX_SHOTS = 300;
const MAX_BALLS = 400;
const MAX_BOLTS = 60;
const MAX_TIMERS = 200;
const SOUNDS: Sound[] = ['shot', 'rocket', 'hit', 'punch', 'boom', 'crash', 'coin', 'ok', 'fail', 'door', 'siren'];

/** A mod's text in the language of the game. */
export function wordsOf(w: Words): string {
  if (typeof w === 'string') return w;
  return w[lang] ?? w.en ?? Object.values(w)[0] ?? '';
}

/** A number a mod gave us, or the fallback, inside a range. */
function safe(v: unknown, low: number, high: number, or: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? clamp(v, low, high) : or;
}

const short = (w: unknown): string => (w ? String(wordsOf(w as Words)).slice(0, 60) : '');
const colorOf = (c: unknown, or: string): string => (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c : or);

export class Bridge {
  readonly game: GameApi;
  private run: Record<string, unknown> = {};
  private timers: { t: number; fn: () => void }[] = [];
  private views = new WeakMap<Foe, FoeApi>();
  private foeOf = new WeakMap<FoeApi, Foe>();
  private pics = new WeakMap<Picture, Pic>();
  /** What has thrown and is not called any more. */
  private off = new Set<unknown>();

  static needed(r: Rules): boolean {
    const { weapons, foes, boosts, hooks } = r.own;
    return hooks.length + Object.keys(weapons).length + Object.keys(foes).length + Object.keys(boosts).length > 0;
  }

  constructor(private t: Tide) {
    this.game = this.build();
  }

  // ---- called by the game -------------------------------------------------------

  runStart(): void {
    this.run = {};
    this.tell('runStart');
  }

  /** The field was emptied. */
  clear(): void {
    this.timers = [];
  }

  tell(name: 'runStart' | 'waveStart' | 'waveEnd'): void {
    for (const h of this.t.rules.own.hooks) this.call(name, h[name], (fn) => fn.call(h, this.game));
  }

  step(dt: number): void {
    // Timers started by a timer wait for the next step.
    const due: (() => void)[] = [];
    this.timers = this.timers.filter((m) => (m.t -= dt) > 0 || !due.push(m.fn));
    for (const fn of due) this.call('after', fn, () => fn());
    for (const h of this.t.rules.own.hooks) this.call('step', h.step, (fn) => fn.call(h, this.game, dt));
  }

  foeStep(f: Foe, def: FoeDef, dt: number): void {
    this.call(`${f.kind}.step`, def.step, (fn) => fn.call(def, this.game, this.view(f), dt));
  }

  foeDied(f: Foe, def?: FoeDef): void {
    if (def) this.call(`${f.kind}.dies`, def.dies, (fn) => fn.call(def, this.game, this.view(f)));
    for (const h of this.t.rules.own.hooks) this.call('foeDies', h.foeDies, (fn) => fn.call(h, this.game, this.view(f)));
  }

  playerHurt(dmg: number): number {
    let n = dmg;
    for (const h of this.t.rules.own.hooks) this.call('playerHurt', h.playerHurt, (fn) => (n = safe(fn.call(h, this.game, n), 0, 1000, n)));
    return n;
  }

  fire(id: string, def: WeaponDef, foe: Foe, angle: number, dmg: number, range: number, level: number): void {
    const aim: Aim = { target: this.view(foe), angle, dmg, range, level };
    this.call(`${id}.fire`, def.fire, (fn) => fn.call(def, this.game, aim));
  }

  bought(id: string, count: number): void {
    const def = this.t.rules.own.boosts[id];
    this.call(`${id}.buy`, def.buy, (fn) => fn.call(def, this.game, count));
  }

  private call<F>(name: string, fn: F | undefined, run: (fn: F) => void): void {
    if (!fn || this.off.has(fn)) return;
    try {
      run(fn);
    } catch (err) {
      this.off.add(fn);
      this.t.g.modFailed(`${name}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // ---- what mods see --------------------------------------------------------------

  private view(f: Foe): FoeApi {
    let v = this.views.get(f);
    if (!v) {
      v = Object.freeze({
        id: f.id,
        kind: f.kind,
        data: {},
        get x() { return f.x; },
        set x(n: number) { f.x = safe(n, -1e6, 1e6, f.x); },
        get y() { return f.y; },
        set y(n: number) { f.y = safe(n, -1e6, 1e6, f.y); },
        get hp() { return f.hp; },
        get maxHp() { return f.maxHp; },
        get dead() { return f.dead; },
      });
      this.views.set(f, v);
      this.foeOf.set(v, f);
    }
    return v;
  }

  private pic(p?: Picture): Pic | undefined {
    if (!p) return undefined;
    let pic = this.pics.get(p);
    if (!pic) this.pics.set(p, (pic = pixelPic(p)));
    return pic;
  }

  private build(): GameApi {
    const { t } = this;
    const { g } = t;
    const p = g.player;
    // Read through `this`, because both change with every run.
    const rng = () => t.rng;
    const run = () => this.run;
    const fighting = () => t.phase === 'fight';
    const target = (v: FoeApi): Foe | null => {
      const f = this.foeOf.get(v);
      return f && !f.dead && fighting() ? f : null;
    };
    return Object.freeze({
      get wave() { return t.wave + 1; },
      get time() { return t.t; },
      get left() { return Math.max(0, t.left); },
      get kills() { return t.kills; },
      get bytes() { return t.bytes; },
      get run() { return run(); },
      get field() { return { ...t.area }; },
      player: Object.freeze({
        get x() { return p.x; },
        get y() { return p.y; },
        get hp() { return t.hp; },
        get maxHp() { return t.maxHp; },
        get angle() { return p.angle; },
      }),

      random: () => rng().next(),
      between: (low, high) => rng().range(low, high),
      pick: (list) => rng().pick(list),

      foes: (range = Infinity, from = p) =>
        t.foes
          .filter((f) => !f.dead && f.state !== 'guard')
          .map((f) => ({ f, d: t.gap(f, from.x, from.y) }))
          .filter((x) => x.d <= range)
          .sort((a, b) => a.d - b.d || a.f.id - b.f.id)
          .map((x) => this.view(x.f)),
      clear: (a, b) => g.world.segClear(a.x, a.y, b.x, b.y),
      has: (id) => t.arms.find((a) => a.id === id)?.level ?? (Object.hasOwn(t.boosts, id) ? t.boosts[id] : 0),

      spawn: (kind, at, now = false) => {
        if (!Object.hasOwn(t.rules.foes, kind) || kind === 'boss') throw new Error(`there is no foe called ${kind}`);
        const spot = at ? { x: safe(at.x, -1e6, 1e6, p.x), y: safe(at.y, -1e6, 1e6, p.y) } : t.place(kind);
        return !!spot && t.summon(kind, spot.x, spot.y, now);
      },
      shoot: (o) => {
        if (!fighting() || t.shots.length >= MAX_SHOTS) return;
        const a = safe(o.angle, -1e4, 1e4, p.angle);
        const speed = safe(o.speed, 60, 1500, 600);
        t.shots.push({
          kind: 'ball', x: safe(o.x, -1e6, 1e6, p.x + Math.cos(a) * 16), y: safe(o.y, -1e6, 1e6, p.y + Math.sin(a) * 16), vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, speed,
          life: safe(o.range, 10, 2000, 320) / speed, dmg: safe(o.dmg, 0, 5000, 1), mult: 1, block: null, back: false, seen: new Set(), blast: safe(o.blast, 0, 200, 0),
          pierce: !!o.pierce, spin: !!o.spin, color: colorOf(o.color, COLORS.yellow), pic: this.pic(o.picture),
        });
        g.audio.play('shot');
      },
      bullet: (o) => {
        if (!fighting() || t.balls.length >= MAX_BALLS) return;
        const a = safe(o.angle, -1e4, 1e4, 0);
        const v = safe(o.speed, 30, 500, 150) * t.calm();
        t.balls.push({ x: safe(o.x, -1e6, 1e6, p.x), y: safe(o.y, -1e6, 1e6, p.y), vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1400 / v, dmg: safe(o.dmg, 0, 60, 5) });
      },
      damage: (v, dmg, push = 60) => {
        const f = target(v);
        if (f) t.hit(f, safe(dmg, 0, 5000, 0), safe(push, 0, 800, 60));
      },
      blast: (x, y, range, dmg) => {
        if (fighting()) t.blast(safe(x, -1e6, 1e6, p.x), safe(y, -1e6, 1e6, p.y), safe(range, 10, 250, 60), safe(dmg, 0, 5000, 0), 1, true);
      },
      hurtPlayer: (dmg) => t.hurt(safe(dmg, 0, 100, 0)),
      heal: (hp) => {
        const n = Math.min(t.maxHp - t.hp, safe(hp, 0, 1000, 0));
        if (p.dead || n <= 0) return;
        t.hp += n;
        if (n >= 1) t.number(p.x, p.y - 58, '+' + Math.round(n), COLORS.green);
      },
      drop: (x, y, bytes) => {
        if (fighting() && g.pickups.length < 300) t.drop(safe(x, -1e6, 1e6, p.x), safe(y, -1e6, 1e6, p.y), Math.floor(safe(bytes, 0, 50, 0)));
      },
      after: (secs, fn) => {
        if (typeof fn === 'function' && this.timers.length < MAX_TIMERS) this.timers.push({ t: safe(secs, 0, 600, 0), fn });
      },

      bolt: (a, b, color) => {
        if (t.bolts.length < MAX_BOLTS) t.bolts.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, color: colorOf(color, COLORS.cyan), t: 0.16 });
      },
      burst: (x, y, color, pieces = 8) => g.burst(x, y - HAND_Z, Math.floor(safe(pieces, 1, 30, 8)), colorOf(color, COLORS.white), 170, 4),
      text: (x, y, words, color) => t.number(x, y - 48, short(words), colorOf(color, COLORS.white)),
      banner: (big, small) => g.banner(short(big), short(small)),
      sound: (name) => {
        if (SOUNDS.includes(name)) g.audio.play(name);
      },
    } satisfies GameApi);
  }
}
