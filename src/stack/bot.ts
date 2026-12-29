// A player for the tools and the tests: it thinks one turn ahead and picks cards by a simple taste.
// The game itself never uses it.
import { def, type CardId } from './cards';
import { letters } from './foes';
import { COOKIES, Game, type Act, type State } from './rules';

/** Only the fight is copied, for speed. The dice are others, so that nothing is known beforehand. */
function branch(g: Game, salt: number): Game {
  g.fight!.sync();
  const s: State = { ...g.s, tally: { ...g.s.tally }, cookies: [...g.s.cookies], fight: structuredClone(g.s.fight) };
  s.fight!.rng ^= salt;
  return new Game(s);
}
/** How good things look once the turn is ended now. */
function worth(g: Game): number {
  const { s, fight: f } = g;
  if (!f) return s.phase === 'lost' ? -1e6 : 1e4 + s.hp * 10;
  let come = 0, foes = 0;
  const block = f.s.block + (f.s.runs.resident ?? 0);
  for (const e of f.alive) {
    const t = f.threat(e);
    if (t) come += t.n * t.times;
    foes += e.hp + e.block * 0.7 + 9 + e.boost * 2 - Math.min(e.hole, 3) * 2.5 - Math.min(e.lag, 3) * (e.move.hit ? 0.5 : 2);
    if (e.kind === 'fillText') foes += letters(e);
    if (e.kind === 'allowBox') foes += 36;
  }
  const lost = Math.max(0, come - block);
  if (lost >= s.hp) return -5e4 - lost + s.hp;
  const low = s.hp < 25 ? 1.6 : 1.15;
  let runs = 0;
  for (const v of Object.values(f.s.runs)) runs += 5 + (v ?? 0) * 2.5;
  const c = f.s.clip;
  return -lost * low + s.hp * low - foes + runs * (f.alive.reduce((n, e) => n + e.hp, 0) > 30 ? 1.4 : 0.2) + f.s.rage * 1.1 + (c ? (def(c.id).kind === 'junk' ? 1 : def(c.id).cost >= 2 ? 3 : 1.5) : 0) + (f.s.later.power * 4 + f.s.later.draw * 2) + f.s.power * (g.has('saver') ? 2 : 0);
}
/** What to do now in a fight. */
export function fightMove(g: Game, breadth = 5): Act {
  const f = g.fight!;
  if (f.s.at >= 0) return { do: 'step' };
  let beam: { g: Game; first: Act | null; w: number }[] = [{ g, first: null, w: worth(g) }];
  let best: { first: Act | null; w: number } = { first: null, w: beam[0].w };
  for (let depth = 0; depth < 7 && beam.length; depth++) {
    const next: typeof beam = [];
    for (const b of beam) {
      const ff = b.g.fight;
      if (!ff) continue;
      const seen = new Set<string>();
      const acts: Act[] = [];
      const foes = ff.alive.map((e) => ff.s.foes.indexOf(e));
      for (let i = -1; i < ff.s.hand.length; i++) {
        const c = i < 0 ? ff.s.clip : ff.s.hand[i];
        if (!c || !ff.canPlay(c, i < 0)) continue;
        for (const t of def(c.id).aim ? foes : [0]) { const key = `${c.id}${c.up}${i < 0}${t}${c.free}`; if (!seen.has(key)) { seen.add(key); acts.push({ do: 'play', i, t }); } }
      }
      if (!ff.s.cut && depth < 5) ff.s.hand.forEach((c, i) => { const key = `cut${c.id}${c.up}`; if (!seen.has(key)) { seen.add(key); acts.push({ do: 'cut', i }); } });
      if (!depth && (b.g.s.hp < 28 || b.g.row > 8 || ff.s.foes[0].max > 55)) b.g.s.cookies.forEach((id, i) => { for (const t of COOKIES[id] ? foes : [0]) if (id !== 'oat' || b.g.s.hp + 14 <= b.g.s.max) acts.push({ do: 'eat', i, t }); });
      for (const a of acts) {
        const h = branch(b.g, 0x1234 + depth);
        if (!h.act(a)) continue;
        const w = worth(h) - (a.do === 'eat' ? 7 : 0);
        next.push({ g: h, first: b.first ?? a, w });
      }
    }
    next.sort((x, y) => y.w - x.w);
    beam = next.slice(0, breadth);
    if (beam[0] && beam[0].w > best.w + 0.01) best = beam[0];
  }
  return best.first ?? { do: 'end' };
}

/** How much it wants a card. Without one it takes any that is offered, for the counting. */
export type Taste = ((id: CardId, g: Game) => number) | null;
/** What to do now, in a fight or not. */
export function move(g: Game, dice: () => number, taste: Taste = null, breadth = 5): Act {
  const { s } = g;
  const any = <T>(a: readonly T[]) => a[Math.floor(dice() * a.length)];
  switch (s.phase) {
    case 'fight': return fightMove(g, breadth);
    case 'map': {
      const ways = g.ways();
      if (g.row >= s.map.length) return { do: 'go', to: ways[0] };
      const like = (j: number) => { const k = s.map[g.row][j].kind, hurt = s.hp / s.max; return ({ rest: hurt < 0.6 ? 5 : 2, elite: hurt > 0.7 ? 3 : -4, load: 4, shop: s.gold > 110 ? 3 : 0, event: 1.5, fight: hurt > 0.45 ? 2 : 0 })[k] + dice(); };
      return { do: 'go', to: [...ways].sort((a, b) => like(b) - like(a))[0] };
    }
    case 'loot': {
      const l = s.loot!;
      if (l.plugs.length) return { do: 'plug', i: Math.floor(dice() * l.plugs.length) };
      if (l.cookie && s.cookies.length < g.room) return { do: 'cookie' };
      if (l.cards.length) {
        if (!taste) return dice() < 0.85 ? { do: 'card', i: Math.floor(dice() * l.cards.length) } : { do: 'leave' };
        const w = l.cards.map((c) => taste(c.id, g)), top = w.indexOf(Math.max(...w));
        return w[top] > 0 ? { do: 'card', i: top } : { do: 'leave' };
      }
      return { do: 'leave' };
    }
    case 'rest': return s.hp < s.max * 0.62 || !g.choices('improve').length ? { do: 'nap' } : { do: 'improve' };
    case 'shop': {
      const w = s.shop!.wares, i = w.findIndex((x) => x.plug && !x.sold && x.price <= s.gold);
      if (i >= 0) return { do: 'buy', i };
      if (!s.shop!.removed && s.gold >= g.removal) return { do: 'remove' };
      const j = w.findIndex((x) => x.card && !x.sold && x.price <= s.gold && (!taste || taste(x.card.id, g) > 0));
      if (j >= 0) return { do: 'buy', i: j };
      const k = w.findIndex((x) => x.cookie && !x.sold && x.price <= s.gold && s.cookies.length < g.room);
      return k >= 0 ? { do: 'buy', i: k } : { do: 'leave' };
    }
    case 'pick': {
      const all = g.choices(), why = s.pick!.why;
      const poor = (c: { id: CardId; up: boolean }) => (def(c.id).kind === 'junk' ? 9 : c.id === 'tap' ? 5 : c.id === 'wall' ? 4 : c.id === 'shrug' ? 2 : 0) - +c.up;
      if (why === 'remove' || why === 'change') return { do: 'pick', n: [...all].sort((a, b) => poor(b) - poor(a))[0].n };
      return { do: 'pick', n: any(all.filter((c) => poor(c) < 3).length ? all.filter((c) => poor(c) < 3) : all).n };
    }
    case 'event': return s.event!.done >= 0 ? { do: 'leave' } : { do: 'choose', i: g.able(0) && dice() < 0.5 ? 0 : 1 };
  }
  return { do: 'leave' };
}
