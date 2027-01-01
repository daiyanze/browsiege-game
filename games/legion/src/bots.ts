// The computer's players. They see what everybody sees and act only through `order`.
import { Rng } from '../../../shared/engine';
import { ANIMALS, BOOST, FOES, HIRES, RAM, TABLE, THREAD, YARD, aim, auraOf, type Kind, type Level, type Lv } from './data';
import { ramOf, roomOf, hostMax, waveOf, worthOf, type Sim } from './sim';

/** `spare`: how much above the wave they aim, `save`: how readily they save bandwidth for one big push, `wit`: how well they match kinds. */
export interface Mind { spare: number; save: number; wit: number; greed: number; slip: number; wall?: boolean }
export const MINDS: Record<Level, Mind> = {
  easy: { spare: 0.72, save: 0.5, wit: 0, greed: 0.2, slip: 0.6 },
  normal: { spare: 0.9, save: 0.35, wit: 0.4, greed: 0.6, slip: 0.2 },
  hard: { spare: 0.88, save: 0.35, wit: 0.7, greed: 0.65, slip: 0 },
};

export class Bot {
  private rng: Rng;
  private wave = 0;
  private wait = 0;
  private push = false;
  private goal = -1;
  constructor(readonly me: number, readonly mind: Mind, seed: number) { this.rng = new Rng(seed * 31 + me * 977); }
  /** All that it has in mind, to go on from there on another device. */
  keep() { const { me, mind, wave, wait, push, goal } = this; return { me, mind, wave, wait, push, goal, rng: this.rng.state }; }
  static from({ me, mind, rng, wave, wait, push, goal }: ReturnType<Bot['keep']>): Bot { const b = new Bot(me, mind, 0); b.rng.state = rng; return Object.assign(b, { wave, wait, push, goal }); }

  /** Call every step. */
  act(sim: Sim): void {
    const { s } = sim;
    if (s.phase === 'over' || --this.wait > 0) return;
    this.wait = 12 + this.rng.int(16);
    if (this.rng.next() < this.mind.slip) return;
    if (s.phase === 'break') {
      if (this.wave !== s.wave) { this.wave = s.wave; this.push = this.rng.next() < this.mind.save; }
      this.build(sim);
    }
    this.trade(sim);
  }

  /** An army worth the wave to come. The rest of the money goes into earning more. */
  private build(sim: Sim): void {
    const { s } = sim, p = s.players[this.me], { mind } = this;
    const want = aim(s.wave) * mind.spare * (s.wave <= 2 ? 0.8 : 1);
    const have = worthOf(p);
    if (have >= want * (0.68 + Math.min(0.17, s.wave / 100)) && this.invest(sim)) return;
    if (ramOf(p) + 3 > roomOf(p) && sim.order(this.me, { do: 'ram' }) === null) return;
    // What is there may become better, or somebody new comes.
    const next = waveOf(s.wave), later = waveOf(s.wave + 1), foes = [FOES[next.kind], FOES[later.kind]];
    const fits = (k: Kind, lv: Lv) => {
      const st = ANIMALS[k].lv[lv];
      const f = foes.reduce((n, o, i) => n + (TABLE[st.attack][o.armour] / TABLE[o.attack][st.armour]) * (i ? 0.35 : 0.65), 0);
      return 1 + (f - 1) * mind.wit;
    };
    const tanks = p.pets.filter((q) => ANIMALS[q.kind].lv[0].range < 2).reduce((n, q) => n + q.paid, 0) / Math.max(1, have);
    const need = (k: Kind) => { const near = ANIMALS[k].lv[0].range < 2; return near ? (tanks < 0.5 ? 1.4 : tanks > 0.8 && p.kinds.some((o) => ANIMALS[o].lv[0].range > 2) ? 0.5 : 1) : tanks < 0.45 ? 0.5 : 1.1; };
    let best = 0, does: (() => void) | null = null;
    // With an army that will do, it saves for what it really wants.
    const calm = have >= want * 0.72 && s.wave > 2;
    const offer = (score: number, cost: number, fn: () => void) => { score *= 0.75 + this.rng.next() * 0.5; if ((calm || cost <= p.bytes) && score > best) { best = score; does = cost <= p.bytes ? fn : () => { this.wait = 60; }; } };
    for (const q of p.pets) if (ANIMALS[q.kind].ups[q.lv]) offer(fits(q.kind, (q.lv + 1) as Lv) * need(q.kind) * (q.lv ? 1.05 : 1.3), ANIMALS[q.kind].ups[q.lv], () => sim.order(this.me, { do: 'raise', pet: q.id }));
    for (const k of p.kinds) {
      const a = ANIMALS[k];
      if (ramOf(p) + a.ram > roomOf(p)) continue;
      // Small ones fill the places that later on big ones need.
      offer(fits(k, 0) * need(k) * (a.cost + a.ups[0] < want / 9 ? 0.4 : 1) * (p.pets.filter((q) => q.kind === k && !q.lv).length > 1 && s.wave > 2 ? 0.2 : 1)
        // One aura of a kind does for all, a second one is for the fight only.
        * (auraOf(a.lv[0].gifts) && s.wave > 3 ? (p.pets.some((q) => q.kind === k) ? 0.85 : 1.35) : 1), a.cost, () => { const at = this.spot(sim, k); if (at) sim.order(this.me, { do: 'place', kind: k, ...at }); });
    }
    if (does) (does as () => void)(); else this.invest(sim);
  }
  private spot(sim: Sim, k: Kind): { x: number; y: number } | null {
    const near = ANIMALS[k].lv[0].range < 2;
    const cols = near ? [2, 1, 3, 0, 4] : [5, 6, 4, 7, 8, 9];
    for (const x of cols) for (const d of [0, 1, -1, 2, -2, 3, -3]) if (!sim.inWay(this.me, x, (YARD.h >> 1) + d).length) return { x, y: (YARD.h >> 1) + d };
    return null;
  }
  private invest(sim: Sim): boolean {
    const { s } = sim, p = s.players[this.me], g = this.mind.greed;
    const plan = Math.round((2 + s.wave * 1.1) * g);
    if (p.threads < Math.min(THREAD.most, plan) && sim.order(this.me, { do: 'thread' }) === null) return true;
    if (p.boost < Math.min(BOOST.most, (s.wave - 1) * 0.7 * g) && sim.order(this.me, { do: 'boost' }) === null) return true;
    if (ramOf(p) + 5 > roomOf(p) && p.ram < RAM.most && sim.order(this.me, { do: 'ram' }) === null) return true;
    return false;
  }
  /** Bandwidth into popups for the neighbour, or for the host when it is hurt. */
  private trade(sim: Sim): void {
    const { s } = sim, p = s.players[this.me], t = s.teams[sim.f.team(this.me)];
    const tight = ramOf(p) + 5 > roomOf(p) && p.ram < RAM.most;
    const keep = Math.max(p.boost < BOOST.most && this.mind.greed > 0.6 && s.wave > 1 ? BOOST.band(p.boost) : 0, tight ? RAM.band(p.ram) : 0);
    const low = t.hp / hostMax(t);
    if (low < 0.55 && p.band > 80 + keep) {
      const part = this.rng.next() < 0.6 ? 'hp' : this.rng.next() < 0.7 ? 'dmg' : 'regen';
      if (sim.order(this.me, { do: 'host', part }) === null) return;
    }
    // Saved up, it all comes in one wave, best before a boss or when the neighbour is thin.
    const rival = s.players[sim.f.rival(this.me)];
    const thin = worthOf(rival) < aim(s.wave) * 0.85;
    if (this.push && !thin && s.wave % 5 !== 4 && s.wave % 10 !== 0 && p.band < 200 + s.wave * 30) return;
    if (this.mind.wall) { if (p.band > 80 + keep) sim.order(this.me, { do: 'host', part: 'hp' }); return; }
    // One kind at a time, and it waits until it can pay for it. A wit takes big ones, others anything.
    if (this.goal < 0 || s.wave < HIRES[this.goal].from) {
      const open = HIRES.map((h, n) => ({ h, n })).filter(({ h }) => s.wave >= h.from && h.cost < 60 + s.wave * 28);
      this.goal = (this.rng.next() < this.mind.wit ? open.slice(-3)[this.rng.int(Math.min(3, open.length))] : this.rng.pick(open)).n;
    }
    if (HIRES[this.goal].cost > p.band - keep) return;
    if (sim.order(this.me, { do: 'hire', n: this.goal }) === null) this.goal = -1;
  }
}
