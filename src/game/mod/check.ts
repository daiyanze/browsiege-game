// Checks a mod before the game takes it: every key must be known, every number inside a range
// that still makes a game. It touches neither the page nor the game, so the same file can check
// submitted mods in Node.
import { API_VERSION, ModDef } from './api';
import { BOOSTS, FOES, FoeKind, WEAPONS } from '../tide/data';

type Check = (v: unknown, at: string, out: string[]) => void;

const num = (min: number, max: number, whole = false): Check => (v, at, out) => {
  if (typeof v !== 'number' || !(v >= min && v <= max) || (whole && !Number.isInteger(v))) out.push(`${at}: needs a ${whole ? 'whole ' : ''}number from ${min} to ${max}`);
};
const flag: Check = (v, at, out) => {
  if (typeof v !== 'boolean') out.push(`${at}: needs true or false`);
};
const fn: Check = (v, at, out) => {
  if (typeof v !== 'function') out.push(`${at}: needs a function`);
};
const oneOf = (list: readonly string[]): Check => (v, at, out) => {
  if (!list.includes(v as string)) out.push(`${at}: needs one of ${list.join(', ')}`);
};
const text = (re: RegExp, what: string): Check => (v, at, out) => {
  if (typeof v !== 'string' || !re.test(v)) out.push(`${at}: needs ${what}`);
};
const color = text(/^#[0-9a-f]{6}$/i, 'a colour like #ff4d4d');

function isMap(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** An object with these keys and no others. A key that ends in ! must be there. */
const shape = (keys: Record<string, Check>): Check => {
  const known = Object.fromEntries(Object.entries(keys).map(([k, c]) => [k.replace('!', ''), c]));
  const must = Object.keys(keys).filter((k) => k.endsWith('!')).map((k) => k.slice(0, -1));
  return (v, at, out) => {
    if (!isMap(v)) return void out.push(`${at || 'mod'}: needs { ... }`);
    const dot = at ? at + '.' : '';
    for (const k of must) if (v[k] === undefined) out.push(`${dot}${k}: is missing`);
    for (const [k, x] of Object.entries(v)) {
      if (!Object.hasOwn(known, k)) out.push(`${dot}${k}: unknown key`);
      else if (x !== undefined) known[k](x, dot + k, out);
    }
  };
};

/** Any keys that match, each with the same kind of value. */
const map = (key: RegExp, what: string, max: number, value: Check): Check => (v, at, out) => {
  if (!isMap(v)) return void out.push(`${at}: needs { ... }`);
  const all = Object.entries(v);
  if (all.length > max) out.push(`${at}: at most ${max}`);
  for (const [k, x] of all) {
    if (!key.test(k)) out.push(`${at}.${k}: needs ${what} as its key`);
    else value(x, `${at}.${k}`, out);
  }
};

const each = (ids: readonly string[], value: Check): Check => shape(Object.fromEntries(ids.map((id) => [id, value])));

const words = (max: number): Check => (v, at, out) => {
  const all = typeof v === 'string' ? [v] : isMap(v) ? Object.values(v) : [];
  if (isMap(v)) for (const k of Object.keys(v)) if (!['zh', 'en', 'fr', 'de', 'pt'].includes(k)) out.push(`${at}.${k}: unknown language`);
  if (!all.length || all.some((s) => typeof s !== 'string' || !s.trim() || s.length > max)) out.push(`${at}: needs a text of at most ${max} letters`);
};

const picture: Check = (v, at, out) => {
  const before = out.length;
  shape({
    'colors!': map(/^[^.\s]$/u, 'one character other than a dot', 32, color),
    'frames!': (f, where, o) => {
      if (!Array.isArray(f) || f.length < 1 || f.length > 4) o.push(`${where}: needs one to four frames`);
    },
    scale: num(1, 4),
  })(v, at, out);
  if (out.length > before) return;
  const { frames, colors } = v as { frames: unknown[]; colors: Record<string, string> };
  const rows = frames as string[][];
  const h = Array.isArray(rows[0]) ? rows[0].length : 0;
  const w = h && typeof rows[0][0] === 'string' ? rows[0][0].length : 0;
  if (!w || w > 64 || h > 64) return void out.push(`${at}.frames: needs rows of 1 to 64 pixels, at most 64 of them`);
  for (const f of rows) {
    if (!Array.isArray(f) || f.length !== h || f.some((r) => typeof r !== 'string' || r.length !== w)) return void out.push(`${at}.frames: all frames and rows need the same size`);
    for (const c of f.join('')) if (c !== '.' && !Object.hasOwn(colors, c)) return void out.push(`${at}.frames: no colour for "${c}"`);
  }
};

const look: Check = (v, at, out) => {
  if (isMap(v) && 'frames' in v) picture(v, at, out);
  else shape({ 'w!': num(16, 140), 'h!': num(16, 100), 'bar!': color, 'body!': color })(v, at, out);
};

const FOE_IDS = Object.keys(FOES);
const WEAPON_IDS = Object.keys(WEAPONS);
const BOOST_IDS = Object.keys(BOOSTS);
/** What a mod's boost can stand for. */
const LIKE_IDS = ['damage', 'haste', 'crit', 'multi', 'regen', 'armor', 'dodge', 'speed', 'range', 'magnet', 'calm'];
const IN_WAVES = FOE_IDS.filter((k) => k !== 'crumb' && k !== 'chatLine' && k !== 'picBit' && !k.startsWith('app') && !['popKing', 'boss', 'trapSub', 'lockGang'].includes(k));

/** Health may go further for the big ones, which start high. */
const foeNumbers = shape(Object.fromEntries(FOE_IDS.map((id) => {
  const s = FOES[id as FoeKind];
  return [id, shape({ hp: num(1, Math.max(500, s.hp * 4)), speed: num(0, Math.max(300, s.speed * 2)), touch: num(0, 60), bytes: num(0, Math.max(20, s.bytes * 4), true) })];
})));

const starters: Check = (v, at, out) => {
  if (!Array.isArray(v) || v.length < 1 || v.length > 4 || new Set(v).size !== v.length || v.some((x) => !WEAPON_IDS.includes(x as string))) out.push(`${at}: needs one to four different weapons out of ${WEAPON_IDS.join(', ')}`);
};

const numbers = shape({
  player: shape({ hp: num(1, 1000, true), speed: num(80, 400), magnet: num(20, 600) }),
  foes: foeNumbers,
  weapons: each(WEAPON_IDS, shape({ dmg: num(1, 300), cd: num(0.08, 10), range: num(30, 800) })),
  boosts: each(BOOST_IDS, shape({ price: num(0, 200, true), max: num(0, 99, true) })),
  rules: shape({
    crowd: num(0.2, 3), waveTime: num(0.4, 2), bytes: num(0, 5), hpGrowth: num(0, 2), dmgGrowth: num(0, 0.5),
    weaponPrice: num(0, 200, true), priceGrowth: num(0, 1), startBytes: num(0, 500, true),
  }),
  starters,
  waves: map(/^([1-9]|[12][1-9])$/, 'the number of a wave from 1 to 29, but not 10 or 20', 27, shape({ secs: num(5, 180), foes: each(IN_WAVES, num(0, 200, true)) })),
});

const ID = /^[a-z][a-z0-9-]{1,30}[a-z0-9]$/;
const WHAT_ID = '3 to 32 lower-case letters, digits and dashes';

const root = shape({
  'api!': (v, at, out) => {
    if (v !== API_VERSION) out.push(`${at}: this game understands version ${API_VERSION}`);
  },
  'id!': text(ID, WHAT_ID),
  'version!': text(/^\d{1,4}\.\d{1,4}\.\d{1,4}$/, 'a version like 1.0.0'),
  'name!': words(40),
  'about!': words(200),
  author: text(/^\S.{0,39}$/, 'at most 40 letters'),
  numbers,
  weapons: map(ID, WHAT_ID, 12, shape({
    'name!': words(30), 'short!': words(9), 'about!': words(90), 'dmg!': num(1, 300), 'cd!': num(0.08, 10), 'range!': num(30, 800),
    starter: flag, sight: flag, picture, hold: oneOf(['gun', 'hammer', 'launcher']), 'fire!': fn,
  })),
  foes: map(ID, WHAT_ID, 12, shape({
    'name!': words(30), 'hp!': num(1, 40000), 'speed!': num(0, 600), 'touch!': num(0, 60), 'bytes!': num(0, 200, true), 'look!': look, color,
    flies: flag, heavy: flag, move: oneOf(['chase', 'none']), waves: map(/^([1-9]|[12][1-9]|endless)$/, 'the number of a wave from 1 to 29 but not 10 or 20, or endless,', 28, num(0, 200, true)), step: fn, dies: fn,
  })),
  boosts: map(ID, WHAT_ID, 12, shape({
    'name!': words(30), 'about!': words(90), 'price!': num(0, 200, true), max: num(1, 99, true), like: each(LIKE_IDS, num(-10, 10)), buy: fn,
    tier: oneOf(['common', 'uncommon', 'rare']), picture,
  })),
  on: shape({ runStart: fn, waveStart: fn, waveEnd: fn, step: fn, foeDies: fn, playerHurt: fn }),
});

/** What is wrong with a mod, one line each. An empty list means that the game takes it. */
export function checkMod(raw: unknown): string[] {
  const out: string[] = [];
  root(raw, '', out);
  if (out.length) return out;
  const m = raw as ModDef;
  for (const [what, own, base] of [['weapons', m.weapons, WEAPON_IDS], ['foes', m.foes, FOE_IDS], ['boosts', m.boosts, BOOST_IDS]] as const) {
    for (const id of Object.keys(own || {})) if (base.includes(id)) out.push(`${what}.${id}: the game already has one with this id`);
  }
  return out;
}

/** Whether it is numbers only and could travel as a JSON file. */
export function numbersOnly(m: ModDef): boolean {
  return !m.weapons && !m.foes && !m.boosts && !m.on;
}
