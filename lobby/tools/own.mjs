// bun lobby/tools/own.mjs [shops] [days]: the computer runs an arcade of its own in several ways, and the counts tell whether one
// of them is plainly better than the others, and whether anybody gets stuck. Also part of `bun run auto lobby`.
import { CLERK, DAY, MATCH, GAME, GOODS, STAGES, USED, ZONES, close, mostOf, open, ready, roomOf, spent, step, taken, worth } from '../src/own/sim.ts';
import { tell } from '../../tools/auto/tell.mjs';

const [n = '12', long = '100', i = process.env.FROM ?? '0'] = process.argv.slice(2), DAYS = Number(long), from = Number(i) || 0;
/** Some games of every kind: what they are called does not matter here. */
const KINDS = Object.fromEntries(ZONES.flatMap((z) => Array.from({ length: 8 }, (_, i) => [`${z}${i}`, z])));
const count = (l, of) => l.more.filter((m) => m[0] === of).length + l.decor.filter((m) => m[0] === of).length;
/** What each of them wants next, out of what there may be. `room` is about how much still fits in. */
/** How much of what looks nice, and how many sofas, somebody wants who cares for it. */
const FULL = [9, 22, 30, 40, 55], SOFAS = [1, 1, 3, 5, 8];
const WAYS = {
  // Nothing but games, and then it saves for the larger shop.
  games: { next: (s) => (s.games < s.most ? 'game' : null) },
  // Makes it nice first, and has a game only when it looks good.
  decor: { next: (s) => (s.games < 1 ? 'game' : s.decor < FULL[s.stage] * Math.min(1, s.games / (s.most / 2) + 0.3) ? 'decor' : s.stage > 1 && !s.spring ? 'spring' : s.games < s.most ? 'game' : s.seats < SOFAS[s.stage] ? 'sofa' : null) },
  // Sells something as soon as it can.
  shops: { next: (s) => (s.games < 1 ? 'game' : !s.snack ? 'snack' : s.stage && s.bar < s.can('bar') && s.games > 1 ? 'bar' : s.stage > 1 && s.gift < s.can('gifts') && s.games > 6 ? 'gifts' : s.games < s.most ? 'game' : s.stage && s.snack < 2 ? 'snack' : s.seats < SOFAS[s.stage] ? 'sofa' : null), clerk: false },
  // A bit of everything.
  even: { next: (s) => (s.games < 1 ? 'game' : s.decor < Math.min(FULL[s.stage], s.games * 3) ? 'decor' : s.games < 2 ? 'game' : !s.snack ? 'snack' : s.seats < SOFAS[s.stage] && s.games > s.most / 3 ? 'sofa' : s.stage && !s.bar ? 'bar' : s.stage > 1 && !s.spring ? 'spring' : s.stage > 1 && !s.gift && s.games > 6 ? 'gifts' : s.games < s.most ? 'game' : null), clerk: true, match: true },
};
const NICE = ['flowers', 'lamp', 'palm', 'tree', 'fern', 'stand', 'hedge', 'rug', 'ball', 'tank', 'statue'];
function run(way, seed) {
  const s = { stage: 0, fund: 200, fame: 20, l: { more: [], decor: [] }, clerk: false, at: {}, low: 0, sum: [] }; let g = seed;
  const view = () => { const games = s.l.more.filter((m) => KINDS[m[0]]).length; return { stage: s.stage, games, most: STAGES[s.stage].games, decor: s.l.decor.length, seats: count(s.l, 'sofa'), snack: count(s.l, 'snack'), bar: count(s.l, 'bar'), gift: count(s.l, 'gifts'), spring: count(s.l, 'spring'), can: (of) => mostOf(of, s.stage) }; };
  for (let day = 1; day <= DAYS; day++) {
    for (let i = 0; i < 40; i++) {
      if (ready(s.stage, s.fund, s.fame)) { s.fund -= STAGES[s.stage + 1].cost; s.stage++; s.at[s.stage] = day; continue; }
      const want = WAYS[way].next(view()); if (!want) break;
      const zone = ZONES.find((z) => !s.l.more.some((m) => KINDS[m[0]] === z)) ?? ZONES[g % 5], of = want === 'game' ? `${i || s.l.more.length ? zone : ZONES[g % 5]}${g++ % 8}` : want === 'decor' ? NICE[s.l.decor.length % NICE.length] : want;
      const price = KINDS[of] ? GAME[KINDS[of]].price : GOODS[of].price, keep = s.l.more.length ? STAGES[s.stage].rent : 0;
      if (s.fund - price < keep) break;
      s.fund -= price; if (want === 'decor') s.l.decor.push([of, 0, 0, 0, 1]); else s.l.more.push([of, 0, 0, 0]);
    }
    if (WAYS[way].clerk && s.stage >= CLERK.from && view().games > 3) s.clerk = true;
    const r = roomOf(s.stage, s.l, s.clerk, KINDS), d = open(day, seed * 1000 + day);
    if (WAYS[way].match && s.stage >= MATCH.from && day % MATCH.every === 0) { d.match = s.l.more.find((m) => KINDS[m[0]])[0]; d.bill.match = MATCH.cost; }
    while (d.t < DAY) step(d, r, s.fame, d.t / 60);
    s.fame = close(d, s.fame); s.fund += taken(d.bill) - spent(d.bill); s.sum.push(d.bill);
    if (s.fund < 0) { s.low++; s.fund = 0; }
    if (view().games >= STAGES[1].games && !s.at.full) s.at.full = day;
  }
  return { at: s.at, fame: s.fame, low: s.low, rich: s.fund + worth(s.l, KINDS) * USED, bills: s.sum };
}
const out = {};
for (const way of Object.keys(WAYS)) {
  const o = (out[way] = { n: 0, moved: 0, second: 0, full: 0, filled: 0, fame: 0, low: 0, rich: 0, on: [0, 0, 0, 0, 0], days: [0, 0, 0, 0, 0], first: 0, late: 0, guests: 0, why: {} });
  for (let i = 0; i < Number(n); i++) {
    const r = run(way, Number(from) + i + 1); o.n++; o.fame += r.fame; o.low += r.low; o.rich += r.rich;
    if (r.at[1]) { o.moved++; o.second += r.at[1]; } for (let k = 1; k < 5; k++) if (r.at[k]) { o.on[k]++; o.days[k] += r.at[k]; } if (r.at.full) { o.filled++; o.full += r.at.full; }
    o.first += r.bills.slice(0, 5).reduce((a, b) => a + taken(b) - spent(b), 0) / 5; o.late += r.bills.slice(-10).reduce((a, b) => a + taken(b) - spent(b), 0) / 10; o.guests += r.bills.at(-1).guests; o.mood = (o.mood ?? 0) + r.bills.slice(-10).reduce((a, b) => a + b.mood, 0) / 10; o.mood1 = (o.mood1 ?? 0) + r.bills[3].mood;
    for (const b of r.bills) for (const [k, v] of Object.entries(b.why)) o.why[k] = (o.why[k] ?? 0) + v;
  }
}
tell(out);
if (!process.env.TELL) for (const [k, o] of Object.entries(out)) console.log(k.padEnd(6), `moved ${o.on.slice(1).map((k, i) => `${k}/${o.n} on day ${(o.days[i + 1] / k).toFixed(0)}`).join(', ')}; six games on day ${(o.full / o.filled).toFixed(1)}; a day brings ${Math.round(o.first / o.n)} at first and ${Math.round(o.late / o.n)} at last with ${Math.round(o.guests / o.n)} guests; fame ${Math.round(o.fame / o.n)}, mood ${Math.round(o.mood1 / o.n)} then ${Math.round(o.mood / o.n)}, worth ${Math.round(o.rich / o.n)}, days without money ${o.low}; why: ${Object.entries(o.why).map(([w, v]) => `${w} ${Math.round(v / o.n / DAYS)}`).join(' ')}`);
