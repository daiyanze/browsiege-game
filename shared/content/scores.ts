// What came of every round that was played to its end, for the scoreboard (记分牌): one list for all games of a site, kept in
// this browser. Knows neither the engine nor any game, like coins.ts. No words are kept, only a unit and numbers, so that
// the board can say it in any language. Rounds with a mod are not kept: their rules are different ones.

/** 'done' is neither won nor lost, such as a round of two players at one keyboard. */
export type End = 'won' | 'lost' | 'draw' | 'done';
/** What the numbers mean. score: [ours, theirs]. place: [which, of how many]. time: seconds. The others: one number. */
export type Unit = 'score' | 'place' | 'wave' | 'level' | 'day' | 'points' | 'time' | 'moves';
export interface Round {
  /** The game's name in lobby/games.json. */ g: string;
  /** When it ended, in milliseconds. No two rounds have the same. */ t: number;
  r: End; u?: Unit; n?: number[];
  /** What was played, where the numbers of one kind say nothing about another: a map, a length, a set of rules. */ m?: string;
  /** How many seconds it took. */ s?: number;
  /** Who one was, by the name in shared/content/cast.ts. */ h?: string;
  /** Played with something from the lobby that helps (kit.ts). Its best results are kept apart. */ k?: true;
}
/** All rounds of a game, also those that are no longer in the list. `row`: won one after another, `top`: the most of that. */
export interface Total { n: number; w: number; l: number; d: number; row: number; top: number; /** By `bestKey`. */ best: Record<string, number> }

/** So many rounds stay in the list. The totals keep all. */
export const KEEP = 200;
const KEY = 'scores';
const ENDS: End[] = ['won', 'lost', 'draw', 'done'], UNITS: Unit[] = ['score', 'place', 'wave', 'level', 'day', 'points', 'time', 'moves'];
const LESS = new Set<Unit>(['place', 'time', 'moves']);
export const bestKey = (r: Pick<Round, 'u' | 'm' | 'k'>): string => `${r.u}${r.m ? `:${r.m}` : ''}${r.k ? '+' : ''}`;

interface Book { rounds: Round[]; totals: Record<string, Total> }
let memo: string | null = null;
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const word = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length < 40;
function read(): string | null { try { return localStorage.getItem(KEY) ?? memo; } catch { return memo; } }

function tidy(v: Partial<Round> | null): Round | null {
  if (!v || !word(v.g) || !num(v.t) || !ENDS.includes(v.r!)) return null;
  const r: Round = { g: v.g, t: v.t, r: v.r! };
  if (UNITS.includes(v.u!) && Array.isArray(v.n) && v.n.length >= (v.u === 'score' || v.u === 'place' ? 2 : 1) && v.n.every(num)) { r.u = v.u; r.n = v.n.slice(0, 2); }
  if (word(v.m)) r.m = v.m;
  if (num(v.s) && v.s >= 0) r.s = Math.round(v.s);
  if (word(v.h)) r.h = v.h;
  if (v.k === true) r.k = true;
  return r;
}
/** Always read afresh: a game in a frame or in another tab may have added one. The newest round is the last. */
export function scores(): Book {
  let v: { rounds?: unknown; totals?: unknown } | null = null;
  try { v = JSON.parse(read() ?? 'null'); } catch { /* Broken: starts over. */ }
  const totals: Book['totals'] = {}, had = v?.totals && typeof v.totals === 'object' ? (v.totals as Record<string, Partial<Total>>) : {};
  for (const [g, o] of Object.entries(had)) {
    if (!o || typeof o !== 'object') continue;
    const at = (k: 'n' | 'w' | 'l' | 'd' | 'row' | 'top'): number => (num(o[k]) && o[k]! >= 0 ? Math.floor(o[k]!) : 0);
    totals[g] = { n: at('n'), w: at('w'), l: at('l'), d: at('d'), row: at('row'), top: at('top'), best: Object.fromEntries(Object.entries(o.best ?? {}).filter(([, b]) => num(b))) };
  }
  return { rounds: (Array.isArray(v?.rounds) ? v!.rounds : []).map((r) => tidy(r as Partial<Round>)).filter((r): r is Round => !!r), totals };
}
function better(o: Total, r: Round): void {
  // Two scores cannot be compared, and a quick defeat is no record.
  if (!r.u || !r.n || r.u === 'score' || (LESS.has(r.u) && r.u !== 'place' && r.r === 'lost')) return;
  const k = bestKey(r), was = o.best[k];
  if (was === undefined || (LESS.has(r.u) ? r.n[0] < was : r.n[0] > was)) o.best[k] = r.n[0];
}
/**
 * Call it once when a round has been played to its end, not when somebody leaves early. Returns the round's number. A game
 * that goes on after it was won calls it again with that number: the round then gets the new numbers and stays won.
 */
export function scored(round: Omit<Round, 't'>, again = 0): number {
  const b = scores(), last = b.rounds[b.rounds.length - 1], r = tidy({ ...round, t: Math.max(Date.now(), (last?.t ?? 0) + 1) });
  if (!r) return 0;
  const o = (b.totals[r.g] ??= { n: 0, w: 0, l: 0, d: 0, row: 0, top: 0, best: {} }), old = again ? b.rounds.find((x) => x.t === again && x.g === r.g) : undefined;
  better(o, r);
  if (old) Object.assign(old, { ...r, t: old.t, r: old.r });
  else {
    b.rounds.push(r);
    o.n++;
    if (r.r === 'won') { o.w++; o.row++; o.top = Math.max(o.top, o.row); }
    else if (r.r !== 'done') { o.row = 0; if (r.r === 'lost') o.l++; else o.d++; }
  }
  b.rounds.splice(0, b.rounds.length - KEEP);
  memo = JSON.stringify(b);
  try { localStorage.setItem(KEY, memo); } catch { /* Remembered until the page is closed, then. */ }
  return old?.t ?? r.t;
}
