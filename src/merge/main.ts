// The page: the map under the hands, the panel beside it, and the ten days. The rules are in sim.ts.
import { Loop, Menu, Pad, ahead, keep, kept } from '../engine';
import FACES from 'virtual:marchers';
import FONT from 'virtual:font';
import { image } from '../content/image';
import { think } from './bots';
import { CITIES, COLORS, DAYS, FORMS, FORM_IDS, JOBS, JOB_IDS, LAND, LORDS, NOBODY, PEOPLE, PRICES, SKILLS, TICKS, type Form, type Job, type Stat } from './data';
import { View, sign, type Pictures } from './draw';
import { LORD, Sim, friends, isLord, levelOf, type Army, type Chain, type Event, type Given, type Order, type State } from './sim';
import { sound } from './sound';
import { TONGUES, WORDS, type Lang } from './words';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
type Tab = 'city' | 'march' | 'people' | 'lords';
const TABS: Tab[] = ['city', 'march', 'people', 'lords'];
const STATS: Stat[] = ['lead', 'might', 'wit', 'craft'];
/** Seconds for a day at the slowest speed. */
const DAY = 1.6;
const SPEEDS = [1, 2, 4];

const last = kept('merge');
const page = document.documentElement;
const LANGS = Object.keys(WORDS) as Lang[];
const known = (l: unknown) => LANGS.find((x) => x === String(l).slice(0, 2));
// On the website every language has a page of its own, and <html data-hall> says where the list of games is.
let lang: Lang = page.dataset.hall ? known(page.lang) ?? 'en' : known(last.lang) ?? known(navigator.language) ?? 'en';
let T = WORDS[lang];
const whole = (v: unknown, below: number, or: number) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) < below ? (v as number) : or);
let level = whole(last.level, 3, 0), lord = whole(last.lord, 3, 0), speed = whole(last.speed, 3, 0);
sound.muted = last.muted === true;

let sim: Sim | null = null;
let city = 0, army = 0, tab: Tab = 'city';
/** The job for which another officer is being picked. */
let swap: Job | null = null;
/** The march being planned. */
let march = { who: [] as number[], form: 'arrow' as Form, troops: 0, to: -1 };
/** What the last ten days brought, kept for the panel. */
let news: Event[] = [];
let shown = 0, day = 0, moved = 0;
let chain: Chain | null = null, chainFor = 0;
let before = new Map<number, [number, number]>();

const faces = FACES;
const pictures: Pictures = {};
const map = $<HTMLCanvasElement>('map');
const view = new View(map, pictures);
const me = () => sim!.s.me;
const planning = () => !!sim && sim.s.phase === 'plan' && !$('game').hidden;
const running = () => !!sim && sim.s.phase === 'run' && !$('game').hidden;
const covered = () => ['paused', 'rules', 'done', 'title'].map($).find((p) => !p.hidden) ?? null;

/** What is kept for the next visit: a game only while orders are being given. */
let slot: State | null = null;
try { const g = last.game as State | undefined; if (g?.v === 1 && g.phase === 'plan' && g.cities.length === CITIES.length && g.people.length === PEOPLE.length) slot = g; } catch { /* Then there is none. */ }
function save(): void { if (sim?.s.phase === 'plan') slot = sim.save(); else if (sim?.s.phase === 'over') slot = null; keep('merge', { lang, level, lord, speed, muted: sound.muted, game: slot }); }

// ---- words -----------------------------------------------------------------------------------------------
const count = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '\u202f');
const more = (n: number) => (n < 0 ? '−' : '+') + count(Math.abs(n));
const name = (i: number) => T.hero(PEOPLE[i].hero);
const lordName = (side: number) => (side < 0 ? T.nobody : T.hero(LORDS[side]));
const color = (side: number) => (side < 0 ? NOBODY : COLORS[side]);
const place = (i: number) => T.cities[CITIES[i].id];
function when(turn: number, d = 1): string { return T.date(1 + Math.floor(turn / 36), 1 + (Math.floor(turn / 3) % 12), (turn % 3) * 10 + d); }
function tell(e: Event): string {
  const n = e.n === undefined ? '' : e.kind === 'work' ? more(e.n) : count(e.n);
  const put: Record<string, string> = { a: e.a === undefined ? '' : lordName(e.a), b: e.b === undefined ? '' : lordName(e.b), who: e.who === undefined ? '' : name(e.who), whom: e.whom === undefined ? '' : name(e.whom), city: e.city === undefined ? '' : place(e.city), job: e.job ? T.job[e.job] : '', plot: e.plot ? T.plot[e.plot] : '', ok: e.ok ? T.worked : T.failed, n };
  return T.ev[e.kind].replace(/\{(\w+)\}/g, (_, k: string) => put[k]);
}
/** What the player has to hear of: their own, and what changes the map. */
const matters = (e: Event) => e.a === me() || e.b === me() || (e.city !== undefined && e.kind === 'left' && sim!.s.cities[e.city].side === me()) || ['fell', 'gone', 'truce'].includes(e.kind);

// ---- parts of the panel --------------------------------------------------------------------------------------
type Kid = Node | string | null | false | undefined;
function el(tag: string, cls = '', ...kids: Kid[]): HTMLElement { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter((k): k is Node | string => k !== null && k !== false && k !== undefined)); return e; }
/** `key` keeps the focus where it was when the panel is made anew. */
function button(key: string, cls: string, go: () => void, off: boolean, ...kids: Kid[]): HTMLButtonElement { const b = el('button', cls, ...kids) as HTMLButtonElement; b.dataset.k = key; b.disabled = off; b.onclick = go; return b; }
function face(i: number, cls = 'face'): HTMLElement { const p = new Image(); p.src = faces[PEOPLE[i].hero][0]; p.alt = ''; p.draggable = false; return el('span', cls, p); }
const dot = (side: number) => { const d = el('i', 'dot'); d.style.background = color(side); return d; };
const pair = (k: string, v: string) => el('div', 'pair', el('span', '', k), el('b', '', v));
const head = (t: string, note = '') => el('h3', '', t, note && el('small', '', note));
const pressed = (b: HTMLElement, on: boolean) => { b.setAttribute('aria-pressed', String(on)); return b; };
function order(o: Order): void { if (sim!.give(me(), o)) { sound.play('order'); save(); } else sound.play('no'); draw(); }
function undo(fits: (o: Given) => boolean): void { if (sim!.cancel(me(), fits)) { sound.play('undo'); save(); } draw(); }
/** Why nothing can be ordered just now, or ''. */
const cannot = (cost: number) => (sim!.left(me()) <= 0 ? T.noOrders : sim!.s.sides[me()].bytes < cost ? T.noBytes : '');

function drawCity(): Kid[] {
  const g = sim!, { s } = g, c = s.cities[city], mine = c.side === me(), out: Kid[] = [];
  out.push(el('div', 'name', el('h2', '', place(city)), el('span', 'tag', dot(c.side), lordName(c.side))));
  out.push(el('div', 'pairs', pair(T.stat.troops, count(c.troops)), pair(T.stat.spirit, count(c.spirit)), pair(T.stat.shop, count(c.shop)), pair(T.stat.plant, count(c.plant)), pair(T.stat.wall, count(c.wall)), pair(T.stat.stars, count(c.stars))));
  if (!mine) {
    const inside = g.inside(city).who, from = g.cities(me()).filter((k) => g.goals(me(), k).includes(city));
    if (inside.length) out.push(el('div', 'row', ...inside.map((i) => el('span', 'chip', face(i), name(i)))));
    if (g.peace(me(), c.side)) return [...out, el('p', 'note', T.atPeace)];
    const goal = city;
    out.push(head(T.attack), from.length ? el('div', 'row', ...from.map((k) => button(`from${k}`, 'soft', () => { city = k; tab = 'march'; fresh(k, goal); look(); draw(); }, false, place(k), el('small', '', count(g.spare(k)))))) : el('p', 'note', T.nowhere));
    return out;
  }
  out.push(head(T.tasks));
  for (const job of JOB_IDS) {
    const given = s.orders.find((o) => o.side === me() && o.do === 'work' && o.city === city && o.job === job) as (Given & { who: number }) | undefined;
    const staff = g.free(me(), JOBS[job].stat, city), who = given ? given.who : staff[0];
    const value = (i: number) => (job === 'search' ? T.chance(g.brings(job, i, city)) : more(g.brings(job, i, city)));
    if (who === undefined) { out.push(el('div', 'job off', el('span', 'face'), el('span', '', el('b', '', T.job[job]), el('small', '', T.noOne)))); continue; }
    const o: Order = { do: 'work', city, who, job }, full = !given && g.brings(job, who, city) <= 0, cost = given ? given.cost : g.price(o), no = given ? '' : full ? T.full : cannot(cost);
    const row = button(`job-${job}`, `job${given ? ' on' : ''}${no ? ' off' : ''}`, () => { swap = null; if (given) undo((x) => x === given); else if (no) { sound.play('no'); draw(); } else order(o); }, false,
      face(who), el('span', '', el('b', '', T.job[job]), el('small', '', no || `${name(who)} ${T.stats[JOBS[job].stat]} ${PEOPLE[who][JOBS[job].stat]}`)), el('span', 'gain', el('b', '', full ? '' : value(who)), el('small', '', cost && !full ? `${count(cost)} ${T.bytes}` : '')));
    pressed(row, !!given);
    const line = el('div', 'line', row);
    if (!given && !no && staff.length > 1) line.append(button(`swap-${job}`, `swap${swap === job ? ' on' : ''}`, () => { swap = swap === job ? null : job; sound.play('tap'); draw(); }, false, T.swap));
    out.push(line);
    if (swap === job && !given) out.push(el('div', 'row pick', ...staff.map((i) => button(`with${i}`, 'who', () => { swap = null; order({ do: 'work', city, who: i, job }); }, false, face(i), el('b', '', name(i)), el('small', '', value(i))))));
  }
  return [...out, ...given()];
}
/** Orders that are not a row of the panel already. */
function given(): Kid[] {
  const list = sim!.s.orders.filter((o) => o.side === me() && o.do !== 'work'), out: Kid[] = [];
  if (list.length) out.push(head(T.given), ...list.map((o, n) => {
    const who = o.do === 'turn' ? sim!.s.armies.find((a) => a.id === o.army)!.who[0] : Array.isArray(o.who) ? sim!.ranked(o.who)[0] : o.who;
    const target = (id: number) => name(sim!.s.armies.find((a) => a.id === id)!.who[0]);
    const text = o.do === 'march' ? `${T.goTo(place(o.to))}` : o.do === 'turn' ? T.goTo(place(o.to)) : o.do === 'plot' ? T.plot[o.kind] : o.do === 'gift' ? T.gift : o.do === 'truce' ? T.askTruce : o.do === 'lure' ? T.lure : T.talk;
    const about = o.do === 'march' ? count(o.troops) : o.do === 'plot' ? target(o.army) : o.do === 'gift' || o.do === 'truce' ? lordName(o.to) : o.do === 'lure' || o.do === 'talk' ? name(o.whom) : '';
    return el('div', 'line', el('div', 'job on', face(who), el('span', '', el('b', '', text), el('small', '', [name(who), about].filter(Boolean).join(' · ')))), button(`undo${n}`, 'swap', () => undo((x) => x === o), false, T.undo));
  }));
  const old = news.filter(matters);
  if (old.length) out.push(head(T.last), el('ul', 'log', ...old.slice(-14).map(item)));
  return out;
}
const item = (e: Event) => el('li', '', el('i', 'when', String(e.day)), e.a !== undefined && dot(e.a), el('span', '', tell(e)));

/** A march that makes sense to begin with: the leaders who are free, most of the soldiers, and the best formation for them. */
function fresh(from: number, to = -1): void {
  const g = sim!, goals = g.goals(me(), from);
  const free = g.free(me(), 'lead', from), who = free.slice(0, Math.max(1, Math.min(3, free.length - 1))).filter((i) => free.includes(i));
  march = { who, form: 'arrow', troops: 0, to: goals.includes(to) ? to : -1 };
  march.troops = most(from, 0.7);
  if (march.to < 0) march.to = goals.filter((c) => g.s.cities[c].side !== me()).sort((a, b) => g.odds(who, 'arrow', march.troops, 60, b) - g.odds(who, 'arrow', march.troops, 60, a))[0] ?? goals[0] ?? -1;
  if (march.to >= 0 && g.s.cities[march.to].side !== me()) march.form = [...FORM_IDS].sort((a, b) => worth(b) - worth(a))[0];
}
const worth = (f: Form) => sim!.odds(march.who, f, march.troops, 68, march.to) * (0.85 + 0.06 * march.who.filter((i) => FORMS[f].skills.some((k) => PEOPLE[i].skills[SKILLS.indexOf(k)])).length);
/** As many soldiers as the officers, the city and the power allow. */
function most(from: number, part = 1): number { const g = sim!; return Math.max(0, Math.floor(Math.min(g.spare(from) * part, g.holds(march.who), g.s.sides[me()].power / 0.12) / 100) * 100); }
function drawMarch(): Kid[] {
  const g = sim!, { s } = g, out: Kid[] = [];
  if (s.cities[city].side !== me()) return drawCity();
  const goals = g.goals(me(), city), free = g.free(me(), 'lead', city);
  march.who = march.who.filter((i) => free.includes(i));
  if (!goals.includes(march.to)) march.to = -1;
  march.troops = Math.min(march.troops, most(city));
  out.push(el('div', 'name', el('h2', '', place(city)), el('span', 'tag', `${T.stat.troops} ${count(g.spare(city))}`)));
  if (!free.length) return [...out, el('p', 'note', T.noOne), ...given()];
  out.push(head(T.where), el('div', 'row', ...goals.map((c) => pressed(button(`to${c}`, 'soft', () => { march.to = c; sound.play('tap'); draw(); }, false, dot(s.cities[c].side), place(c), el('small', '', count(s.cities[c].troops))), march.to === c))));
  out.push(head(T.whoGoes), el('div', 'row', ...free.map((i) => pressed(button(`who${i}`, 'who', () => { const at = march.who.indexOf(i); if (at >= 0) march.who.splice(at, 1); else if (march.who.length < 5) march.who.push(i); else return void sound.play('no'); march.troops = most(city, 0.7); sound.play('tap'); draw(); }, false, face(i), el('b', '', name(i)), el('small', '', `${T.stats.lead} ${PEOPLE[i].lead}`), el('small', '', SKILLS.filter((_, k) => PEOPLE[i].skills[k]).map((k) => T.skill[k]).join(' '))), march.who.includes(i)))));
  const theirs = march.to >= 0 && s.cities[march.to].side !== me();
  out.push(head(T.formation), el('div', 'forms', ...FORM_IDS.map((f) => { const c = document.createElement('canvas'); sign(c, f, COLORS[me()]); return pressed(button(`form-${f}`, 'form', () => { march.form = f; sound.play('tap'); draw(); }, false, c, el('b', '', T.form[f]), el('small', '', FORMS[f].skills.map((k) => T.skill[k]).join(' · '))), march.form === f); })), el('p', 'note', T.formNote[march.form]));
  const top = most(city), change = (n: number) => () => { march.troops = Math.max(0, Math.min(top, march.troops + n)); sound.play('tap'); draw(); };
  out.push(head(T.soldiers), el('div', 'many', button('less', 'soft', change(-1000), march.troops <= 500, '−'), el('b', '', count(march.troops)), button('more', 'soft', change(1000), march.troops >= top, '+'), button('most', 'soft', change(1e6), march.troops >= top, T.max)));
  const no = g.left(me()) <= 0 ? T.noOrders : !march.who.length || march.to < 0 ? ' ' : march.troops < 500 ? (s.sides[me()].power < 60 ? T.noPower : T.noTroops) : '';
  if (march.to >= 0) {
    const o = g.odds(march.who, march.form, march.troops, s.cities[city].spirit + 8, march.to), sure = o < 1.7 ? 0 : o < 3 ? 1 : o < 6 ? 2 : 3;
    out.push(el('div', 'sum', el('b', '', T.goTo(place(march.to))), el('span', '', `${T.days(g.days(me(), city, march.to, march.form))} · ${T.eats(count(march.troops * 0.12))}`), theirs ? el('span', '', `${T.asNow}: `, el('em', `sure${sure}`, T.odds[sure])) : el('span', '', T.move)));
  }
  if (no.trim()) out.push(el('p', 'note', no));
  out.push(button('send', 'go', () => { order({ do: 'march', city, who: [...march.who], form: march.form, troops: march.troops, to: march.to }); fresh(city); draw(); }, !!no, T.send));
  return [...out, ...given()];
}
function drawPeople(): Kid[] {
  const g = sim!, { s } = g, out: Kid[] = [];
  const stats = (i: number) => el('span', 'stats', ...STATS.map((k) => el('span', '', T.stats[k], ' ', el('b', '', String(PEOPLE[i][k])))), el('small', '', SKILLS.filter((_, k) => s.people[i].skills[k] >= 100).map((k) => `${T.skill[k]} ${levelOf(s.people[i].skills[SKILLS.indexOf(k)])}`).join('  ')));
  const jail = s.people.flatMap((o, i) => (o.jail === me() ? [i] : []));
  if (jail.length) out.push(head(T.jail), ...jail.map((i) => {
    const who = g.free(me(), 'craft')[0], o: Order = { do: 'talk', who: who ?? 0, whom: i }, on = s.orders.some((x) => x.do === 'talk' && x.whom === i), no = who === undefined ? T.noOne : cannot(0);
    return el('div', 'card', face(i), el('b', '', name(i)), stats(i), on ? el('p', 'note', T.given) : el('div', 'row', button(`talk${i}`, 'soft', () => order(o), !!no, T.talk, el('small', '', no || `${name(who)} ${T.chance(g.chance(o))}`)), button(`free${i}`, 'soft', () => { g.release(me(), i); sound.play('tap'); save(); draw(); }, false, T.release)));
  }));
  out.push(head(`${T.tabs.people} ${g.at(me()).length}`));
  for (const i of g.at(me()).sort((a, b) => +isLord(b) - +isLord(a) || s.people[a].loyal - s.people[b].loyal)) {
    const o = s.people[i], pals = PEOPLE.flatMap((_, k) => (friends(i, k) && s.people[k].side === me() ? [k] : []));
    const where = o.city >= 0 ? place(o.city) : T.army(name(s.armies.find((a) => a.who.includes(i))?.who[0] ?? i));
    out.push(el('div', 'card', face(i), el('b', '', name(i), el('small', '', where), pals.length ? el('small', '', `♥ ${pals.map(name).join(' ')}`) : null), stats(i),
      isLord(i) ? null : el('div', 'loyal', el('span', o.loyal < 60 ? 'low' : '', `${T.loyal} ${o.loyal}`), button(`gift${i}`, 'soft', () => { sound.play(g.reward(me(), i) ? 'order' : 'no'); save(); draw(); }, o.loyal >= 100 || s.sides[me()].bytes < PRICES.reward, T.reward, el('small', '', String(PRICES.reward))))));
  }
  return [...out, ...given()];
}
function drawLords(): Kid[] {
  const g = sim!, { s } = g, out: Kid[] = [];
  for (const side of LORDS.keys()) {
    if (side === me()) continue;
    const x = s.sides[side], who = g.free(me(), 'craft')[0], peace = g.peace(me(), side), n = g.cities(side).length;
    const act = (kind: 'gift' | 'truce', text: string, cost: number, note: string) => { const on = s.orders.find((o) => o.side === me() && o.do === kind && 'to' in o && o.to === side), no = who === undefined ? T.noOne : cannot(cost); return pressed(button(`${kind}${side}`, 'soft', () => (on ? undo((o) => o === on) : order({ do: kind, who: who!, to: side })), !on && !!no, text, el('small', '', on ? T.given : no || note)), !!on); };
    out.push(el('div', 'card', face(LORD[side]), el('b', '', lordName(side), el('small', '', x.out ? T.out : `${T.known(n)} · ${T.stat.troops} ${count(g.total(side))}`)),
      !x.out && el('div', 'warm', el('span', '', `${T.warm} ${s.warm[side][me()]}`), el('b', peace ? 'calm' : 'war', peace ? T.truce(s.truce[me()][side] - s.turn) : T.war)),
      !x.out && el('div', 'row', act('gift', T.gift, PRICES.gift, `${name(who ?? LORD[me()])} · ${PRICES.gift}`), !peace && act('truce', T.askTruce, 0, who === undefined ? '' : `${name(who)} ${T.chance(g.chance({ do: 'truce', who, to: side }))}`))));
  }
  const who = g.free(me(), 'craft')[0];
  const weak = who === undefined ? [] : s.people.flatMap((o, i) => (o.side >= 0 && o.side !== me() && o.jail < 0 && o.city >= 0 && !isLord(i) && g.chance({ do: 'lure', who, whom: i }) >= 12 ? [i] : [])).sort((a, b) => s.people[a].loyal - s.people[b].loyal).slice(0, 5);
  out.push(head(T.lure, T.lureNote));
  if (!weak.length) out.push(el('p', 'note', who === undefined ? T.noOne : T.none));
  for (const i of weak) { const o: Order = { do: 'lure', who: who!, whom: i }, on = s.orders.some((x) => x.side === me() && x.do === 'lure' && x.whom === i), no = cannot(PRICES.lure); out.push(el('div', 'card', face(i), el('b', '', name(i), el('small', '', `${lordName(s.people[i].side)} · ${T.loyal} ${s.people[i].loyal}`)), on ? el('p', 'note', T.given) : el('div', 'row', button(`lure${i}`, 'soft', () => order(o), !!no, T.lure, el('small', '', no || `${name(who!)} ${T.chance(g.chance(o))} · ${PRICES.lure}`))))); }
  return [...out, ...given()];
}
function drawArmy(a: Army): Kid[] {
  const g = sim!, { s } = g, mine = a.side === me(), out: Kid[] = [];
  out.push(el('div', 'name', el('h2', '', T.army(name(a.who[0]))), button('close-army', 'soft', () => { army = 0; sound.play('tap'); draw(); }, false, T.close)));
  out.push(el('div', 'row', ...a.who.map((i) => el('span', 'chip', face(i), name(i)))));
  out.push(el('div', 'pairs', pair(T.stat.troops, count(a.troops)), pair(T.stat.spirit, count(a.spirit)), pair(T.formation, T.form[a.form]), pair(lordName(a.side), a.home ? T.home : T.goTo(place(a.to)))), el('p', 'note', a.frozen ? T.froze : T.food(Math.max(0, Math.round(a.days)))));
  if (a.home || s.phase !== 'plan') return out;
  const who = g.free(me(), 'wit')[0];
  const plot = (kind: 'fake' | 'freeze' | 'cheer') => {
    const on = s.orders.find((o) => o.side === me() && o.do === 'plot' && o.army === a.id && o.kind === kind), o: Order = { do: 'plot', who: who ?? 0, kind, army: a.id }, no = who === undefined ? T.noOne : cannot(0);
    const by = on && 'who' in on && !Array.isArray(on.who) ? on.who : who;
    return pressed(button(`plot-${kind}`, `job${on ? ' on' : ''}`, () => (on ? undo((x) => x === on) : order(o)), !on && !!no, by === undefined ? el('span', 'face') : face(by), el('span', '', el('b', '', T.plot[kind]), el('small', '', no && !on ? no : `${T.plotNote[kind]} · ${name(by!)} ${T.stats.wit} ${PEOPLE[by!].wit}`)), el('span', 'gain', el('b', '', on ? '' : T.chance(g.chance(o))))), !!on);
  };
  if (mine) {
    out.push(plot('cheer'));
    const turn = s.orders.find((o) => o.side === me() && o.do === 'turn' && o.army === a.id);
    out.push(head(T.recall), el('div', 'row', ...g.cities(me()).map((c) => { const on = !!turn && 'to' in turn && turn.to === c; return pressed(button(`back${c}`, 'soft', () => { if (turn) g.cancel(me(), (x) => x === turn); if (on) draw(); else order({ do: 'turn', army: a.id, to: c }); }, !turn && g.left(me()) <= 0, T.goTo(place(c))), on); })));
  } else if (g.peace(me(), a.side)) out.push(el('p', 'note', T.atPeace)); else out.push(plot('fake'), plot('freeze'));
  return [...out, ...given()];
}
function drawRun(): Kid[] {
  const list = sim!.s.log.filter(matters), picked = army ? sim!.s.armies.find((a) => a.id === army) : null;
  return [...(picked ? drawArmy(picked) : []), head(T.log), list.length ? el('ul', 'log', ...list.slice().reverse().map(item)) : el('p', 'note', T.quiet)];
}

/** Makes the panel and the bars anew. */
function draw(): void {
  if (!sim) return;
  const g = sim, { s } = g, run = s.phase !== 'plan';
  const sheet = $('sheet'), had = document.activeElement as HTMLElement | null, key = had && sheet.contains(had) ? had.dataset.k : undefined, was = had?.getBoundingClientRect(), what = `${run} ${army} ${army ? '' : `${tab} ${city}`}`;
  const a = army ? s.armies.find((x) => x.id === army) : null;
  if (!a) army = 0;
  const kids = run ? drawRun() : [
    ...s.offers.map((side) => el('div', 'ask', face(LORD[side]), el('b', '', T.offer(lordName(side))), el('div', 'row', button(`yes${side}`, 'go', () => { g.answer(side, true); sound.play('order'); save(); draw(); }, false, T.yes), button(`no${side}`, 'soft', () => { g.answer(side, false); sound.play('tap'); save(); draw(); }, false, T.no)))),
    s.turn < T.tips.length && !a && el('p', 'tip', T.tips[s.turn]),
    ...(a ? drawArmy(a) : { city: drawCity, march: drawMarch, people: drawPeople, lords: drawLords }[tab]()),
  ];
  const top = sheet.dataset.what === what ? sheet.scrollTop : 0;
  sheet.dataset.what = what;
  sheet.replaceChildren(...kids.filter((k): k is Node => k instanceof Node));
  sheet.scrollTop = top;
  // Where hands without a pointer begin.
  const lead = sheet.querySelector<HTMLElement>('button:not(:disabled)');
  if (lead) lead.dataset.first = '';
  if (key) {
    const now = sheet.querySelector<HTMLButtonElement>(`[data-k="${key}"]`), all = [...sheet.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
    const far = (e: HTMLElement) => { const r = e.getBoundingClientRect(); return Math.hypot(r.left - was!.left, r.top - was!.top); };
    (now && !now.disabled ? now : all.sort((x, y) => far(x) - far(y))[0])?.focus({ preventScroll: true });
  }
  $('panel').style.setProperty('--mine', COLORS[me()]);
  $('tabs').hidden = run;
  for (const b of $('tabs').children) b.setAttribute('aria-selected', String((b as HTMLElement).dataset.tab === tab && !a));
  document.body.classList.toggle('run', run);
  drawBar();
}
function drawBar(): void {
  const g = sim!, { s } = g, run = s.phase !== 'plan', mine = s.sides[me()], inc = g.income(me());
  $('date').textContent = when(s.turn, run ? Math.min(DAYS, Math.floor(s.tick / TICKS) + 1) : 1);
  const fact = (k: string, v: string, note = '') => el('span', 'fact', el('span', '', k), el('b', '', v), note && el('small', '', note));
  $('facts').replaceChildren(fact(T.bytes, count(mine.bytes), more(inc.bytes)), fact(T.power, count(mine.power), more(inc.power)), run ? '' : fact(T.orders, `${g.left(me())}/${g.most(me())}`));
  $('sides').replaceChildren(...LORDS.map((_, i) => { const e = el('span', s.sides[i].out ? 'side out' : 'side', dot(i), String(g.cities(i).length)); e.title = `${lordName(i)}: ${T.known(g.cities(i).length)}`; return e; }));
  [...$('days').children].forEach((d, i) => { d.className = run && i < Math.floor(s.tick / TICKS) ? 'past' : run && i === Math.floor(s.tick / TICKS) ? 'now' : ''; });
  $('speed').textContent = T.speed(SPEEDS[speed]);
  for (const id of ['prev', 'next', 'go']) $(id).hidden = run;
  for (const id of ['speed', 'skip']) $(id).hidden = !run;
  $('keys').textContent = pad.active ? pad.fill(run ? T.padRun : T.pad) : run ? T.keysRun : T.keys;
}

// ---- choosing -----------------------------------------------------------------------------------------------
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Where the camera is going, until somebody moves the map. */
let aim: [number, number] | null = null;
function look(x = CITIES[city].x, y = CITIES[city].y): void { aim = [x, y]; if (reduced) { view.cam.x = x; view.cam.y = y; } }
function choose(c: number): void { city = c; army = 0; swap = null; if (tab === 'march') { if (sim!.s.cities[c].side === me()) fresh(c); else tab = 'city'; } else if (tab !== 'city') tab = 'city'; look(); draw(); }
function turnTo(n: number): void { if (!planning()) return; const own = sim!.cities(me()), at = own.indexOf(city); sound.play('tap'); choose(own[(at < 0 ? 0 : at + n + own.length) % own.length]); }
function open(t: Tab): void { if (!planning()) return; tab = t; army = 0; swap = null; if (t === 'march' && sim!.s.cities[city].side !== me()) city = sim!.cities(me())[0]; if (t === 'march') fresh(city, march.to); sound.play('tap'); draw(); }
function hit(x: number, y: number): void {
  if (!sim) return;
  const h = view.hit(sim.s && sim, x, y);
  if (!h) return;
  sound.play('tap');
  if (h.army !== undefined) { army = army === h.army ? 0 : h.army; return draw(); }
  if (!planning()) return;
  // While a march is planned a tap says where to.
  if (tab === 'march' && !army && h.city !== city && sim.goals(me(), city).includes(h.city!)) { march.to = h.city!; return draw(); }
  choose(h.city!);
}
/** The next army on the map, for hands without a pointer. */
function nextArmy(): void { const l = sim!.s.armies; if (!l.length) return; const at = l.findIndex((a) => a.id === army), a = l[at + 1]; army = a ? a.id : 0; sound.play('tap'); if (a) look(a.x, a.y); draw(); }

// ---- the ten days --------------------------------------------------------------------------------------------
const loop = new Loop(frame, TICKS / DAY);
/** A new turn: everybody else thinks, and the game is kept. */
function plan(): void {
  const g = sim!;
  for (const i of LORDS.keys()) if (i !== g.s.me) think(g, i);
  if (g.s.cities[city].side !== me()) city = g.cities(me())[0];
  army = 0;
  chain = null;
  before.clear();
  $('chain').hidden = true;
  if (tab === 'march') fresh(city);
  save();
  draw();
  if (pad.active || document.body.classList.contains('keys')) $('sheet').querySelector<HTMLElement>('[data-first]')?.focus({ preventScroll: true });
}
function go(): void {
  if (!planning()) return;
  sound.wake();
  sound.play('go');
  sim!.begin();
  sim!.chains = [];
  loop.reset();
  shown = 0; day = 0; moved = 0; army = 0; swap = null;
  view.pops = []; view.bursts = [];
  draw();
}
function step(): void {
  const g = sim!;
  if (g.s.phase !== 'run') return;
  before = new Map(g.s.armies.map((a) => [a.id, [a.x, a.y]]));
  g.step();
}
/** Shows and lets hear what has come since the last picture. */
function report(quiet = false): void {
  const g = sim!, { s } = g;
  const today = Math.floor(s.tick / TICKS);
  if (s.log.length !== shown) {
    for (const e of s.log.slice(shown)) if (!quiet && matters(e)) { if (e.kind === 'fell') sound.play(e.a === me() ? 'took' : e.b === me() ? 'bad' : 'day'); else if (['beaten', 'rout', 'gone'].includes(e.kind) && e.a === me()) sound.play('bad'); }
    shown = s.log.length;
    if (s.phase === 'run') draw();
  } else if (today !== day) { if (!quiet) sound.play('day'); if (s.phase === 'run') { if (army) draw(); else drawBar(); } }
  day = today;
  for (const c of g.chains.splice(0)) {
    if (quiet) continue;
    const mine = c.side === me() || s.armies.some((a) => a.side === me() && Math.hypot(a.x - c.tx, a.y - c.ty) < 3) || CITIES.some((x, i) => s.cities[i].side === me() && Math.hypot(x.x - c.tx, x.y - c.ty) < 20), big = c.hits.length > 1;
    if (view.bursts.length < 12) view.bursts.push({ x: c.x, y: c.y, tx: c.tx, ty: c.ty, age: 0, color: COLORS[c.side] ?? NOBODY });
    view.pops.push({ x: c.tx, y: c.ty, text: `−${count(c.total)}`, color: big ? '#ffd43b' : '#fff', age: 0, big });
    if (mine) { sound.play(big ? 'chain' : 'hit'); if (big) view.cam.shake(Math.min(5, c.hits.length * 1.4)); }
    if (mine && big && (!chain || c.hits.length >= chain.hits.length || chainFor < 1)) { chain = c; chainFor = 2.6; showChain(); }
  }
}
function showChain(): void {
  const c = chain!, box = $('chain');
  box.hidden = false;
  box.style.setProperty('--mine', color(c.side));
  box.replaceChildren(el('b', '', T.chain(c.hits.length), c.froze ? ` · ${T.froze}` : ''), el('div', '', ...c.hits.map((h) => el('span', 'link', face(h.who), el('small', '', T.skill[h.skill]), el('b', '', count(h.n))))));
  box.classList.remove('pop'); void box.offsetWidth; box.classList.add('pop');
}
function closeTurn(): void {
  news = sim!.s.log;
  if (sim!.s.phase === 'over') finish(); else plan();
}
function skip(): void { if (!running()) return; while (sim!.s.phase === 'run') step(); report(true); closeTurn(); }
function faster(): void { speed = (speed + 1) % SPEEDS.length; sound.play('tap'); save(); drawBar(); }
/** The fight that matters most to the player. */
function watch(): void {
  const s = sim!.s, mine = s.armies.filter((a) => a.side === me() && !a.home), their = s.armies.filter((a) => a.side !== me() && a.fights && s.cities[a.to].side === me());
  const a = mine.find((x) => x.fights) ?? their[0] ?? mine[0];
  if (a) aim = [a.x, a.y];
}

let time = 0;
function frame(dt: number): void {
  time += dt;
  command(dt);
  if (!sim || $('game').hidden) return;
  if (!covered() && running()) {
    loop.steps(dt * SPEEDS[speed], step);
    report();
    if ((sim.s.phase as string) !== 'run') closeTurn();
    else if (time - moved > 5) watch();
  }
  if (chain && (chainFor -= dt) <= 0) { chain = null; $('chain').hidden = true; }
  if (aim) { view.cam.glide(aim[0], aim[1], dt, 5); if (planning() && Math.hypot(view.cam.x - aim[0], view.cam.y - aim[1]) < 1) aim = null; }
  paint(dt);
}
function paint(dt: number): void {
  const g = sim!, run = g.s.phase === 'run', way = (from: number, to: number) => g.path(me(), from, to) ?? [];
  const routes: [[number, number][], string][] = [];
  if (!run && g.s.phase === 'plan') {
    for (const o of g.s.orders) if (o.side === me() && o.do === 'march') routes.push([way(o.city, o.to), '#ffd43b']);
    if (tab === 'march' && !army && march.to >= 0 && g.s.cities[city].side === me() && march.who.length) routes.push([way(city, march.to), '#fff']);
  }
  const a = army ? g.s.armies.find((x) => x.id === army) : null;
  if (a) routes.push([[[a.x, a.y], ...a.path], COLORS[a.side]]);
  const aiming = !run && tab === 'march' && !army && g.s.cities[city].side === me();
  view.draw({ g, before, between: run ? loop.between : 1, time, city: run || army ? -1 : city, army, goals: aiming ? g.goals(me(), city) : [], goal: aiming ? march.to : -1, routes: routes.filter((r) => r[0].length > 1), names: CITIES.map((_, i) => place(i)), count }, covered() ? 0 : dt);
}
/** The part of the window where the map can be seen. */
function fit(): void {
  view.resize();
  const top = $('bar').getBoundingClientRect(), low = $('foot').getBoundingClientRect(), side = $('panel').getBoundingClientRect(), upright = side.width > innerWidth * 0.8;
  view.room = upright ? { x: 0, y: top.bottom, w: innerWidth, h: Math.max(80, side.top - top.bottom) } : { x: 0, y: top.bottom, w: Math.max(80, side.left), h: Math.max(80, (low.left < 1 && low.width > innerWidth * 0.9 ? low.top : innerHeight) - top.bottom) };
}

// ---- hands on the map --------------------------------------------------------------------------------------------
const fingers = new Map<number, [number, number]>();
let dragged = 0;
function pan(dx: number, dy: number): void { aim = null; moved = time; view.cam.x -= dx / view.zoom; view.cam.y -= dy / view.zoom; }
function zoom(by: number, x = view.room.x + view.room.w / 2, y = view.room.y + view.room.h / 2): void { const [u, v] = view.land(x, y); aim = null; moved = time; const was = view.zoom; view.set(was * by); const k = 1 - was / view.zoom; view.cam.x += (u - view.cam.x) * k; view.cam.y += (v - view.cam.y) * k; }
map.addEventListener('pointerdown', (e) => { if (e.button) return; map.setPointerCapture?.(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size === 1) dragged = 0; else dragged = 99; });
map.addEventListener('pointermove', (e) => {
  const was = fingers.get(e.pointerId);
  if (!was) return;
  const other = [...fingers].find(([id]) => id !== e.pointerId)?.[1], dx = e.clientX - was[0], dy = e.clientY - was[1];
  dragged += Math.hypot(dx, dy);
  if (other) { zoom(Math.hypot(e.clientX - other[0], e.clientY - other[1]) / Math.max(1, Math.hypot(was[0] - other[0], was[1] - other[1])), (e.clientX + other[0]) / 2, (e.clientY + other[1]) / 2); pan(dx / 2, dy / 2); } else if (dragged > 7) pan(dx, dy);
  fingers.set(e.pointerId, [e.clientX, e.clientY]);
});
for (const end of ['pointerup', 'pointercancel'] as const) map.addEventListener(end, (e) => { if (fingers.delete(e.pointerId) && end === 'pointerup' && dragged <= 7) hit(e.clientX, e.clientY); });
map.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY); }, { passive: false });
// On the body, not the window: Safari on phones sends no touches into a frame that only listens on its window.
document.body.addEventListener('touchstart', () => sound.wake(), { passive: true });
document.addEventListener('gesturestart', (e) => e.preventDefault());

// ---- keys and a gamepad ------------------------------------------------------------------------------------------------
const keys = new Set<string>();
const pad = new Pad({}, () => false, (lost) => {
  if (pad.active) sound.wake();
  document.body.classList.toggle('gamepad', pad.active);
  pad.caps();
  if (sim) drawBar();
  if (lost && running()) pause();
});
function back(): void {
  const page = covered();
  if (page?.id === 'rules') $('close').click(); else if (page?.id === 'paused') resume(); else if (page) return;
  else if (army) { army = 0; draw(); } else if (swap) { swap = null; draw(); } else if (planning() && tab !== 'city') open('city'); else pause();
}
const menu = new Menu(pad, () => covered() ?? $('game'), back);
function command(dt: number): void {
  pad.read();
  const there = !!sim && !$('game').hidden && !covered();
  if (there && keys.size) { const on = (...c: string[]) => +c.some((k) => keys.has(k)), v = 620 * dt; const x = on('KeyD') - on('KeyA'), y = on('KeyS') - on('KeyW'); if (x || y) pan(-x * v, -y * v); const z = on('Equal', 'NumpadAdd') - on('Minus', 'NumpadSubtract'); if (z) zoom(Math.exp(z * dt * 1.6)); }
  if (!pad.active) return;
  if (pad.pressed('menu')) { const p = covered()?.id; if (p === 'paused') resume(); else if (p === 'rules') $('close').click(); else if (p === 'title') $('start').click(); else if (p === 'done') $('again').click(); else pause(); return; }
  if (there) {
    // The right stick is for the map here, not for the panel.
    if (pad.right.x || pad.right.y) pan(-pad.right.x * 620 * dt, -pad.right.y * 620 * dt);
    pad.right = { x: 0, y: 0 };
    const z = pad.pull('r2') - pad.pull('l2');
    if (Math.abs(z) > 0.1) zoom(Math.exp(z * dt * 1.6));
    if (pad.pressed('north')) { if (planning()) go(); else skip(); return; }
    if (pad.pressed('west')) { if (planning()) open(TABS[(TABS.indexOf(tab) + 1) % TABS.length]); else faster(); return; }
    if (pad.pressed('l1')) return turnTo(-1);
    if (pad.pressed('r1')) return turnTo(1);
    if (pad.pressed('view')) return nextArmy();
  }
  menu.read(dt);
}
const WAYS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); fingers.clear(); });
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  document.body.classList.add('keys');
  const root = covered() ?? $('game'), way = WAYS[e.code];
  if (way) {
    e.preventDefault();
    const all = [...root.querySelectorAll<HTMLElement>('button, a[href]')].filter((b) => !(b as HTMLButtonElement).disabled && b.getClientRects().length), at = document.activeElement as HTMLElement;
    const to = root.contains(at) && at !== root ? ahead(all, at, way) : all.find((b) => 'first' in b.dataset) ?? all.find((b) => $('sheet').contains(b)) ?? all[0];
    to?.focus({ preventScroll: true });
    to?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    return;
  }
  if (e.code === 'Escape') { if (!e.repeat) back(); return; }
  if (covered() || !sim) return;
  if (/^Key[WASD]$|^(Equal|Minus|Numpad(Add|Subtract))$/.test(e.code)) { keys.add(e.code); return; }
  if (e.repeat) return;
  const does: Record<string, () => void> = { Space: () => (planning() ? go() : skip()), KeyQ: () => turnTo(-1), KeyE: () => turnTo(1), KeyF: () => { if (running()) faster(); }, KeyR: nextArmy, Digit1: () => open('city'), Digit2: () => open('march'), Digit3: () => open('people'), Digit4: () => open('lords') };
  if (does[e.code]) { e.preventDefault(); does[e.code](); }
});
// A button with the focus would be pressed when the space bar comes up again.
addEventListener('keyup', (e) => { if (e.code === 'Space' && !covered()) e.preventDefault(); });
addEventListener('pointerdown', () => document.body.classList.remove('keys'), { capture: true, passive: true });

// ---- pages -------------------------------------------------------------------------------------------------------------
function show(id: 'title' | 'game' | 'done'): void {
  for (const p of ['title', 'done', 'paused', 'rules']) $(p).hidden = p !== id;
  $('game').hidden = id === 'title';
  document.body.classList.toggle('playing', id === 'game');
}
function enter(g: Sim, thought = false): void {
  sound.wake();
  sim = g;
  news = [];
  tab = 'city';
  army = 0;
  city = g.cities(g.s.me).sort((a, b) => CITIES[b].size - CITIES[a].size)[0];
  show('game');
  before.clear();
  if (thought) draw(); else plan();
  fit();
  view.zoom = Math.max(view.least, Math.min(1.35, view.room.w / 640));
  look();
  [view.cam.x, view.cam.y] = aim!;
  (document.activeElement as HTMLElement | null)?.blur();
}
function start(seed = (Math.random() * 2 ** 31) | 0): void { enter(Sim.start(seed, lord, level)); }
function pause(): void { if (covered() || !sim) return; $('paused').hidden = false; document.body.classList.remove('playing'); $('resume').focus({ preventScroll: true }); }
function resume(): void { $('paused').hidden = true; document.body.classList.add('playing'); loop.rest(); }
function finish(): void {
  const g = sim!, { s } = g, won = s.won === s.me, by = [...s.log].reverse().find((e) => e.kind === 'fell' && e.b === s.me)?.a;
  $('result').textContent = won ? T.won : T.lost;
  $('why').textContent = won ? T.wonNote(Math.floor(s.turn / 36), Math.floor(s.turn / 3) % 12, s.captured) : by === undefined ? '' : T.lostNote(lordName(by));
  $('winner').replaceChildren(...(won ? g.at(s.me).sort((a, b) => +isLord(b) - +isLord(a)).slice(0, 8) : [LORD[by ?? s.me]]).map((i) => face(i)));
  sound.play(won ? 'won' : 'bad');
  save();
  draw();
  show('done');
  $('again').focus({ preventScroll: true });
}
function toTitle(): void { save(); sim = null; talk(); show('title'); $(slot ? 'carry' : 'start').focus({ preventScroll: true }); }
function talk(): void {
  T = WORDS[lang];
  if (!page.dataset.hall) page.lang = lang === 'zh' ? 'zh-CN' : lang;
  for (const a of document.querySelectorAll<HTMLAnchorElement>('a.hall')) { a.hidden = !page.dataset.hall; if (page.dataset.hall) a.href = page.dataset.hall; }
  const next = LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length];
  $('lang').hidden = !!page.dataset.hall;
  $('lang').textContent = TONGUES[next];
  $('lang').lang = next;
  for (const e of document.querySelectorAll<HTMLElement>('[data-t]')) { const v = T[e.dataset.t as 'title']; if (e.dataset.say !== undefined) e.setAttribute('aria-label', v); else e.textContent = v; }
  for (const b of document.querySelectorAll('.mute')) b.textContent = sound.muted ? T.unmute : T.mute;
  $('carry').hidden = !slot;
  $('carry').replaceChildren(...(slot ? [T.resume, el('small', '', `${T.hero(LORDS[slot.me])} · ${when(slot.turn)}`)] : []));
  $('lords').replaceChildren(...LORDS.map((h, i) => { const own = CITIES.filter((c) => c.side === i).map((c) => T.cities[c.id]).join(' · '), b = button(`lord${i}`, 'lord', () => { lord = i; sound.play('tap'); talk(); $('lords').querySelectorAll('button')[i].focus({ preventScroll: true }); }, false, face(LORD[i]), el('b', '', T.hero(h)), el('small', '', own)); b.style.setProperty('--mine', COLORS[i]); return pressed(b, i === lord); }));
  $('levels').setAttribute('aria-label', T.level);
  $('levels').replaceChildren(...T.levels.map((t, i) => pressed(button(`level${i}`, 'plain', () => { level = i; sound.play('tap'); talk(); $('levels').querySelectorAll('button')[i].focus({ preventScroll: true }); }, false, t), i === level)));
  $('note').textContent = T.levelNote[level];
  $('tabs').replaceChildren(...TABS.map((t) => { const b = button(`tab-${t}`, 'tab', () => open(t), false, T.tabs[t]); b.dataset.tab = t; return b; }));
  $('list').replaceChildren(...T.book.map(([h, t]) => el('article', '', el('h3', '', h), el('p', '', t))), el('article', 'wide', el('p', '', T.keys), el('p', 'gp', pad.fill(T.pad))));
  pad.caps();
}
let from: HTMLElement | null = null;
const rules = () => { from = document.activeElement as HTMLElement; talk(); $('rules').hidden = false; $('rules').scrollTop = 0; $('close').focus({ preventScroll: true }); };
$('start').onclick = () => { save(); start(); };
$('carry').onclick = () => { if (slot) enter(new Sim(JSON.parse(JSON.stringify(slot))), true); };
$('again').onclick = () => start();
$('home').onclick = $('quit').onclick = toTitle;
$('read').onclick = $('p-rules').onclick = rules;
$('close').onclick = () => { $('rules').hidden = true; from?.focus({ preventScroll: true }); };
$('lang').onclick = () => { lang = LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length]; save(); talk(); };
for (const b of document.querySelectorAll<HTMLElement>('.mute')) b.onclick = () => { sound.muted = !sound.muted; save(); talk(); };
$('pause').onclick = pause;
$('resume').onclick = resume;
$('prev').onclick = () => turnTo(-1);
$('next').onclick = () => turnTo(1);
$('go').onclick = go;
$('speed').onclick = faster;
$('skip').onclick = skip;
$('days').append(...Array.from({ length: DAYS }, (_, i) => el('span', '', String(i + 1))));
addEventListener('resize', () => { if (sim) fit(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && running()) pause(); });

talk();
show('title');
const font = new FontFace('sm', `url(${FONT})`);
document.fonts.add(font);
void font.load();
for (const p of PEOPLE) void Promise.all(faces[p.hero].slice(1).map(image)).then((l) => { pictures[p.hero] = l; });
loop.start();
// For the tests and the film.
Object.assign(window, { merge: { get sim() { return sim; }, get state() { return { city, army, tab, march, speed, zoom: view.zoom, x: view.cam.x, y: view.cam.y, covered: covered()?.id ?? null }; }, view, start, set(g: Sim) { enter(g, true); }, draw, finish, closeTurn, Sim, think, film: () => loop.stop(), frame, LAND } });
