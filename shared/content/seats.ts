// What stands and moves around a table where everybody holds a hand of cards: the table, the others with the cards they still hold, and everybody's hands.
// How many sit there, which way they look and what they do is up to the game. The page needs #table with #under, #felt, #s1 to #s3 (each with a .body and a .who), #pile, #hand and #over, as in cards.css.
// Where things are is up to the page's CSS: every place is read from an element. The table and the animals are drawn on a canvas under the cards, the hands on another one over them.
import { picture } from '../engine';
import type { HeroId } from './cast';
import { Figures, REACH, TableArt, around, cardBack, ease, leanOf, mine, mix, offCloth, opened, out, plated, resting, room, seatAround, sheet, stretch, unseat, type Box, type P, type Style } from './table';
import { hyp } from './hyp';

/** What one seat shows: who it is, and how many cards it has. Never which. */
export interface Seat { hero: HeroId; cards: number; /** What it holds does not look like cards and is shown by the page. */ bare?: boolean }
/** Something done with one hand or both, in so many seconds: put forward to the middle, or knocked on the table. */
export interface Motion { seconds: number; both?: boolean; knock?: boolean }
/** Cards laid, cards that beat nearly everything laid with both hands, and a knock for a pass. */
export const MOTIONS = { lay: { seconds: 0.6 }, slam: { seconds: 0.75, both: true }, pass: { seconds: 0.5, knock: true } } satisfies Record<string, Motion>;
/** Four at a table: me, then right, opposite and left. Which way each looks along the table: 0 is towards or away from us. */
export const FOUR_SEATS = [0, -1, 0, 1];
/** Three: me, then right and left. */
export const THREE_SEATS = [0, -1, 1];
/** The cards somebody holds are spread over no more than this, and two are never farther apart, in radians. */
const SPREAD = { all: 1.15, each: 0.2 };

export class Seats<M extends string = keyof typeof MOTIONS> {
  private readonly under = document.getElementById('under') as HTMLCanvasElement;
  private readonly over = document.getElementById('over') as HTMLCanvasElement;
  private readonly root = document.getElementById('table')!;
  private readonly art = new TableArt();
  private readonly figures = new Figures(() => { this.stale = true; this.came++; });
  private floor: HTMLCanvasElement | null = null;
  private floorKey = '';
  private boxes = new Map<string, Box>();
  private seats: Seat[] = [];
  private going = new Map<number, { move: Motion; t: number }>();
  /** Those beside the table. They are all of one size. */
  private readonly sides: number[];
  private lean = 1;
  /** Whether the others are plates above the table, see `plated`. */
  private plates = false;
  private clock = 0;
  private beat = -1;
  /** Who moved in the last picture: they have to be wiped away there. */
  private moved: number[] = [];
  /** What the animals looked like in the last picture, apart from who moves, and how many of their pictures have come. */
  private sat = '';
  private came = 0;
  private stale = true;
  private round = '';
  /** How far each stands into the table, and the longest arm so far, in dots, for the tests. */
  inside: number[];
  longest = 0;
  constructor(private readonly look: Style, private readonly facing: readonly number[] = FOUR_SEATS, private readonly motions = MOTIONS as unknown as Record<M, Motion>) {
    this.plates = plated(this.root); this.lean = this.goal; this.inside = facing.map(() => 0); this.sides = facing.flatMap((f, p) => (f ? [p] : []));
    new ResizeObserver(() => this.measure()).observe(this.root);
  }

  /** What is to be seen from now on, and the seat that what lies in the middle comes from, for the page to move it. Call it last: it asks the browser for places, and whatever the page changes after that has to be laid out a second time. */
  show(seats: Seat[], from = -1): void {
    this.seats = seats;
    for (const s of seats.slice(1)) for (let n = 0; n < 4; n++) this.figures.picture(s.hero, n);
    this.measure();
    if (from < 0) return;
    const a = this.home(from), b = this.middle(), pile = this.root.querySelector<HTMLElement>('#pile')!;
    pile.style.setProperty('--x', `${Math.round(a.x - b.x)}px`);
    pile.style.setProperty('--y', `${Math.round(a.y - b.y)}px`);
    pile.style.setProperty('--turn', `${-14 * this.facing[from] || 0}deg`);
  }
  /** Nothing is on its way any more. */
  still(): void { this.going.clear(); this.stale = true; }
  move(seat: number, move: M): void { this.going.set(seat, { move: this.motions[move], t: 0 }); }
  private get goal(): number { return leanOf(this.look.tilt, this.plates); }
  get leaning(): boolean { return this.lean !== this.goal; }
  /** The table as it is seen now, for a page that puts things on it itself: see `TableArt.fit`. `x` and `y` are where its middle is, from the corner of #table. */
  get ground() {
    const f = this.box('#felt');
    if (!f.w) { this.boxes.clear(); return null; }
    const css = getComputedStyle(this.root.querySelector('#felt')!), rim = parseFloat(css.borderTopWidth), t = TableArt.fit(f, parseFloat(css.borderTopLeftRadius), rim, this.lean);
    return { ...t, rim, x: f.x - t.left, y: f.y - t.top };
  }
  get busy(): boolean { return !!this.going.size || this.lean !== this.goal; }
  /** The look has changed. `now` leaves out the way there. */
  dress(now = false): void { if (now) this.lean = this.goal; this.floorKey = ''; this.measure(); }

  tick(dt: number): void {
    const was = this.busy;
    for (const [p, g] of [...this.going]) if ((g.t += dt / g.move.seconds) >= 1) this.going.delete(p);
    const to = this.goal;
    if (this.lean !== to) { this.lean = Math.abs(to - this.lean) < dt * 3 ? to : this.lean + Math.sign(to - this.lean) * dt * 3; this.floorKey = ''; }
    this.clock += dt;
    // They breathe in two steps, so a quiet table is drawn only twice a second.
    const beat = Math.floor(this.clock * 2);
    if (was || this.stale || beat !== this.beat) { const all = this.stale; this.beat = beat; this.draw(all); }
  }

  /** How far the cards that are seen lie outside the cloth, for the tests. */
  off(what = '#table .card'): number { return offCloth(this.root, this.lean, document.querySelectorAll(what)); }

  // ---- places ----
  private rect(e: Element | null): Box { const r = e?.getBoundingClientRect(), o = this.root.getBoundingClientRect(); return r ? { x: r.x - o.x, y: r.y - o.y, w: r.width, h: r.height } : { x: 0, y: 0, w: 0, h: 0 }; }
  private box(q: string): Box { let b = this.boxes.get(q); if (!b) this.boxes.set(q, (b = this.rect(this.root.querySelector(q)))); return b; }
  private get side(): Box { return this.box(`#s${this.sides[0]} .body`); }
  measure(): void {
    this.boxes.clear();
    this.stale = true;
    const W = this.root.clientWidth, H = this.root.clientHeight, f = this.box('#felt'), tall = this.side.h, plates = this.sides.map((p) => Math.round(this.box(`#s${p} .who`).w)), key = [W, H, f.x, f.y, f.w, f.h, tall, this.look.tilt, plates].join();
    if (!W || !tall || key === this.round) return;
    this.round = key;
    const now = plated(this.root);
    if (now !== this.plates) { this.plates = now; this.lean = this.goal; this.floorKey = ''; }
    if (now) { unseat(this.sides.map((p) => document.getElementById(`s${p}`)!)); this.inside.fill(0); this.boxes.clear(); return; }
    seatAround(this.root, f, tall, this.look.tilt, this.sides.map((p) => ({ e: document.getElementById(`s${p}`)!, left: this.facing[p] > 0 }))).forEach((n, i) => { this.inside[this.sides[i]] = n; });
    this.boxes.clear();
  }
  /** The row of my cards that is nearest to me. A card that is picked stands higher, but does not move the hands. */
  private own(): Box {
    let b = this.boxes.get('own');
    if (b) return b;
    const all = [...this.root.querySelectorAll<HTMLElement>('#hand .card')], low = Math.max(...all.map((e) => e.offsetTop)), row = all.filter((e) => e.offsetTop > low - 5), hand = this.box('#hand');
    if (row.length) { const a = this.rect(row[0]), z = this.rect(row[row.length - 1]), h = row[0].offsetHeight; b = { x: a.x, y: hand.y + hand.h - h, w: z.x + z.w - a.x, h }; } else b = { x: hand.x + hand.w / 2 - 40, y: hand.y + hand.h - 60, w: 80, h: 60 };
    this.boxes.set('own', b);
    return b;
  }
  /** Where a seat holds its cards. */
  home(p: number): P { const b = p ? this.box(`#s${p} .body`) : this.own(); return { x: b.x + b.w / 2, y: b.y + b.h * (!p ? 0.8 : this.plates ? 0.5 : 0.84) }; }
  middle(): P { const b = this.box('#pile'); return { x: b.x + b.w / 2, y: b.y + b.h / 2 }; }
  private get grain(): number { return this.side.h / 50; }

  // ---- drawing ----
  private open(c: HTMLCanvasElement, only?: Box[]): CanvasRenderingContext2D { return opened(c, this.root, only); }
  /** `all` is false when only the arms of those who do something have to be drawn anew. */
  private draw(all: boolean): void {
    if (!this.root.clientWidth || !this.seats.length) return;
    // Measured while the page was still hidden: again at the next frame.
    { const f = this.box('#felt'); if (!f.w || !f.h) { this.boxes.clear(); this.stale = true; return; } }
    this.stale = false;
    const movers = [...new Set([...this.moved, ...this.going.keys()])];
    this.moved = [...this.going.keys()];
    const W = this.root.clientWidth, H = this.root.clientHeight, d = picture.scale(), f = this.box('#felt'), key = [W, H, d, f.x, f.y, f.w, f.h].join();
    const same = this.floorKey === key;
    if (!same) {
      this.floorKey = key;
      let y: CanvasRenderingContext2D;
      [this.floor, y] = sheet(W * d, H * d);
      y.scale(d, d);
      const css = getComputedStyle(this.root.querySelector('#felt')!);
      this.art.draw(y, f, parseFloat(css.borderTopLeftRadius), parseFloat(css.borderTopWidth), this.look, this.lean, d, this.lean === this.goal);
    }
    // Hands go from where they rest towards the middle.
    const arms = !all && same ? movers.map((p) => { const b = p ? this.box(`#s${p} .body`) : this.own(), m = this.middle(), k = mix(this.home(p), m, 0.5); return around(p ? this.grain * 30 : 130, b, { x: b.x + b.w, y: b.y + b.h }, k); }) : undefined;
    if (this.plates) {
      // Nobody sits at the table, so it stays as it is.
      if (!same) { const x = this.open(this.under); room(x, W, H); x.drawImage(this.floor!, 0, 0, W, H); }
      const y = this.open(this.over, arms);
      for (let p = 1; p < this.seats.length; p++) this.face(y, p);
      this.hands(y, 0);
      return;
    }
    const sat = [this.beat, this.came, this.seats.map((s, p) => { const b = this.box(`#s${p} .body`); return p && [s.hero, !s.cards, b.x, b.y, b.h]; })].join(), sit = same && sat === this.sat;
    this.sat = sat;
    const x = this.open(this.under, sit ? movers.filter((p) => p).map((p) => { const b = this.box(`#s${p} .body`); return around(this.grain * 12, b, { x: b.x + b.w, y: b.y + b.h }); }) : undefined);
    room(x, W, H);
    // Only who sits opposite is behind the table. The others are beside it.
    const far = this.facing.flatMap((f, p) => (p && !f ? [p] : [])), near = [...this.sides].reverse();
    for (const p of far) this.animal(x, p);
    x.drawImage(this.floor!, 0, 0, W, H);
    for (const p of near) this.animal(x, p);
    const y = this.open(this.over, arms);
    for (const p of [...far, ...near, 0]) this.hands(y, p);
  }
  /** The face on a plate looks up when its cards go out, and nods when it passes. */
  private face(x: CanvasRenderingContext2D, p: number): void {
    const s = this.seats[p], b = this.box(`#s${p} .body`), g = this.going.get(p);
    if (s && b.h) this.figures.face(x, s.hero, b, !!g && !g.move.knock && g.t < 0.6, false, g ? out(g.t) * b.h * (g.move.knock ? 0.12 : 0.06) : 0);
  }
  private animal(x: CanvasRenderingContext2D, p: number): void {
    const s = this.seats[p], b = this.box(`#s${p} .body`), g = this.going.get(p), u = this.grain;
    if (!s || !b.h) return;
    this.figures.sit(x, { hero: s.hero, at: { x: b.x + b.w / 2, y: b.y + b.h }, u, facing: this.facing[p], hit: !!g && !g.move.knock && g.t < 0.6, dark: false, lean: g && !g.move.knock ? out(g.t) * u * 3 : 0, step: (this.beat + p) % 2 && s.cards ? u * 0.8 : 0, tilt: this.lean, wood: this.look.wood });
  }
  /** As many backs as there are cards left, spread like a fan around a point below them. */
  private fan(x: CanvasRenderingContext2D, at: P, n: number, o: number, side: number): void {
    const w = 11 * o, far = 15 * o, each = n > 1 ? Math.min(SPREAD.each, SPREAD.all / (n - 1)) : 0;
    x.save(); x.translate(at.x, at.y + far); x.rotate(side * 0.2);
    if (side) x.scale(0.88, 1);
    for (let i = 0; i < n; i++) { x.save(); x.rotate((i - (n - 1) / 2) * each); x.translate(0, -far); cardBack(x, w, true); x.restore(); }
    x.restore();
  }
  /** Two hands with the cards they hold, and where they are in what they do. */
  private hands(x: CanvasRenderingContext2D, p: number): void {
    const s = this.seats[p], me = !p;
    if (!s) return;
    const own = me ? this.own() : this.box(`#s${p} .body`);
    if (!own.h) return;
    const g = this.going.get(p), t = g?.t ?? 0, o = this.grain, u = me ? Math.max(1.5, Math.min(2.6, own.h / 46)) : o * 1.12, f = this.facing[p], home = this.home(p), mid = this.middle();
    const pose = me ? mine(own, home, u) : resting(home, o, f, f ? this.figures.shoulder(s.hero) : 0, s.cards > 0, false), reach = me ? 10 * u : (f ? REACH - 3 : REACH) * o;
    const right = pose[f < 0 ? 0 : 1], left = pose[f < 0 ? 1 : 0];
    let ring = 0;
    if (g?.move.knock) {
      const q = me ? { x: right.x + 6 * u, y: right.y - 10 * u } : mix(home, mid, 0.5), knock = Math.abs(Math.sin(t * Math.PI * 2)) ** 0.7;
      stretch(right, { x: q.x, y: q.y + (me ? 5 : -5) * u * knock }, ease(Math.min(1, Math.min(t, 1 - t) * 5)), reach);
      ring = t > 0.1 && t < 0.95 ? 1 - knock : 0;
    } else if (g) {
      // The cards slide on by themselves, from the hand to the middle: the page moves them. Mine go up from my row, so my arms stay beside it.
      stretch(right, me ? { x: right.x, y: right.y - 12 * u } : mid, out(t), reach);
      if (g.move.both) stretch(left, me ? { x: left.x, y: left.y - 12 * u } : { x: mid.x - (f ? 0 : 8 * o), y: mid.y + (f ? 8 * o : 0) }, out(t), reach);
    }
    if (ring) { const flat = 0.94 - 0.36 * this.lean; x.strokeStyle = `rgba(255,255,255,${ring * 0.8})`; x.lineWidth = Math.max(1.5, u); for (const r of [8, 12]) { x.beginPath(); x.ellipse(right.x, right.y, r * u * ring, r * u * ring * flat, 0, 0, 7); x.stroke(); } }
    const arm = (h: (typeof pose)[number]) => { if (g && !me) this.longest = Math.max(this.longest, hyp(h.x - h.root.x, h.y - h.root.y) / o); this.figures.arm(x, s.hero, h, u, h === pose[0], me, false); };
    if (f) arm(left);
    if (!me && s.cards && !s.bare) this.fan(x, { x: home.x + f * 24 * o, y: home.y - (f ? 5 : 3) * o }, s.cards, o, f);
    if (!f) arm(left);
    arm(right);
  }
}
