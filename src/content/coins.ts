// The player's byte coins (字节币): one purse for all games of a site, kept in this browser. Knows neither the engine nor any
// game, so that the lobby can use it too. Coins are earned by playing and are never sold, and never worth money: they can be
// changed into cookies and bet, and a coin that could be bought or sold would make that real gambling.
//
// The bytes that upgrades cost within one round (popup tide, siege, legion) are something else and stay with their game.

/** What somebody has who has never played. */
export const FIRST_COINS = 300;
/** The most that the cookie tables together pay out above what was brought to them, in one day. */
export const DAY_LIMIT = 10_000;

const KEY = 'byte-coins';
/** Where 撤离 404 kept its bytes before there was a purse. Read once, never written. */
const OLD = 'exit404-bytes';

/** Cookies on a table: how many were brought, and how many are left. The id tells one round from the next. */
export interface Seat { id: number; put: number; left: number }
/** `net`: won and lost at the cookie tables on `day`. */
interface Purse { n: number; day: string; net: number; next: number; seats: Record<string, Seat> }

/** Where the browser keeps nothing, the purse lasts until the page is closed. */
let memo: string | null = null;
const get = (key: string): string | null => { try { return localStorage.getItem(key); } catch { return null; } };
const whole = (v: unknown, least = 0): number | null => (typeof v === 'number' && Number.isSafeInteger(v) && v >= least ? v : null);
const today = (): string => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

/** Always read afresh: another tab, or the lobby around this game, may have changed it. */
function open(): Purse {
  let v: Partial<Purse> | null = null;
  try { v = JSON.parse(get(KEY) ?? memo ?? 'null'); } catch { /* Broken: starts over. */ }
  if (!v || typeof v !== 'object' || whole(v.n) === null) {
    const old = get(OLD);
    const n = old !== null && /^\d+$/.test(old) ? whole(+old) : null;
    const p: Purse = { n: n ?? FIRST_COINS, day: '', net: 0, next: 1, seats: {} };
    save(p);
    return p;
  }
  const seats: Purse['seats'] = {};
  for (const [game, s] of Object.entries(v.seats ?? {})) if (s && whole(s.id) !== null && whole(s.put) !== null && whole(s.left) !== null) seats[game] = { id: s.id, put: s.put, left: s.left };
  const same = v.day === today();
  return { n: v.n!, day: same ? v.day! : '', net: same ? whole(v.net, -Number.MAX_SAFE_INTEGER) ?? 0 : 0, next: whole(v.next) ?? 1, seats };
}
const heard = new Set<(n: number) => void>();
function save(p: Purse): void {
  memo = JSON.stringify(p);
  try { localStorage.setItem(KEY, memo); } catch { /* Remembered, then. */ }
  for (const f of heard) f(p.n);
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
/** Tells whenever the number of coins may have changed, here or in another tab or frame. Returns what ends it. */
export function watchCoins(f: (n: number) => void): () => void {
  const other = (e: StorageEvent) => { if (e.key === KEY || e.key === null) f(coins()); };
  heard.add(f);
  if (typeof addEventListener === 'function') addEventListener('storage', other);
  return () => { heard.delete(f); if (typeof removeEventListener === 'function') removeEventListener('storage', other); };
}

// ---- cookie tables: one coin is one cookie -----------------------------------------------------------
// A round that nobody came back to is never lost: what was left of it is paid out before the next one, or by leave().

/** Changes coins into cookies for one round. null: not enough coins, nothing has changed, offer the practice table. */
export function sitDown(game: string, cookies: number): Seat | null {
  leave(game);
  const p = open();
  if (whole(cookies, 1) === null || p.n < cookies) return null;
  p.n -= cookies;
  const s = (p.seats[game] = { id: p.next++, put: cookies, left: cookies });
  save(p);
  return s;
}
/** The round that is still on the table. A game that goes on with a kept round compares the id with the one it kept. */
export const seatAt = (game: string): Seat | null => open().seats[game] ?? null;
/** How many cookies the player has now. To be called after every hand or spin, between bets. */
export function setLeft(game: string, id: number, cookies: number): void {
  const p = open(), s = p.seats[game];
  if (!s || s.id !== id || whole(cookies) === null) return;
  s.left = cookies;
  save(p);
}
/**
 * Changes the cookies that are left back into coins and ends the round. `paid` is what came back, `over` what was won beyond
 * the limit of the day and only counts as a result. A second call finds nothing and pays nothing.
 */
export function leave(game: string, id?: number): { paid: number; over: number } {
  const p = open(), s = p.seats[game];
  if (!s || (id !== undefined && s.id !== id)) return { paid: 0, over: 0 };
  const over = Math.max(0, s.left - s.put - Math.max(0, DAY_LIMIT - p.net));
  const paid = s.left - over;
  delete p.seats[game];
  p.n += paid;
  p.day = today();
  p.net += paid - s.put;
  save(p);
  return { paid, over };
}

// ---- what a round is worth ---------------------------------------------------------------------------
// A win at normal difficulty comes to about 200 coins a minute, see `bun run auto`.

export type Effort = 'practice' | 'easy' | 'normal' | 'hard';
export const TIMES: Record<Effort, number> = { practice: 0, easy: 0.5, normal: 1, hard: 1.5 };
/**
 * `made`: for what the player did, also in a round that was lost. `prize`: for the win. Without having done anything there is no
 * prize, or standing still while the others win would pay.
 */
export const worth = (effort: Effort, made: number, prize = 0): number => Math.round((Math.max(0, made) + (made > 0 ? prize : 0)) * TIMES[effort]);
