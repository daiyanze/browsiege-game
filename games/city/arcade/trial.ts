// Tries a mod out before anybody plays it. This runs in a worker inside a sandboxed frame, so a
// loop that never ends can be stopped from outside. The world in here is a rough stand-in for the
// game: it has foes, damage, waves and timers, and no pictures. It is there to call every
// function of the mod many times and to notice what throws, what does nothing and what never
// turns up. Whether a mod is fair or fun it can't say.
//
// workshop.ts puts this file in front of the mod's text. The text calls Browsiege.mod(), and
// after it stands a call to browsiegeTrial().
import type { Aim, FoeApi, GameApi, ModDef, Picture, WindowLook, Words } from '../src/mod/api';
import { checkMod } from '../src/mod/check';
import { hyp } from '../../../shared/content/hyp';
import { Rng } from '../../../shared/engine';
import { hpGrowth, makeRules, waveSpec } from '../src/tide/rules';

/** Something new in a mod, for its card. */
export interface Thing {
  kind: 'weapon' | 'foe' | 'boost';
  id: string;
  name: string;
  about: string;
  look: Picture | WindowLook | null;
  /** Its main numbers, by the name they have in the mod. */
  stats: Record<string, number>;
}

export interface Report {
  /** What has to be put right. Empty when the mod can be played. */
  wrong: string[];
  id: string;
  name: string;
  about: string;
  things: Thing[];
  /** It changes numbers of the game, or has functions of its own that run during a wave. */
  numbers: boolean;
  hooks: string[];
}

const DT = 1 / 60;
const W = 1360;
const H = 820;
/** The first waves are tried in full, the later ones only at their start. */
const FULL_WAVES = 3;
const FULL_SECS = 40;
const SHORT_SECS = 6;
/** Waves past the planned ones, for what comes only then. */
const EXTRA_WAVES = 2;
const MAX_FOES = 60;

const zh = (w: Words | undefined): string => (typeof w === 'string' ? w : w ? (w.zh ?? w.en ?? Object.values(w)[0] ?? '') : '');

interface Body { id: number; kind: string; x: number; y: number; hp: number; maxHp: number; dead: boolean; view: FoeApi }

function simulate(def: ModDef): string[] {
  const rules = makeRules([def]);
  const rng = new Rng(7);
  const wrong = new Map<string, string>();
  const off = new Set<unknown>();
  const seen = new Set<string>();
  const fired = new Map<string, number>();
  let deeds = 0;
  let foes: Body[] = [];
  let timers: { t: number; fn: () => void }[] = [];
  let nextId = 1;
  let wave = 0;
  let t = 0;
  let secs = 0;
  let kills = 0;
  let bytes = 0;
  let run: Record<string, unknown> = {};
  const has: Record<string, number> = {};
  const p = { x: W / 2, y: H / 2, hp: rules.player.hp, maxHp: rules.player.hp, angle: 0 };

  const call = <F>(name: string, fn: F | undefined, go: (fn: F) => void): void => {
    if (!fn || off.has(fn)) return;
    try {
      go(fn);
    } catch (err) {
      off.add(fn);
      wrong.set(name, `${name}() throws: ${err instanceof Error ? err.message : String(err)}`);
    }
  };
  /** Like the game, which cuts numbers to a range: what is no number at all is worth telling. */
  const num = (v: unknown, what: string, optional = false): number => {
    if (typeof v === 'number' && Number.isFinite(v)) return v;
    if (!(optional && v === undefined)) throw new Error(`${what} is not a number`);
    return 0;
  };
  const gap = (b: { x: number; y: number }, x: number, y: number) => hyp(b.x - x, b.y - y);

  const add = (kind: string, x: number, y: number): boolean => {
    if (foes.length >= MAX_FOES) return false;
    const hp = rules.foes[kind].hp * hpGrowth(rules, wave);
    const b = { id: nextId++, kind, x, y, hp, maxHp: hp, dead: false } as Body;
    b.view = Object.freeze({
      id: b.id, kind, data: {},
      get x() { return b.x; },
      set x(n: number) { b.x = num(n, 'foe.x'); },
      get y() { return b.y; },
      set y(n: number) { b.y = num(n, 'foe.y'); },
      get hp() { return b.hp; },
      get maxHp() { return b.maxHp; },
      get dead() { return b.dead; },
    });
    foes.push(b);
    seen.add(kind);
    return true;
  };
  const hit = (b: Body, dmg: number): void => {
    if (b.dead) return;
    b.hp -= dmg;
    if (b.hp > 0) return;
    b.dead = true;
    kills++;
    const own = rules.own.foes[b.kind];
    if (own) call(`foes.${b.kind}.dies`, own.dies, (fn) => fn.call(own, game, b.view));
    for (const h of rules.own.hooks) call('on.foeDies', h.foeDies, (fn) => fn.call(h, game, b.view));
  };
  const hurt = (dmg: number): void => {
    let n = dmg;
    for (const h of rules.own.hooks) {
      call('on.playerHurt', h.playerHurt, (fn) => {
        const r = fn.call(h, game, n);
        if (r !== undefined) n = Math.max(0, num(r, 'what it returns'));
      });
    }
    // Nobody dies in here, but health goes up and down.
    p.hp = p.hp - n < 1 ? p.maxHp : p.hp - n;
  };
  const near = (x: number, y: number, range: number) => foes.filter((b) => !b.dead && gap(b, x, y) <= range);

  const game: GameApi = Object.freeze({
    get wave() { return wave + 1; },
    get time() { return t; },
    get left() { return Math.max(0, secs - t); },
    get kills() { return kills; },
    get bytes() { return bytes; },
    get run() { return run; },
    field: Object.freeze({ x: 0, y: 0, w: W, h: H }),
    player: Object.freeze({
      get x() { return p.x; },
      get y() { return p.y; },
      get hp() { return p.hp; },
      get maxHp() { return p.maxHp; },
      get angle() { return p.angle; },
    }),
    random: () => rng.next(),
    between: (low, high) => rng.range(low, high),
    pick: (list) => rng.pick(list),
    foes: (range = Infinity, from = p) => near(from.x, from.y, range).sort((a, b) => gap(a, from.x, from.y) - gap(b, from.x, from.y) || a.id - b.id).map((b) => b.view),
    clear: () => true,
    has: (id) => has[id] || 0,
    spawn: (kind, at) => {
      if (!Object.hasOwn(rules.foes, kind) || kind === 'boss') throw new Error(`there is no foe called ${kind}`);
      deeds++;
      return add(kind, at ? num(at.x, 'spawn x') : rng.range(40, W - 40), at ? num(at.y, 'spawn y') : 40);
    },
    shoot: (o) => {
      deeds++;
      const a = num(o.angle, 'shoot angle');
      const dmg = num(o.dmg, 'shoot dmg');
      for (const v of ['speed', 'range', 'blast', 'x', 'y'] as const) num(o[v], `shoot ${v}`, true);
      const from = { x: o.x ?? p.x, y: o.y ?? p.y };
      const range = o.range ?? 320;
      const target = near(from.x, from.y, range).find((b) => Math.abs(Math.atan2(Math.sin(Math.atan2(b.y - from.y, b.x - from.x) - a), Math.cos(Math.atan2(b.y - from.y, b.x - from.x) - a))) < 0.2);
      if (target) for (const b of o.blast ? near(target.x, target.y, o.blast) : [target]) hit(b, dmg);
    },
    bullet: (o) => {
      deeds++;
      num(o.x, 'bullet x');
      num(o.y, 'bullet y');
      num(o.angle, 'bullet angle');
      num(o.speed, 'bullet speed', true);
      if (rng.next() < 0.04) hurt(num(o.dmg, 'bullet dmg'));
    },
    damage: (v, dmg) => {
      deeds++;
      const b = foes.find((f) => f.view === v);
      if (b) hit(b, num(dmg, 'damage'));
    },
    blast: (x, y, range, dmg) => {
      deeds++;
      for (const b of near(num(x, 'blast x'), num(y, 'blast y'), num(range, 'blast range'))) hit(b, num(dmg, 'blast dmg'));
    },
    hurtPlayer: (dmg) => hurt(num(dmg, 'hurtPlayer')),
    heal: (n) => {
      deeds++;
      p.hp = Math.min(p.maxHp, p.hp + num(n, 'heal'));
    },
    drop: (x, y, n) => {
      num(x, 'drop x');
      num(y, 'drop y');
      bytes += Math.max(0, num(n, 'drop bytes'));
    },
    after: (n, fn) => {
      if (typeof fn !== 'function') throw new Error('after() needs a function');
      deeds++;
      if (timers.length < 200) timers.push({ t: num(n, 'after secs'), fn });
    },
    bolt: (a, b) => void (num(a.x, 'bolt x'), num(b.x, 'bolt x')),
    burst: (x, y) => void (num(x, 'burst x'), num(y, 'burst y')),
    text: (x, y) => void (num(x, 'text x'), num(y, 'text y')),
    banner: () => {},
    sound: () => {},
  } satisfies GameApi);

  const tell = (name: 'runStart' | 'waveStart' | 'waveEnd') => {
    for (const h of rules.own.hooks) call(`on.${name}`, h[name], (fn) => fn.call(h, game));
  };

  tell('runStart');
  const cds: Record<string, number> = {};
  for (wave = 0; wave < rules.waves.length + EXTRA_WAVES; wave++) {
    const spec = waveSpec(rules, wave, 1);
    secs = spec.secs || 60;
    const upTo = Math.min(secs, wave < FULL_WAVES ? FULL_SECS : SHORT_SECS);
    foes = [];
    timers = [];
    const queue = Object.entries(spec.foes)
      .flatMap(([kind, n]) => (kind === 'boss' ? [] : Array.from({ length: n }, (_, i) => ({ kind, at: ((i + 0.5) / n) * upTo * 0.8 }))))
      .sort((a, b) => a.at - b.at);
    tell('waveStart');
    for (t = 0; t < upTo; t += DT) {
      p.x = W / 2 + Math.cos(t / 2) * 260;
      p.y = H / 2 + Math.sin(t / 2) * 160;
      while (queue.length && queue[0].at <= t) {
        const side = rng.next() < 0.5 ? 30 : W - 30;
        add(queue.shift()!.kind, side, rng.range(40, H - 40));
      }
      const due = timers.filter((m) => (m.t -= DT) <= 0);
      timers = timers.filter((m) => m.t > 0);
      for (const m of due) call('after', m.fn, (fn) => fn());
      for (const h of rules.own.hooks) call('on.step', h.step, (fn) => fn.call(h, game, DT));
      for (const b of foes.slice()) {
        if (b.dead) continue;
        const own = rules.own.foes[b.kind];
        const d = gap(b, p.x, p.y);
        if (own?.move !== 'none' && d > 20) {
          const s = (rules.foes[b.kind].speed * DT) / d;
          b.x += (p.x - b.x) * s;
          b.y += (p.y - b.y) * s;
        }
        if (own) call(`foes.${b.kind}.step`, own.step, (fn) => fn.call(own, game, b.view, DT));
        // Now and then one gets through, and what no weapon reaches dies all the same.
        if (d < 24 && rng.next() < 0.02) hurt(rules.foes[b.kind].touch);
        if (rng.next() < DT / 3) hit(b, b.maxHp * 0.3);
      }
      for (const [id, w] of Object.entries(rules.own.weapons)) {
        cds[id] = (cds[id] ?? 0) - DT;
        const target = cds[id] <= 0 && near(p.x, p.y, w.range).sort((a, b) => gap(a, p.x, p.y) - gap(b, p.x, p.y))[0];
        if (!target) continue;
        cds[id] = w.cd;
        has[id] = 1 + (wave % 3);
        const aim: Aim = { target: target.view, angle: Math.atan2(target.y - p.y, target.x - p.x), dmg: w.dmg, range: w.range, level: has[id] };
        const before = deeds;
        call(`weapons.${id}.fire`, w.fire, (fn) => fn.call(w, game, aim));
        fired.set(id, (fired.get(id) || 0) + (deeds > before ? 1 : 0));
      }
      foes = foes.filter((b) => !b.dead);
    }
    tell('waveEnd');
    for (const [id, b] of Object.entries(rules.own.boosts)) {
      if ((has[id] || 0) >= (b.max ?? 5)) continue;
      has[id] = (has[id] || 0) + 1;
      call(`boosts.${id}.buy`, b.buy, (fn) => fn.call(b, game, has[id]));
    }
  }
  const out = [...wrong.values()];
  for (const [id, w] of Object.entries(rules.own.weapons)) if (!off.has(w.fire) && fired.get(id) === 0) out.push(`weapons.${id}.fire() ran but did nothing: it never called shoot, damage, blast or anything else`);
  for (const id of Object.keys(rules.own.foes)) if (!seen.has(id)) out.push(`foes.${id} never turns up: give it waves, or spawn it from a hook`);
  for (const [id, b] of Object.entries(rules.own.boosts)) if (!b.like && !b.buy && !def.on) out.push(`boosts.${id} has no effect: give it like or buy`);
  return out;
}

export function trial(found: unknown[]): Report {
  const report: Report = { wrong: [], id: '', name: '', about: '', things: [], numbers: false, hooks: [] };
  if (found.length !== 1) {
    report.wrong = [found.length ? 'Browsiege.mod() was called more than once' : 'Browsiege.mod() was not called'];
    return report;
  }
  report.wrong = checkMod(found[0]).slice(0, 12);
  if (report.wrong.length) return report;
  const def = found[0] as ModDef;
  report.id = def.id;
  report.name = zh(def.name);
  report.about = zh(def.about);
  report.numbers = !!def.numbers;
  report.hooks = Object.keys(def.on || {});
  for (const [id, w] of Object.entries(def.weapons || {})) report.things.push({ kind: 'weapon', id, name: zh(w.name), about: zh(w.about), look: w.picture || null, stats: { dmg: w.dmg, cd: w.cd, range: w.range } });
  for (const [id, f] of Object.entries(def.foes || {})) report.things.push({ kind: 'foe', id, name: zh(f.name), about: '', look: f.look, stats: { hp: f.hp, speed: f.speed, touch: f.touch } });
  for (const [id, b] of Object.entries(def.boosts || {})) report.things.push({ kind: 'boost', id, name: zh(b.name), about: zh(b.about), look: b.picture || null, stats: { price: b.price } });
  report.wrong = simulate(def).slice(0, 12);
  return report;
}

// ---- in the worker ---------------------------------------------------------------
const w = globalThis as unknown as { Browsiege: unknown; browsiegeTrial: () => void; postMessage: (m: unknown) => void };
const found: unknown[] = [];
const send = w.postMessage.bind(globalThis);
w.Browsiege = Object.freeze({ mod: (def: unknown) => void found.push(def) });
w.browsiegeTrial = () => send(JSON.stringify(trial(found)));
