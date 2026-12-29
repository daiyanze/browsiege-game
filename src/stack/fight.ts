// One fight, turn by turn. Everything that lasts is in `s`, plain data that can be kept and copied.
import { Rng } from '../engine';
import { def, values, type Card, type CardId } from './cards';
import { FOES, letters, type Foe, type FoeId, type Mark, type Move } from './foes';
import type { Game } from './rules';

export const HAND = 9;
export const DRAW = 5;
export const POWER = 3;
export const RAGE = 8;
/** What one mark of a hole or of lag adds to or takes from a hit. How many there are is how long it lasts. */
export const HOLE = 3;
export const LAG = 3;

export interface FightState {
  rng: number;
  turn: number;
  power: number;
  block: number;
  rage: number;
  hole: number;
  lag: number;
  /** Holes from before the foes' turn, one of which closes after it. */
  holed: boolean;
  hand: Card[];
  draw: Card[];
  toss: Card[];
  gone: Card[];
  clip: Card | null;
  /** Whether the clipboard was filled this turn, and how many cards came out of it, this turn and in all. */
  cut: boolean;
  pasted: number;
  pastes: number;
  /** Cards still to be played twice. */
  twice: number;
  /** Hits played, for the tool that counts them. */
  hits: number;
  /** Health lost to foes since the player's last turn ended. */
  hurt: number;
  /** Struck already, for the headphones. */
  struck: boolean;
  taunt: number;
  runs: Partial<Record<string, number>>;
  later: { draw: number; power: number };
  foes: Foe[];
  /** Which foe moves next while it is their turn, else -1. */
  at: number;
  uid: number;
}
/** What has just happened, in order, for the page to show. */
export type Event =
  | { k: 'hit'; to: number; n: number; stopped: number; fury?: boolean }
  | { k: 'hurt'; n: number; stopped: number; self?: boolean }
  | { k: 'block' | 'mark' | 'boost' | 'heal'; to: number; n: number; mark?: Mark }
  | { k: 'rage' | 'power' | 'gold' | 'draw'; n: number }
  | { k: 'dead' | 'join'; to: number }
  | { k: 'act'; to: number; id: string }
  | { k: 'play'; id: CardId; pasted: boolean }
  | { k: 'ad'; n: number; clip?: boolean }
  | { k: 'blow' | 'turn' | 'fury' | 'shuffle' };

export class Fight {
  private r: Rng;
  /** The card that is being played, or whose text is being written, and whether it comes from the clipboard. */
  card: Card | null = null;
  pasting = false;
  private fury = false;

  constructor(readonly game: Game, readonly s: FightState) { this.r = new Rng(s.rng); }
  /** The state of the dice goes along when everything is kept. */
  sync(): void { this.s.rng = this.r.state; }

  static start(game: Game, kinds: FoeId[], seed: number): FightState {
    const r = new Rng(seed);
    const s: FightState = {
      rng: 0, turn: 0, power: 0, block: 0, rage: 0, hole: 0, lag: 0, holed: false, hand: [], draw: r.shuffle(game.s.deck.map((c) => ({ ...c }))), toss: [], gone: [], clip: null,
      cut: false, pasted: 0, pastes: 0, twice: 0, hits: 0, hurt: 0, struck: false, taunt: 0, runs: {}, later: { draw: 0, power: 0 }, foes: [], at: -1, uid: 1000,
    };
    s.rng = r.state;
    const f = new Fight(game, s);
    for (const k of kinds) f.join(k);
    if (game.has('adblock')) s.block += 10;
    if (game.has('keyboard')) f.anger(2);
    if (game.has('speaker')) f.markAll('hole', 2);
    if (game.has('dark')) s.later.power += 1;
    if (game.has('passwords')) s.later.draw += 2;
    f.begin();
    f.sync();
    return s;
  }

  get alive(): Foe[] { return this.s.foes.filter((e) => e.hp > 0); }
  private say(e: Event): void { this.game.events.push(e); }

  // ---- the foes
  join(kind: FoeId): void {
    const d = FOES[kind], hp = d.hp[0] + this.r.int(d.hp[1] - d.hp[0] + 1);
    const e: Foe = { kind, hp, max: hp, block: 0, hole: 0, lag: 0, boost: 0, spike: d.spike ?? 0, turn: 0, last: '', move: { id: '' }, memo: 0 };
    this.s.foes.push(e);
    e.move = d.next(e, this.r, this.s.foes);
    this.say({ k: 'join', to: this.s.foes.length - 1 });
  }
  /** What a foe's move does to the player: damage of one hit and how many. */
  threat(e: Foe): { n: number; times: number } | null {
    const m = e.move;
    if (m.hit === undefined) return null;
    const ads = m.perAd ? m.perAd * [...this.s.toss, ...this.s.draw, ...this.s.hand, this.s.clip].filter((c) => c?.id === 'ad').length : 0;
    return { n: Math.max(0, m.hit + ads + e.boost - (e.lag ? LAG : 0)) + (this.s.hole ? HOLE : 0), times: m.times === 0 ? letters(e) : m.times ?? 1 };
  }
  private act(e: Foe): void {
    const { s } = this, m: Move = e.move, i = s.foes.indexOf(e);
    this.say({ k: 'act', to: i, id: m.id });
    const t = this.threat(e);
    if (t) for (let k = 0; k < t.times && e.hp > 0 && this.game.s.hp > 0; k++) {
      this.struck(t.n);
      if (s.runs.blocker) this.wound(e, s.runs.blocker);
    }
    if (e.hp <= 0) return;
    if (m.block) { e.block += m.block; this.say({ k: 'block', to: i, n: m.block }); }
    if (m.heal) { const n = Math.min(m.heal, e.max - e.hp); e.hp += n; this.say({ k: 'heal', to: i, n }); }
    if (m.boost) { e.boost += m.boost; this.say({ k: 'boost', to: i, n: m.boost }); }
    // One more, because one closes right after its own turn.
    if (m.open) { e.hole += m.open + 1; this.say({ k: 'mark', to: i, n: m.open, mark: 'hole' }); }
    if (m.hole) { s.hole += m.hole; this.say({ k: 'mark', to: -1, n: m.hole, mark: 'hole' }); }
    if (m.lag) { s.lag += m.lag; this.say({ k: 'mark', to: -1, n: m.lag, mark: 'lag' }); }
    if (m.drain) s.later.power -= m.drain;
    if (m.blow && s.clip) { this.toss(s.clip); s.clip = null; this.say({ k: 'blow' }); }
    if (m.plant) { if (s.clip) this.toss(s.clip); s.clip = this.fresh('ad'); this.say({ k: 'ad', n: 1, clip: true }); }
    if (m.ads) { for (let k = 0; k < m.ads; k++) s.toss.push(this.fresh('ad')); this.say({ k: 'ad', n: m.ads }); }
  }
  /** A hit on the player. */
  private struck(n: number): void {
    const { s } = this, stopped = Math.min(s.block, n);
    s.block -= stopped;
    let lost = n - stopped;
    const muffled = lost > 4 && !s.struck && this.game.has('headphones');
    if (muffled) { lost = 1; s.struck = true; }
    if (lost > 0) { s.hurt += lost; this.game.s.hp = Math.max(0, this.game.s.hp - lost); }
    this.say({ k: 'hurt', n: lost, stopped });
    if (lost > 0 || s.taunt) this.anger(1);
  }

  // ---- what cards do
  private worth(n: number): number {
    const { s } = this;
    return Math.max(0, n + (s.runs.overclock ?? 0) - (s.lag ? LAG : 0)) * (this.fury ? 2 : 1) * (this.sixth ? 2 : 1);
  }
  private get sixth(): boolean { return this.game.has('counter') && this.s.hits % 6 === 5; }
  /** What a hit of n would do to this foe now, block aside. For the texts. */
  preview(n: number, e?: Foe): number {
    const was = this.fury;
    this.fury = this.s.rage >= RAGE;
    const out = this.worth(n) + (e?.hole ? HOLE : 0);
    this.fury = was;
    return out;
  }
  hit(t: number, n: number): void {
    const e = this.s.foes[t];
    if (!e || e.hp <= 0) return;
    const dmg = this.worth(n) + (e.hole ? HOLE : 0);
    this.wound(e, dmg, this.fury);
    if (e.spike) this.bleed(e.spike, true);
  }
  hitAll(n: number): void { for (const e of this.alive) this.hit(this.s.foes.indexOf(e), n); }
  /** Damage as it is, against block first. */
  wound(e: Foe, n: number, fury = false): void {
    if (e.hp <= 0) return;
    const i = this.s.foes.indexOf(e), stopped = Math.min(e.block, n);
    e.block -= stopped;
    e.hp = Math.max(0, e.hp - (n - stopped));
    this.say({ k: 'hit', to: i, n: n - stopped, stopped, fury });
    if (!e.hp) this.fell(e, i);
  }
  private fell(e: Foe, i: number): void {
    this.say({ k: 'dead', to: i });
    if (e.kind === 'allowBox') { this.join('popup'); this.join('popup'); }
    // The other end notices at once.
    if (e.kind === 'deadLink') for (const o of this.alive) if (o.kind === 'deadLink' && !o.memo && this.s.at < 0) o.move = FOES.deadLink.next(o, this.r, this.s.foes);
  }
  guard(n: number): void { this.s.block += n; this.say({ k: 'block', to: -1, n }); }
  anger(n: number): void {
    const { s } = this, was = s.rage;
    s.rage = Math.min(RAGE, s.rage + n);
    if (s.rage === was) return;
    this.say({ k: 'rage', n: s.rage - was });
    if (s.runs.thick) this.guard(s.runs.thick);
    if (s.rage === RAGE) this.say({ k: 'fury' });
  }
  /** Takes all rage and tells how much there was. */
  spend(): number { const n = this.s.rage; this.s.rage = 0; if (n) this.say({ k: 'rage', n: -n }); return n; }
  bleed(n: number, spike = false): void { this.game.s.hp = Math.max(spike ? 0 : 1, this.game.s.hp - n); this.say({ k: 'hurt', n, stopped: 0, self: true }); }
  mark(t: number, mark: 'hole' | 'lag', n: number): void { const e = this.s.foes[t]; if (e && e.hp > 0) { e[mark] += n; this.say({ k: 'mark', to: t, n, mark }); } }
  markAll(mark: 'hole' | 'lag', n: number): void { for (const e of this.alive) this.mark(this.s.foes.indexOf(e), mark, n); }
  strip(t: number): void { if (this.s.foes[t]) this.s.foes[t].block = 0; }
  /** Closes one that has little left. Not the big ones. */
  quit(t: number, below: number): void { const e = this.s.foes[t]; if (e && e.hp > 0 && e.hp <= below && !FOES[e.kind].big) { e.block = 0; this.wound(e, e.hp); } }
  anyFoe(): number { const all = this.alive; return all.length ? this.s.foes.indexOf(this.r.pick(all)) : -1; }
  power(n: number): void { this.s.power += n; this.say({ k: 'power', n }); }
  private fresh(id: CardId, up = false): Card { return { n: this.s.uid++, id, up }; }
  give(id: CardId, up = false): void { if (this.s.hand.length < HAND) this.s.hand.push(this.fresh(id, up)); }
  draw(n: number): void {
    const { s } = this;
    let got = 0;
    for (let i = 0; i < n && s.hand.length < HAND; i++) {
      if (!s.draw.length) { if (!s.toss.length) break; s.draw = this.r.shuffle(s.toss); s.toss = []; this.say({ k: 'shuffle' }); }
      s.hand.push(s.draw.pop()!);
      got++;
    }
    if (got) this.say({ k: 'draw', n: got });
  }
  private toss(c: Card): void { delete c.free; delete c.grown; this.s.toss.push(c); }
  tossHand(): void { for (const c of this.s.hand) this.toss(c); this.s.hand = []; }

  // ---- what the player does
  cost(c: Card, pasted: boolean): number {
    const d = def(c.id);
    if (c.free || (pasted && !this.s.pastes && this.game.has('pinned'))) return 0;
    return (c.up ? d.cost2 : undefined) ?? d.cost;
  }
  canPlay(c: Card | null, pasted: boolean): boolean { return !!c && this.s.at < 0 && !def(c.id).dead && this.cost(c, pasted) <= this.s.power; }
  /** Card i of the hand, or the one in the clipboard for -1, at foe t. */
  play(i: number, t: number): boolean {
    const { s, game } = this, pasted = i < 0, c = pasted ? s.clip : s.hand[i];
    if (!c || !this.canPlay(c, pasted)) return false;
    const d = def(c.id);
    if (d.aim && !(s.foes[t]?.hp > 0)) return false;
    s.power -= this.cost(c, pasted);
    if (pasted) { s.clip = null; } else s.hand.splice(i, 1);
    this.say({ k: 'play', id: c.id, pasted });
    let times = 1;
    if (pasted && !s.pasted && s.runs.cloud) times++;
    if (s.twice && c.id !== 'copy') { s.twice--; times++; }
    if (pasted) { s.pasted++; s.pastes++; if (game.has('history')) this.guard(3); }
    const v = values(c);
    this.card = c;
    this.pasting = pasted;
    if (d.kind === 'hit' && s.rage >= RAGE) this.fury = true;
    for (let k = 0; k < times && !this.over; k++) {
      // Whoever was meant may be gone after the first time.
      if (d.aim && !(s.foes[t]?.hp > 0)) t = this.anyFoe();
      d.play?.(this, v, t);
      if (d.kind === 'hit') s.hits++;
    }
    if (this.fury) {
      this.fury = false;
      if (s.rage) this.spend();
      if (s.runs.awake) this.anger(Math.min(RAGE - 1, s.runs.awake));
      if (game.has('redButton')) for (const e of this.alive) this.wound(e, 8);
    }
    this.card = null;
    this.pasting = false;
    if (d.kind === 'run') { /* It goes on in `runs`. */ } else if (d.once) { s.gone.push(c); if (game.has('eraser')) this.guard(5); } else this.toss(c);
    return true;
  }
  canCut(i: number): boolean { return this.s.at < 0 && !this.s.cut && !!this.s.hand[i]; }
  /** Puts a card of the hand into the clipboard. What was in there comes back to the hand. */
  cut(i: number): boolean {
    const { s } = this;
    if (!this.canCut(i)) return false;
    const [c] = s.hand.splice(i, 1);
    if (s.clip) s.hand.splice(i, 0, s.clip);
    s.clip = c;
    s.cut = true;
    return true;
  }
  end(): boolean {
    const { s } = this;
    if (s.at >= 0) return false;
    if (s.runs.resident) this.guard(s.runs.resident);
    this.tossHand();
    s.holed = s.hole > 0;
    if (s.lag) s.lag--;
    s.hurt = 0;
    if (!this.game.has('saver')) s.power = 0;
    // Their shields last until it is their turn again.
    for (const e of this.alive) e.block = 0;
    s.at = 0;
    return true;
  }
  /** One foe moves. After the last one the player's turn begins. */
  step(): void {
    const { s } = this;
    while (s.foes[s.at] && s.foes[s.at].hp <= 0) s.at++;
    const e = s.foes[s.at];
    if (e) {
      this.act(e);
      if (e.hp > 0) { e.turn++; e.last = e.move.id; if (e.hole) e.hole--; if (e.lag) e.lag--; }
      s.at++;
      if (this.over || s.foes.slice(s.at).some((x) => x.hp > 0)) return;
    }
    for (const x of this.alive) x.move = FOES[x.kind].next(x, this.r, s.foes);
    s.at = -1;
    this.begin();
  }
  private begin(): void {
    const { s, game } = this;
    s.turn++;
    s.block = s.turn === 1 ? s.block : 0;
    s.taunt = 0;
    if (s.holed) s.hole--;
    s.holed = false;
    s.cut = false;
    s.pasted = 0;
    s.power = Math.max(0, s.power + POWER + s.later.power + (game.has('battery') && game.s.hp * 2 <= game.s.max ? 1 : 0));
    this.say({ k: 'turn' });
    if (s.clip?.id === 'charge') s.clip.grown = (s.clip.grown ?? 0) + values(s.clip)[1];
    const more = s.later.draw;
    s.later = { draw: 0, power: 0 };
    if (s.runs.autoUpdate) this.anger(s.runs.autoUpdate);
    if (game.has('shaker')) { const e = s.foes[this.anyFoe()]; if (e) this.wound(e, 3); }
    this.draw(DRAW + more);
  }
  get over(): boolean { return this.game.s.hp <= 0 || !this.alive.length; }
}
