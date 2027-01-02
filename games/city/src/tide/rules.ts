// The numbers and additions one run is played with: the game's own, changed by the mods that
// are switched on. The tables in data.ts are never written to.
import { BoostDef, FoeDef, Hooks, ModDef, WeaponDef } from '../mod/api';
import {
  BOOSTS, BOSSES, BoostId, CROWDS, ELITES, ODD_ONES, BoostSpec, DMG_GROWTH, ENDLESS_HP, FOES, FoeKind, FoeSpec, HP_CURVE, HP_GROWTH, LATE_FROM, LATE_HP, PLAYER, PRICE_GROWTH, STARTERS, TWINS, WAVES, WEAPONS, WEAPON_PRICE,
  WaveSpec, WeaponId, WeaponSpec,
} from './data';

/** Weapons, foes and boosts are looked up by name, because mods bring more of them. */
type Table<K extends string, V> = Record<K, V> & Record<string, V>;

export interface Rules {
  player: { hp: number; speed: number; magnet: number };
  foes: Table<FoeKind, FoeSpec>;
  weapons: Table<WeaponId, WeaponSpec>;
  boosts: Table<BoostId, BoostSpec>;
  /** `fixed` ones are a mod's own: no other foe takes the place of one in them. */
  waves: (WaveSpec & { fixed?: boolean })[];
  starters: string[];
  tune: { crowd: number; waveTime: number; bytes: number; hpGrowth: number; dmgGrowth: number; weaponPrice: number; priceGrowth: number; startBytes: number };
  /** A mod is on. Mods may go past some limits. */
  modded: boolean;
  /** Items that the shop shows before all others until they are bought once. */
  fresh: string[];
  /** What mods added, and what they want to be told. */
  own: { weapons: Record<string, WeaponDef>; foes: Record<string, FoeDef>; boosts: Record<string, BoostDef>; hooks: Hooks[] };
}

/** Most weapons to choose from at the start: a phone has no room for more. */
const MAX_STARTERS = 4;

const TIERS = ['common', 'uncommon', 'rare'];

/** Copies a table two levels deep, with a mod's numbers on top. */
function table<T extends Record<string, object>>(base: T, change: Record<string, object | undefined> = {}): T {
  return Object.fromEntries(Object.entries(base).map(([id, spec]) => [id, { ...spec, ...change[id] }])) as T;
}

/** The mods must have passed checkMod(). */
export function makeRules(mods: ModDef[] = []): Rules {
  const r: Rules = {
    player: { hp: PLAYER.hp, speed: PLAYER.speed, magnet: PLAYER.magnet },
    foes: table(FOES),
    weapons: table(WEAPONS),
    boosts: table(BOOSTS),
    waves: WAVES.map((w) => ({ secs: w.secs, foes: { ...w.foes } })),
    starters: STARTERS.slice(),
    tune: { crowd: 1, waveTime: 1, bytes: 1, hpGrowth: HP_GROWTH, dmgGrowth: DMG_GROWTH, weaponPrice: WEAPON_PRICE, priceGrowth: PRICE_GROWTH, startBytes: 0 },
    modded: mods.length > 0,
    fresh: [],
    own: { weapons: {}, foes: {}, boosts: {}, hooks: [] },
  };
  const first: string[] = [];
  for (const m of mods) {
    const n = m.numbers || {};
    Object.assign(r.player, n.player);
    Object.assign(r.tune, n.rules);
    r.foes = table(r.foes, n.foes);
    r.weapons = table(r.weapons, n.weapons);
    r.boosts = table(r.boosts, n.boosts);
    if (n.starters) r.starters = n.starters.slice();
    for (const [k, w] of Object.entries(n.waves || {})) {
      const to = r.waves[+k - 1];
      if (w.secs) to.secs = w.secs;
      if (w.foes) {
        to.foes = { ...w.foes };
        to.fixed = true;
      }
    }
    for (const [id, w] of Object.entries(m.weapons || {})) {
      r.own.weapons[id] = w;
      r.weapons[id] = { dmg: w.dmg, cd: w.cd, range: w.range };
      if (w.starter) first.push(id);
    }
    for (const [id, f] of Object.entries(m.foes || {})) {
      const px = 'frames' in f.look ? f.look.frames[0][0].length * (f.look.scale ?? 2) : f.look.w;
      r.own.foes[id] = f;
      r.foes[id] = { hp: f.hp, speed: f.speed, touch: f.touch, rx: Math.max(9, px * 0.42), ry: 10, up: 0, bytes: f.bytes, flies: !!f.flies, heavy: !!f.heavy };
      for (const [k, count] of Object.entries(f.waves || {})) if (k !== 'endless') r.waves[+k - 1].foes[id] = count;
      // 'endless' is for every wave after the tenth, unless the mod says otherwise for one of them.
      if (f.waves?.endless) for (let n = LATE_FROM + 1; n < r.waves.length; n++) if (!r.waves[n].foes.boss) r.waves[n].foes[id] ??= f.waves.endless;
    }
    for (const [id, b] of Object.entries(m.boosts || {})) {
      r.own.boosts[id] = b;
      r.boosts[id] = { price: b.price, max: b.max ?? 5, tier: TIERS.indexOf(b.tier ?? 'common') };
    }
    if (m.on) r.own.hooks.push(m.on);
  }
  if (first.length) r.starters = [...first, ...r.starters].slice(0, MAX_STARTERS);
  return r;
}

/** Whether wave n of the run with this seed brings its new foe instead of the old one. Half of them do. */
export function swapped(r: Rules, n: number, seed: number): boolean {
  if (n >= r.waves.length || r.waves[n].fixed) return false;
  let h = Math.imul(seed ^ (n + 1) * 0x9e3779b1, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) & 1) === 1;
}

/** Wave n counted from 0. Past the planned ones it is made up: every fifth has an elite, every tenth a boss. */
export function waveSpec(r: Rules, n: number, seed: number): WaveSpec {
  if (n < r.waves.length) {
    const w = r.waves[n];
    if (!swapped(r, n, seed)) return w;
    const crowd = CROWDS[n + 1];
    const foes: WaveSpec['foes'] = {};
    for (const [k, count] of Object.entries(w.foes)) {
      if (crowd?.was === k) Object.assign(foes, crowd.foes);
      else foes[TWINS[k] ?? k] = count;
    }
    return { secs: w.secs, foes };
  }
  const turn = Math.floor((n - r.waves.length) / 10);
  if ((n + 1) % 10 === 0) return { secs: 0, foes: { [BOSSES[turn % BOSSES.length]]: 1 } };
  const k = 1 + 0.03 * (n - r.waves.length + 1);
  const foes: WaveSpec['foes'] = { popup: Math.round(130 * k), note: Math.round(24 * k), timer: Math.round(14 * k) };
  if (n % 2) Object.assign(foes, { banner: Math.round(16 * k), video: Math.round(8 * k), pageLoad: Math.round(7 * k), autoUpdate: Math.round(4 * k) });
  else Object.assign(foes, { cookie: Math.round(10 * k), captcha: Math.round(6 * k), helpChat: Math.round(6 * k), payWall: Math.round(5 * k), privateTab: Math.round(7 * k) });
  // Seven steps on each time, so that the same one stays away for long.
  foes[(n + 1) % 5 === 0 ? ELITES[turn % ELITES.length] : ODD_ONES[(n * 7) % ODD_ONES.length]] = 1;
  for (const [id, f] of Object.entries(r.own.foes)) if (f.waves?.endless) foes[id] = Math.round(f.waves.endless * k);
  return { secs: 60, foes };
}

export function hpGrowth(r: Rules, n: number): number {
  const last = r.waves.length - 1;
  const k = Math.min(n, LATE_FROM);
  return (1 + r.tune.hpGrowth * k + HP_CURVE * k * k) * Math.pow(LATE_HP, Math.max(0, Math.min(n, last) - LATE_FROM)) * Math.pow(ENDLESS_HP, Math.max(0, n - last));
}

