// An arcade of one's own as it is kept in this browser: what stands in it, its money, its good name, and the day that is on.
// How a day goes is in sim.ts, what it looks like in page.ts and in the hall. Time only comes from outside, so that tests can set it.
import { keep, kept } from '../../../shared/engine';
import { coins, earn, spend } from '../../../shared/content/coins';
import { CLERK, DAY, DRAW, FAST, FOUND, GAME, MATCH, STAGES, USED, close, goodOf, modded, open, ready, roomOf, spent, step, taken, type Bill, type Room, type Today } from './sim';
import type { Layout, Zone } from '../hall/plan';
import { know } from '../hall/made';

export type How = 'fast' | 'real';
interface Saved {
  stage: number; fund: number; fame: number; day: number; clerk: boolean; how: How; layout: Layout;
  /** The day that is on, and since when if it is a real one. `seen` is when it was looked at last. */ today: Today | null; since: number; seen: number;
  /** The last ones, the newest at the end. */ bills: Bill[]; drew: { day: string; n: number };
  /** Whether the next day is one with a cup, and which day was the last. */ plans?: boolean; cup?: number;
}
/** So many bills are kept. */
const BILLS = 14;
/** The hour at which a fast day begins. */
const DAWN = 9;
const MINUTE = 60_000;
const num = (v: unknown, or: number, least = 0): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(least, v) : or);
const dayOf = (now: number): string => { const d = new Date(now); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
/** What is in a shop on its first day: nothing but the counter. */
const empty = (stage: number): Layout => { const { w, d } = STAGES[stage]; return { house: { w, d, near: d / 2, room: true }, more: [['till', 4, 3, 0]], decor: [], pillars: [] }; };

export class Own {
  private s: Saved | null = null;
  /** The next day that is full has just ended, and nobody has seen its bill. */
  news: Bill | null = null;
  private part = 0;
  private now: Room | null = null;
  constructor(private zones: Record<string, Zone>, private clock: () => number = Date.now) {
    const w = kept('own-shop') as Partial<Saved>; if (!w || !w.layout?.house || !STAGES[w.stage!]) return;
    const t = w.today as Today | null | undefined;
    this.s = { stage: w.stage!, fund: num(w.fund, 0), fame: Math.min(100, num(w.fame, 20)), day: num(w.day, 1, 1), clerk: w.clerk === true, how: w.how === 'real' ? 'real' : 'fast', layout: w.layout, since: num(w.since, 0), seen: num(w.seen, 0),
      today: t && Array.isArray(t.guests) && t.bill && Number.isInteger(t.t) ? t : null, bills: Array.isArray(w.bills) ? w.bills.slice(-BILLS) : [], plans: w.plans === true, cup: num(w.cup, -99, -99), drew: w.drew && typeof w.drew.day === 'string' ? { day: w.drew.day, n: num(w.drew.n, 0) } : { day: '', n: 0 } };
    // A house is as large as its stage says, whatever was written down.
    if (Array.isArray(w.layout.made)) for (const m of w.layout.made) know(m);
    this.s.layout.house = empty(this.s.stage).house; if (this.s.layout.more?.[0]?.[0] !== 'till') (this.s.layout.more ??= []).unshift(...empty(0).more!);
  }
  save(): void { if (this.s) keep('own-shop', this.s); }

  // ---- what there is ----
  get founded(): boolean { return !!this.s; }
  get stage(): number { return this.s!.stage; }
  get fame(): number { return this.s!.fame; }
  get day(): number { return this.s!.day; }
  get how(): How { return this.s!.how; }
  get clerk(): boolean { return this.s!.clerk; }
  get bills(): readonly Bill[] { return this.s!.bills; }
  get today(): Today | null { return this.s!.today; }
  get layout(): Layout { return this.s!.layout; }
  get most(): number { return STAGES[this.stage].games; }
  /** The money of the shop, with what has come in and gone out today. */
  get fund(): number { const { fund, today } = this.s!; return Math.max(0, Math.floor(fund + (today ? taken(today.bill) - spent(today.bill) : 0))); }
  get room(): Room { return (this.now ??= roomOf(this.stage, this.layout, this.clerk, this.zones)); }
  /** What time it is in the shop, in minutes. */
  get hour(): number { const { how, since, today } = this.s!, t = today?.t ?? 0; if (how === 'fast') return (DAWN * 60 + t) % DAY; const d = new Date(since + t * MINUTE); return today ? d.getHours() * 60 + d.getMinutes() : ((c) => c.getHours() * 60 + c.getMinutes())(new Date(this.clock())); }

  // ---- money ----
  found(): boolean { if (this.s || !spend(FOUND.price)) return false; this.s = { stage: 0, fund: FOUND.fund, fame: 20, day: 1, clerk: false, how: 'fast', layout: empty(0), today: null, since: 0, seen: 0, bills: [], drew: { day: '', n: 0 } }; this.save(); return true; }
  put(n: number): boolean { n = Math.floor(n); if (!(n > 0) || !spend(n)) return false; this.s!.fund += n; this.save(); return true; }
  /** With something out of a mod in it a shop goes on as always, but gives nothing back. */
  get modded(): boolean { return modded(this.layout); }
  /** What may still be taken out today. */
  get draws(): number { const { drew } = this.s!; return this.modded ? 0 : Math.max(0, Math.min(this.fund, DRAW - (drew.day === dayOf(this.clock()) ? drew.n : 0))); }
  draw(n: number): number {
    const s = this.s!, day = dayOf(this.clock()); n = Math.floor(Math.min(n, this.draws)); if (!(n > 0)) return 0;
    s.fund -= n; s.drew = { day, n: (s.drew.day === day ? s.drew.n : 0) + n }; earn(n); this.save(); return n;
  }
  get purse(): number { return coins(); }
  price(of: string): number { const z = this.zones[of]; return z ? GAME[z].price : of.startsWith('carpet') ? 20 : of.startsWith('light') ? 12 : goodOf(of)?.price ?? 0; }
  back(of: string): number { return Math.round(this.price(of) * USED); }
  zoneOf(of: string): Zone | undefined { return this.zones[of]; }

  // ---- the shop ----
  /** What has been arranged, with what it has cost altogether, or brought. */
  arranged(l: Layout, cost: number): void {
    const s = this.s!; s.layout = l; s.fund -= cost; this.now = null;
    // Whoever was at something that is not there any more looks for something else.
    const r = this.room, there = new Set([...r.games, ...r.sells].map((g) => g.id)), t = s.today;
    if (t) { for (const g of t.guests) if (g.at && !there.has(g.at)) { g.at = ''; g.till = t.t; } for (const id of Object.keys(t.down)) if (!there.has(id)) delete t.down[id]; }
    this.save();
  }
  get ready(): boolean { return ready(this.stage, this.fund, this.fame); }
  /** Moves into the next shop with everything there is. */
  grow(): boolean {
    const s = this.s!; if (!this.ready) return false;
    const was = STAGES[s.stage], is = STAGES[++s.stage], x = (is.w - was.w) / 2; s.fund -= is.cost;
    const l = s.layout; l.house = empty(s.stage).house; l.more = l.more?.map(([of, a, b, t]) => [of, a + x, b, t]); l.decor = l.decor?.map(([k, a, b, t, n]) => [k, a + x, b, t, n]); l.pillars = l.pillars?.map(([a, b]) => [a + x, b]);
    this.now = null; this.save(); return true;
  }
  hire(yes: boolean): boolean { const s = this.s!; if (yes && s.stage < CLERK.from) return false; s.clerk = yes; this.now = null; this.save(); return true; }

  // ---- the day ----
  /** How many days it takes until there can be a cup again, 0 for now, or null where there is none at all. */
  get cupIn(): number | null { const s = this.s!; return s.stage < MATCH.from ? null : Math.max(0, (s.cup ?? -99) + MATCH.every - s.day); }
  get plans(): boolean { return !!this.s!.plans && !this.cupIn && this.fund >= MATCH.cost && this.room.games.length > 0; }
  /** What it would be played at: the game that took the most on the last day, of those that are still there. */
  get cupOf(): string { const by = this.s!.bills.at(-1)?.by ?? {}, all = this.room.games.map((g) => g.of); return all.reduce((a, b) => ((by[b] ?? 0) > (by[a] ?? 0) ? b : a), all[0] ?? ''); }
  plan(yes: boolean): boolean { const s = this.s!; if (s.today || (yes && (this.cupIn !== 0 || this.fund < MATCH.cost || !this.room.games.length))) return false; s.plans = yes; this.save(); return true; }
  set(how: How): void { if (!this.s!.today) { this.s!.how = how; this.save(); } }
  start(): boolean {
    const s = this.s!; if (s.today || !this.room.games.length) return false;
    s.today = open(s.day, (s.day * 7919 + s.stage * 104729 + Math.floor(this.clock() / 1000)) >>> 0); s.since = s.seen = this.clock(); this.part = 0;
    if (this.plans) { s.today.match = this.cupOf; s.today.bill.match = MATCH.cost; s.cup = s.day; } s.plans = false; this.save(); return true;
  }
  fix(id: string): boolean { const t = this.s!.today; if (!t?.down[id]) return false; delete t.down[id]; this.save(); return true; }
  /** So much of a fast day goes by. Gives what came in meanwhile, by the place. */
  go(secs: number, speed: number): [string, number][] {
    const s = this.s!; if (!s.today || s.how !== 'fast' || speed <= 0) return [];
    this.part += secs * FAST * speed; const n = Math.floor(this.part); this.part -= n; return this.steps(n);
  }
  /** A real day goes on to where it is by now, also when nobody was looking. A clock that was put back gives nothing. */
  real(): [string, number][] {
    const s = this.s!; if (!s.today || s.how !== 'real') return [];
    const now = this.clock(); if (now < s.seen) s.since += now - s.seen; s.seen = now;
    return this.steps(Math.floor((now - s.since) / MINUTE) - s.today.t);
  }
  private steps(n: number): [string, number][] {
    const s = this.s!, all: [string, number][] = [];
    for (; n > 0 && s.today; n--) { all.push(...step(s.today, this.room, s.fame, this.hour / 60)); if (s.today.t >= DAY) this.shut(); }
    return all;
  }
  private shut(): void {
    const s = this.s!, t = s.today!; s.fame = close(t, s.fame); s.fund = Math.max(0, s.fund + taken(t.bill) - spent(t.bill));
    s.bills.push(t.bill); s.bills.splice(0, s.bills.length - BILLS); this.news = t.bill; s.today = null; s.day++; this.save();
  }
}
