// What every game has to keep to when it is played together, checked without a page: `bun test/online.mjs`, or with the folders of
// some games behind it. Reads games/<id>/src/online.ts; a game without one is named at the end. See README "多人联机".
//   live   the same begin on every device, goes on from what was saved exactly as before, stands whatever others send, plays on
//          for whoever is gone, and what the others see is what the one who leads has, also after somebody else leads
//   moves  a whole game to its end with every device doing the same, nobody moves for others, one that has come apart is told
//          how things stand, and it goes on when somebody has left
//   race   the same task for everybody, all hear how far the others are and agree on who was first
//   turns  a whole game to its end, nobody can move for others, and nobody is told what they may not know
//   many   64 people on one server, for games whose rules stand so many
//   server all of them with a server that plays nobody: it gives out the round, leads it and goes on when the first one has left
import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { Live, Moves, PATIENCE, Race, SERVER, Table, Turns } from '../shared/online/index.ts';
import { Keeper } from '../shared/online/keeper.ts';

const asked = process.argv.slice(2);
let failures = 0;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); return ok; };
const plain = (v) => JSON.parse(JSON.stringify(v));
let dice = 7;
const chance = () => { dice = (dice * 1103515245 + 12345) % 2 ** 31; return dice / 2 ** 31; };
const pick = (a) => a[Math.floor(chance() * a.length)];
const pause = (ms = 0) => new Promise((r) => setTimeout(r, ms));

/** Some people at one table, on one device. Everything goes as text, as between two of them, and what is fast gets lost now and then. */
export function people(n, lose = 0) {
  const all = Array.from({ length: n }, (_, id) => ({ id, name: `N${id}`, color: '#ffffff', away: false, sat: id })), ears = new Map();
  let there = [...all];
  const tables = all.map(({ id }) => new Table({
    me: id, people: () => there,
    say(d, to, fast) {
      const text = JSON.stringify(d);
      if (text.length > 60000) throw new Error(`too much for one message: ${text.length}`);
      for (const p of there) if (p.id !== id && (to === undefined || p.id === to) && !(fast && chance() < lose)) queueMicrotask(() => ears.get(p.id)?.heard(id, JSON.parse(text)));
    },
    listen: (ear) => ears.set(id, ear),
  }));
  return { tables, go(id) { there = there.filter((p) => p.id !== id); for (const p of there) ears.get(p.id).changed(); } };
}
/** The first difference between two states, or '' where they are the same, but for the last digits. */
export function apart(a, b, near = 0.002, at = '') {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= near ? '' : `${at}: ${a} ${b}`;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return a === b ? '' : `${at}: ${a} ${b}`;
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = apart(a[k], b[k], near, `${at}.${k}`); if (d) return d; }
  return '';
}
const strange = (v, at = '') => { if (typeof v === 'number') return Number.isFinite(v) ? '' : at; if (v && typeof v === 'object') for (const k of Object.keys(v)) { const d = strange(v[k], `${at}.${k}`); if (d) return d; } return ''; };
const RUBBISH = [null, undefined, 0, 'x', [], {}, { x: NaN, y: 1 }, { x: 1e9, y: -1e9 }, { x: '1', y: {} }, { do: 'x' }, { do: null }, { seat: 1 }, { card: -1, cards: [99] }, { __proto__: null }, [[[]]], true];

async function live(id, g, { sides = 0, press = () => null, picks = [null], opts = {}, steps = 900, pair = (a, b, inputs) => { g.step(a, plain(inputs)); g.step(b, plain(inputs)); } }) {
  const n = Math.min(3, g.seats[1]), begin = (seed = 5) => g.start(seed, Array.from({ length: n }, (_, i) => g.pick(picks[i % picks.length])), g.opts(opts)), hands = (seats) => Object.fromEntries(seats.map((s, i) => [s, g.check(press(chance, i))]));
  const a = begin(), b = begin();
  check(`${id}: begins the same everywhere`, JSON.stringify(g.save(a.sim)) === JSON.stringify(g.save(b.sim)) && JSON.stringify(a.seats) === JSON.stringify(b.seats));
  check(`${id}: everybody has a player of their own`, new Set(a.seats).size === n && a.seats.length === n, a.seats.join());
  if (sides) { const { seats, sim } = g.start(5, [0, 0, 0].map((_, i) => g.pick(picks[i % picks.length])), g.opts(opts), [1, 1, 0]); check(`${id}: people are on the side that they have picked`, (typeof sides === 'function' ? sides(seats, sim) : seats.map((s) => +(s >= sides))).join() === '1,1,0' && new Set(seats).size === 3, seats.join()); }
  const bad = hands(a.seats);
  check(`${id}: takes what its own keys give`, Object.values(bad).every((x) => x !== null), JSON.stringify(bad).slice(0, 200));

  // Goes on from what was saved. Kept after each step, so that it is in one piece when it differs.
  let inputs = hands(a.seats), wrong = '';
  for (let i = 0; i < steps && !g.over(a.sim); i++) { if (i % 9 === 0) inputs = hands(a.seats); g.step(a.sim, plain(inputs)); }
  const kept = plain(g.save(a.sim));
  g.load(b.sim, structuredClone(kept));
  const base = apart(plain(g.save(b.sim)), kept, 0);
  check(`${id}: loads what it saved`, !base, base);
  for (let i = 0; i < 400 && !wrong; i++) { if (i % 9 === 0) inputs = hands(a.seats); pair(a.sim, b.sim, plain(inputs), plain); const d = apart(plain(g.save(a.sim)), plain(g.save(b.sim)), 1e-9); if (d) wrong = `after ${i + 1} steps${d}`; }
  check(`${id}: goes on from there exactly as before`, !wrong, wrong);

  // Whatever others send.
  let odd = '';
  try { for (const r of RUBBISH) { const c = g.check(r); if (c !== null) g.step(a.sim, { [a.seats[0]]: c }); g.pick(r); g.opts(r); } for (let i = 0; i < 60; i++) g.step(a.sim, {}); odd = strange(g.save(a.sim)); } catch (e) { odd = String(e); }
  check(`${id}: stands whatever others send`, !odd, odd);

  // Together: one leads, and the others see it, with packets that get lost.
  if (g.seats[1] < 2) return;
  const { tables, go } = people(n, 0.05), deal = { round: 1, seed: 9, lead: 0, who: Array.from({ length: n }, (_, i) => ({ id: i, name: `N${i}`, color: '#fff', pick: g.pick(picks[i % picks.length]) })), opts: g.opts(opts) };
  const told = tables.map(() => 0), now = tables.map(() => null), all = tables.map((t, i) => new Live(t, deal, g, () => now[i], (e) => { told[i] += e.length; }));
  const run = async (from, steps) => { for (let i = 0; i < steps; i++) { if (i % 9 === 0) for (let j = from; j < n; j++) now[j] = g.check(press(chance, j)); for (let j = from; j < n; j++) all[j].step(); await pause(); for (let j = from; j < n; j++) all[j].see(1); } };
  await run(0, 200);
  const spot = (l) => plain(g.save(l.sim));
  /** Those who only look are a step or two behind, so everybody lets go of the keys and it is looked at again and again. */
  const text = (s) => JSON.stringify(s, (_, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)).length, near = (a, b) => { const [x, y] = [text(a), text(b)]; return Math.abs(x - y) < 60 + x * 0.1; };
  check(`${id}: the others see the same game`, near(spot(all[0]), spot(all[1])) && all[0].leads && !all[1].leads, `${text(spot(all[0]))} ${text(spot(all[1]))}`);
  check(`${id}: they hear what happens`, told[0] < 3 || told[1] > told[0] * 0.8, told.join());
  let was = spot(all[1]);
  go(0);
  await run(1, 60);
  const is = spot(all[1]);
  check(`${id}: somebody else leads when the first one is gone`, all[1].leads && JSON.stringify(was) !== JSON.stringify(is) && !strange(is), strange(is));
  if (n > 2) { await run(1, 30); check(`${id}: and the third one follows`, near(spot(all[1]), spot(all[2])) && !all[2].leads, `${text(spot(all[1]))} ${text(spot(all[2]))}`); }
  all.forEach((l) => l.end());
}

async function turns(id, g, { picks = [null], opts = {}, secrets = () => [], hands = 0 }) {
  Object.assign(PATIENCE, { bot: 0, next: 50 });
  const n = Math.min(2, g.seats[1]), { tables } = people(n), deal = { round: 1, seed: 11, lead: 0, who: Array.from({ length: n }, (_, i) => ({ id: i, name: `N${i}`, color: '#fff', pick: g.pick(picks[i % picks.length]) })), opts: g.opts(opts) };
  const { game, seats } = g.start(3, deal.who.map((w) => w.pick), deal.opts);
  check(`${id}: everybody has a place of their own`, new Set(seats).size === n && seats.length === n);
  const one = g.turn(game)[0], other = seats.find((s) => !g.turn(game).includes(s)), would = one === undefined ? null : g.bot(game, one), before = JSON.stringify(game);
  if (other !== undefined && one !== undefined) check(`${id}: nobody moves when it is somebody else's turn`, !g.act(game, other, would) && JSON.stringify(game) === before);
  let odd = '';
  try { for (const r of RUBBISH) { const c = g.check(r); if (c !== null) g.act(game, one ?? 0, c); g.pick(r); g.opts(r); } } catch (e) { odd = String(e); }
  check(`${id}: stands whatever others send`, !odd, odd);

  const all = tables.map((t) => new Turns(t, deal, g, () => {}, 11)), real = all[0].game;
  let leak = '', count = 0, last = [null, null], rounds = 0, quiet = 0, dealt = 0;
  // Some games have no end but that people have had enough: then `hands` says how many are played.
  const over = () => g.over(real) || (hands && dealt >= hands && !g.turn(real).length);
  for (let i = 0; i < 60000 && !over() && quiet < 400; i++) {
    let any = false;
    for (let j = 0; j < n; j++) for (let d; (d = all[j].take()); ) {
      any = true; count++; last[j] = d; if (!j && d.seat === -1) dealt++;
      const bad = secrets(real, seats[j], d.v, d);
      if (bad.length && !leak) leak = `${JSON.stringify(bad).slice(0, 120)} for place ${seats[j]} after ${JSON.stringify(d.a)}`;
    }
    const turn = g.turn(real);
    for (let j = 0; j < n; j++) if (turn.includes(all[0].seat.get(j))) { const a = g.bot(real, all[0].seat.get(j)); all[j].act(a); any = true; } else if (!turn.length) { if (any || i % 5 === 0) all[j].next(); rounds++; }
    quiet = any ? 0 : quiet + 1;
    await pause();
  }
  await pause(5);
  for (let j = 0; j < n; j++) for (let d; (d = all[j].take()); ) last[j] = d;
  check(`${id}: a whole game comes to its end`, over(), `${count} things done`);
  check(`${id}: nobody is told what they may not know`, !leak, leak);
  const v = apart(plain(last[1]?.v ?? null), plain(g.view(real, seats[1])));
  check(`${id}: the last thing everybody hears is how it ended`, !v, v);
  all.forEach((t) => t.end());
}

/** `early`: how many moves are made before one comes apart. A game that is over sooner than after 300 gives fewer. */
async function moves(id, g, { picks = [null], opts = {}, stir = () => {}, most = 40000, early = 300 }) {
  const n = 2, { tables, go } = people(n), deal = { round: 1, seed: 11, lead: 0, who: Array.from({ length: n }, (_, i) => ({ id: i, name: `N${i}`, color: '#fff', pick: g.pick(picks[i % picks.length]) })), opts: g.opts(opts) };
  const all = tables.map((t) => new Moves(t, deal, g)), [a, b] = all, state = (m) => JSON.stringify(g.save(m.game));
  check(`${id}: begins the same everywhere`, state(a) === state(b) && a.mine !== b.mine);
  await pause();
  const size = state(a).length;
  let odd = '';
  try { for (const r of RUBBISH) { const c = g.check(r); if (c !== null) g.move(g.start(3, deal.who.map((w) => w.pick), deal.opts).game, 0, c); g.pick(r); g.opts(r); } } catch (e) { odd = String(e); }
  check(`${id}: stands whatever others send`, !odd, odd);
  let count = 0, wrong = '', idle = 0, big = size, stirred = false, healed = false;
  const round = async () => {
    let any = false;
    for (const m of all) {
      while (m.take()) any = true;
      if (!m.free || g.over(m.game)) continue;
      const seat = g.mover(m.game), was = g.bot(m.game, seat);
      // It goes over the line as text, and what comes out there has to be the same.
      if (!wrong && apart(g.check(plain(was)), plain(was), 0)) wrong = `reads ${JSON.stringify(was)} as ${JSON.stringify(g.check(plain(was)))}`;
      m.act(was); any = true; count++;
    }
    await pause();
    idle = any ? 0 : idle + 1;
    if (count % 50 === 0) big = Math.max(big, state(a).length);
  };
  for (let i = 0; i < early; i++) await round();
  while (all.some((m) => m.take())) await pause();
  check(`${id}: both have the same game after ${count} moves`, state(a) === state(b));
  check(`${id}: nobody moves when it is somebody else's turn`, [a, b].filter((m) => m.free).length <= 1);
  // One comes apart from the other.
  stir(b.game); stirred = state(a) !== state(b);
  for (let i = 0; i < 400 && !healed; i++) { await round(); for (let k = 0; k < 4; k++) { for (const m of all) while (m.take()); await pause(); } healed = state(a) === state(b) && a.n === b.n; }
  check(`${id}: whoever has come apart is told how things stand`, stirred && healed);
  while (count < most && !g.over(a.game) && idle < 20) await round();
  for (let i = 0; i < 5; i++) await round();
  check(`${id}: a whole game comes to its end on both`, g.over(a.game) && state(a) === state(b), `${count} moves, ${big} letters`);
  check(`${id}: what others do is read as it was meant`, !wrong, wrong);
  check(`${id}: fits into one message`, big < 55000, `${big}`);
  all.forEach((m) => m.end());
  const { tables: two, go: leave } = people(n), [, last] = two.map((t) => new Moves(t, deal, g));
  await pause(); leave(0); await pause();
  let done = 0;
  for (let i = 0; i < 200; i++) { while (last.take()); if (last.free && last.act(g.bot(last.game, g.mover(last.game)))) done++; await pause(); }
  check(`${id}: whoever is left goes on alone`, done > 150 || (done > 0 && g.over(last.game)), `${done}`);
}

async function race(id, g, { opts = {}, task = (o) => o }) {
  let odd = '';
  try { for (const r of RUBBISH) { g.pick(r); const o = g.opts(r); if (JSON.stringify(g.opts(plain(o))) !== JSON.stringify(o)) odd = JSON.stringify(o); task(o); } } catch (e) { odd = String(e); }
  check(`${id}: stands whatever others send`, !odd, odd);
  const n = 3, { tables, go } = people(n), deal = { round: 1, seed: 11, lead: 0, who: Array.from({ length: n }, (_, i) => ({ id: i, name: `N${i}`, color: '#fff', pick: null })), opts: g.opts(opts) };
  check(`${id}: everybody has the same task`, JSON.stringify(task(g.opts(plain(deal.opts)))) === JSON.stringify(task(deal.opts)));
  const told = [0, 0, 0], all = tables.map((t, i) => new Race(t, deal, g, () => { told[i]++; }));
  all[1].tell(40); await pause(2);
  check(`${id}: all hear how far somebody is`, all[0].order[0].id === 1 && all[2].order[0].far === 40 && told[0] && told[2] && !told[1]);
  if (g.most) {
    all[0].tell(5, false, { more: 2, out: true }); all[2].tell(5, false, { more: 9 }); await pause(3);
    check(`${id}: nobody has won while somebody goes on`, all.every((r) => !r.first));
    all[2].tell(5, false, { more: 9, out: true }); all[1].tell(40, false, { out: true }); await pause(3);
  } else { all[2].tell(100, true); await pause(15); all[0].tell(100, true); await pause(); }
  check(`${id}: all agree on who was first`, all.every((r) => r.first?.id === (g.most ? 1 : 2) && r.order.map((x) => x.id).join() === (g.most ? '1,2,0' : '2,0,1')), all.map((r) => r.order.map((x) => x.id).join()).join(' '));
  all.forEach((r) => r.end());
  const more = tables.map((t) => new Race(t, deal, g, () => {}));
  go(1);
  check(`${id}: whoever left is marked`, more[0].order.find((r) => r.id === 1).gone);
  more.forEach((r) => r.end());
}

/** The same with a server, which has no player. It keeps its own time, so many games run side by side. */
async function served(id, g, { press = () => null, picks = [null], opts = {} }) {
  const n = Math.min(3, g.seats[1]), seats = Array.from({ length: n }, (_, i) => ({ id: i, name: `N${i}`, away: false })), on = { seats: [], said: [] }, ears = new Map();
  let there = [...seats];
  const later = (fn) => { setTimeout(fn, 1); }, plainly = (d) => { const t = JSON.stringify(d); return () => JSON.parse(t); };
  // As between devices: everything as text, a moment later.
  const room = {
    get seats() { return there; }, on: (what, fn) => { on[what].push(fn); return () => {}; },
    say(d, { to } = {}) { const copy = plainly(d); for (const s of there) if (to === undefined || [to].flat().includes(s.id)) later(() => { if (there.includes(s)) ears.get(s.id)?.heard(SERVER, copy().d); }); },
  };
  const keeper = new Keeper(room, { [id]: g }), said = (from, d) => { for (const f of on.said) f(from, d); };
  const tables = seats.map((me) => new Table({
    me: me.id, served: true, people: () => there.map((s) => ({ ...s, color: '#fff', sat: s.id + 1 })), listen: (ear) => ears.set(me.id, ear),
    say(d, to) { const copy = plainly(d); if (to === undefined || to === SERVER) later(() => { if (there.includes(me)) said(me.id, { t: 'table', g: id, d: copy() }); }); for (const s of there) if (s !== me && (to === undefined || to === s.id)) later(() => ears.get(s.id)?.heard(me.id, copy())); },
  }));
  const deals = [];
  tables.forEach((t, i) => t.hear('party', (from, m) => { if (from === SERVER && m.k === 'deal') deals[i] = m.deal; else if (m.k === 'broke') check(`${id}: the server stands`, false); }));
  const card = (i, ready, round) => tables[i].say('party', { k: 'card', ready, round, pick: null, versus: false, last: round });
  seats.forEach((s, i) => { said(i, { t: 'me', name: s.name, in: id, sat: i + 1 }); card(i, true, 0); });
  await pause(20);
  const ask = { round: 1, seed: 0, lead: 0, who: seats.map((s, i) => ({ id: i, name: s.name, team: i ? 1 : 0, color: '#fff', pick: g.pick(picks[i % picks.length]) })), opts: g.opts(opts) };
  tables[n - 1].say('party', { k: 'go', deal: ask }, SERVER);
  await pause(20);
  const early = deals.length;
  tables[0].say('party', { k: 'go', deal: ask }, SERVER); tables[0].say('party', { k: 'go', deal: ask }, SERVER);
  // The games beside this one may keep the machine busy.
  for (let i = 0; i < 200 && deals.filter(Boolean).length < n; i++) await pause(10);
  await pause(20);
  const mine = 'step' in g || 'turn' in g;
  if (!check(`${id}: a server begins once, when the first one says so`, !early && deals.length === n && new Set(deals.map((d) => `${d.round} ${d.seed} ${d.lead}`)).size === 1 && deals[0].round === 1 && deals[0].who.every((w) => w.team === (w.id ? 1 : 0)) && deals[0].lead === (mine ? SERVER : 0) && keeper.rounds === (mine ? 1 : 0), JSON.stringify(deals[0] ?? null).slice(0, 200))) return keeper.end();
  seats.forEach((_, i) => card(i, false, 1));
  const play = [...keeper.keeps.values()][0].rounds[0]?.play, leave = (i) => { there = there.filter((s) => s.id !== i); for (const f of on.seats) f(); for (const s of there) ears.get(s.id).changed(); };
  if ('step' in g) {
    const hz = g.hz ?? 60, now = [], all = tables.map((t, i) => new Live(t, deals[i], g, () => now[i] ?? null, () => {})), text = (l) => JSON.stringify(g.save(l.sim), (_, v) => (typeof v === 'number' ? Math.round(v) : v)).length;
    const run = async (from, ms) => { const until = performance.now() + ms, first = performance.now(); let k = 0; for (; performance.now() < until; await pause(2)) while (k < (performance.now() - first) * hz / 1000) { if (k++ % 9 === 0) for (let j = from; j < n; j++) now[j] = g.check(press(chance, j)); for (let j = from; j < n; j++) all[j].step(); } for (let j = from; j < n; j++) all[j].see(1); };
    await run(0, 1500);
    const near = (l) => { const [x, y] = [text(play), text(l)]; return Math.abs(x - y) < 80 + x * 0.12; };
    check(`${id}: the server leads, and all see its game`, play.leads && all.every((l) => !l.leads && l.lead === SERVER && !l.waiting && near(l)), `${text(play)} ${all.map((l) => `${text(l)}${l.waiting ? ' waits' : ''}`)}`);
    const was = plain(g.save(all[n - 1].sim)); leave(0); await run(1, 700);
    // A busy machine hears of it a little later.
    for (let i = 0; i < 8 && !all.slice(1).every((l) => !l.waiting && near(l)); i++) await run(1, 250);
    check(`${id}: it goes on when the first one has left`, keeper.rounds === 1 && all.slice(1).every((l) => l.lead === SERVER && !l.waiting && near(l)) && !!apart(was, plain(g.save(all[n - 1].sim))));
    all.forEach((l) => l.end());
  } else if ('turn' in g) {
    const all = tables.map((t, i) => new Turns(t, deals[i], g, () => {})), real = play.game, last = [];
    let count = 0;
    for (const end = performance.now() + 6000; performance.now() < end && count < 60 && !g.over(real); await pause(4)) {
      all.forEach((t, j) => { for (let d; (d = t.take()); ) { last[j] = d; count++; } });
      const turn = g.turn(real);
      all.forEach((t, j) => { const seat = play.seat.get(j); if (turn.includes(seat)) t.act(g.bot(real, seat)); else if (!turn.length) t.next(); });
    }
    await pause(30); all.forEach((t, j) => { for (let d; (d = t.take()); ) last[j] = d; });
    check(`${id}: the server holds the cards, and all play`, count > 15 && all.every((t) => !t.game) && last.length === n && all.every((_, j) => g.turn(real).length === 0 || !apart(last[j].v, plain(g.view(real, play.seat.get(j))))), `${count}`);
    leave(0); await pause(30);
    check(`${id}: it goes on when the first one has left`, keeper.rounds === 1 && !all[1].ended);
    all.forEach((t) => t.end());
  } else if ('mover' in g) {
    const all = tables.map((t, i) => new Moves(t, deals[i], g)), state = (m) => JSON.stringify(g.save(m.game));
    let count = 0;
    for (const end = performance.now() + 4000; performance.now() < end && count < 30; await pause(4)) for (const m of all) { while (m.take()); if (m.free && !g.over(m.game)) { m.act(g.bot(m.game, g.mover(m.game))); count++; } }
    await pause(30); for (const m of all) while (m.take());
    check(`${id}: all have the same game`, count >= 30 && all.every((m) => state(m) === state(all[0])), `${count}`);
    all.forEach((m) => m.end());
  } else {
    const all = tables.map((t, i) => new Race(t, deals[i], g, () => {}));
    all[1].tell(40); await pause(20);
    check(`${id}: all hear how far somebody is`, all[0].order[0].id === 1 && all[0].order[0].far === 40);
    all.forEach((r) => r.end());
  }
  for (const s of [...there]) leave(s.id);
  check(`${id}: the server rests when all have left`, keeper.rounds === 0);
  keeper.end();
}

const missing = [], games = [];
for (const id of readdirSync('games').sort()) {
  if (asked.length && !asked.includes(id)) continue;
  const file = `games/${id}/src/online.ts`;
  if (!existsSync(file)) { missing.push(id); continue; }
  const { online } = await import(resolve(file)), kit = existsSync(`games/${id}/online.test.mjs`) ? await import(resolve(`games/${id}/online.test.mjs`)) : {};
  check(`${id}: how many can play`, online.seats[0] >= 1 && online.seats[1] >= 2 && online.seats[1] <= (id === 'busyline' ? 64 : 8), online.seats.join(' to '));
  if ('step' in online) await live(id, online, kit); else if ('mover' in online) await moves(id, online, kit); else if ('turn' in online) await turns(id, online, kit); else await race(id, online, kit);
  games.push([id, online, kit]);
}
/** As many as a server lets in, and with the smallest teams picked, which have to grow. Twelve look at it, the others only move: 64 pages do not fit on one machine. */
async function crowd(id, g, { press = () => null, picks = [null], opts = {} }, n = 64, looking = 12) {
  const ears = new Map(), line = { bytes: 0 }, sent = { bytes: 0, texts: 0 }, people = Array.from({ length: n }, (_, i) => ({ id: i, name: `N${i}`, color: '#fff', away: false, sat: i + 1 }));
  const deal = { round: 1, seed: 5, lead: SERVER, who: people.map(({ id, name }) => ({ id, name, team: id % 2, color: '#fff', pick: g.pick(picks[id % picks.length]) })), opts: g.opts(opts) };
  const later = (fn) => setTimeout(fn, 1), all = [];
  const out = new Table({ me: SERVER, served: true, people: () => people, listen: (ear) => ears.set(SERVER, ear),
    say(d, to) { const t = JSON.stringify(d); sent.texts++; for (const i of to === undefined ? people.map((p) => p.id) : [to].flat()) { sent.bytes += t.length; if (i === 0) line.bytes += t.length; if (i < looking) later(() => ears.get(i)?.heard(SERVER, JSON.parse(t))); } } });
  const tables = people.slice(0, looking).map((me) => new Table({ me: me.id, served: true, people: () => people, listen: (ear) => ears.set(me.id, ear), say(d, to) { const t = JSON.stringify(d); if (to === undefined || to === SERVER) later(() => ears.get(SERVER)?.heard(me.id, JSON.parse(t))); } }));
  const host = new Live(out, deal, g, () => null, () => {}), now = [];
  tables.forEach((t, i) => all.push(new Live(t, deal, g, () => now[i] ?? null, () => {})));
  const first = performance.now(), hz = g.hz ?? 60; let k = 0, spent = 0;
  while (performance.now() < first + 4000) {
    for (; k < (performance.now() - first) * hz / 1000; k++) { if (k % 9 === 0) for (let i = 0; i < looking; i++) now[i] = g.check(press(chance, i)); const t = performance.now(); host.step(); spent += performance.now() - t; for (const l of all) l.step(); }
    await pause(1);
  }
  await pause(50); for (const l of all) l.see(1);
  const size = (l) => JSON.stringify(g.save(l.sim), (_, v) => (typeof v === 'number' ? Math.round(v) : v)).length, real = size(host), secs = (performance.now() - first) / 1000;
  check(`${id}: ${n} on one server all see its game`, all.every((l) => !l.waiting && Math.abs(size(l) - real) < 80 + real * 0.12), `${real} ${all.map((l) => `${size(l)}${l.waiting ? ' waits' : ''}`)}`);
  check(`${id}: and it is little for each of them`, line.bytes / secs < 60000, `${Math.round(line.bytes / secs / 1000)} KB a second, ${(spent / k).toFixed(1)} ms a step`);
  all.forEach((l) => l.end()); host.end();
}

const crowds = games.filter(([id]) => id === 'busyline');
while (games.length) await Promise.all(games.splice(0, 5).map((g) => served(...g)));
for (const [id, g, kit] of crowds) await crowd(id, g, { ...kit, opts: { ...kit.opts, size: 8 } });
if (missing.length) console.log(`not yet together: ${missing.join(' ')}`);
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
