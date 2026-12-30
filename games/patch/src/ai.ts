// The computer on the map. It is asked for one order after the other until it ends its day.
import { BUILDS, HERO_COST, KEYS, RES, TOWNS, UNITS, worth, type BuildId, type HeroId } from './data';
import { count, empty, fits, powerOf, type Game, type Hero, type Order } from './rules';
import type { Side } from './battle';
import { apart, type Node } from './world';

/** What it builds first, for each of the two ways through the town. */
const PLAN: BuildId[] = ['d1b', 'wall', 'd2a', 'keys1', 'home2', 'd3a', 'market', 'u1', 'home3', 'd4a', 'u2', 'u3', 'keys2', 'u4', 'post'];
const PLAN_B: BuildId[] = PLAN.map((b) => (/^d[234]a$/.test(b) ? (b.replace('a', 'b') as BuildId) : b));

/** What one computer remembers within a day: goals that came to nothing. */
export class Mind {
  private shut = new Map<string, number>();
  private tries = 0;
  constructor(readonly side: Side) {}

  next(game: Game): Order {
    const g = game.g, side = this.side, t = game.town(side)[0];
    if (++this.tries > 260) return this.stop();
    if (g.ask.length) { const a = g.ask[0], h = game.hero(a.hero)!; return { do: 'choose', n: a.k === 'zip' ? (h.level < 6 && g.players[side].res.bytes > 2500 ? 1 : 0) : game.better(h, a.of) }; }
    if (t) { const o = this.town(game); if (o) return o; }
    for (const h of game.mine(side)) { const o = this.walk(game, h); if (o) return o; }
    return this.stop();
  }
  private stop(): Order { this.tries = 0; this.shut.clear(); return { do: 'end' }; }
  private once(key: string, n = 1): boolean { const v = this.shut.get(key) ?? 0; if (v >= n) return false; this.shut.set(key, v + 1); return true; }

  private town(game: Game): Order | null {
    const g = game.g, t = game.town(this.side)[0], p = g.players[this.side], plan = g.seed & 1 ? PLAN : PLAN_B, guest = game.guest(t);
    if (!t.done) {
      const next = plan.find((b) => { const bar = game.bar(t, b); return bar === null || bar === 'res'; });
      if (next && !game.bar(t, next)) return { do: 'build', what: next };
      if (next && t.built.includes('market')) {
        // More keys than anybody needs become bytes.
        const spare = (['key', 'pixel', 'code'] as const).find((r) => p.res[r] > (r === 'key' ? 9 : 22));
        if (spare) return { do: 'trade', sell: spare, n: 3 };
      }
      if (next && t.built.includes('market')) for (const r of ['code', 'pixel', 'key'] as const) {
        const miss = (BUILDS[next].cost[r] ?? 0) - p.res[r];
        if (miss > 0 && p.res.bytes > (BUILDS[next].cost.bytes ?? 0) + miss * (r === 'key' ? 1200 : 350)) return { do: 'trade', buy: r, n: miss };
      }
      // Something small rather than nothing.
      const any = plan.slice(0, plan.indexOf(next!) + 4).find((b) => !game.bar(t, b));
      if (any && next && (BUILDS[any].cost.key ?? 0) === 0 && p.res.bytes > (BUILDS[any].cost.bytes ?? 0) + 1500) return { do: 'build', what: any };
    }
    const threat = this.threat(game), near = guest || threat || game.mine(this.side).some((h) => apart(h.at, t.at) < 9);
    if (game.mine(this.side).length + g.heroes.filter((h) => h.side === this.side && h.rest).length < (g.day < 5 ? 1 : 2) && p.res.bytes >= HERO_COST + 500 && !game.heroAt(t.at)) { const id = game.hirable(this.side)[g.day % 2] ?? game.hirable(this.side)[0]; if (id) return { do: 'hire', id }; }
    if (!game.mine(this.side).length && p.res.bytes >= HERO_COST && !game.heroAt(t.at) && game.hirable(this.side).length && this.once('hire')) return { do: 'hire', id: game.hirable(this.side)[0] };
    if (near) {
      // The bigger ones first; before they can be built, some bytes stay for the next house.
      const keep = t.done || threat ? 0 : 1200;
      for (const i of [7, 6, 5, 4, 3, 2, 1, 0]) {
        const u = TOWNS[t.kind][i >> 1][i & 1], c = game.unitCost(u, game.isUp(t, i)), army = guest?.army ?? t.guard;
        const n = Math.min(t.stock[i], ...RES.filter((r) => c[r]).map((r) => Math.floor((p.res[r] - (r === 'bytes' ? keep : 0)) / c[r]!)));
        if (n > 0 && fits(army, u, game.isUp(t, i)) >= 0) return { do: 'buy', slot: i, n, to: guest ? 'hero' : 'guard' };
      }
    }
    if (guest) {
      const best = this.main(game);
      if (guest === best) {
        for (let i = 0; i < 7; i++) if (t.guard[i] && fits(guest.army, t.guard[i]!.unit, t.guard[i]!.up) >= 0) return { do: 'move', from: { hero: null, slot: i }, to: { hero: guest.id, slot: fits(guest.army, t.guard[i]!.unit, t.guard[i]!.up) } };
        for (let i = 0; i < 7; i++) { const x = guest.army[i]; if (x && !x.up && TOWNS[t.kind].flat().includes(x.unit) && t.built.includes(`u${UNITS[x.unit].tier}` as BuildId) && p.res.bytes > UNITS[x.unit].cost * 0.3 * x.n + 500) return { do: 'better', hero: guest.id, slot: i }; }
      }
      const weak = guest.army.map((x, i) => ({ x, i })).filter((o) => o.x).sort((a, b) => a.x!.n * worth(a.x!.unit) - b.x!.n * worth(b.x!.unit));
      // A full army leaves its weakest at home when there is something better.
      if (guest.army.every((x) => x) && weak.length && t.stock.some((n, i) => n > 0 && fits(guest.army, TOWNS[t.kind][i >> 1][i & 1], game.isUp(t, i)) < 0) && t.guard.some((x) => !x) && this.once('leave')) return { do: 'move', from: { hero: guest.id, slot: weak[0].i }, to: { hero: null, slot: t.guard.findIndex((x) => !x) } };
    }
    return null;
  }
  private main(game: Game): Hero | undefined { return game.mine(this.side).sort((a, b) => game.power(b) - game.power(a))[0]; }
  /** One of the others who could be at the town within two days. */
  private threat(game: Game): Hero | undefined { const t = game.town(this.side)[0]; return t && game.mine((1 - this.side) as Side).find((h) => apart(h.at, t.at) < 14 && powerOf(h.army) > powerOf(t.guard)); }

  private walk(game: Game, h: Hero): Order | null {
    if (h.steps < 20) return null;
    const g = game.g, side = this.side, p = g.players[side], w = game.ways(h, false), full = game.stepsOf(h), main = h === this.main(game), t = game.town(side)[0], mine = game.power(h);
    const day = (to: number) => (w.far[to] <= h.steps ? w.far[to] / full : 1 + (w.far[to] - h.steps) / full);
    let best = -1, most = 0.02;
    const offer = (to: number, v: number, key = `${h.id}>${to}`) => { if (w.far[to] === Infinity || to === h.at || (this.shut.get(key) ?? 0) >= 3) return; const s = v / (0.35 + day(to)); if (s > most) { most = s; best = to; } };
    const sure = (win: number, left: number) => win === 1 && left > (main ? 0.62 : 0.75);
    const val = (n: Node): number => {
      switch (n.k) {
        case 'pile': return n.res === 'bytes' ? n.n / 500 : n.res === 'key' ? n.n * 1.3 : n.n * 0.6;
        case 'zip': return n.n / 450; case 'ext': return main ? 4 : 2;
        case 'mine': return n.side === side ? 0 : (n.res === 'bytes' ? 7 : n.res === 'key' ? 6 : 5) + (n.side >= 0 ? 1 : 0);
        case 'camp': return n.side === side ? (n.stock * UNITS[n.unit].cost > 700 && p.res.bytes > 1500 && main ? 2.4 : 0) : 3;
        case 'shrine': return h.keys.includes(n.key) ? 0 : KEYS[n.key].level * (main ? 1.2 : 0.2);
        case 'gym': return n.for.includes(h.id) ? 0 : main ? 3 : 0.6;
        case 'well': return n.for.includes(h.id) || h.mem > game.full(h) * 0.4 ? 0 : 0.8;
        case 'foe': return 0;
      }
    };
    const camp = game.nodeAt(h.at);
    if (camp?.k === 'camp' && camp.side === side && camp.stock && fits(h.army, camp.unit, false) >= 0) { const c = game.unitCost(camp.unit, false), n = Math.min(camp.stock, ...RES.filter((r) => c[r]).map((r) => Math.floor(p.res[r] / c[r]!))); if (n > 0) return { do: 'camp', hero: h.id, n }; }
    const seen = new Map<number, number>();
    const beat = (n: Node): number => { if (!seen.has(n.id)) { const sum = n.k === 'foe' ? n.n * worth(n.unit, n.up) : 0; const r = sum > mine * 1.1 ? { win: 0, left: 0 } : game.guess(h, { node: n.id }, 2); seen.set(n.id, sure(r.win, r.left) ? 1 : 0); } return seen.get(n.id)!; };
    for (const n of g.world.nodes) {
      const v = n.k === 'foe' ? (main ? (n.n * worth(n.unit, n.up)) / 260 : 0) + (n.k === 'foe' && main && this.gate(game, n) ? 3 : 0) : val(n);
      if (v <= 0 || w.far[n.at] === Infinity || v / (0.35 + day(n.at)) <= most) continue;
      const guard = game.barred(game.path(h, n.at, w));
      if (guard && !beat(guard)) continue;
      offer(n.at, v);
    }
    // The other side: its heroes and its town.
    const soft = [0.8, 1, 1.1][g.hard];
    for (const o of game.mine((1 - side) as Side)) {
      if (w.far[o.at] === Infinity || day(o.at) > 3 || game.barred(game.path(h, o.at, w))) continue;
      if (game.power(o) > mine * soft * 1.05) continue;
      const home = g.towns.find((x) => x.at === o.at), r = game.guess(h, { hero: o.id, town: home?.at });
      if (r.win === 1 && r.left > 0.35) offer(o.at, 9 + powerOf(o.army) / 300);
    }
    for (const x of g.towns) if (x.side !== side && !game.heroAt(x.at) && w.far[x.at] < Infinity && !game.barred(game.path(h, x.at, w))) {
      if (!main && count(x.guard)) continue;
      if (powerOf(x.guard) > mine) continue;
      const r = count(x.guard) ? game.guess(h, { town: x.at }) : { win: 1, left: 1 };
      if (r.win === 1 && r.left > 0.25) offer(x.at, 26);
    }
    if (t && h.at !== t.at) {
      const wait = t.stock.reduce((s, n, i) => s + n * worth(TOWNS[t.kind][i >> 1][i & 1]), 0) + powerOf(t.guard), rich = Math.min(1, p.res.bytes / 4000);
      if (main && !game.heroAt(t.at)) offer(t.at, (wait * rich) / 170, `${h.id}>home`);
      if (this.threat(game) && !game.heroAt(t.at) && main) offer(t.at, 7, `${h.id}>home`);
    }
    if (best < 0 && main && t && h.at !== t.at && !game.heroAt(t.at)) best = t.at;
    if (best < 0 || !this.once(`${h.id}>${best === t?.at ? 'home' : best}`, 3)) return null;
    // It has to be a tile that can be reached with what it knows; it knows the land.
    const seenAll = p.seen; for (const s of game.path(h, best, w)) seenAll[s] = 1;
    return { do: 'walk', hero: h.id, to: best };
  }
  /** Those on the bridges are worth it even though they guard nothing. */
  private gate(game: Game, n: Node): boolean { return game.g.world.ground[n.at] === 4 && game.g.day > 12; }
}
export { empty, type HeroId };
