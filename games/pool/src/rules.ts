// The three games: how the balls are set up, whose turn it is, what is a foul and who wins. One match is
// one `State`, plain data. The page and the computer both only call `shoot`, `choose`, `place` and `call`.
import { Rng } from '../../../shared/engine';
import { BLACK, D, type Kind } from './data';
import { Physics, ball, type Ball, type Knock, type Shot } from './physics';
import { table, type Table } from './table';
import { hyp } from '../../../shared/content/hyp';

export type Hand = 'any' | 'line' | 'd' | null;
export type Option = 'accept' | 'back' | 'mine' | 'theirs' | 'place' | 'spot' | 'break' | 'play' | 'again' | 'replay';
export type Foul = 'white' | 'air' | 'wrong' | 'rail' | 'soft' | 'pot' | 'nine' | 'behind';
/** What there is to say after a shot. The page has the words. */
export type News =
  | { n: 'foul'; why: Foul; by: number; points?: number; third?: number }
  | { n: 'group'; who: number; group: Group } | { n: 'illegal' } | { n: 'pushed' } | { n: 'free' } | { n: 'miss' } | { n: 'warned'; who: number }
  | { n: 'respot' } | { n: 'frame'; who: number; why: 'pot' | 'fouls' | 'eight' | 'points' | 'missed' | 'gave' };
export type Group = 'solid' | 'stripe';
export interface Setup { kind: Kind; race: number; seed: number; /** 15 or 6 red ones. */ reds?: number }

export interface State {
  kind: Kind; race: number; reds: number; rng: number;
  frames: [number, number]; /** Balls potted without losing the turn. */ potted: [number, number]; breaker: number; turn: number; shots: number;
  phase: 'aim' | 'choose' | 'frame' | 'match';
  balls: Ball[]; hand: Hand;
  /** The break has not been played yet. */
  isBreak: boolean;
  options: Option[];
  winner: number;
  // 9-ball
  canPush: boolean; fouls: [number, number];
  // 8-ball
  groups: [Group | null, Group | null];
  // snooker
  stage: 'red' | 'colour' | 'clear'; free: boolean; called: number; score: [number, number]; run: number; best: [number, number]; missed: number; finalBlack: boolean;
}

/** The numbers of the colours. Red ones are 1 to 15. */
export const YELLOW = 16;
export const PINK = 20;
export const BLACKBALL = 21;
export const worth = (id: number): number => (id < YELLOW ? 1 : id - 14);
export const groupOf = (id: number): Group | null => (id >= 1 && id <= 7 ? 'solid' : id >= 9 && id <= 15 ? 'stripe' : null);
const GAP = 1e-5;

export class Match {
  readonly table: Table;
  physics: Physics;
  news: News[] = [];
  /** A copy in which something is only tried. */
  trial = false;
  /** How all was before the last shot, for playing it again. */
  private before = '';
  private hit: { force: number; push: boolean } = { force: 0, push: false };
  private rng: Rng;

  constructor(public s: State) {
    this.table = table(s.kind);
    this.rng = new Rng(s.rng);
    this.physics = new Physics(this.table, s.balls);
  }
  static start(o: Setup): Match {
    const rng = new Rng(o.seed), first = rng.int(2);
    const m = new Match({
      kind: o.kind, race: o.race, reds: o.reds ?? 15, rng: rng.state, frames: [0, 0], potted: [0, 0], breaker: first, turn: first, shots: 0, phase: 'aim', balls: [], hand: null, isBreak: true, options: [], winner: -1,
      canPush: false, fouls: [0, 0], groups: [null, null], stage: 'red', free: false, called: 0, score: [0, 0], run: 0, best: [0, 0], missed: 0, finalBlack: false,
    });
    m.rack(first);
    return m;
  }
  /** The same match once more, to try something in it. */
  copy(): Match { const m = new Match(JSON.parse(JSON.stringify(this.s))); m.before = this.before; m.trial = true; return m; }

  get cue(): Ball { return this.s.balls[0]; }
  get(id: number): Ball | undefined { return this.s.balls.find((b) => b.id === id); }
  isOn(id: number): boolean { return !!this.get(id)?.on; }
  private left(from: number, to: number): number[] { return this.s.balls.filter((b) => b.on && b.id >= from && b.id <= to).map((b) => b.id); }
  get redsLeft(): number { return this.left(1, 15).length; }

  // ---- setting up ---------------------------------------------------------------------------------
  rack(breaker: number): void {
    const { s, table: t } = this, r = t.r, step = Math.sqrt(3) * (r + GAP), foot = t.w / 4;
    const balls: Ball[] = [ball(0, t.line, 0)];
    const jog = () => this.rng.range(-GAP, GAP) * 0.6;
    const put = (id: number, row: number, col: number, wide: number, x0: number) => balls.push(ball(id, x0 + row * step + jog(), (col - (wide - 1) / 2) * 2 * (r + GAP) + jog()));
    if (s.kind === 'nine') {
      // The 1 in front, the 9 on the spot, the rest as they come.
      const rest = this.rng.shuffle([2, 3, 4, 5, 6, 7, 8]);
      [1, 2, 3, 2, 1].forEach((wide, row) => { for (let c = 0; c < wide; c++) put(row === 0 ? 1 : row === 2 && c === 1 ? 9 : rest.pop()!, row, c, wide, foot - 2 * step); });
    } else if (s.kind === 'eight') {
      const solid = this.rng.shuffle([1, 2, 3, 4, 5, 6, 7]), stripe = this.rng.shuffle([9, 10, 11, 12, 13, 14, 15]), swap = this.rng.int(2);
      // One of each in the corners, and no two alike side by side where it can be helped.
      const plan = ['a', 'ba', 'a8b', 'abab', 'babab'].map((w) => [...w]);
      plan[4] = ['b', 'a', 'b', 'b', 'a'];
      plan.forEach((w, row) => w.forEach((c, i) => put(c === '8' ? 8 : ((c === 'a') === !swap ? solid : stripe).pop()!, row, i, row + 1, foot)));
    } else {
      let id = 1;
      const rows = s.reds === 6 ? 3 : 5;
      for (let row = 0; row < rows; row++) for (let c = 0; c <= row; c++) put(id++, row, c, row + 1, foot + 2 * r + 0.002);
      for (let c = YELLOW; c <= BLACKBALL; c++) { const [x, y] = this.spot(c); balls.push(ball(c, x, y)); }
    }
    Object.assign(s, { balls, breaker, turn: breaker, phase: 'aim', isBreak: true, options: [], canPush: false, fouls: [0, 0], groups: [null, null], stage: 'red', free: false, called: 0, score: [0, 0], run: 0, missed: 0, finalBlack: false, hand: s.kind === 'snooker' ? 'd' : 'line', rng: this.rng.state });
    this.physics.balls = balls;
    this.toHand(s.hand);
  }
  /** Where a colour of snooker belongs. */
  spot(id: number): [number, number] {
    const { line, w } = this.table;
    return ([[line, D], [line, -D], [line, 0], [0, 0], [w / 4, 0], [w / 2 - BLACK, 0]] as [number, number][])[id - YELLOW];
  }
  private isFree(x: number, y: number, but = -1): boolean { const d = (2 * this.table.r + 2 * GAP) ** 2; return !this.s.balls.some((b) => b.on && b.id !== but && (b.x - x) ** 2 + (b.y - y) ** 2 < d); }
  /** Puts a ball back on its spot, or as near to it as there is room. */
  private respot(id: number): void {
    const b = this.get(id)!, t = this.table;
    b.on = false;
    let at: [number, number] = [t.w / 4, 0];
    if (this.s.kind === 'snooker') {
      at = this.spot(id);
      if (!this.isFree(...at)) for (let c = BLACKBALL; c >= YELLOW; c--) if (this.isFree(...this.spot(c))) { at = this.spot(c); break; }
    }
    // Straight back towards the top cushion, and if that is full, forward.
    let [x, y] = at;
    while (!this.isFree(x, y) && x < t.w / 2 - t.r - 0.001) x += 0.0005;
    if (!this.isFree(x, y)) { x = at[0]; while (!this.isFree(x, y)) x -= 0.0005; }
    Object.assign(b, ball(id, x, y));
  }

  // ---- the white one in hand ------------------------------------------------------------------------
  toHand(hand: Hand): void {
    const { s, table: t } = this;
    s.hand = hand;
    if (!hand) return;
    const c = this.cue;
    // Where it lies is as good as anywhere, as long as it lies.
    if (hand === 'any' && c.on) return;
    c.on = false;
    Object.assign(c, ball(0, 0, 0), { on: false });
    const from: [number, number] = hand === 'd' ? [t.line - 0.06, s.isBreak ? 0.12 : 0] : hand === 'line' ? [t.line - 0.06, s.isBreak ? 0.1 : 0] : [-t.w / 4, 0];
    for (let d = 0; d < 1; d += 0.02) for (let a = 0; a < 12; a++) { const x = from[0] + d * Math.cos(a / 2), y = from[1] + d * Math.sin(a / 2); if (this.allows(x, y)) { Object.assign(c, { x, y, on: true }); return; } }
  }
  /** Whether the white one may lie there now. */
  allows(x: number, y: number): boolean {
    const { s, table: t } = this;
    if (!s.hand || Math.abs(x) > t.w / 2 - t.r || Math.abs(y) > t.h / 2 - t.r || !this.isFree(x, y, 0)) return false;
    if (s.hand === 'line') return x <= t.line;
    if (s.hand === 'd') return x <= t.line && hyp(x - t.line, y) <= D;
    return true;
  }
  /** Moves the white one there, or as near to it as it may lie. */
  place(x: number, y: number): boolean {
    const { s, table: t } = this;
    if (!s.hand || s.phase !== 'aim') return false;
    const W = t.w / 2 - t.r, H = t.h / 2 - t.r;
    x = Math.max(-W, Math.min(s.hand === 'any' ? W : t.line, x)); y = Math.max(-H, Math.min(H, y));
    if (s.hand === 'd') { const d = hyp(x - t.line, y); if (d > D) { x = t.line + ((x - t.line) / d) * D * 0.9999; y = (y / d) * D * 0.9999; } }
    // Around another ball that lies there.
    for (const b of s.balls) if (b.on && b.id && hyp(b.x - x, b.y - y) < 2 * t.r + 3 * GAP) { const dx = x - b.x || 1e-6, dy = y - b.y, d = hyp(dx, dy); x = b.x + (dx / d) * (2 * t.r + 4 * GAP); y = b.y + (dy / d) * (2 * t.r + 4 * GAP); break; }
    if (!this.allows(x, y)) return false;
    this.cue.x = x; this.cue.y = y;
    return true;
  }

  // ---- what may be hit --------------------------------------------------------------------------------
  /** Everything the white one may touch first. */
  legal(): number[] {
    const { s } = this;
    if (s.kind === 'nine') return [Math.min(...this.left(1, 9))];
    if (s.kind === 'eight') {
      if (s.isBreak) return this.left(1, 15);
      const g = s.groups[s.turn];
      if (!g) return this.left(1, 15).filter((id) => id !== 8);
      const own = this.left(1, 15).filter((id) => groupOf(id) === g);
      return own.length ? own : [8];
    }
    if (s.free) return this.left(1, BLACKBALL);
    if (s.stage === 'red') return this.left(1, 15);
    const colours = this.left(YELLOW, BLACKBALL);
    return s.stage === 'colour' ? colours : colours.slice(0, 1);
  }
  /** Says which colour is meant. Only counts where there is a choice. */
  call(id: number): void { if (this.s.kind === 'snooker' && (this.s.stage === 'colour' || this.s.free) && this.isOn(id)) this.s.called = id; }
  get mustCall(): boolean { return this.s.kind === 'snooker' && (this.s.stage === 'colour' || this.s.free); }
  /** What a legal pot counts now in snooker. */
  private get value(): number { const { s } = this; return s.stage === 'red' ? 1 : s.stage === 'colour' ? worth(s.called) : worth(Math.min(...this.left(YELLOW, BLACKBALL))); }
  /** What the one at the table could still make. */
  get remaining(): number {
    const { s } = this;
    if (s.stage === 'clear') return this.left(YELLOW, BLACKBALL).reduce((n, id) => n + worth(id), 0);
    return this.redsLeft * 8 + (s.stage === 'colour' ? 7 : 0) + 27;
  }

  /** Whether a straight way leads from there to anywhere on that ball, or, with `whole`, to both of its edges. */
  sees(x: number, y: number, id: number, whole = false): boolean {
    const o = this.get(id)!, r = this.table.r, d = hyp(o.x - x, o.y - y), on = this.legal();
    if (d <= 2 * r + TOUCHES) return true;
    const a = Math.atan2(o.y - y, o.x - x), edge = Math.asin(Math.min(1, (2 * r) / d)) * 0.995;
    const clear = (at: number) => {
      const c = Math.cos(at), n = Math.sin(at), far = Math.sqrt(Math.max(0, 4 * r * r - (d * Math.sin(at - a)) ** 2)), end = d * Math.cos(at - a) - far;
      return !this.s.balls.some((b) => {
        if (!b.on || b.id === 0 || b.id === id || (whole && on.includes(b.id))) return false;
        const dx = b.x - x, dy = b.y - y, along = dx * c + dy * n;
        return along > 0 && along < end + r && Math.abs(dy * c - dx * n) < 2 * r && along - Math.sqrt(4 * r * r - (dy * c - dx * n) ** 2) < end;
      });
    };
    if (whole) return clear(a - edge) && clear(a + edge);
    for (let i = -6; i <= 6; i++) if (clear(a + (edge * i) / 6)) return true;
    return false;
  }
  /** Not one ball that is on can be hit on both of its edges. */
  private get snookered(): boolean {
    const { s, cue, table: t } = this, on = this.legal(), from: [number, number][] = [];
    if (s.hand === 'd') for (const d of [0.02, D * 0.98]) for (let a = 0; a <= 6; a++) from.push([t.line - d * Math.sin((a * Math.PI) / 6), d * Math.cos((a * Math.PI) / 6)]);
    else from.push([cue.x, cue.y]);
    return on.length > 0 && !from.some(([x, y]) => on.some((id) => this.sees(x, y, id, true)));
  }

  // ---- playing -------------------------------------------------------------------------------------------
  /** Hits the white one. Then `physics.step()` until that says false, then `settle()`. */
  shoot(shot: Shot, push = false): void {
    const { s } = this;
    this.news = [];
    this.before = JSON.stringify(s);
    this.hit = { force: shot.force, push: push && s.canPush };
    if (this.mustCall && !this.isOn(s.called)) s.called = this.legal()[0];
    s.shots++;
    this.physics.shoot(this.cue, shot);
  }
  /** All at once, for trying. */
  play(shot: Shot, push = false): void { this.shoot(shot, push); this.physics.run(); this.settle(); }

  settle(): void {
    const { s, physics } = this, k = physics.knocks, me = s.turn;
    const pots = k.filter((e) => e.e === 'pot').map((e) => e.a), white = pots.includes(0), hit = k.findIndex((e) => e.e === 'hit' && (e.a === 0 || e.b === 0));
    const touch = k[hit] as Extract<Knock, { e: 'hit' }> | undefined, first = touch ? touch.a || touch.b : 0;
    const railed = k.slice(hit + 1).some((e) => e.e === 'rail');
    const was: State = JSON.parse(this.before);
    const banked = k.slice(0, Math.max(0, hit)).some((e) => e.e === 'rail');
    const behind = was.hand === 'line' && !was.isBreak && !banked && !!first && was.balls.find((b) => b.id === first)!.x < this.table.line;
    if (s.kind === 'snooker') this.snooker(pots.filter((p) => p), white, first, was);
    else {
      const legal = new Match(was).legal(), push = this.hit.push;
      const foul: Foul | null = white ? 'white' : push ? null : !first ? 'air' : !legal.includes(first) ? 'wrong' : behind ? 'behind' : !pots.length && !railed && !was.isBreak ? 'rail' : null;
      const rails = new Set(k.filter((e) => e.e === 'rail' && e.a).map((e) => e.a)).size;
      if (s.kind === 'nine') this.nine(pots.filter((p) => p), foul, rails, was, push); else this.eight(pots.filter((p) => p), foul, rails, was);
    }
    if (s.phase === 'aim' ? s.turn === me : s.winner === me) s.potted[me] += pots.filter((p) => p).length;
    if (s.phase === 'aim' && s.turn !== me) s.run = 0;
    s.rng = this.rng.state;
  }
  private foul(why: Foul, points?: number): void { const { s } = this; this.news.push({ n: 'foul', why, by: s.turn, ...(points ? { points } : {}), ...(s.kind === 'nine' ? { third: s.fouls[s.turn] } : {}) }); }
  private ask(who: number, options: Option[]): void { Object.assign(this.s, { phase: 'choose', turn: who, options }); }
  private next(who: number, hand: Hand = null): void { const { s } = this; Object.assign(s, { phase: 'aim', turn: who, options: [], called: 0 }); this.toHand(hand); }

  private nine(pots: number[], foul: Foul | null, rails: number, was: State, push: boolean): void {
    const { s } = this, me = s.turn, you = 1 - me;
    s.isBreak = false; s.canPush = false;
    if (!foul && was.isBreak && !pots.length && rails < 4) foul = 'soft';
    if (foul) {
      s.fouls[me]++;
      this.foul(foul);
      if (pots.includes(9)) this.respot(9);
      if (s.fouls[me] >= 3) return this.win(you, 'fouls');
      return this.next(you, 'any');
    }
    if (push) {
      if (pots.includes(9)) this.respot(9);
      this.news.push({ n: 'pushed' });
      return this.ask(you, ['play', 'back']);
    }
    s.fouls[me] = 0;
    if (pots.includes(9)) return this.win(me, 'pot');
    if (was.isBreak) {
      const over = this.physics.crossed.size;
      if (!pots.length && over < 3) { this.news.push({ n: 'illegal' }); return this.ask(you, ['accept', 'back']); }
      s.canPush = true;
    }
    this.next(pots.length ? me : you);
  }

  private eight(pots: number[], foul: Foul | null, rails: number, was: State): void {
    const { s } = this, me = s.turn, you = 1 - me;
    if (was.isBreak) {
      s.isBreak = false;
      const black = pots.includes(8);
      if (foul) { this.foul(foul); if (black) this.respot(8); return this.ask(you, ['place', 'mine', 'theirs']); }
      if (black) return this.ask(me, ['spot', 'break']);
      if (!pots.length && rails < 4) { this.news.push({ n: 'illegal' }); return this.ask(you, ['accept', 'mine', 'theirs']); }
      return this.next(pots.length ? me : you);
    }
    const g = was.groups[me];
    if (pots.includes(8)) {
      if (foul) this.foul(foul);
      const done = !!g && !was.balls.some((b) => b.on && groupOf(b.id) === g);
      return this.win(done && !foul ? me : you, done && !foul ? 'pot' : 'eight');
    }
    if (foul) { this.foul(foul); return this.next(you, 'any'); }
    let mine = g;
    const kinds = new Set(pots.map(groupOf));
    // Both sorts at once settle nothing yet.
    if (!g && kinds.size === 1) { mine = [...kinds][0]!; s.groups[me] = mine; s.groups[you] = mine === 'solid' ? 'stripe' : 'solid'; this.news.push({ n: 'group', who: me, group: mine }); }
    this.next(pots.length && (!mine || kinds.has(mine)) ? me : you);
  }

  private snooker(pots: number[], white: boolean, first: number, was: State): void {
    const { s } = this, me = s.turn, you = 1 - me, before = new Match(was);
    s.isBreak = false;
    before.s.called = s.called;
    const on = before.legal(), value = before.value, wasRed = was.stage === 'red';
    // With a free ball the one that was named stands in for the one that is on.
    const real = was.free ? (wasRed ? before.left(1, 15) : [Math.min(...before.left(YELLOW, BLACKBALL))]) : on;
    const good = was.free ? [s.called, ...real] : was.stage === 'colour' ? [s.called] : on;
    const beside = !first && real.some((id) => { const b = was.balls.find((q) => q.id === id)!; return hyp(b.x - was.balls[0].x, b.y - was.balls[0].y) <= 2 * this.table.r + TOUCHES; });
    const hitGood = beside || (was.free ? first === s.called || (real.includes(first) && s.called < YELLOW) : good.includes(first));
    const bad = pots.filter((id) => !good.includes(id));
    const lastBlack = was.stage === 'clear' && before.left(YELLOW, BLACKBALL).length === 1;
    const colours = pots.filter((id) => id >= YELLOW);
    if (white || !hitGood || bad.length) {
      const points = Math.max(4, value, first && !hitGood ? worth(first) : 0, ...bad.map(worth));
      this.foul(white ? 'white' : !first ? 'air' : !hitGood ? 'wrong' : 'pot', points);
      s.score[you] += points;
      this.backUp(colours);
      s.free = false; s.run = 0;
      if (lastBlack) return this.count();
      s.stage = this.redsLeft ? 'red' : 'clear';
      const gap = Math.abs(was.score[0] - was.score[1]), miss = !hitGood && gap <= before.remaining && !was.finalBlack;
      const plain = !was.hand && on.some((id) => before.sees(was.balls[0].x, was.balls[0].y, id));
      s.missed = miss && plain ? s.missed + 1 : 0;
      if (s.missed >= 3) return this.win(you, 'missed');
      if (miss) this.news.push({ n: 'miss' });
      s.turn = you; s.called = 0;
      this.toHand(white ? 'd' : null);
      // Seen by the one who comes now.
      s.free = this.snookered;
      if (s.free) this.news.push({ n: 'free' });
      return this.ask(you, miss ? ['play', 'again', 'replay'] : ['play', 'again']);
    }
    s.missed = 0;
    s.free = false;
    if (!pots.length) { s.stage = this.redsLeft ? 'red' : 'clear'; s.run = 0; return this.next(you); }
    const freed = was.free && s.called >= YELLOW && pots.includes(s.called);
    const points = wasRed ? pots.filter((id) => id < YELLOW).length + (freed ? 1 : 0) : value;
    s.score[me] += points;
    s.run += points;
    s.best[me] = Math.max(s.best[me], s.run);
    // A colour stays down only once there are no red ones left and it was its turn.
    this.backUp(was.stage === 'clear' ? colours.filter((id) => !real.includes(id)) : colours);
    s.stage = wasRed ? 'colour' : this.redsLeft ? 'red' : 'clear';
    if (s.stage === 'clear' && !this.left(YELLOW, BLACKBALL).length) return this.count();
    this.next(me);
  }
  /** The most valuable first. */
  private backUp(ids: number[]): void { for (const id of [...ids].sort((a, b) => b - a)) this.respot(id); }
  private count(): void {
    const { s } = this, [a, b] = s.score;
    if (a !== b) return this.win(a > b ? 0 : 1, 'points');
    // Level: the black once more, and chance says who begins.
    this.news.push({ n: 'respot' });
    this.respot(BLACKBALL);
    Object.assign(s, { stage: 'clear', finalBlack: true, run: 0, free: false });
    this.next(this.rng.int(2), 'd');
  }
  private win(who: number, why: Extract<News, { n: 'frame' }>['why']): void {
    const { s } = this;
    s.frames[who]++;
    Object.assign(s, { winner: who, options: [], hand: null, phase: s.frames[who] >= s.race ? 'match' : 'frame' });
    this.news.push({ n: 'frame', who, why });
  }
  concede(who: number): void { this.news = []; this.win(1 - who, 'gave'); }
  nextFrame(): void { this.news = []; this.rack(1 - this.s.breaker); }

  /** Answers `s.options` for the one whose turn it is. */
  choose(o: Option): void {
    const { s } = this, me = s.turn, you = 1 - me;
    if (s.phase !== 'choose' || !s.options.includes(o)) return;
    this.news = [];
    const go = (who: number) => { Object.assign(s, { phase: 'aim', turn: who, options: [], called: 0 }); };
    if (o === 'accept' || o === 'spot') { if (o === 'spot') this.respot(8); go(me); }
    // Whoever gets a poor break back may push out, whoever takes it may not.
    else if (o === 'back') { go(you); s.canPush = !this.hit.push; }
    else if (o === 'mine') this.rack(me);
    else if (o === 'theirs') this.rack(you);
    else if (o === 'break') this.rack(me);
    else if (o === 'place') { go(me); this.toHand('line'); }
    else if (o === 'play') { if (s.kind === 'snooker') s.missed = 0; const { free } = s; go(me); s.free = free; }
    else if (o === 'again') { s.missed = 0; go(you); s.free = false; }
    else if (o === 'replay') {
      const { score, missed, rng, shots } = s, was: State = JSON.parse(this.before);
      Object.assign(s, was, { score, missed, rng, shots, run: 0, called: 0, phase: 'aim', options: [] });
      this.physics.balls = s.balls;
      if (missed === 2) this.news.push({ n: 'warned', who: s.turn });
    }
  }
}
const TOUCHES = 0.0004;
