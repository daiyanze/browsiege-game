// What stands and moves around the cards of this game: the table, the three others with the cards they still hold, and everybody's hands.
// Where things are is up to the page's CSS: every place is read from an element. The table and the animals are drawn on a canvas under the cards, the hands on another one over them.
import type { HeroId } from '../../../shared/content/cast';
import { Figures, REACH, TableArt, cardBack, ease, mine, mix, out, resting, room, seatAround, sheet, stretch, type Box, type P, type Style } from '../../../shared/content/table';

/** What one seat shows: who it is, and how many cards it has. Never which. */
export interface Seat { hero: HeroId; cards: number }
/** Cards laid, cards that beat nearly everything laid with both hands, and a knock for a pass. */
export type Move = 'lay' | 'slam' | 'pass';
/** Seconds that each takes. */
const TIME: Record<Move, number> = { lay: 0.6, slam: 0.75, pass: 0.5 };
/** Me, then right, opposite and left. Which way each looks along the table: 0 is towards or away from us. */
const FACING = [0, -1, 0, 1];
/** The cards somebody holds are spread over no more than this, and two are never farther apart, in radians. */
const SPREAD = { all: 1.15, each: 0.2 };

export class Scene {
  private readonly under = document.getElementById('under') as HTMLCanvasElement;
  private readonly over = document.getElementById('over') as HTMLCanvasElement;
  private readonly root = document.getElementById('table')!;
  private readonly art = new TableArt();
  private readonly figures = new Figures(() => { this.stale = true; });
  private floor: HTMLCanvasElement | null = null;
  private floorKey = '';
  private boxes = new Map<string, Box>();
  private seats: Seat[] = [];
  private going = new Map<number, { move: Move; t: number }>();
  private lean = 1;
  private clock = 0;
  private beat = -1;
  private stale = true;
  private round = '';
  /** How far each stands into the table, and the longest arm so far, in dots, for the tests. */
  inside = [0, 0, 0, 0];
  longest = 0;
  constructor(private readonly look: Style) { this.lean = +look.tilt; new ResizeObserver(() => this.measure()).observe(this.root); }

  /** What is to be seen from now on. */
  show(seats: Seat[]): void { this.seats = seats; for (const s of seats.slice(1)) for (let n = 0; n < 4; n++) this.figures.picture(s.hero, n); this.measure(); }
  /** Nothing is on its way any more. */
  still(): void { this.going.clear(); this.stale = true; }
  move(seat: number, move: Move): void { this.going.set(seat, { move, t: 0 }); }
  get busy(): boolean { return !!this.going.size || this.lean !== +this.look.tilt; }
  /** The look has changed. `now` leaves out the way there. */
  dress(now = false): void { if (now) this.lean = +this.look.tilt; this.floorKey = ''; this.measure(); }

  tick(dt: number): void {
    const was = this.busy;
    for (const [p, g] of [...this.going]) if ((g.t += dt / TIME[g.move]) >= 1) this.going.delete(p);
    const to = +this.look.tilt;
    if (this.lean !== to) { this.lean = Math.abs(to - this.lean) < dt * 3 ? to : this.lean + Math.sign(to - this.lean) * dt * 3; this.floorKey = ''; }
    this.clock += dt;
    // They breathe in two steps, so a quiet table is drawn only twice a second.
    const beat = Math.floor(this.clock * 2);
    if (was || this.stale || beat !== this.beat) { this.beat = beat; this.draw(); }
  }

  // ---- places ----
  private rect(e: Element | null): Box { const r = e?.getBoundingClientRect(), o = this.root.getBoundingClientRect(); return r ? { x: r.x - o.x, y: r.y - o.y, w: r.width, h: r.height } : { x: 0, y: 0, w: 0, h: 0 }; }
  private box(q: string): Box { let b = this.boxes.get(q); if (!b) this.boxes.set(q, (b = this.rect(this.root.querySelector(q)))); return b; }
  measure(): void {
    this.boxes.clear();
    this.stale = true;
    const W = this.root.clientWidth, H = this.root.clientHeight, f = this.box('#felt'), tall = this.box('#s3 .body').h, plates = [1, 3].map((p) => Math.round(this.box(`#s${p} .who`).w)), key = [W, H, f.x, f.y, f.w, f.h, tall, this.look.tilt, plates].join();
    if (!W || !tall || key === this.round) return;
    this.round = key;
    seatAround(this.root, f, tall, this.look.tilt, [1, 3].map((p) => ({ e: document.getElementById(`s${p}`)!, left: p === 3 }))).forEach((n, i) => { this.inside[i ? 3 : 1] = n; });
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
  home(p: number): P { const b = p ? this.box(`#s${p} .body`) : this.own(); return { x: b.x + b.w / 2, y: b.y + b.h * (p ? 0.84 : 0.8) }; }
  middle(): P { const b = this.box('#pile'); return { x: b.x + b.w / 2, y: b.y + b.h / 2 }; }
  private get grain(): number { return this.box('#s3 .body').h / 50; }

  // ---- drawing ----
  private open(c: HTMLCanvasElement): CanvasRenderingContext2D {
    const d = Math.min(2, devicePixelRatio || 1), w = Math.round(this.root.clientWidth * d), h = Math.round(this.root.clientHeight * d), x = c.getContext('2d')!;
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h); x.imageSmoothingEnabled = false;
    return x;
  }
  private draw(): void {
    if (!this.root.clientWidth || !this.seats.length) return;
    this.stale = false;
    const x = this.open(this.under), W = this.root.clientWidth, H = this.root.clientHeight, d = Math.min(2, devicePixelRatio || 1), f = this.box('#felt'), key = [W, H, d, f.x, f.y, f.w, f.h].join();
    if (this.floorKey !== key) {
      this.floorKey = key;
      let y: CanvasRenderingContext2D;
      [this.floor, y] = sheet(W * d, H * d);
      y.scale(d, d);
      const css = getComputedStyle(this.root.querySelector('#felt')!);
      this.art.draw(y, f, parseFloat(css.borderTopLeftRadius), parseFloat(css.borderTopWidth), this.look, this.lean, d);
    }
    room(x, W, H);
    // Only the one opposite sits behind the table. The other two are beside it.
    this.animal(x, 2);
    x.drawImage(this.floor!, 0, 0, W, H);
    this.animal(x, 3);
    this.animal(x, 1);
    const y = this.open(this.over);
    for (const p of [2, 3, 1, 0]) this.hands(y, p);
  }
  private animal(x: CanvasRenderingContext2D, p: number): void {
    const s = this.seats[p], b = this.box(`#s${p} .body`), g = this.going.get(p), u = this.grain;
    if (!s || !b.h) return;
    this.figures.sit(x, { hero: s.hero, at: { x: b.x + b.w / 2, y: b.y + b.h }, u, facing: FACING[p], hit: !!g && g.move !== 'pass' && g.t < 0.6, dark: false, lean: g && g.move !== 'pass' ? out(g.t) * u * 3 : 0, step: (this.beat + p) % 2 && s.cards ? u * 0.8 : 0, tilt: this.lean, wood: this.look.wood });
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
    const g = this.going.get(p), t = g?.t ?? 0, o = this.grain, u = me ? Math.max(1.5, Math.min(2.6, own.h / 46)) : o * 1.12, f = FACING[p], home = this.home(p), mid = this.middle();
    const pose = me ? mine(own, home, u) : resting(home, o, f, f ? this.figures.shoulder(s.hero) : 0, s.cards > 0, false), reach = me ? 10 * u : (f ? REACH - 3 : REACH) * o;
    const right = pose[f < 0 ? 0 : 1], left = pose[f < 0 ? 1 : 0];
    let ring = 0;
    if (g?.move === 'pass') {
      const q = me ? { x: right.x + 6 * u, y: right.y - 10 * u } : mix(home, mid, 0.5), knock = Math.abs(Math.sin(t * Math.PI * 2)) ** 0.7;
      stretch(right, { x: q.x, y: q.y + (me ? 5 : -5) * u * knock }, ease(Math.min(1, Math.min(t, 1 - t) * 5)), reach);
      ring = t > 0.1 && t < 0.95 ? 1 - knock : 0;
    } else if (g) {
      // The cards slide on by themselves, from the hand to the middle: the page moves them. Mine go up from my row, so my arms stay beside it.
      stretch(right, me ? { x: right.x, y: right.y - 12 * u } : mid, out(t), reach);
      if (g.move === 'slam') stretch(left, me ? { x: left.x, y: left.y - 12 * u } : { x: mid.x - (f ? 0 : 8 * o), y: mid.y + (f ? 8 * o : 0) }, out(t), reach);
    }
    if (ring) { const flat = 0.94 - 0.36 * this.lean; x.strokeStyle = `rgba(255,255,255,${ring * 0.8})`; x.lineWidth = Math.max(1.5, u); for (const r of [8, 12]) { x.beginPath(); x.ellipse(right.x, right.y, r * u * ring, r * u * ring * flat, 0, 0, 7); x.stroke(); } }
    const arm = (h: (typeof pose)[number]) => { if (g && !me) this.longest = Math.max(this.longest, Math.hypot(h.x - h.root.x, h.y - h.root.y) / o); this.figures.arm(x, s.hero, h, u, h === pose[0], me, false); };
    if (f) arm(left);
    if (!me && s.cards) this.fan(x, { x: home.x + f * 24 * o, y: home.y - (f ? 5 : 3) * o }, s.cards, o, f);
    if (!f) arm(left);
    arm(right);
  }
}
