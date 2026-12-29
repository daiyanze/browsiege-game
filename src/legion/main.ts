// The page around a round: the clock, the pointer, the lists of what can be bought, and the words.
import SHEET from 'virtual:animals';
import { Loop, Menu, Nudges, Pad, Rng, keep, kept, onPress } from '../engine';
import { Bot, MINDS } from './bots';
import {
  ANIMALS, ATTACKS, BOOST, BOSSES, BREAK, FIRST_BREAK, FOES, HANDICAP, HIRES, HOSTS, HOST_UP, HZ, LANES, LEVELS, PER_INCOME, RAM, RATE, SQUAD, SQUADS, TABLE, THREAD, WAVES, YARD, aim,
  type Armour, type Attack, type Kind, type Level, type Squad,
} from './data';
import { View, type Look, type Place } from './draw';
import { Sim, hallOf, ramOf, roomOf, sellFor, teamOf, top, waveOf, worthOf, zoneOf, type Ev, type Order, type Pet } from './sim';
import { newSound, type Sound } from './sound';
import { T } from './words';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const text = (el: string | HTMLElement, s: string) => { const e = typeof el === 'string' ? $(el) : el; if (e.textContent !== s) e.textContent = s; };
const hide = (id: string, on: boolean) => { const e = $(id); if (e.hidden !== on) e.hidden = on; };
const flag = (el: HTMLElement, name: string, on: boolean) => { if (el.classList.contains(name) !== on) el.classList.toggle(name, on); };
const make = (tag: string, words = '', cls = ''): HTMLElement => { const e = document.createElement(tag); if (words) e.textContent = words; if (cls) e.className = cls; return e; };

const sound = newSound();
const board$ = $<HTMLCanvasElement>('board'), map$ = $<HTMLCanvasElement>('map');
/** The second lane of the blue team. */
const ME = 1;
let view: View;
let sim: Sim;
let bots: Bot[] = [];
let mode: 'title' | 'play' | 'pause' | 'done' = 'title';
let fast = false;
/** The rest of the break goes by quickly. Nobody loses anything by it: the clock runs for all alike. */
let hurry = false;
let endIn = 0;
let shop: Kind | null = null;
let picked = 0;
let place: Place = { lane: ME };
/** Whether the player has chosen what to look at in this wave. */
let chosen = false;
let hover: [number, number] | null = null;
let tab = 0;
let squad: Squad = 'site', level: Level = 'easy';
{
  const was = kept('legion');
  if (SQUADS.includes(was.squad as Squad)) squad = was.squad as Squad;
  if (LEVELS.includes(was.level as Level)) level = was.level as Level;
}
const mine = () => sim.s.players[ME];
const petNow = () => mine().pets.find((q) => q.id === picked);
const atHome = () => 'lane' in place && place.lane === ME;

// ---- orders ---------------------------------------------------------------------------------------
function order(o: Order, good: Sound): boolean {
  if (mode !== 'play') return false;
  sound.wake();
  const no = sim.order(ME, o);
  if (no) { toast(T.no[no]); sound.play('no'); return false; }
  sound.play(good);
  return true;
}
const hire = (n: number) => { if (order({ do: 'hire', n }, 'hire')) pulse($('hires').children[n]); };
const eco: (() => void)[] = [() => order({ do: 'thread' }, 'buy'), () => order({ do: 'boost' }, 'buy'), () => order({ do: 'ram' }, 'buy'), ...HOSTS.map((part) => () => { order({ do: 'host', part }, 'buy'); })];
function pulse(el: Element): void { el.animate?.([{ scale: 0.94 }, { scale: 1 }], 120); }
function raise(): void { const q = petNow(); if (q) order({ do: 'raise', pet: q.id }, 'raise'); }
function sell(): void { const q = petNow(); if (q && order({ do: 'sell', pet: q.id }, 'sell')) picked = 0; }
function go(): void { if (sim.s.phase === 'break') { hurry = true; shop = null; sound.play('pick'); } }
function choose(k: Kind | null): void { shop = k; picked = 0; if (k) { see({ lane: ME }); sound.play('pick'); } }
function see(p: Place, byHand = false): void { place = p; if (byHand) { chosen = true; picked = 0; } view.recentre(); }
/** The cell of the own yard at a place on the screen. */
function cellAt(x: number, y: number): [number, number] | null {
  if (!atHome()) return null;
  const [u, v] = view.toCell(x, y), a = Math.floor(u - YARD.x), b = Math.floor(v - top(ME));
  return a >= 0 && b >= 0 && a < YARD.w && b < YARD.h ? [a, b] : null;
}

// ---- mouse and fingers -----------------------------------------------------------------------------
/** `lift`: a finger hides what is under it, so what it carries floats above. */
let drag: { what: 'new' | 'pet' | 'ground'; kind?: Kind; pet?: Pet; x: number; y: number; sx: number; sy: number; moved: boolean; lift: number; was: boolean } | null = null;
function down(x: number, y: number, finger: boolean, card: Kind | null): void {
  if (mode !== 'play' || drag) return;
  sound.wake();
  const base = { x, y, sx: x, sy: y, moved: false, lift: finger ? view.c * 0.9 : 0, was: false };
  if (card) { drag = { ...base, what: 'new', kind: card, was: shop === card }; choose(card); return; }
  const at = cellAt(x, y), pet = at && sim.s.phase === 'break' ? sim.petAt(ME, ...at) : undefined;
  drag = pet ? { ...base, what: 'pet', pet, kind: pet.kind } : { ...base, what: 'ground' };
}
function shift(x: number, y: number): void {
  if (!drag) return;
  if (drag.what === 'ground' && drag.moved) view.pan(drag.x - x, drag.y - y);
  drag.x = x; drag.y = y;
  if (!drag.moved && Math.hypot(x - drag.sx, y - drag.sy) > 9) drag.moved = true;
}
function up(): void {
  const d = drag;
  drag = null;
  if (!d || mode !== 'play') return;
  const at = cellAt(d.x, d.y - (d.moved ? d.lift : 0));
  if (d.what === 'new') { if (!d.moved) { if (d.was) shop = null; } else if (at) put(d.kind!, at); if (d.moved) shop = null; return; }
  if (d.what === 'pet') {
    if (d.moved) { if (at && (at[0] !== d.pet!.x || at[1] !== d.pet!.y)) order({ do: 'move', pet: d.pet!.id, x: at[0], y: at[1] }, 'place'); return; }
    shop = null; picked = picked === d.pet!.id ? 0 : d.pet!.id; sound.play('pick');
    return;
  }
  if (d.moved) return;
  if (shop && at) put(shop, at); else picked = 0;
}
function put(kind: Kind, [x, y]: [number, number]): void {
  if (!order({ do: 'place', kind, x, y }, 'place')) return;
  // More of the same as long as there is money.
  if (mine().bytes < ANIMALS[kind].cost) shop = null;
}
const cardOf = (t: EventTarget | null) => ((t as HTMLElement | null)?.closest?.('[data-kind]') as HTMLElement | null)?.dataset.kind as Kind | undefined;
// Fingers through touch events and the mouse through pointer events, as in the other games: phones agree on these.
let finger = -1;
for (const el of [board$, $('shop')]) {
  el.addEventListener('touchstart', (e) => {
    const card = cardOf(e.target);
    if (el !== board$ && !card) return;
    e.preventDefault();
    if (drag && Array.from(e.touches).some((t) => t.identifier === finger)) return;
    drag = null; hover = null;
    const t = e.changedTouches[0];
    finger = t.identifier;
    down(t.clientX, t.clientY, true, card ?? null);
  }, { passive: false });
  el.addEventListener('touchmove', (e) => { e.preventDefault(); for (const t of Array.from(e.changedTouches)) if (t.identifier === finger) shift(t.clientX, t.clientY); }, { passive: false });
  el.addEventListener('touchend', (e) => { e.preventDefault(); for (const t of Array.from(e.changedTouches)) if (t.identifier === finger) up(); }, { passive: false });
  el.addEventListener('touchcancel', () => { drag = null; });
  el.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' || e.button) return; const card = cardOf(e.target); if (el === board$ || card) down(e.clientX, e.clientY, false, card ?? null); });
}
addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; hover = [e.clientX, e.clientY]; shift(e.clientX, e.clientY); });
addEventListener('pointerup', (e) => { if (e.pointerType !== 'touch') up(); });
board$.addEventListener('contextmenu', (e) => { e.preventDefault(); shop = null; picked = 0; });
map$.addEventListener('click', (e) => { const r = map$.getBoundingClientRect(); see(View.mapPlace(e.clientX - r.left, e.clientY - r.top, r.width, r.height), true); sound.play('pick'); });

// ---- a gamepad ----------------------------------------------------------------------------------------
// A frame goes from cell to cell. One button leads into the lists at the side, which are a menu.
let cell: [number, number] = [3, 3];
let drawer = false;
const pad = new Pad({}, () => false, (lost) => {
  if (pad.active) sound.wake();
  document.body.classList.toggle('gamepad', pad.active);
  if (!pad.active) open(false);
  keys();
  if (lost) pause();
});
const panels = ['title', 'paused', 'done'];
const menu = new Menu(pad, () => (mode === 'play' ? (drawer ? $('side') : null) : (panels.map($).find((el) => !el.hidden) ?? null)), () => { if (drawer) open(false); else if (mode === 'pause') resume(); else if (mode === 'done') leave(); });
const nudges = new Nudges(pad);
function open(on: boolean): void {
  if (drawer === on) return;
  drawer = on;
  document.body.classList.toggle('drawer', on);
  if (on) { if (!tab) turn(1); } else { (document.activeElement as HTMLElement | null)?.blur(); if (tab) turn(0); nudges.clear(); }
}
const keys = () => text('keys', pad.active ? pad.fill(T.padKeys) : T.keys);
function command(dt: number): void {
  pad.read();
  if (!pad.active) return;
  if (pad.pressed('menu')) return mode === 'play' ? pause() : mode === 'pause' ? resume() : undefined;
  if (mode !== 'play') return menu.read(dt);
  if (pad.pressed('r2')) go();
  if (pad.pressed('view')) speed();
  if (pad.pressed('r3')) cycle();
  if (pad.pressed('north')) return open(!drawer);
  if (drawer) { if (document.body.classList.contains('tabbed') && (pad.pressed('l1') || pad.pressed('r1'))) turn(3 - tab); return menu.read(dt); }
  if (pad.right.x || pad.right.y) view.pan(pad.right.x * 700 * dt, pad.right.y * 700 * dt);
  const way = nudges.read(dt);
  if (way) { const [x, y] = view.flip ? [way[1], way[0]] : way; cell = [Math.max(0, Math.min(YARD.w - 1, cell[0] + x)), Math.max(0, Math.min(YARD.h - 1, cell[1] + y))]; if (!atHome()) see({ lane: ME }, true); view.recentre(); }
  const row = SQUAD[mine().squad];
  if (pad.pressed('l1') || pad.pressed('r1')) { const i = shop ? row.indexOf(shop) : pad.pressed('l1') ? row.length : -1; choose(row[i + (pad.pressed('l1') ? -1 : 1)] ?? null); }
  const there = sim.petAt(ME, ...cell);
  if (pad.pressed(pad.yes)) {
    if (!atHome()) see({ lane: ME }, true);
    else if (carried) { if (order({ do: 'move', pet: carried, x: cell[0], y: cell[1] }, 'place')) carried = 0; }
    else if (there) { if (picked === there.id) { carried = there.id; picked = 0; } else { picked = there.id; shop = null; } sound.play('pick'); } else if (shop) put(shop, cell);
  } else if (pad.pressed(pad.no)) { shop = null; picked = carried = 0; } else if (pad.pressed('west')) { picked = there?.id ?? picked; raise(); } else if (pad.pressed('l2')) { picked = there?.id ?? picked; sell(); }
}
/** What a gamepad has taken along. */
let carried = 0;

function cycle(by = 1): void {
  const at = 'lane' in place ? place.lane + (place.lane >= LANES ? 1 : 0) : place.hall * (LANES + 1) + LANES;
  const n = (at + by + 10) % 10, team = n >= 5 ? 1 : 0, i = n % 5;
  see(i === LANES ? { hall: team } : { lane: team * LANES + i }, true);
}
onPress((e) => {
  if (e.code === 'KeyM') return mute();
  if (e.code === 'Escape' && mode === 'play' && (shop || picked)) { shop = null; picked = 0; return; }
  if (e.code === 'Escape' || e.code === 'KeyP') return void (mode === 'play' ? pause() : mode === 'pause' && resume());
  if (mode !== 'play') return;
  const row = SQUAD[mine().squad], n = +e.key - 1, h = ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyA', 'KeyS', 'KeyD', 'KeyF'].indexOf(e.code), c = ['KeyB', 'KeyN', 'KeyG', 'KeyH', 'KeyJ', 'KeyK'].indexOf(e.code);
  if (row[n]) choose(shop === row[n] ? null : row[n]);
  else if (h >= 0) hire(h);
  else if (c >= 0) eco[c]();
  else if (e.code === 'KeyV') raise();
  else if (e.code === 'KeyX' || e.code === 'Delete') sell();
  else if (e.code === 'Space') { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); go(); }
  else if (e.code === 'KeyT') speed();
  else if (e.code === 'KeyZ') see({ lane: ME }, true);
  else if (e.code === 'KeyC') see({ hall: 0 }, true);
  else if (e.code === 'Tab') { e.preventDefault(); cycle(e.shiftKey ? -1 : 1); }
});
function speed(): void { fast = !fast; }

// ---- words ---------------------------------------------------------------------------------------------
let toastFor = 0;
function toast(s: string, secs = 1.7): void { text('toast', s); $('toast').className = 'on'; toastFor = secs; }
let leaked = 0, said = 0;
function hear(events: Ev[]): void {
  const team = 'hall' in place ? place.hall : teamOf(place.lane), first = hallOf(team) - LANES;
  // Only who can be seen can be heard.
  const near = 'hall' in place ? hallOf(place.hall) : zoneOf(place.lane);
  for (const e of events) {
    if (e.t === 'hit') { if (e.z === near) sound.play(e.attack, 0.7); }
    else if (e.t === 'die') { if (e.z === near) sound.play(e.foe ? 'die' : 'fell'); }
    else if (e.t === 'shot' || e.t === 'pulse') { if (near === first + LANES && e.team === team) sound.play(e.t); }
    else if (e.t === 'leak') { if (e.own === ME) { leaked++; sound.play('leak'); navigator.vibrate?.(40); } }
    else if (e.t === 'host') { if (e.team === 0 && sim.s.tick - said > HZ * 12) { said = sim.s.tick; sound.play('alarm'); if (near !== hallOf(0)) toast(T.alarm); } }
    else if (e.t === 'clear') { if (e.own === ME && !leaked) { toast(T.cleared); sound.play('clear'); } }
    else if (e.t === 'wave') {
      const w = waveOf(e.n), extra = sim.s.zones[zoneOf(ME)].filter((b) => b.hired).length;
      toast(T.coming(e.n, T.foes[w.kind]) + (extra ? `，${T.hireNote(extra)}` : ''), 2.2);
      sound.play(BOSSES.includes(w.kind) ? 'boss' : 'wave');
      hurry = chosen = false; leaked = 0; carried = 0; shop = null; picked = 0; drag = null;
      see({ lane: ME });
    } else if (e.t === 'break') { chosen = false; see({ lane: ME }); picked = 0; if (leaked) toast(T.leaked(leaked)); }
    else if (e.t === 'over') { sound.play(e.won === teamOf(ME) ? 'won' : 'lost'); see({ hall: 1 - e.won }); endIn = 2.4; }
  }
}
function icon(draw: (g: CanvasRenderingContext2D) => void): HTMLCanvasElement { const c = document.createElement('canvas'); c.width = c.height = 88; draw(c.getContext('2d')!); return c; }
const mug = (kind: string) => icon((g) => { view.foe(g, kind, 44, 84, 82); });
const best = (list: readonly Attack[], a: Armour) => [...list].sort((x, y) => TABLE[y][a] - TABLE[x][a])[0];
/** How a kind does against a wave: above 1 is good. */
function match(k: Kind, wave: number): number { const f = FOES[waveOf(wave).kind], a = ANIMALS[k].lv[0]; return TABLE[a.attack][f.armour] / TABLE[f.attack][a.armour]; }

let shownNext = -1, over: Kind | null = null;
function hud(): void {
  const { s } = sim, p = mine();
  text('wave', T.wave(s.wave, WAVES));
  const still = s.zones[zoneOf(ME)].reduce((n, b) => n + +b.foe, 0), all = s.phase === 'break';
  text('left', all ? (hurry ? T.going : T.breakLeft(Math.ceil(s.left))) : still ? T.fighting(still, Math.floor(s.since)) : T.helping);
  $('bar').style.transform = `scaleX(${all ? s.left / (s.wave === 1 ? FIRST_BREAK : BREAK) : 1 - Math.min(1, still / Math.max(1, waveOf(s.wave).n))})`;
  text('bytes', String(Math.floor(p.bytes)));
  text('band', String(Math.floor(p.band)));
  text('income', `+${Math.floor(p.income)}`);
  text('ram', `${ramOf(p)}/${roomOf(p)}`);
  text('fast', fast ? '2×' : '1×');
  const goes = $<HTMLButtonElement>('go'), off = !all || hurry;
  if (goes.disabled !== off) goes.disabled = off;
  text(goes, all ? (hurry ? T.going : T.go) : T.running);
  if (shownNext !== s.wave) {
    shownNext = s.wave;
    const w = waveOf(s.wave), f = FOES[w.kind], box = make('div'), line = make('p');
    box.append(make('b', `${T.foes[w.kind]} × ${w.n}`));
    line.append(`${T.attacks[f.attack]} · ${T.armours[f.armour]}`);
    if (TABLE[best(ATTACKS, f.armour)][f.armour] > 1) line.append('，', T.fears, make('em', T.attacks[best(ATTACKS, f.armour)]));
    box.append(line);
    $('next').replaceChildren(mug(w.kind), box);
    marks();
  }
  for (const b of Array.from($('shop').children) as HTMLElement[]) { const k = b.dataset.kind as Kind; flag(b, 'on', shop === k); flag(b, 'poor', p.bytes < ANIMALS[k].cost || !all); }
  HIRES.forEach((h, n) => {
    const b = $('hires').children[n] as HTMLElement, q = p.queue.filter((x) => x === n).length, open = s.wave >= h.from;
    flag(b, 'poor', p.band < h.cost || !open);
    const [cost, plus] = [b.children[2].firstChild!, b.children[2].children[0] as HTMLElement];
    const say = open ? String(h.cost) : T.from(h.from);
    if (cost.textContent !== say) cost.textContent = say;
    text(plus, open ? T.each(h.cost / PER_INCOME) : '');
    const u = b.children[3] as HTMLElement;
    if (u.hidden !== !q) u.hidden = !q;
    text(u, `${q}`);
  });
  text('queued', p.queue.length ? `${T.queued} ${p.queue.length}` : '');
  const t = s.teams[0];
  const rows: [string, number, number, boolean, string][] = [
    [`${T.thread} ${p.threads}`, THREAD.cost, 0, p.threads >= THREAD.most, T.threadSub(p.threads * (RATE + p.boost * BOOST.add))],
    [`${T.boost} ${p.boost}`, BOOST.bytes(p.boost), BOOST.band(p.boost), p.boost >= BOOST.most, T.boostSub],
    [`${T.memory} ${p.ram}`, RAM.bytes(p.ram), RAM.band(p.ram), p.ram >= RAM.most, T.ramSub(RAM.add)],
    ...HOSTS.map((h): [string, number, number, boolean, string] => [`${T.host[h]} ${t.up[h]}`, 0, HOST_UP.cost, t.up[h] >= HOST_UP.most, T.each(HOST_UP.income)]),
  ];
  rows.forEach(([name, bytes, band, most, sub], i) => {
    const [a, cost, small] = Array.from($('eco').children[i].children) as HTMLElement[];
    text(a, name);
    text(cost.children[0] as HTMLElement, most ? T.top : bytes ? String(bytes) : '');
    text(cost.children[1] as HTMLElement, most || !band ? '' : String(band));
    text(small, sub);
    flag($('eco').children[i] as HTMLElement, 'poor', most || p.bytes < bytes || p.band < band);
  });
  const worth = worthOf(p), want = Math.round(aim(s.wave) * 0.8);
  text('mine', `${T.worth} ${worth}`);
  text('want', `${T.want} ${want}`);
  $('gauge').style.transform = `scaleX(${Math.min(1, worth / want)})`;
  $('gauge').style.background = worth >= want ? '#6df0a4' : worth > want * 0.75 ? '#ffd43b' : '#ff7a95';
  // Back home, or over to the host when it needs looking at.
  const hall = !all && s.zones[hallOf(0)].some((b) => b.foe), here = atHome();
  hide('home', here && !hall);
  text('home', here ? T.hostOf(true) : T.laneOf(true, ME + 1, true));
  flag($('home'), 'on', here && hall);
  const q = petNow(), kind = q?.kind ?? over;
  hide('info', !kind || !!drag?.moved || drawer);
  if (kind) {
    const a = ANIMALS[kind], lv = q?.lv ?? 0, st = a.lv[lv], nx = q && !lv ? a.lv[1] : null, to = (x: number, y?: number) => (y ? `${x}→${y}` : `${x}`), dps = (o: typeof st) => Math.round(o.dmg / o.cd);
    text('who', T.animals[kind] + (lv ? ` · ${T.raised}` : ''));
    text('stats', [`${T.attacks[st.attack]} · ${T.armours[st.armour]}`, `${T.hp} ${to(st.hp, nx?.hp)}`, `${T.dmg} ${to(dps(st), nx && dps(nx) || undefined)}`, st.range > 2 ? `${T.reach} ${st.range}` : T.near, q ? T.kills(q.kills) : T.takes(a.ram)].join('，'));
    text('gifts', T.gifts((q ? st : a.lv[1]).gifts).join('，') && (q ? (nx ? `${T.raised}：${T.gifts(nx.gifts).join('，')}` : T.gifts(st.gifts).join('，')) : `${T.raised}：${T.gifts(a.lv[1].gifts).join('，')}`));
    const [r, l] = [$<HTMLButtonElement>('raise'), $<HTMLButtonElement>('sell')];
    r.parentElement!.hidden = !q;
    if (q) {
      const by = (b: 'west' | 'l2', w: string) => (pad.active ? `${pad.cap(b)} ${w}` : w);
      text(r, q.lv ? T.raised : by('west', T.raise(a.up))); r.disabled = !!q.lv || p.bytes < a.up || !all;
      text(l, by('l2', q.fresh ? T.back(sellFor(q)) : T.sell(sellFor(q)))); l.disabled = !all;
    }
    const box = $('info'), mid = $('mid').getBoundingClientRect(), [bw, bh] = [box.offsetWidth, box.offsetHeight];
    let x: number, y: number;
    if (q) { const [a0, b0] = view.toScreen(YARD.x + q.x + 0.5, top(ME) + q.y + 0.5); x = a0 - mid.left - bw / 2; y = b0 - mid.top - view.c * 1.4 - bh; if (y < 4) y = b0 - mid.top + view.c * 0.8; } else { const r2 = $('shop').querySelector(`[data-kind=${kind}]`)!.getBoundingClientRect(); x = r2.left - mid.left; y = mid.height - bh - 6; }
    box.style.transform = `translate(${Math.round(Math.max(4, Math.min(mid.width - bw - 4, x)))}px,${Math.round(Math.max(4, Math.min(mid.height - bh - 4, y)))}px)`;
  }

  const tip = all && !hurry && !drag && !kind ? (s.wave === 6 && document.body.classList.contains('up') ? T.tipPhoneMap : T.tips[s.wave - 1] ?? '') : '';
  if (tip) text('tip', tip);
  $('tip').className = tip ? 'on' : '';
}
/** Shows on the cards who is good against the next wave. */
function marks(): void {
  for (const b of Array.from($('shop').children) as HTMLElement[]) {
    const m = match(b.dataset.kind as Kind, sim.s.wave), e = b.querySelector('em')!;
    e.textContent = m > 1.14 ? '▲' : m < 0.87 ? '▼' : '';
    e.className = m < 1 ? 'bad' : '';
  }
}
function table(id: string): void {
  const t = document.createElement('table'), row = (cells: string[], tag: string, cls = '') => { const r = make('tr', '', cls); for (const c of cells) r.append(make(tag, c)); return r; };
  t.append(row(T.table, 'th'));
  sim.s.players.forEach((p, i) => t.append(row([`${teamOf(i) ? T.them : T.us} ${i === ME ? T.you : T.seat((i % LANES) + 1)}`, T.squads[p.squad][0], `${worthOf(p)}`, `${p.kills}`, `${p.leaks}`, `${p.sent}`], 'td', `t${teamOf(i)}${i === ME ? ' me' : ''}`)));
  $(id).replaceChildren(t);
}

// ---- rounds -----------------------------------------------------------------------------------------------
const show = (id: string | null) => {
  for (const p of panels) $(p).hidden = p !== id;
  document.body.classList.toggle('playing', mode !== 'title');
  fit();
};
/** Both teams have each squad at least once. */
function round(seed: number, mineIs: Squad | null, foes: Level): void {
  const rng = new Rng(seed), mix = (first: Squad | null) => { const rest = first ? SQUADS.filter((k) => k !== first) : [...SQUADS]; while (rest.length < (first ? 3 : 4)) rest.push(rng.pick([...SQUADS])); for (let i = rest.length - 1; i > 0; i--) { const j = rng.int(i + 1); [rest[i], rest[j]] = [rest[j], rest[i]]; } if (first) rest.splice(ME, 0, first); return rest; };
  const all = [...mix(mineIs), ...mix(null)];
  sim = new Sim(seed, all.map((k, i) => ({ squad: k, human: true, more: teamOf(i) ? HANDICAP[foes] : 0 })));
  bots = all.map((_, i) => new Bot(i, MINDS[teamOf(i) ? foes : 'normal'], seed)).filter((b) => !mineIs || b.me !== ME);
}
function step(): void {
  for (const b of bots) b.act(sim);
  const team = 'hall' in place ? place.hall : teamOf(place.lane);
  view.before(sim, team);
  sim.step();
  view.take(sim.events, team, mode === 'title' ? -1 : ME);
  if (mode === 'play') hear(sim.events);
  sim.events.length = 0;
}
function start(seed = (Math.random() * 1e9) | 0): void {
  sound.wake();
  keep('legion', { ...kept('legion'), squad, level });
  round(seed, squad, level);
  mode = 'play';
  shop = drag = null;
  picked = endIn = leaked = said = carried = 0;
  hurry = chosen = fast = false;
  shownNext = -1; over = null; cell = [3, 3];
  open(false); turn(0); bar();
  see({ lane: ME });
  loop.reset(); nudges.clear();
  show(null);
}
/** The title shows a round that the computer plays with itself, in the middle of things. */
function demo(): void {
  round((Math.random() * 1e6) | 0, null, 'normal');
  place = { lane: (Math.random() * LANES) | 0 };
  while (!(sim.s.wave === 7 && sim.s.phase === 'fight' && sim.s.since > 5) && sim.s.phase !== 'over') { for (const b of bots) b.act(sim); sim.step(); sim.events.length = 0; }
}
function leave(): void { mode = 'title'; demo(); score(); show('title'); $('start').focus({ preventScroll: true }); }
function pause(): void { if (mode !== 'play') return; open(false); mode = 'pause'; drag = null; table('table1'); show('paused'); $('resume').focus(); }
function resume(): void { mode = 'play'; nudges.clear(); loop.reset(); show(null); }
function mute(): void { sound.muted = !sound.muted; loudness(); }
function loudness(): void { for (const b of Array.from(document.querySelectorAll('.mute'))) b.textContent = sound.muted ? T.soundOn : T.soundOff; }
function score(): void { const k = kept('legion'); text('best', T.best(Number(k.won) || 0, Number(k.of) || 0)); }
function finish(): void {
  mode = 'done';
  const won = sim.s.won === teamOf(ME), k = kept('legion');
  keep('legion', { ...k, won: (Number(k.won) || 0) + +won, of: (Number(k.of) || 0) + 1 });
  $('done').className = `panel ${won ? 'won' : 'lost'}`;
  text('verdict', won ? T.won : T.lost);
  text('story', T.story(sim.s.wave, Math.max(1, Math.round(sim.s.tick / HZ / 60))));
  table('table2');
  show('done');
  $('again').focus();
}

// ---- the clock ----------------------------------------------------------------------------------------------
function look(): Look {
  const l: Look = { place, me: ME, ghost: null, picked, drag: 0, cell: null, grid: sim.s.phase === 'break' && mode !== 'title' };
  if (mode === 'title') l.me = -1;
  if (mode !== 'play' || sim.s.phase !== 'break' || !atHome()) return l;
  if (pad.active && !drawer) l.cell = cell;
  if (carried && !mine().pets.some((q) => q.id === carried)) carried = 0;
  const pet = drag?.moved && drag.what === 'pet' ? drag.pet : mine().pets.find((q) => q.id === carried), kind = pet?.kind ?? (drag?.moved && drag.what === 'new' ? drag.kind : shop);
  if (!kind) return l;
  const at = pad.active ? cell : drag?.moved ? cellAt(drag.x, drag.y - drag.lift) : hover && document.elementFromPoint(...hover) === board$ ? cellAt(...hover) : null;
  if (pet) l.drag = pet.id;
  if (at) l.ghost = { kind, lv: pet?.lv ?? 0, x: at[0], y: at[1], ok: pet ? true : !sim.petAt(ME, ...at) && mine().bytes >= ANIMALS[kind].cost && ramOf(mine()) + ANIMALS[kind].ram <= roomOf(mine()) };
  return l;
}
function tick(dt: number): void {
  const run = mode === 'play' || mode === 'title';
  if (run) {
    loop.steps(dt * (hurry && sim.s.phase === 'break' ? 14 : fast && mode === 'play' ? 2 : 1), step);
    if (mode === 'title' && sim.s.phase === 'break') sim.s.left = 0;
    if (mode === 'title' && (sim.s.phase === 'over' || sim.s.wave > 16)) demo();
    // With the own lane safe, the host is where things happen.
    if (mode === 'play' && !chosen && atHome() && sim.s.phase === 'fight' && !sim.s.zones[zoneOf(ME)].length && sim.s.zones[hallOf(0)].some((b) => b.foe)) see({ hall: 0 });
    if (endIn > 0 && (endIn -= dt) <= 0) finish();
    if (toastFor > 0 && (toastFor -= dt) <= 0) $('toast').className = '';
  }
  view.draw(sim, mode === 'pause' ? 0 : dt, loop.between, look());
  if (mode === 'play') { hud(); view.map(map$, sim, place, ME); }
}
const loop = new Loop((dt) => { command(dt); tick(dt); }, HZ);

// ---- the page --------------------------------------------------------------------------------------------------
/** Upright phone, phone on its side, or a big screen. */
function fit(): void {
  if (!view) return;
  const up = innerHeight > innerWidth * 1.05, flat = !up && innerHeight < 560, b = document.body.classList;
  b.toggle('up', up); b.toggle('flat', flat); b.toggle('tabbed', up || flat);
  // On its side the lists share a rail; upright the button to begin goes to the top.
  const rail = $('rail') ?? Object.assign(make('div'), { id: 'rail' }), app = $('app');
  if (flat && !rail.isConnected) { app.append(rail); rail.append($('tabs'), $('side'), $('dock')); } else if (!flat && rail.isConnected) { app.append($('tabs'), $('side'), $('dock')); rail.remove(); }
  const home = up || flat ? $('top') : $('dock');
  if ($('go').parentElement !== home) home.append($('go'));
  const nest = up ? $('mid') : $('side');
  if ($('mapbox').parentElement !== nest) nest.prepend($('mapbox'));
  const r = $('mid').getBoundingClientRect();
  if (r.width && r.height) view.size(r.width, r.height, up);
}
function turn(n: number): void { tab = n; T.tabs.forEach((_, i) => { document.body.classList.toggle(`t${i}`, i === n); $('tabs').children[i]?.setAttribute('aria-pressed', String(i === n)); }); }
function bar(): void {
  $('shop').replaceChildren(...SQUAD[mine().squad].map((k, i) => {
    const b = make('button'), a = ANIMALS[k];
    b.dataset.kind = k;
    b.append(view.face(k), make('b', T.animals[k]), make('span', String(a.cost)), make('small', `${T.attacks[a.lv[0].attack]} · ${a.lv[0].range > 2 ? T.distant : T.near}`), make('em'));
    b.title = String(i + 1);
    b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') over = k; });
    b.addEventListener('pointerleave', () => { over = null; });
    b.addEventListener('click', (e) => { if (!e.detail) choose(k); });
    return b;
  }));
}
function picks(): void {
  const mark = () => { for (const [id, v] of [['squads', squad], ['levels', level]]) for (const b of Array.from($(id).querySelectorAll('button'))) b.setAttribute('aria-pressed', String(b.dataset.v === v)); };
  const add = (id: string, v: string, [name, about]: [string, string], fn: () => void, faces: Kind[] = []) => {
    const b = make('button');
    b.dataset.v = v;
    if (faces.length) { const f = make('div', '', 'faces'); f.append(...faces.map((k) => view.face(k))); b.append(f); }
    b.append(make('b', name), make('span', about));
    b.addEventListener('click', () => { sound.wake(); fn(); mark(); sound.play('pick'); });
    $(id).lastElementChild!.append(b);
  };
  for (const k of SQUADS) add('squads', k, T.squads[k], () => { squad = k; }, SQUAD[k]);
  for (const k of LEVELS) add('levels', k, T.levels[k], () => { level = k; });
  mark();
}

const img = new Image();
img.onload = () => {
  view = new View(board$, img);
  for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-t]'))) el.textContent = T[el.dataset.t as 'title'];
  for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-label]'))) { const s = T[el.dataset.label as 'title']; el.setAttribute('aria-label', s); if (el.id !== 'board') el.title = s; }
  // On the website, <html data-hall> says where the list of games is.
  const { hall } = document.documentElement.dataset;
  for (const a of Array.from(document.querySelectorAll<HTMLAnchorElement>('a.hall'))) { a.hidden = !hall; if (hall) a.href = hall; }
  T.tabs.forEach((t, i) => { const b = make('button', t); b.addEventListener('click', () => { turn(i); sound.play('pick'); }); $('tabs').append(b); });
  HIRES.forEach((h, n) => { const b = make('button'), s = make('span', ' '); s.append(make('i')); const u = make('u'); u.hidden = true; b.append(mug(h.foe), make('b', T.foes[h.foe]), s, u); b.title = `${'QWERASDF'[n]}　${T.incoming}`; b.addEventListener('click', () => hire(n)); $('hires').append(b); });
  eco.forEach((fn, i) => { const b = make('button'), s = make('span'); s.append(make('i', '', 'y'), ' ', make('i', '', 'c')); b.append(make('b'), s, make('small')); b.title = 'BNGHJK'[i]; b.addEventListener('click', () => { fn(); pulse(b); }); $('eco').append(b); });
  picks(); keys(); loudness(); score(); turn(0);
  for (const [id, fn] of [['start', () => start()], ['again', () => start()], ['restart', () => start()], ['resume', resume], ['leave', leave], ['leave2', leave], ['pause', pause], ['fast', speed], ['go', go], ['raise', raise], ['sell', sell], ['home', () => see(atHome() ? { hall: 0 } : { lane: ME }, true)]] as [string, () => void][]) $(id).addEventListener('click', fn);
  for (const b of Array.from(document.querySelectorAll('.mute'))) b.addEventListener('click', mute);
  demo();
  show('title');
  addEventListener('resize', fit);
  for (const ms of [100, 500, 1500]) setTimeout(fit, ms);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  // For the tests: a look inside, and a way to turn the clock by hand.
  (window as unknown as Record<string, unknown>).__legion = {
    get sim() { return sim; }, get mode() { return mode; }, get view() { return view; }, get shop() { return shop; }, get picked() { return picked; }, get place() { return place; }, get tab() { return tab; }, get cell() { return cell; }, get drawer() { return drawer; },
    ME, start, step, tick, see, YARD, top, byHand() { loop.stop(); }, helper() { bots.push(new Bot(ME, MINDS.normal, 5)); },
  };
  loop.start();
};
img.src = SHEET;

