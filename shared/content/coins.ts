// The player's byte coins (字节币): one purse for all games of a site, kept in this browser. Knows neither the engine nor any
// game, so that the lobby can use it too. Coins are earned by playing and are never sold, and never worth money: they can be
// changed into cookies and bet, and a coin that could be bought or sold would make that real gambling.
//
// The bytes that upgrades cost within one round (popup tide, siege, legion) are something else and stay with their game.

/** What somebody has who has never played. */
export const FIRST_COINS = 30;
/** The most that the cookie tables together pay out above what was brought to them, in one day. */
export const DAY_LIMIT = 1_000;

const KEY = 'byte-purse';
/**
 * Until January 2027 everything cost and paid ten times as much. Those coins were kept here, and before there was a purse 撤离 404
 * kept its bytes by themselves. Read once, when there is no purse yet, and never written: a page of an older version that is still
 * open can then not be taken for a new one, and nothing is ever divided twice.
 */
const HEAVY = 'byte-coins', OLD = 'exit404-bytes';
const TEN = 10;

/** Cookies on a table: how many were brought, and how many are left. The id tells one round from the next. */
export interface Seat { id: number; put: number; left: number }
/** `n` coins and `c` cookies. `net`: won and lost at the cookie tables on `day`. */
interface Purse { n: number; c: number; day: string; net: number; next: number; seats: Record<string, Seat> }

/** Where the browser keeps nothing, the purse lasts until the page is closed. */
let memo: string | null = null;
/** Where the purse is kept instead of the page's own storage, if anywhere. */
let home: ((text: string) => void) | null = null;
/**
 * For a page that is not ours, or a frame without storage: `text` is the purse as it was kept, `write` keeps it. The storage of
 * the page is not touched after that. Call what it returns when the purse was changed from elsewhere.
 */
export function purseIn(text: string | null, write: (text: string) => void): (text: string | null) => void {
  memo = text;
  home = write;
  return (now) => { memo = now; if (heard.size) { const p = open(); for (const f of heard) f(p.n, p.c); } };
}
/**
 * A purse from when everything cost ten times as much, as one of today. Parts of a coin are rounded up, so whatever could be paid
 * still can. Tables that were left are paid out: their games are kept with ten times the cookies and cannot go on. null: it is broken.
 */
export function lighten(text: string | null): string | null {
  const p = read(text);
  if (!p) return null;
  for (const s of Object.values(p.seats)) { const paid = s.left - Math.max(0, s.left - s.put - Math.max(0, DAY_LIMIT * TEN - p.net)); p.c += paid; p.net += paid - s.put; if (!p.day) p.day = today(); }
  return JSON.stringify({ ...p, n: Math.ceil(p.n / TEN), c: Math.ceil(p.c / TEN), net: Math.round(p.net / TEN), seats: {} } satisfies Purse);
}
/** A purse with so many coins, as text. */
export const purseOf = (n: number): string => JSON.stringify({ n });
const get = (key: string): string | null => { if (home) return null; try { return localStorage.getItem(key); } catch { return null; } };
const whole = (v: unknown, least = 0): number | null => (typeof v === 'number' && Number.isSafeInteger(v) && v >= least ? v : null);
const today = (): string => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

/** Always read afresh: another tab, or the lobby around this game, may have changed it. */
function open(): Purse {
  const had = read(get(KEY) ?? memo);
  if (had) return had;
  const old = get(OLD), n = old !== null && /^\d+$/.test(old) ? whole(+old) : null;
  const p = read(lighten(get(HEAVY))) ?? { n: n === null ? FIRST_COINS : Math.ceil(n / TEN), c: 0, day: '', net: 0, next: 1, seats: {} };
  save(p);
  return p;
}
/** null: there is none, or it is broken. */
function read(text: string | null): Purse | null {
  let v: Partial<Purse> | null = null;
  try { v = JSON.parse(text ?? 'null'); } catch { /* Broken. */ }
  if (!v || typeof v !== 'object' || whole(v.n) === null) return null;
  const seats: Purse['seats'] = {};
  for (const [game, s] of Object.entries(v.seats ?? {})) if (s && whole(s.id) !== null && whole(s.put) !== null && whole(s.left) !== null) seats[game] = { id: s.id, put: s.put, left: s.left };
  const same = v.day === today();
  return { n: v.n!, c: whole(v.c) ?? 0, day: same ? v.day! : '', net: same ? whole(v.net, -Number.MAX_SAFE_INTEGER) ?? 0 : 0, next: whole(v.next) ?? 1, seats };
}
const heard = new Set<(coins: number, cookies: number) => void>();
function save(p: Purse): void {
  memo = JSON.stringify(p);
  if (home) home(memo); else try { localStorage.setItem(KEY, memo); } catch { /* Remembered, then. */ }
  for (const f of heard) f(p.n, p.c);
}

/** How many coins there are. */
export const coins = (): number => open().n;
/** Adds what was earned. Parts of a coin are rounded, nonsense is left out. */
export function earn(n: number): number {
  const p = open(), more = Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0;
  if (more) { p.n = Math.min(Number.MAX_SAFE_INTEGER, p.n + more); save(p); }
  return p.n;
}
/** Pays, or changes nothing and says no. */
export function spend(n: number): boolean {
  const p = open();
  if (whole(n) === null || p.n < n) return false;
  if (n) { p.n -= n; save(p); }
  return true;
}
/** Everything as for somebody who has never played. How much the tables have paid today still counts. */
export function restart(): void { const { day, net, next } = open(); save({ n: FIRST_COINS, c: 0, day, net, next, seats: {} }); }
/** Tells whenever the number of coins or cookies may have changed, here or in another tab or frame. Returns what ends it. */
export function watchCoins(f: (coins: number, cookies: number) => void): () => void {
  const other = (e: StorageEvent) => { if (e.key === KEY || e.key === null) { const p = open(); f(p.n, p.c); } };
  heard.add(f);
  if (typeof addEventListener === 'function') addEventListener('storage', other);
  return () => { heard.delete(f); if (typeof removeEventListener === 'function') removeEventListener('storage', other); };
}

// ---- the exchange: one coin is one cookie, both ways ---------------------------------------------------

/** How many cookies the player has, those on a table not counted. */
export const cookies = (): number => open().c;
/** Changes coins into cookies, or changes nothing and says no. */
export const toCookies = (n: number): boolean => change(n, 1);
/** Changes cookies into coins, or changes nothing and says no. The limit of the day was already kept when they were won. */
export const toCoins = (n: number): boolean => change(n, -1);
function change(n: number, way: 1 | -1): boolean {
  const p = open();
  if (whole(n, 1) === null || (way > 0 ? p.n : p.c) < n) return false;
  p.n -= way * n;
  p.c += way * n;
  save(p);
  return true;
}

// ---- cookie tables -----------------------------------------------------------------------------------
// A round that nobody came back to is never lost: what was left of it is paid out before the next one, or by leave().

/** How many coins sitDown() would change because the cookies do not reach. null: coins and cookies together do not reach either. */
export function topUp(game: string, need: number): number | null {
  const p = open(), had = p.c + (p.seats[game]?.left ?? 0), more = Math.max(0, need - had);
  return more > p.n ? null : more;
}
/**
 * Brings cookies to a table for one round. Where they do not reach, coins are changed for the rest: say so first, with topUp().
 * null: not enough of both, nothing was taken, offer the practice table.
 */
export function sitDown(game: string, need: number): Seat | null {
  leave(game);
  const p = open();
  if (whole(need, 1) === null || p.c + p.n < need) return null;
  const own = Math.min(p.c, need);
  p.c -= own;
  p.n -= need - own;
  const s = (p.seats[game] = { id: p.next++, put: need, left: need });
  save(p);
  return s;
}
/** The round that is still on the table. A game that goes on with a kept round compares the id with the one it kept. */
export const seatAt = (game: string): Seat | null => open().seats[game] ?? null;
/** How many cookies the player has now. To be called after every hand or spin, between bets. */
export function setLeft(game: string, id: number, left: number): void {
  const p = open(), s = p.seats[game];
  if (!s || s.id !== id || whole(left) === null) return;
  s.left = left;
  save(p);
}
/**
 * Ends the round and puts the cookies that are left with the player's own. `paid` is what came back, `over` what was won beyond
 * the limit of the day and only counts as a result. A second call finds nothing and pays nothing.
 */
export function leave(game: string, id?: number): { paid: number; over: number } {
  const p = open(), s = p.seats[game];
  if (!s || (id !== undefined && s.id !== id)) return { paid: 0, over: 0 };
  const over = Math.max(0, s.left - s.put - Math.max(0, DAY_LIMIT - p.net));
  const paid = s.left - over;
  delete p.seats[game];
  p.c += paid;
  p.day = today();
  p.net += paid - s.put;
  save(p);
  return { paid, over };
}

// ---- what a round is worth ---------------------------------------------------------------------------
// A win at normal difficulty comes to about 20 coins a minute, see `bun run auto`. That is so few that one foe or one card would
// often be less than a coin, so games count in tenths: about 200 of them a minute. Pay adds them up and pays whole coins.

/** What one of the figures in a game's src/coins.ts is in coins. Everything else, prices and bets too, is in whole coins. */
export const TENTH = 1 / TEN;

export type Effort = 'practice' | 'easy' | 'normal' | 'hard' | 'expert';
/** How much of what was made is paid. */
export const TIMES: Record<Effort, number> = { practice: 0, easy: 0.5, normal: 1, hard: 1.5, expert: 2 };
/**
 * `made`: for what the player did, also in a round that was lost. `prize`: for the win. Without having done anything there is no
 * prize, or standing still while the others win would pay.
 */
export const worth = (effort: Effort, made: number, prize = 0): number => Math.round((Math.max(0, made) + (made > 0 ? prize : 0)) * TIMES[effort]);
