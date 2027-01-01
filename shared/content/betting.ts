// A table of six that bets, for poker and for twenty-one: what stands and moves around the cards, the cloth and the wooden frame, the animals at the table with their hands, and the cookies.
// Where things are is up to the page: every place is read from an element, so CSS alone decides about phones. The figures are drawn
// on a canvas under the cards, the hands on another one over them.
import { picture } from '../engine';
import type { HeroId } from './cast';
import { stack, stacks } from './cookies';
import { Figures, REACH, TableArt, around, cardBack, ease, leanOf, mine, mix, offCloth, opened, out, plated, resting, room, seatAround, sheet, stretch, unseat, type Box, type P, type Style } from './table';
import { hyp } from './hyp';

/** Seconds between two cards of the board, as in the page. */
export const DEAL = 0.16;
/** What one seat shows. Nothing here says which cards it has. */
export interface Seat { hero: HeroId; here: boolean; cards: boolean; open: boolean; bet: number; now: boolean; won: number }
export type Move = 'bet' | 'all' | 'check' | 'fold' | 'show' | 'rake' | 'turn' | 'peek';
/** Seconds that each takes. */
const TIME: Record<Move, number> = { bet: 0.55, all: 0.7, check: 0.5, fold: 0.45, show: 0.5, rake: 1, turn: 0.75, peek: 0.9 };
interface Going { move: Move; t: number; from: number; to: number; at: (P & { i: number; w: number })[] }
/** `off`: whose bet it is, which lies there until it goes. */
interface Slide { from: P; to: P; t: number; time: number; n: number; seat: number; off?: number }
/** Which way a seat looks along the table: 1 is right, -1 is left, and 0 is towards or away from us. */
const facing = (p: number) => (p === 1 || p === 2 ? 1 : p > 3 ? -1 : 0);

// ---- everything together --------------------------------------------------------------------------
export class Scene {
  private readonly under = document.getElementById('under') as HTMLCanvasElement;
  private readonly over = document.getElementById('over') as HTMLCanvasElement;
  private readonly root = document.getElementById('table')!;
  private readonly art = new TableArt(true);
  private readonly figures = new Figures(() => { this.stale = true; this.came++; });
  private floor: HTMLCanvasElement | null = null;
  private floorKey = '';
  private boxes = new Map<string, Box>();
  private seats: Seat[] = [];
  private going = new Map<number, Going>();
  private slides: Slide[] = [];
  /** What lies in front of everybody and in the middle, as it is seen: a cookie on its way is in neither. */
  private bets: number[] = [];
  private pot = 0;
  private lean = 1;
  /** Whether the others are plates above the table, see `plated`. */
  private plates = false;
  private clock = 0;
  private beat = -1;
  /** Who moved in the last picture, and whether they or cookies went all over the table: they have to be wiped away there. */
  private moved: number[] = [];
  private wide = true;
  /** What lay and sat there in the last picture, apart from who moves, and how many pictures of animals have come. */
  private sat = '';
  private came = 0;
  private stale = true;
  /** Shorter for the rest of a hand I am out of. */
  haste = 1;
  constructor(public look: Style) { this.plates = plated(this.root); this.lean = this.goal; new ResizeObserver(() => this.measure()).observe(this.root); }

  /** Everything at once, with nothing on its way. */
  still(seats: Seat[], pot: number): void { this.going.clear(); this.slides = []; this.seats = seats; this.bets = seats.map((s) => s.bet); this.pot = pot; this.measure(); }
  /** What is to be seen from now on. Moves bring the cookies there. */
  show(seats: Seat[]): void { this.seats = seats; this.measure(); }
  get busy(): boolean { return !!this.going.size || !!this.slides.length || this.lean !== this.goal; }
  private get goal(): number { return leanOf(this.look.tilt, this.plates); }
  /** The new view at once. */
  snap(): void { this.lean = this.goal; this.floorKey = ''; this.stale = true; }
  dress(look: Style): void { this.look = look; this.floorKey = ''; this.stale = true; }
  move(seat: number, move: Move): void {
    const s = this.seats[seat];
    if (!s) return;
    this.settle(seat);
    const from = this.bets[seat] ?? 0, at = move === 'turn' ? [...this.root.querySelectorAll<HTMLElement>('.fresh')].map((e) => { const b = e.getBoundingClientRect(), o = this.root.getBoundingClientRect(); return { x: b.x - o.x + b.width / 2, y: b.y - o.y + b.height / 2, i: Number(e.style.getPropertyValue('--i')), w: b.width }; }) : [];
    this.going.set(seat, { move, t: 0, from, to: s.bet, at });
  }
  /** What lies in front of the seats goes into the middle. */
  gather(): void {
    for (const p of [...this.going.keys()]) this.settle(p);
    this.bets.forEach((n, p) => { if (n) this.slides.push({ from: this.spot(p), to: this.middle(), t: 0, time: 0.4, n, seat: -1 }); this.bets[p] = 0; });
  }
  /** And from there to who has won it. */
  pay(): void {
    const all = this.seats.reduce((a, s) => a + s.won, 0);
    this.seats.forEach((s, p) => { if (!s.won) return; this.move(p, 'rake'); this.slides.push({ from: this.middle(), to: p ? this.home(p) : this.purse(), t: -0.45, time: 0.5, n: s.won, seat: p }); });
    if (all) this.owed = true;
  }
  /** Seconds between two cards that are dealt, the same as --gap in the page. */
  gap = DEAL;
  /** When the one opposite is the bank: bets that are lost go there, what is won comes from there, and then everybody takes what is theirs. `back` is what each gets in all. */
  bank(back: number[], at = 3): void {
    this.bets.forEach((n, p) => {
      if (!n) return;
      if (!back[p]) { this.slides.push({ from: this.spot(p), to: this.home(at), t: 0, time: 0.5, n, seat: at, off: p }); this.bets[p] = 0; return; }
      const more = back[p] - n;
      if (more > 0) this.slides.push({ from: this.home(at), to: this.spot(p), t: -0.35, time: 0.5, n: more, seat: p });
      this.slides.push({ from: this.spot(p), to: p ? this.home(p) : this.purse(), t: -1.1, time: 0.5, n: back[p], seat: p, off: p });
      this.move(p, 'rake');
    });
  }
  private owed = false;
  private settle(p: number): void { const g = this.going.get(p); if (g && (g.move === 'bet' || g.move === 'all')) this.bets[p] = g.to; this.going.delete(p); }

  tick(dt: number): void {
    const was = this.busy;
    if (was) {
      const d = dt / this.haste;
      for (const [p, g] of [...this.going]) if ((g.t += d / TIME[g.move]) >= 1) this.settle(p);
      this.slides = this.slides.filter((s) => { const waiting = s.t < 0; s.t += d; if (waiting && s.t >= 0 && s.off !== undefined) this.bets[s.off] = 0; if (waiting && s.t >= 0 && this.owed) { this.owed = false; this.pot = 0; } if (s.t < s.time) return true; if (s.seat < 0) this.pot += s.n; return false; });
      const to = this.goal;
      if (this.lean !== to) { this.lean = Math.abs(to - this.lean) < dt * 3 ? to : this.lean + Math.sign(to - this.lean) * dt * 3; this.floorKey = ''; }
    }
    this.clock += dt;
    // They breathe in two steps, so a quiet table is drawn only twice a second.
    const beat = Math.floor(this.clock * 2);
    if (was || this.stale || beat !== this.beat) { this.beat = beat; this.draw(); }
  }

  /** How far the cards that are seen lie outside the cloth, for the tests. */
  off(what = '#table .card'): number { return offCloth(this.root, this.lean, document.querySelectorAll(what)); }

  // ---- places ----
  private box(q: string): Box {
    let b = this.boxes.get(q);
    if (!b) { const e = this.root.querySelector(q), r = e?.getBoundingClientRect(), o = this.root.getBoundingClientRect(); b = r ? { x: r.x - o.x, y: r.y - o.y, w: r.width, h: r.height } : { x: 0, y: 0, w: 0, h: 0 }; this.boxes.set(q, b); }
    return b;
  }
  measure(): void { this.boxes.clear(); this.arrange(); this.stale = true; for (const [p, s] of this.seats.entries()) if (p) for (let n = 0; n < 4; n++) this.figures.picture(s.hero, n); }
  private round = '';
  /** How far each stands into the table, in dots: more than a few, and the frame would cut through it. */
  readonly inside = [0, 0, 0, 0, 0, 0];
  /** Puts everybody at the edge of the table, as it is seen now: --y, where the body of one beside it ends, is in hundredths of the whole. */
  private arrange(): void {
    const W = this.root.clientWidth, H = this.root.clientHeight, f = this.box('#felt'), body = this.box('#s3 .body'), key = [W, H, f.x, f.y, f.w, f.h, body.h, this.look.tilt, ...[1, 2, 4, 5].map((p) => document.querySelector<HTMLElement>(`#s${p} .who`)?.offsetWidth)].join();
    if (!W || !body.h || key === this.round) return;
    this.round = key;
    const beside = [1, 2, 4, 5], plates = plated(this.root);
    if (plates !== this.plates) { this.plates = plates; this.lean = this.goal; this.floorKey = ''; }
    if (plates) { unseat(beside.map((p) => document.getElementById(`s${p}`)!)); this.inside.fill(0); this.boxes.clear(); return; }
    seatAround(this.root, f, body.h, this.look.tilt, beside.map((p) => ({ e: document.getElementById(`s${p}`)!, left: p < 3 }))).forEach((n, i) => { this.inside[beside[i]] = n; });
    this.boxes.clear();
  }
  private middle(): P { const b = this.box('#pot'); return b.w ? { x: b.x + b.w / 2, y: b.y + b.h / 2 } : { x: this.root.clientWidth / 2, y: this.root.clientHeight * 0.4 }; }
  /** Where a seat holds its cards. */
  private home(p: number): P { if (!p) { const b = this.box('#hand'); return { x: b.x + b.w / 2, y: b.y + b.h * 0.8 }; } const b = this.box(`#s${p} .body`); return { x: b.x + b.w / 2, y: b.y + b.h * (this.plates ? 0.5 : 0.84) }; }
  private purse(): P { const b = this.box('#stack'); return { x: b.x + b.w / 2, y: b.y }; }
  /** Where it puts what it bets: on the cloth, towards the middle. */
  private spot(p: number): P {
    // Mine lie beside my cards, so that no arm goes over them.
    if (!p) { const b = this.box('#hand'); return { x: b.x + b.w + this.dot * 1.2, y: b.y + this.dot * (this.plates ? 1.6 : -1.2) }; }
    const b = this.box(`#s${p} .spot`);
    return { x: b.x + b.w / 2, y: b.y + b.h / 2 };
  }
  /** The size of a cookie, and of a dot of an animal. */
  private get dot(): number { return Math.max(this.plates ? 7.5 : 6.5, Math.min(13, this.box('#s3 .body').h * 0.125)); }
  private get grain(): number { return this.box('#s3 .body').h / 50; }

  // ---- drawing ----
  private open(c: HTMLCanvasElement, only?: Box[]): CanvasRenderingContext2D { return opened(c, this.root, only); }
  private draw(): void {
    if (!this.root.clientWidth || !this.seats.length) return;
    const movers = [...new Set([...this.moved, ...this.going.keys()])], now = !!this.slides.length || [...this.going.values()].some((g) => g.move === 'turn' || g.move === 'fold'), all = this.stale || this.wide || now;
    this.moved = [...this.going.keys()];
    this.wide = now;
    this.stale = false;
    const W = this.root.clientWidth, H = this.root.clientHeight, d = picture.scale(), f = this.box('#felt'), key = [W, H, d, f.x, f.y, f.w, f.h].join();
    if (this.floorKey !== key) {
      this.floorKey = key;
      let y: CanvasRenderingContext2D;
      [this.floor, y] = sheet(W * d, H * d);
      y.scale(d, d);
      const css = getComputedStyle(this.root.querySelector('#felt')!), rim = parseFloat(css.borderTopWidth);
      this.art.draw(y, f, parseFloat(css.borderTopLeftRadius), rim, this.look, this.lean, d, this.lean === this.goal);
    }
    const flat = 0.94 - 0.36 * this.lean, corners = (b: Box): P[] => [b, { x: b.x + b.w, y: b.y + b.h }];
    const sat = [key, this.look.cloth, this.look.wood, this.lean, this.plates || this.beat, this.came, this.bets, this.pot, corners(this.box('#pot')).map((c) => [c.x, c.y]), this.seats.map((s, p) => { const a = this.spot(p), b = this.box(`#s${p} .body`); return [s.hero, s.here, !s.cards, !s.won, a.x, a.y, b.x, b.y, b.h]; })].join(), same = sat === this.sat;
    this.sat = sat;
    // Plates do not move, so then the table stays as it is.
    if (!same || !this.plates) {
      const x = this.open(this.under, same ? movers.filter((p) => p).map((p) => around(this.grain * 12, ...corners(this.box(`#s${p} .body`)))) : undefined);
      // The room.
      room(x, W, H);
      // Only the one opposite sits behind the table. The others are beside it.
      if (!this.plates) this.animal(x, 3);
      x.drawImage(this.floor!, 0, 0, W, H);
      if (!this.plates) for (const p of [2, 4, 1, 5]) this.animal(x, p);
      this.bets.forEach((n, p) => { this.pile(x, this.spot(p), n, flat, 3); });
      this.heap(x, flat);
    }
    const y = this.open(this.over, all ? undefined : movers.map((p) => around(p ? this.grain * 30 : 130, ...corners(this.box(p ? `#s${p} .body` : '#hand')), this.spot(p), mix(this.home(p), this.middle(), 0.5))));
    for (const s of this.slides) if (s.t >= 0) this.pile(y, mix(s.from, s.to, ease(s.t / s.time)), s.n, flat, 4);
    if (this.plates) for (const p of [1, 2, 3, 4, 5]) this.face(y, p);
    for (const p of [2, 3, 4, 1, 5, 0]) this.hands(y, p, flat);
  }
  /** The face on a plate looks up when it bets or wins, and nods at whatever else it does. */
  private face(x: CanvasRenderingContext2D, p: number): void {
    const s = this.seats[p], b = this.box(`#s${p} .body`), g = this.going.get(p);
    if (!s || !b.h) return;
    const hit = !!g && ['bet', 'all', 'rake'].includes(g.move) && g.t < 0.6;
    this.figures.face(x, s.hero, b, hit, !s.here || (!s.cards && !s.won), g ? out(g.t) * b.h * (hit ? 0.06 : 0.12) : 0);
  }
  private animal(x: CanvasRenderingContext2D, p: number): void {
    const s = this.seats[p], b = this.box(`#s${p} .body`);
    if (!s?.here || !b.h) return;
    const u = this.grain, g = this.going.get(p), hit = !!g && ['bet', 'all', 'rake'].includes(g.move) && g.t < 0.6, lean = g && ['bet', 'all', 'turn', 'fold'].includes(g.move) ? out(g.t) * u * 3 : 0;
    this.figures.sit(x, { hero: s.hero, at: { x: b.x + b.w / 2, y: b.y + b.h }, u, facing: facing(p), hit, dark: !s.cards && !s.won, lean, step: (this.beat + p) % 2 && s.cards ? u * 0.8 : 0, tilt: this.lean, wood: this.look.wood });
  }
  private pile(x: CanvasRenderingContext2D, at: P, n: number, flat: number, wide: number): void {
    if (n <= 0) return;
    const all = stacks(n, wide * 2), r = this.dot, rows = Math.ceil(all.length / wide);
    all.forEach((st, i) => {
      const row = Math.floor(i / wide), inRow = Math.min(wide, all.length - row * wide), px = at.x + ((i % wide) - (inRow - 1) / 2) * r * 2.15, py = at.y + (row - (rows - 1) / 2) * r * 1.5 * flat;
      stack(x, { x: px, y: py }, st, r, flat, this.lean);
    });
  }
  /** The pot grows on both sides of its number. */
  private heap(x: CanvasRenderingContext2D, flat: number): void {
    if (this.pot <= 0) return;
    const b = this.box('#pot'), r = this.dot * 1.12, m = this.middle(), half = b.w / 2 + r * 1.3, all = stacks(this.pot, 12);
    all.map((st, i) => ({ st, side: i % 2 ? 1 : -1, k: Math.floor(i / 2) })).map((s) => ({ ...s, x: m.x + s.side * (half + (s.k % 3) * r * 2.1 + (s.k > 2 ? r : 0)), y: m.y + (s.k > 2 ? r * 1.1 * flat : -r * 0.2) })).sort((p, q) => p.y - q.y).forEach((s) => stack(x, s, s.st, r, flat, this.lean));
  }
  /** The longest arm so far, in dots, for the tests. */
  longest = 0;
  /** Two hands with what they hold, and where they are in what they do. */
  private hands(x: CanvasRenderingContext2D, p: number, flat: number): void {
    const s = this.seats[p], me = !p, plate = this.plates && !me;
    if (!s?.here) return;
    const own = this.box(me ? '#hand' : `#s${p} .body`);
    if (!own.h) return;
    const g = this.going.get(p), t = g?.t ?? 0, u = me ? Math.max(1.5, own.h / 46) : this.grain * 1.12, home = this.home(p), spot = this.spot(p), mid = this.middle(), up = me ? -1 : 1;
    const holds = s.cards && !s.open, o = this.grain, f = facing(p), pose = me ? mine(own, home, u) : resting(home, o, f, f ? this.figures.shoulder(s.hero) : 0, holds, s.open);
    const reach = me ? 10 * u : (f ? REACH - 3 : REACH) * o, toward = (h: (typeof pose)[number], aim: P, k: number) => stretch(h, aim, k, reach);
    const near: P = me ? { x: spot.x + this.dot * 1.5, y: spot.y + this.dot * 1.5 } : { x: spot.x, y: spot.y - this.dot * 1.2 }, beside = (k: number): P => ({ x: own.x + (k > 0 ? own.w + 5 * u : -5 * u), y: own.y + 4 * u }), right = pose[p > 3 ? 0 : 1], left = pose[p > 3 ? 1 : 0];
    let cards = holds && !me ? { at: { x: home.x + f * 24 * o, y: home.y - 5 * o }, fade: 1, turn: f * 0.2 } : null, load: { at: P; n: number } | null = null, ring = 0;
    if (g) {
      const k = out(t);
      if (g.move === 'bet' || g.move === 'all') {
        toward(right, near, k);
        if (g.move === 'all') toward(left, me ? beside(-1) : { x: near.x - this.dot * 2.4, y: near.y }, k);
        // The cookies are pushed ahead of the hand and stay there.
        const extra = g.to - g.from;
        if (extra > 0) load = { at: t < 0.45 ? mix(me ? right.root : home, spot, ease(t / 0.45)) : spot, n: extra };
      } else if (g.move === 'check') {
        const q = me ? { x: right.x + 6 * u, y: right.y - 10 * u } : mix(home, spot, 0.8), knock = Math.abs(Math.sin(t * Math.PI * 2)) ** 0.7;
        toward(right, { x: q.x, y: q.y - up * 5 * u * knock }, ease(Math.min(1, Math.min(t, 1 - t) * 5)));
        ring = t > 0.1 && t < 0.95 ? 1 - knock : 0;
      } else if (g.move === 'fold') {
        // A short flick in front of the chest, as long for everybody: the cards slide on by themselves.
        toward(right, me ? { x: right.x + 3 * u, y: right.y - 9 * u } : mid, k);
        if (!me) cards = { at: mix(cards?.at ?? home, mid, ease(t) * 0.8), fade: Math.min(1, (1 - t) * 2), turn: t * 4 };
      } else if (g.move === 'show') {
        for (const h of pose) toward(h, { x: home.x + (h === left ? -1 : 1) * 3 * u, y: home.y }, 1 - ease(t));
      } else if (g.move === 'rake') {
        for (const h of pose) toward(h, me ? beside(h === left ? -1 : 1) : { x: mid.x + (h === left ? -1 : 1) * this.dot * 2, y: mid.y }, out(t));
      } else if (g.move === 'turn' && g.at.length) {
        // The cards fly from the hand to their places, where the page turns them over.
        toward(right, me ? beside(1) : g.at[0], k);
        const now = t * TIME.turn * this.haste;
        g.at.forEach((q) => { const f = (now - q.i * this.gap) / DEAL; if (f > 0 && f < 1) { const c = mix({ x: right.x, y: right.y }, q, ease(f)); x.save(); x.translate(c.x, c.y); x.rotate(f * 0.36); cardBack(x, q.w * (0.5 + 0.5 * f)); x.restore(); } });
      } else if (g.move === 'peek' && cards) { cards.at.y -= out(t) * 5 * u; cards.turn += Math.sin(t * Math.PI) * -0.12; for (const h of pose) h.y -= out(t) * 5 * u; }
    }
    if (load) this.pile(x, load.at, load.n, flat, 3);
    if (ring && !plate) { const q = right; x.strokeStyle = `rgba(255,255,255,${ring * 0.8})`; x.lineWidth = Math.max(1.5, u); for (const r of [8, 12]) { x.beginPath(); x.ellipse(q.x, q.y, r * u * ring, r * u * ring * flat, 0, 0, 7); x.stroke(); } }
    const arm = (h: (typeof pose)[number]) => {
      if (plate) return;
      if (g && !me) this.longest = Math.max(this.longest, hyp(h.x - h.root.x, h.y - h.root.y) / o);
      this.figures.arm(x, s.hero, h, u, h === pose[0], me, !s.cards && !s.won);
    };
    // Cards that lie open are in front of the arms: nothing covers what they are.
    const fan = !me && !plate && s.open ? this.root.querySelector<HTMLElement>(`#s${p} .fan`) : null;
    x.save();
    if (fan) { x.beginPath(); x.rect(0, 0, this.root.clientWidth, this.root.clientHeight); x.rect(own.x + fan.offsetLeft - fan.offsetWidth / 2, own.y + fan.offsetTop, fan.offsetWidth, fan.offsetHeight); x.clip('evenodd'); }
    if (f && !fan) arm(left);
    // Whoever is a plate has no hands, and its cards are seen only as they are thrown away.
    if (cards && (!plate || g?.move === 'fold')) {
      x.save(); x.translate(cards.at.x, cards.at.y); x.rotate(cards.turn); if (f) x.scale(0.85, 1); x.globalAlpha = cards.fade;
      const w = 12 * o;
      for (const k of [-1, 1]) { x.save(); x.translate(k * w * 0.36, 0); x.rotate(k * 0.13); cardBack(x, w, true); x.restore(); }
      x.restore();
    }
    if (!f) arm(left);
    arm(right);
    x.restore();
  }
}
