// The page around Full Stack: the map, the fight with its cards, everything one can win or buy, and the pace.
import { Loop, Menu, Nudges, Pad, keep, kept, onPress } from '../engine';
import POSES from 'virtual:poses';
import { cardArt, cookieArt, plugArt } from './art';
import { fightMove } from './bot';
import { def, values, type Card, type CardId } from './cards';
import { Fight, POWER, RAGE, type Event } from './fight';
import { BOSS, EASY, ELITES, HARD, type Foe, type FoeId } from './foes';
import { drawFoe } from './looks';
import { ROWS } from './map';
import { ANYTIME, COOKIES, EVENTS, Game, PLUGS, type Act, type PlugId, type State } from './rules';
import { sound } from './sound';
import { BETTER, CARD_TEXT, COOKIE_TEXT, EVENT_TEXT, FOE_TEXT, PLUG_TEXT, T, WHEEL } from './words';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
type Pose = keyof typeof POSES;
const KEY = 'fullstack';

// ---- what is kept ---------------------------------------------------------------------------------
const last = kept(KEY);
sound.muted = last.muted === true;
/** How often this player has been told each hint. */
let told = Array.isArray(last.told) ? (last.told as number[]) : [];
let left: State | null = whole(last.run) ? (last.run as State) : null;
function whole(s: unknown): boolean {
  const r = s as State | null;
  return !!r && r.v === 1 && Array.isArray(r.deck) && Array.isArray(r.map) && r.map.length === ROWS && r.hp > 0 && r.deck.every((c) => c.id in CARD_TEXT) && r.plugs.every((p) => p in PLUGS) && r.cookies.every((c) => c in COOKIES) && (!r.event || EVENTS.includes(r.event.id));
}
const save = () => keep(KEY, { muted: sound.muted, told, run: game && !['won', 'lost'].includes(game.s.phase) ? game.s : left });

let game: Game | null = null;
/** The card that is picked: its place in the hand, -1 for the clipboard. */
let sel: number | null = null;
/** The foe that is pointed at. */
let tgt = 0;
/** The cookie that waits for a foe. */
let eating = -1;
/** Seconds until the next thing happens by itself, and what that is. */
let wait = 0;
let then: (() => void) | null = null;
/** Where the page is still showing something that is over. */
let still = false;
let chosen: number | null = null;
let shown = new Set<number>();
let hint = '';

// ---- making things --------------------------------------------------------------------------------
type Child = Node | string | null | false | undefined;
function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', ...kids: Child[]): HTMLElementTagNameMap[K] { const e = document.createElement(tag); if (cls) e.className = cls; for (const k of kids) if (k) e.append(k); return e; }
function button(cls: string, go: () => void, ...kids: Child[]): HTMLButtonElement { const b = el('button', cls, ...kids); b.type = 'button'; b.onclick = go; return b; }
function svg(path: string, cls = '', box = '0 0 24 24'): SVGElement { const d = document.createElement('div'); d.innerHTML = `<svg viewBox="${box}" class="${cls}" aria-hidden="true">${path}</svg>`; return d.firstChild as SVGElement; }
const ICON = {
  heart: '<path d="M12 21 3 12a5.600 5.600 0 0 1 9-6.500A5.600 5.600 0 0 1 21 12z"/>',
  sword: '<path d="M4 20l4-4M6 13l5 5M9 15 20 4V2h-2L7 13z" fill="none" stroke="#c4164f" stroke-width="3"/>',
  shield: '<path d="M12 2l8 3v7c0 5-4 8-8 10-4-2-8-5-8-10V5z" fill="#4b7bff"/>',
  up: '<path d="M12 3 4 12h5v8h6v-8h5z" fill="#c2410c"/>', plus: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" fill="#13805c"/>', open: '<path d="M12 2 2 21h20zM11 9h2v6h-2zm0 7.500h2v2h-2z" fill="#6b3fd4" fill-rule="evenodd"/>', skull: '<path d="M12 2a9 9 0 0 0-5 16v3h10v-3a9 9 0 0 0-5-16zM8.500 9.500a2 2 0 1 1 0 4 2 2 0 0 1 0-4zm7 0a2 2 0 1 1 0 4 2 2 0 0 1 0-4z" fill="#6b3fd4" fill-rule="evenodd"/>',
  arrow: '<path d="M4 12h15M13 5l7 7-7 7"/>',
};
const SPOT = { fight: '', elite: '<path d="M4 8l4 4 4-7 4 7 4-4v11H4z" fill="none"/>', event: '<path d="M8 8a4 4 0 1 1 6 3.500c-1.500 1-2 1.500-2 3M12 18.500v.500" fill="none"/>', shop: '<path d="M3 5h3l2 10h10l2-7H7M9 19.500v.1M17 19.500v.1" fill="none"/>', rest: '<path d="M5 12a7 7 0 1 0 2.500-5.300M5 4v4.500h4.500" fill="none"/>', load: '<path d="M12 3v11M7 10l5 5 5-5M4 20h16" fill="none"/>' };
function pose(p: Pose): HTMLImageElement { const i = new Image(58, 68); i.src = POSES[p]; i.className = 'pose'; i.alt = ''; i.draggable = false; return i; }
/** Texts of words.ts with their numbers and explained words. */
function rich(text: string, tag: 'p' | 'span' = 'p'): HTMLElement {
  const e = el(tag, 'rich'), line = el('span');
  for (const bit of text.split(/(\[[^\]]*\]|<[^>]*>)/)) {
    if (bit[0] === '[') { const how = bit[1] === '+' ? 'more' : bit[1] === '-' ? 'less' : ''; line.append(el('b', how, bit.slice(how ? 2 : 1, -1))); } else if (bit[0] === '<') line.append(el('i', '', bit.slice(1, -1))); else line.append(bit);
  }
  e.append(line);
  return e;
}
const termsOf = (text: string) => [...new Set([...text.matchAll(/<([^>]*)>/g)].map((m) => m[1]))].filter((t) => T.terms[t]);
const nameOf = (id: CardId, up = false) => CARD_TEXT[id][0] + (up ? '+' : '');
/** What a card says now. In a fight its damage is what it would really do. */
function says(c: Card, f: Fight | null, pasted = false, at?: Foe): string {
  const v = values(c), d = def(c.id);
  let text = (c.up && BETTER[c.id]) || CARD_TEXT[c.id][1];
  if (d.kind === 'hit') {
    let n = v[0];
    if (f) { f.card = c; f.pasting = pasted; n = f.preview(d.base!(f, v), at); f.card = null; f.pasting = false; }
    text = text.replace('{d}', `[${n > v[0] ? '+' : n < v[0] ? '-' : ''}${n}]`);
  }
  return text.replace(/\{(\d)\}/g, (_, i) => `[${v[+i]}]`);
}
function keyCap(c: Card, o: { f?: Fight | null; pasted?: boolean; at?: Foe; go?: () => void } = {}): HTMLElement {
  const d = def(c.id), f = o.f ?? null, cost = f ? f.cost(c, !!o.pasted) : (c.up ? d.cost2 : undefined) ?? d.cost;
  const text = says(c, f, o.pasted, o.at);
  const cls = `key ${d.kind}${c.up ? ' up' : ''}`;
  const inner = el('span', '', el('span', `cost${f && cost > f.s.power ? ' off' : cost < d.cost ? ' free' : ''}`, d.dead ? '×' : String(cost)), el('span', 'name', nameOf(c.id, c.up)), cardArt(c.id), rich(text), el('small', '', d.rare ? `${T.rares[d.rare]}${T.kinds[d.kind]}` : T.kinds[d.kind]));
  const e = o.go ? button(cls, o.go, inner) : el('div', cls, inner);
  e.setAttribute('aria-label', `${nameOf(c.id, c.up)}，${T.power} ${cost}。${text.replace(/[[\]<>]|(?<=\[)[+-]/g, '')}`);
  return e;
}
function gift(art: HTMLElement, name: string, text: string, go?: () => void): HTMLElement { const kids = [art, el('b', 'n', name), rich(text)]; const e = go ? button('gift dark', go, ...kids) : el('div', 'gift dark', ...kids); return e; }

// ---- explanations beside things ---------------------------------------------------------------------
let popFor: Element | null = null;
function pop(at: Element, head: string, texts: string[], more?: HTMLElement): void {
  const p = $('pop');
  popFor = at;
  p.className = 'dark';
  const terms = [...new Set(texts.flatMap(termsOf))];
  p.replaceChildren(...[head && el('h3', '', head), ...texts.map((t) => rich(t)), ...terms.map((t) => { const e = el('p', 't', el('b', '', `${t}：`), T.terms[t]); return e; }), more].filter((x): x is HTMLElement => !!x));
  p.hidden = false;
  const r = at.getBoundingClientRect(), w = p.offsetWidth, h = p.offsetHeight;
  const y = r.bottom + 10 + h < innerHeight ? r.bottom + 10 : r.top - 10 - h;
  p.style.left = `${Math.max(10, Math.min(innerWidth - w - 10, r.left + r.width / 2 - w / 2))}px`;
  p.style.top = `${Math.max(8, Math.min(innerHeight - h - 8, y))}px`;
}
function unpop(): void { $('pop').hidden = true; popFor = null; if (eating < 0) for (const b of $('cookies').children) b.classList.remove('on'); }
/** Shows `what` while the mouse is on it, after a tap, or when it is focused. */
function explain(e: HTMLElement, what: () => [head: string, texts: string[]]): void {
  const show = () => { const [h, t] = what(); if (h || t.length) pop(e, h, t); };
  e.addEventListener('pointerenter', (x) => { if (x.pointerType === 'mouse' && !drag) show(); });
  e.addEventListener('pointerleave', (x) => { if (x.pointerType === 'mouse' && popFor === e && !$('pop').querySelector('button')) unpop(); });
  e.addEventListener('focus', () => { if (pad.active) show(); });
  e.addEventListener('blur', (x) => { if (popFor === e && !$('pop').contains(x.relatedTarget as Node | null)) unpop(); });
}

// ---- the bar --------------------------------------------------------------------------------------
function drawBar(): void {
  const g = game!, s = g.s;
  $('hp').replaceChildren(svg(ICON.heart), `${s.hp} / ${s.max}`);
  $('gold').textContent = `${T.gold} ${s.gold}`;
  $('cookies').replaceChildren(...Array.from({ length: g.room }, (_, i) => {
    const id = s.cookies[i];
    if (!id) return el('span');
    const b = button(i === eating ? 'on' : '', () => offer(b, i), cookieArt(id));
    b.setAttribute('aria-label', COOKIE_TEXT[id][0]);
    explain(b, () => [COOKIE_TEXT[id][0], [COOKIE_TEXT[id][1]]]);
    return b;
  }));
  $('plugs').replaceChildren(...s.plugs.map((id) => { const b = button('', () => pop(b, PLUG_TEXT[id][0], [PLUG_TEXT[id][1]]), plugArt(id)); b.setAttribute('aria-label', PLUG_TEXT[id][0]); explain(b, () => [PLUG_TEXT[id][0], [PLUG_TEXT[id][1]]]); return b; }));
  $('where').textContent = `${T.layer} ${T.station(Math.max(1, g.row))}`;
  $('b-deck').replaceChildren(`${T.deck} ${s.deck.length}`, cap('l1'));
  $('b-menu').replaceChildren(T.menu, cap('menu'));
}
const cap = (b: 'l1' | 'menu' | 'west' | 'north' | 'yes' | 'no') => { const k = el('kbd', '', pad.cap(b)); k.dataset.cap = b; return k; };
/** What can be done with a cookie. */
function offer(b: HTMLElement, i: number): void {
  if (still) return;
  if (eating === i) { eating = -1; unpop(); refresh(); return; }
  const g = game!, id = g.s.cookies[i], aim = COOKIES[id];
  const mine = !!g.fight && g.fight.s.at < 0;
  const ok = g.fight ? mine && (id !== 'lucky' || !!g.fight.s.clip) : ANYTIME.includes(id) && g.s.phase !== 'pick';
  const row = el('div', 'row');
  if (ok) row.append(button('', () => { unpop(); if (aim) { eating = i; sel = null; say(T.throwAt); refresh(); } else { sound.play(id === 'oat' ? 'heal' : 'gift'); act({ do: 'eat', i, t: 0 }); } }, T.eat));
  row.append(button('quiet', () => { unpop(); act({ do: 'drop', i }); }, T.drop));
  pop(b, COOKIE_TEXT[id][0], ok ? [COOKIE_TEXT[id][1]] : [COOKIE_TEXT[id][1], id === 'lucky' && mine ? T.needClip : g.fight ? T.enemy : T.notNow], row);
  b.classList.add('on');
  if (pad.active) row.querySelector('button')!.focus();
}

// ---- going on --------------------------------------------------------------------------------------
function later(secs: number, go: () => void): void { wait = secs; then = go; }
/** Does something in the game and shows what came of it. */
function act(a: Act): boolean {
  const g = game!;
  if (still) return false;
  const f = g.fight, hp = g.s.hp, stood = g.s.phase;
  if (!g.act(a)) { sound.play('no'); return false; }
  save();
  if (f) {
    sel = null; eating = -1;
    const over = !g.fight || g.s.phase === 'lost';
    if (over) {
      // The last blow is still to be seen.
      still = true;
      drawBar();
      play(g.events, f);
      if (g.s.phase === 'lost') heroPose('down', 9);
      later(g.s.phase === 'lost' ? 1.7 : g.s.phase === 'won' ? 1.8 : 1.1, () => { still = false; if (g.s.phase === 'won' || g.s.phase === 'lost') { left = null; save(); } sound.play(g.s.phase === 'lost' ? 'lost' : 'won'); enter(); });
      return true;
    }
    if (a.do === 'end') hint = '';
    drawFight();
    play(g.events, f);
    advise();
    if (g.fight!.s.at >= 0) later(a.do === 'end' ? 0.45 : 0.75, () => act({ do: 'step' }));
    return true;
  }
  if (g.s.hp > hp) sound.play('heal');
  if (g.s.phase !== stood) chosen = null;
  enter(stood !== g.s.phase);
  return true;
}
/** Shows where the game is now. */
function enter(fresh = true): void {
  const g = game!;
  if (fresh) { unpop(); eating = -1; sel = null; }
  drawBar();
  if (g.s.phase === 'fight') {
    shown.clear(); tgt = 0; hint = '';
    buildFight();
    drawFight();
    advise();
    if (g.fight!.s.at >= 0) later(0.6, () => act({ do: 'step' }));
    if (fresh) sound.play('go');
    return;
  }
  const view = { map: drawMap, loot: drawLoot, shop: drawShop, rest: drawRest, event: drawEvent, pick: drawPick, won: drawEnd, lost: drawEnd }[g.s.phase];
  const at = $('view').firstElementChild?.scrollTop ?? 0;
  $('view').replaceChildren(view());
  if (g.s.phase === 'map') toHere(); else if (!fresh) $('view').firstElementChild!.scrollTop = at;
}
/** Draws the same again, for a picked card or another gamepad. */
function refresh(): void { if (!game || $('run').hidden || still) return; drawBar(); if (game.s.phase === 'fight') drawFight(); else enter(false); }

// ---- the map --------------------------------------------------------------------------------------
const NS = 'http://www.w3.org/2000/svg';
function drawMap(): HTMLElement {
  const g = game!, s = g.s, ways = g.ways(), here = g.row - 1, way = el('div');
  way.id = 'way';
  const lines = document.createElementNS(NS, 'svg');
  // Across a unit is a column, upwards it is a row.
  lines.setAttribute('viewBox', '0 0 7 100'); lines.setAttribute('preserveAspectRatio', 'none');
  // From the middle of one to the middle of the next, below the stops themselves.
  const up = (y: number) => 100 - ((y + 0.53) / 9.8) * 100;
  const wire = (x0: number, y0: number, x1: number, cls: string) => { const p = document.createElementNS(NS, 'path'), a = up(y0), b = up(y0 + 1); p.setAttribute('d', `M${x0 + 0.5} ${a}V${(a + b) / 2}H${x1 + 0.5}V${b}`); p.setAttribute('class', cls); if (cls) lines.append(p); else lines.prepend(p); };
  s.map.forEach((row, y) => row.forEach((a, i) => { for (const j of a.to) wire(a.x, y, y + 1 < ROWS ? s.map[y + 1][j].x : 3, s.path[y] === i && s.path[y + 1] === j ? 'went' : y === here && s.path[y] === i ? 'may' : ''); }));
  way.append(lines);
  s.map.forEach((row, y) => row.forEach((a, i) => {
    const may = y === g.row && ways.includes(i);
    const b = button(`stop ${a.kind}${s.path[y] === i ? (y === here ? ' here' : ' past') : ''}${may ? ' may' : ''}`, () => { sound.play('pick'); act({ do: 'go', to: i }); }, el('span', '', SPOT[a.kind] ? svg(SPOT[a.kind]) : null, T.stops[a.kind]));
    b.style.setProperty('--x', String(a.x)); b.style.setProperty('--y', String(y));
    b.disabled = !may;
    b.title = T.stopTips[a.kind];
    b.setAttribute('aria-label', `${T.station(y + 1)}，${T.stops[a.kind]}`);
    if (may && i === ways[0]) b.dataset.first = '';
    way.append(b);
  }));
  const top = button(g.row === ROWS ? 'may' : '', () => { sound.play('fury'); act({ do: 'go', to: 0 }); }, foePic('trapSub'), T.bossName);
  top.id = 'boss'; top.disabled = g.row !== ROWS;
  way.append(top);
  if (here >= 0) { const me = pose('0'); me.id = 'me-map'; me.style.setProperty('--x', String(s.map[here][s.path[here]].x)); me.style.setProperty('--y', String(here)); way.append(me); }
  const side = el('div', '', el('h2', '', T.map), ...T.layers.map(([a, b], i) => el('div', `layer${i === 2 ? ' now' : ''}`, el('span', '', a), el('span', '', b))), el('p', '', T.mapLead), el('p', '', T.bossAt(ROWS + 1 - g.row)), legend());
  side.id = 'side';
  const roll = el('div', '', way), all = el('div', '', roll, side);
  roll.id = 'scroll'; all.id = 'map';
  return all;
}
function legend(): HTMLElement { const k = el('div', '', ...(Object.keys(T.stops) as (keyof typeof T.stops)[]).map((s) => { const u = el('u', `stop-c ${s}`); u.style.setProperty('--c', { fight: '#4b7bff', elite: '#ff3d7f', event: '#8a5cf0', shop: '#ffd43b', rest: '#2fc98a', load: '#ff8a3c' }[s]); return el('div', '', u, el('b', '', T.stops[s]), T.stopTips[s]); })); k.id = 'key'; return k; }
function toHere(): void { const box = $('scroll'), h = $('way').offsetHeight, y = h - ((game!.row + 0.6) / 9.4) * h; box.scrollTop = y - box.clientHeight * 0.55; }
function foePic(kind: FoeId): HTMLCanvasElement { const c = el('canvas'); drawFoe(c, { kind, hp: 99, max: 99, block: 0, hole: 0, lag: 0, boost: 0, spike: 0, turn: 0, last: '', move: { id: '' }, memo: 0 }); return c; }

// ---- a fight ---------------------------------------------------------------------------------------
let poseFor = 0;
function heroPose(p: Pose, secs: number): void { poseFor = secs; const i = document.querySelector<HTMLImageElement>('#hero .pose'); if (i) i.src = POSES[p]; }
const calm = (): Pose => (game?.fight && game.fight.s.rage >= RAGE ? 'up' : '0');
function buildFight(): void {
  const id = (e: HTMLElement, i: string) => { e.id = i; return e; };
  const page = id(el('div', '', ...[[7, 52], [5, 52], [4, 150], [4, 150], [4, 150], [8, 90], [4, 90]].map(([w, h]) => { const i = el('i'); i.style.cssText = `grid-column:span ${w};height:${h}px`; return i; })), 'page');
  const hero = id(el('div', '', pose(calm()), id(el('div', 'hp'), 'my-hp'), el('div', 'who', '蜜獾'), id(el('div'), 'rage'), id(el('div', 'marks'), 'my-marks')), 'hero');
  hero.firstElementChild!.classList.add('bob');
  const stage = id(el('div', '', page, id(el('div'), 'floor'), id(el('div', '', hero, id(el('div'), 'foes')), 'ring'), id(el('div'), 'runs'), id(el('div'), 'hint')), 'stage');
  stage.addEventListener('click', (e) => { if (!(e.target as HTMLElement).closest('.foe,button')) { if (sel !== null && !aims(sel)) go(sel); else if (eating >= 0) { eating = -1; refresh(); } else { unpop(); pick(null); } } });
  const end = id(button('big', () => endTurn(), T.end), 'end');
  const tray = id(el('div', '', id(el('div'), 'clip'), id(el('div'), 'hand'), id(el('p'), 'word'), id(el('div', '', id(el('div'), 'power'), end, id(el('div'), 'piles')), 'acts')), 'tray');
  $('view').replaceChildren(id(el('div', '', stage, tray), 'fight'));
  $('word').onclick = () => { const c = sel !== null ? cardAt(sel) : null, t = c ? termsOf(says(c, null)) : []; if (t.length) { pop($('word'), nameOf(c!.id, c!.up), t.map((x) => `<${x}>`)); for (const x of $('pop').querySelectorAll('.rich')) x.remove(); } };
  $('clip').onclick = (e) => { if (!(e.target as HTMLElement).closest('.key') && sel !== null && sel >= 0) cutIt(sel); };
}
const fight = () => game!.fight!;
const cardAt = (i: number): Card | null => (i < 0 ? fight().s.clip : fight().s.hand[i] ?? null);
const aims = (i: number) => { const c = cardAt(i); return !!c && !!def(c.id).aim; };
const mine = () => !!game?.fight && !still && fight().s.at < 0 && $('sheet').hidden && !$('run').hidden;
function living(): number[] { return fight().s.foes.map((e, i) => (e.hp > 0 ? i : -1)).filter((i) => i >= 0); }

function drawFight(): void {
  const f = fight(), s = f.s, my = s.at < 0;
  if (!(s.foes[tgt]?.hp > 0)) tgt = living()[0] ?? 0;
  $('fight').classList.toggle('fury', s.rage >= RAGE);
  const picked = sel !== null ? cardAt(sel) : null, aim = !!picked && !!def(picked.id).aim;
  // The player
  health($('my-hp'), game!.s.hp, game!.s.max, s.block);
  $('rage').replaceChildren(s.rage >= RAGE ? T.fury : `${T.rage} ${s.rage}`, ...Array.from({ length: RAGE }, (_, i) => el('i', i < s.rage ? 'on' : '')));
  explain($('rage'), () => ['', [`<怒气>`]]);
  $('my-marks').replaceChildren(...marks(s));
  if (poseFor <= 0) heroPose(calm(), 0);
  // The foes keep their places, so that nothing jumps when one is gone.
  const foes = $('foes');
  s.foes.forEach((e, i) => {
    let b = foes.children[i] as HTMLElement | undefined;
    if (!b) {
      const c = el('canvas');
      b = button('foe', () => onFoe(i), el('div', 'say'), c, el('div', 'hp'), el('div', 'who', FOE_TEXT[e.kind][0]), el('div', 'marks'));
      b.addEventListener('pointerenter', (x) => { if (x.pointerType === 'mouse' && mine() && fight().s.foes[i]?.hp > 0 && tgt !== i) { tgt = i; if (sel !== null || drag) drawAim(); } });
      explain(b, () => (sel !== null || eating >= 0 || !game?.fight || !(fight().s.foes[i]?.hp > 0) ? ['', []] : about(fight().s.foes[i])));
      foes.append(b);
    }
    if (e.hp <= 0) { b.classList.add('dead'); if (!still) setTimeout(() => b!.classList.add('shut'), 520); b.tabIndex = -1; return; }
    drawFoe(b.children[1] as HTMLCanvasElement, e);
    b.children[1].classList.add('bob');
    (b.children[1] as HTMLElement).style.animationDelay = `${-i * 0.5}s`;
    (b.children[0] as HTMLElement).replaceChildren(...intent(e));
    health(b.children[2] as HTMLElement, e.hp, e.max, e.block);
    b.children[4].replaceChildren(...marks(e));
    b.classList.toggle('acting', s.at === i);
    b.setAttribute('aria-label', about(e).flat().join('。').replace(/[[\]<>]/g, ''));
  });
  // The hand, closer together the more there are.
  const hand = $('hand');
  hand.replaceChildren(...s.hand.map((c, i) => {
    const k = keyCap(c, { f, at: i === sel && aim ? s.foes[tgt] : undefined, go: () => {} });
    k.dataset.i = String(i);
    k.classList.toggle('on', i === sel);
    k.classList.toggle('no', !my || !f.canPlay(c, false));
    if (!shown.has(c.n)) { k.classList.add('in'); k.style.setProperty('--i', String(i)); }
    grip(k, i);
    return k;
  }));
  shown = new Set(s.hand.map((c) => c.n));
  const clip = $('clip');
  const k = s.clip && keyCap(s.clip, { f, pasted: true, at: sel === -1 && aim ? s.foes[tgt] : undefined, go: () => {} });
  if (k) { k.dataset.i = '-1'; k.classList.toggle('on', sel === -1); k.classList.toggle('no', !my || !f.canPlay(s.clip, true)); grip(k, -1); }
  clip.replaceChildren(k || el('div', 'none', s.cut ? T.clipFull : T.clipEmpty), el('span', '', T.clip, sel !== null && sel >= 0 && f.canCut(sel) ? cap('west') : null));
  clip.classList.toggle('may', sel !== null && sel >= 0 && f.canCut(sel));
  $('power').replaceChildren(el('span', '', `${T.power} `), ...Array.from({ length: Math.max(POWER, s.power) }, (_, i) => el('i', i < s.power ? 'on' : '')));
  $('power').setAttribute('aria-label', `${T.power} ${s.power}`);
  const end = $<HTMLButtonElement>('end');
  end.disabled = !my;
  end.replaceChildren(my ? T.end : T.enemy, my ? cap('north') : '');
  $('piles').replaceChildren(button('', () => pile(T.drawPile, [...s.draw].sort((a, b) => a.id.localeCompare(b.id))), `${T.drawPile} ${s.draw.length}`), button('', () => pile(T.tossPile, s.toss), `${T.tossPile} ${s.toss.length}`));
  $('runs').replaceChildren(...Object.entries(s.runs).map(([id, n]) => { const b = button('', () => pop(b, CARD_TEXT[id as CardId][0], [CARD_TEXT[id as CardId][1].replaceAll('{0}', `[${n}]`)]), cardArt(id as CardId), String(n)); explain(b, () => [CARD_TEXT[id as CardId][0], [CARD_TEXT[id as CardId][1].replaceAll('{0}', `[${n}]`)]]); return b; }));
  squeeze();
  drawAim();
  drawHint();
}
/** Which foe is meant, and what the picked card says on small screens. */
function drawAim(): void {
  const f = fight(), i = drag ? drag.i : sel, c = i !== null ? cardAt(i) : null, aim = (!!c && !!def(c.id).aim) || eating >= 0;
  [...$('foes').children].forEach((b, n) => { b.classList.toggle('aim', aim && n === tgt && (!drag || drag.over === n)); b.classList.toggle('can', aim && !(n === tgt && !drag)); });
  const w = $('word');
  if (!c) { w.replaceChildren(); w.className = 'dark'; return; }
  w.className = 'dark';
  const at = def(c.id).aim ? f.s.foes[tgt] : undefined;
  w.replaceChildren(rich(`${nameOf(c.id, c.up)}：${says(c, f, i === -1, at)}`, 'span'));
  const on = document.querySelector('.key.on .rich');
  if (on && def(c.id).aim) on.replaceWith(rich(says(c, f, i === -1, at)));
}
function squeeze(): void {
  const h = $('hand'), n = h.children.length;
  if (!n) return;
  const w = (h.children[0] as HTMLElement).offsetWidth, gap = Math.min(10, (h.clientWidth - w * n - 8) / Math.max(1, n - 1));
  h.style.setProperty('--gap', `${gap}px`);
}
function health(e: HTMLElement, hp: number, max: number, block: number): void {
  e.className = `hp${block ? ' has' : ''}`;
  if (!e.firstElementChild) e.append(el('i'), el('b'));
  (e.children[0] as HTMLElement).style.setProperty('--p', String(hp / max));
  e.children[1].textContent = `${hp} / ${max}`;
  e.querySelector('em')?.remove();
  if (block) e.append(el('em', '', String(block)));
}
function marks(o: { hole: number; lag: number; boost?: number; spike?: number }): HTMLElement[] { return (['hole', 'lag', 'boost', 'spike'] as const).filter((m) => o[m]).map((m) => el('span', m, `${T.marks[m]} ${o[m]}`)); }
/** What it is about to do, in signs and numbers. */
function intent(e: Foe): HTMLElement[] {
  const t = fight().threat(e), m = e.move, out: HTMLElement[] = [];
  const sign = (icon: keyof typeof ICON, text = '', cls = '') => out.push(el('span', cls, svg(ICON[icon]), text));
  if (t) sign('sword', t.times > 1 ? `${t.n}×${t.times}` : String(t.n), 'hurts');
  if (m.block) sign('shield', String(m.block));
  if (m.heal) sign('plus', String(m.heal));
  if (m.boost) sign('up', String(m.boost));
  if (m.hole || m.lag || m.ads || m.plant || m.blow || m.drain) sign('skull');
  if (m.open) sign('open', T.intent.open);
  return out;
}
function about(e: Foe): [string, string[]] {
  const f = fight(), m = e.move, t = f.threat(e), bits: string[] = [];
  if (t) bits.push(t.times > 1 ? `打你 [${t.n}] 点，共 [${t.times}] 下` : `打你 [${t.n}] 点`);
  if (m.perAd) bits.push('你牌里每有一张<广告>就更疼');
  if (m.block) bits.push(`上 [${m.block}] 点<护盾>`);
  if (m.heal) bits.push(`回 [${m.heal}] 点血`);
  if (m.boost) bits.push(`<超频>加 [${m.boost}]`);
  if (m.hole) bits.push(`给你 [${m.hole}] 层<漏洞>`);
  if (m.lag) bits.push(`给你 [${m.lag}] 层<卡顿>`);
  if (m.ads) bits.push(`往弃牌堆塞 [${m.ads}] 张<广告>`);
  if (m.plant) bits.push('往<剪贴板>里塞一张<广告>');
  if (m.blow) bits.push('把<剪贴板>里的牌吹到弃牌堆');
  if (m.drain) bits.push(`下回合你少 [${m.drain}] 格电`);
  if (m.open) bits.push(`动不了，露出 [${m.open}] 层<漏洞>`);
  const more = [e.hole && `<漏洞> [${e.hole}]`, e.lag && `<卡顿> [${e.lag}]`, e.boost && `<超频> [${e.boost}]`, e.spike && `<带刺> [${e.spike}]`].filter(Boolean).join('，');
  const own = { allowBox: '倒下时会叫来两个小弹窗', deadLink: '另一头断了，它会短路变强', fillText: '每掉 7 点血就少一个字母，少打一下' }[e.kind as string];
  return [FOE_TEXT[e.kind][0], [`${FOE_TEXT[e.kind][1][m.id]}：${bits.join('，')}`, ...(own ? [own] : []), ...(more ? [more] : [])]];
}
function say(t: string): void { hint = t; }
function drawHint(): void { const h = $('hint'); h.textContent = hint; h.hidden = !hint; }
/** A word of advice in the first fights. */
function advise(): void {
  const s = game?.fight?.s;
  if (!s || s.at >= 0) return;
  const n = s.turn === 1 && game!.s.tally.fights === 0 && !s.pastes && s.power === POWER ? 0 : s.rage >= RAGE ? 2 : !s.clip && !s.cut && s.hand.length && s.power <= 1 ? 1 : -1;
  if (n < 0 || (told[n] ?? 0) >= 3) return;
  if (hint !== T.hints[n]) { told = [0, 1, 2].map((i) => (told[i] ?? 0) + +(i === n)); say(T.hints[n]); drawHint(); }
}

// ---- playing cards ----------------------------------------------------------------------------------
interface Drag { i: number; id: number; x: number; y: number; on: boolean; ghost: HTMLElement | null; over: number | 'clip' | 'up' | null; was: boolean; from: DOMRect }
let drag: Drag | null = null;
function pick(i: number | null): void {
  if (i === sel) return;
  sel = i;
  eating = -1;
  if (i !== null) { sound.play('pick'); hint = ''; unpop(); }
  drawFight();
}
function why(c: Card, pasted: boolean): string { return def(c.id).dead ? T.dead : fight().cost(c, pasted) > fight().s.power ? T.noPower : ''; }
/** Plays the card in that place, at the foe that is pointed at. */
function go(i: number, t = tgt): void {
  const c = cardAt(i);
  if (!mine() || !c) return;
  const no = why(c, i < 0);
  if (no) { sound.play('no'); say(no); drawHint(); return; }
  hint = '';
  const attack = def(c.id).kind === 'hit', big = attack && (fight().s.rage >= RAGE || def(c.id).cost > 1);
  sound.play('play');
  if (act({ do: 'play', i, t })) heroPose(attack ? (big ? 'slam' : 'hit') : 'trick', 0.36);
}
function cutIt(i: number): void { if (!mine()) return; if (!fight().canCut(i)) { sound.play('no'); say(T.clipFull); drawHint(); return; } sound.play('cut'); hint = ''; act({ do: 'cut', i }); }
function endTurn(): void { if (!mine()) return; hint = ''; unpop(); act({ do: 'end' }); }
function onFoe(i: number): void {
  if (!mine() || !(fight().s.foes[i]?.hp > 0)) return;
  tgt = i;
  if (eating >= 0) { sound.play('play'); act({ do: 'eat', i: eating, t: i }); return; }
  if (sel !== null) { go(sel, i); return; }
  const b = $('foes').children[i];
  pop(b, ...about(fight().s.foes[i]));
}
/** A card can be dragged to where it should go, or tapped and then what it is for. */
function grip(k: HTMLElement, i: number): void {
  k.addEventListener('pointerdown', (e) => {
    if (e.button || !mine() || drag) return;
    drag = { i, id: e.pointerId, x: e.clientX, y: e.clientY, on: false, ghost: null, over: null, was: sel === i, from: k.getBoundingClientRect() };
    e.preventDefault();
  });
  // For the keyboard, whose clicks have no detail.
  k.onclick = (e) => { if (!e.detail && !drag && mine()) tap(i, sel === i); };
  k.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'mouse' || drag || !mine()) return; const c = cardAt(i), t = c ? termsOf(says(c, null)) : []; if (t.length) pop(k, '', t.map((x) => `<${x}>`)); const p = $('pop'); if (t.length) { for (const x of p.querySelectorAll('.rich')) x.remove(); p.style.top = `${Math.max(8, k.getBoundingClientRect().top - p.offsetHeight - 26)}px`; } });
  k.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && popFor === k) unpop(); });
}
function tap(i: number, was: boolean): void {
  if (!was) { pick(i); if (why(cardAt(i)!, i < 0)) { say(why(cardAt(i)!, i < 0)); drawHint(); } return; }
  if (!aims(i) || living().length === 1) go(i, living()[0]); else { say(T.pickFoe); drawHint(); }
}
document.body.addEventListener('pointermove', (e) => {
  const d = drag;
  if (!d || e.pointerId !== d.id) return;
  if (!d.on) {
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 9) return;
    const from = document.querySelector<HTMLElement>(`#fight .key[data-i="${d.i}"]`);
    if (!from) { drag = null; return; }
    d.on = true;
    sel = null; eating = -1; hint = '';
    drawFight();
    const key = document.querySelector<HTMLElement>(`#fight .key[data-i="${d.i}"]`)!;
    d.ghost = key.cloneNode(true) as HTMLElement;
    // A clone of a canvas is empty.
    d.ghost.querySelector('canvas')!.replaceWith(cardArt(cardAt(d.i)!.id));
    d.ghost.classList.remove('in', 'on');
    d.ghost.classList.add('drag');
    d.ghost.style.width = `${d.from.width}px`; d.ghost.style.height = `${d.from.height}px`;
    // Its rules for small screens hang on where it is.
    const home = el('div'); home.id = 'hand'; home.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;z-index:20'; home.append(d.ghost);
    $('fight').append(home);
    key.classList.add('away');
    unpop();
  }
  d.ghost!.style.transform = `translate(${e.clientX - d.from.width / 2}px,${e.clientY - d.from.height * 0.6}px) scale(.86)`;
  const at = document.elementFromPoint(e.clientX, e.clientY), foe = at?.closest('.foe'), was = d.over;
  const tray = $('tray').getBoundingClientRect();
  d.over = foe ? [...$('foes').children].indexOf(foe) : at?.closest('#clip') ? 'clip' : e.clientY < tray.top - 8 ? 'up' : null;
  // One foe needs no aiming.
  if (d.over === 'up' && aims(d.i)) { const l = living(); if (l.length === 1) d.over = l[0]; else { let best = -1, far = 130; for (const n of l) { const r = $('foes').children[n].getBoundingClientRect(), m = Math.hypot(Math.max(r.left - e.clientX, 0, e.clientX - r.right), Math.max(r.top - e.clientY, 0, e.clientY - r.bottom)); if (m < far) { far = m; best = n; } } if (best >= 0) d.over = best; } }
  if (d.over !== was) { if (typeof d.over === 'number') tgt = d.over; $('clip').classList.toggle('over', d.over === 'clip'); drawAim(); }
});
function drop(e: PointerEvent, done: boolean): void {
  const d = drag;
  if (!d || e.pointerId !== d.id) return;
  drag = null;
  d.ghost?.parentElement!.remove();
  if (!mine()) return;
  if (!d.on) { if (done) tap(d.i, d.was); return; }
  $('clip').classList.remove('over');
  const over = done ? d.over : null;
  if (over === 'clip' && d.i >= 0) cutIt(d.i);
  else if (typeof over === 'number') go(d.i, over);
  else if (over === 'up' && !aims(d.i)) go(d.i);
  if (mine()) drawFight();
}
document.body.addEventListener('pointerup', (e) => drop(e, true));
document.body.addEventListener('pointercancel', (e) => drop(e, false));
// On the body, not the window: Safari on phones sends no touches into a frame that only listens on its window.
document.body.addEventListener('touchstart', () => sound.wake(), { passive: true });
// After a card has been dragged, Chrome gives no click for the next tap. So a tap on a button counts by itself.
let pressed: { b: HTMLElement; x: number; y: number } | null = null;
document.body.addEventListener('pointerdown', (e) => {
  const b = e.pointerType === 'touch' && e.isPrimary && (e.target as HTMLElement).closest<HTMLElement>('button, #clip');
  pressed = b && !b.matches('#hand .key, #clip .key') ? { b, x: e.clientX, y: e.clientY } : null;
});
// It has become a scroll.
document.body.addEventListener('pointercancel', () => { pressed = null; });
document.body.addEventListener('touchend', (e) => {
  const t = e.changedTouches[0], p = pressed, b = p?.b;
  pressed = null;
  if (!p || !b || drag || e.touches.length || !t || Math.hypot(t.clientX - p.x, t.clientY - p.y) > 12 || (b as HTMLButtonElement).disabled || !b.contains(document.elementFromPoint(t.clientX, t.clientY)) || (e.target as HTMLElement).closest('.key')) return;
  e.preventDefault();
  b.click();
}, { passive: false });
document.body.addEventListener('pointerdown', (e) => { sound.wake(); if (!$('pop').hidden && !(e.target as HTMLElement).closest('#pop,#cookies,#plugs,#word,.foe')) unpop(); });

// ---- what has happened -------------------------------------------------------------------------------
function fly(at: Element | null | undefined, text: string, cls: string, secs: number, off = 0): void {
  if (!at) return;
  const r = at.getBoundingClientRect();
  if (!r.width) return;
  const e = el('div', `fx ${cls}`, text);
  e.style.left = `${r.left + r.width / 2 + off}px`; e.style.top = `${r.top + r.height * 0.4}px`;
  e.style.animationDelay = `${secs}s`; e.style.animationFillMode = 'both';
  document.body.append(e);
  setTimeout(() => e.remove(), secs * 1000 + 900);
}
const soon = (secs: number, go: () => void) => (secs > 0 ? setTimeout(go, secs * 1000) : go());
function again(e: Element | null | undefined, cls: string): void { if (!e) return; e.classList.remove('bob', cls); void (e as HTMLElement).offsetWidth; e.classList.add(cls); setTimeout(() => { e.classList.remove(cls); e.classList.add('bob'); }, 340); }
/** Lets everything be seen and heard, blow by blow. */
function play(events: Event[], f: Fight): void {
  let t = 0, side = 0;
  const foe = (i: number) => document.getElementById('foes')?.children[i]?.children[1], me = document.querySelector('#hero .pose');
  for (const e of events) {
    const now = t;
    switch (e.k) {
      case 'hit': {
        if (e.to < 0) break;
        side = side ? -side : 22;
        fly(foe(e.to), e.n ? String(e.n) : T.marks.block, e.n ? `dmg${e.fury ? ' fury' : ''}` : 'shield', now, side * 0.7);
        soon(now, () => { again(foe(e.to), 'shake'); sound.play(!e.n ? 'stop' : e.fury || e.n >= 16 ? 'smash' : 'hit'); });
        t += 0.11;
        break;
      }
      case 'hurt':
        side = side ? -side : 22;
        fly(me, e.n ? `-${e.n}` : T.marks.block, e.n ? 'dmg' : 'shield', now, side * 0.7);
        soon(now, () => { if (e.n) again(me, 'shake'); sound.play(e.n ? 'hurt' : 'stop'); });
        t += 0.12;
        break;
      case 'act': fly(foe(e.to), FOE_TEXT[f.s.foes[e.to].kind][1][e.id] ?? '', 'odd', now); again(foe(e.to), 'lunge'); break;
      case 'block': fly(e.to < 0 ? me : foe(e.to), `+${e.n}`, 'shield', now, -26); soon(now, () => sound.play('block')); break;
      case 'heal': if (e.n) { fly(e.to < 0 ? me : foe(e.to), `+${e.n}`, 'good', now); soon(now, () => sound.play('heal')); } break;
      case 'boost': fly(foe(e.to), `${T.marks.boost} +${e.n}`, 'odd', now + 0.1); soon(now, () => sound.play('rage')); break;
      case 'mark': fly(e.to < 0 ? me : foe(e.to), `${T.marks[e.mark!]} +${e.n}`, 'odd', now + 0.12, 14); soon(now + 0.1, () => sound.play('mark')); break;
      case 'rage': if (e.n > 1) soon(now, () => sound.play('rage')); break;
      case 'fury': fly(me, T.fury, 'dmg fury', now + 0.15); soon(now + 0.15, () => sound.play('fury')); break;
      case 'dead': soon(now, () => { $('foes')?.children[e.to]?.classList.add('dead'); sound.play('gone'); }); break;
      case 'ad': fly(e.clip ? $('clip') : $('piles'), `${CARD_TEXT.ad[0]} +${e.n}`, 'odd', now + 0.2); break;
      case 'blow': fly($('clip'), FOE_TEXT.loudAd[1].blast, 'odd', now); break;
      case 'turn': soon(now, () => sound.play('turn')); break;
    }
  }
}

// ---- what one wins, buys and meets --------------------------------------------------------------------
function panel(id: string, ...kids: Child[]): HTMLElement { const p = el('div', 'panel', ...kids); p.id = id; return p; }
const foot = (...kids: Child[]) => el('div', 'foot', ...kids);
function first<E extends HTMLElement>(e: E): E { e.dataset.first = ''; return e; }
function drawLoot(): HTMLElement {
  const g = game!, l = g.s.loot!, load = !l.gold && !l.cards.length && g.s.map[g.row - 1]?.[g.s.path[g.row - 1]]?.kind === 'load';
  const more = l.plugs.length || (l.cookie && g.s.cookies.length < g.room);
  return panel('loot', el('h2', '', l.gold ? T.won : load ? T.load : T.bookmarkGot), l.gold ? el('p', '', T.gotGold(l.gold)) : null,
    (l.plugs.length > 0 || !!l.cookie) && el('div', 'gifts',
      ...l.plugs.map((p, i) => gift(plugArt(p), PLUG_TEXT[p][0], PLUG_TEXT[p][1], () => { sound.play('gift'); act({ do: 'plug', i }); })),
      l.cookie && gift(cookieArt(l.cookie), COOKIE_TEXT[l.cookie][0], g.s.cookies.length < g.room ? COOKIE_TEXT[l.cookie][1] : T.cookieFull, () => { if (act({ do: 'cookie' })) sound.play('gift'); })),
    l.plugs.length > 1 ? el('p', '', T.loadLead) : null,
    l.cards.length ? el('h3', '', T.takeCard) : null,
    l.cards.length ? el('div', 'cards', ...l.cards.map((c, i) => keyCap(c, { go: () => { sound.play('gift'); act({ do: 'card', i }); if (!l.plugs.length && !(l.cookie && g.s.cookies.length < g.room)) act({ do: 'leave' }); } }))) : null,
    foot(button(l.cards.length || more ? 'plain' : 'big', () => { sound.play('go'); act({ do: 'leave' }); }, l.cards.length ? T.skip : T.go)));
}
function drawRest(): HTMLElement {
  const g = game!, some = g.choices('improve').length > 0;
  const take = (name: string, text: string, go: () => void, off = false) => { const b = button('take', go, el('b', '', name), text ? el('span', '', text) : null); b.disabled = off; return b; };
  return panel('rest', pose('0'), el('h2', '', T.rest), el('p', '', T.restLead), el('div', 'takes', take(T.nap(Math.min(g.nap, g.s.max - g.s.hp)), '', () => act({ do: 'nap' })), take(T.improve, some ? '' : T.improveNone, () => act({ do: 'improve' }), !some)));
}
function drawShop(): HTMLElement {
  const g = game!, s = g.s, sh = s.shop!;
  const ware = (i: number) => {
    const w = sh.wares[i], buy = () => { if (w.price > s.gold) { sound.play('no'); return; } if (w.cookie && s.cookies.length >= g.room) { sound.play('no'); return; } sound.play('gold'); act({ do: 'buy', i }); };
    const e = el('div', `ware${w.sold ? ' gone' : ''}`, w.card ? keyCap(w.card, { go: buy }) : w.plug ? gift(plugArt(w.plug), PLUG_TEXT[w.plug][0], PLUG_TEXT[w.plug][1], buy) : gift(cookieArt(w.cookie!), COOKIE_TEXT[w.cookie!][0], s.cookies.length < g.room ? COOKIE_TEXT[w.cookie!][1] : T.cookieFull, buy), el('span', `price${w.price > s.gold ? ' poor' : ''}`, String(w.price)));
    return e;
  };
  const ids = sh.wares.map((_, i) => i), del = button('plain', () => act({ do: 'remove' }), sh.removed ? T.removed : T.removeAt(g.removal));
  del.disabled = sh.removed || s.gold < g.removal;
  return panel('shop', el('h2', '', `${T.shop}，${T.gold} ${s.gold}`), el('div', 'cards', ...ids.filter((i) => sh.wares[i].card).map(ware)), el('div', 'gifts', ...ids.filter((i) => !sh.wares[i].card).map(ware)), foot(del, button('big', () => { sound.play('go'); act({ do: 'leave' }); }, T.leave)));
}
function drawEvent(): HTMLElement {
  const g = game!, e = g.s.event!, w = EVENT_TEXT[e.id];
  if (e.done < 0) return panel('event', el('h2', '', w.head), el('p', '', w.text), el('div', 'takes', ...w.take.map(([a, b], i) => { const x = button('take', () => act({ do: 'choose', i }), el('b', '', a), el('span', '', b)); x.disabled = !g.able(i); return x; })));
  const plug = e.note in PLUGS ? (e.note as PlugId) : null;
  const note = plug ? PLUG_TEXT[plug][0] : e.note.split(',').map((n) => CARD_TEXT[n as CardId]?.[0] ?? n).join('、');
  const after = (e.id === 'wheel' && !e.done ? (plug ? WHEEL.plug : e.note ? WHEEL.gold : WHEEL.nothing) : w.after[e.done]).replace('{note}', note);
  return panel('event', el('h2', '', w.head), el('p', '', after), plug ? el('div', 'gifts', gift(plugArt(plug), PLUG_TEXT[plug][0], PLUG_TEXT[plug][1])) : null, foot(button('big', () => { sound.play('go'); act({ do: 'leave' }); }, T.go)));
}
function drawPick(): HTMLElement {
  const g = game!, p = g.s.pick!, all = g.choices(), c = all.find((x) => x.n === chosen);
  const ok = first(button('big', () => { if (chosen !== null) { sound.play('gift'); act({ do: 'pick', n: chosen }); } }, T.confirm[p.why]));
  ok.disabled = !c;
  if (!c) delete ok.dataset.first;
  return panel('pick', el('h2', '', T.why[p.why]), el('div', 'cards', ...all.map((x) => { const k = keyCap(p.why === 'improve' && x === c ? { ...x, up: true } : x, { go: () => { chosen = chosen === x.n ? null : x.n; sound.play('pick'); enter(false); document.querySelector<HTMLElement>(`#pick [data-n="${x.n}"]`)?.focus({ preventScroll: true }); } }); k.dataset.n = String(x.n); k.classList.toggle('on', x === c); k.setAttribute('aria-pressed', String(x === c)); return k; })),
    foot(p.why === 'improve' && c ? el('span', 'better', T.becomes) : null, ok, p.back !== 'event' ? button('plain', () => act({ do: 'pick', n: -1 }), T.back) : null));
}
function drawEnd(): HTMLElement {
  const g = game!, s = g.s, won = s.phase === 'won', who = g.fight?.alive[0]?.kind ?? 'popup';
  const stat = (a: string, b: string) => el('div', '', el('b', '', b), a);
  return panel('over', pose(won ? 'up' : 'down'), el('h2', '', won ? T.victory : T.defeat), el('p', '', won ? T.victoryLead : T.defeatLead(FOE_TEXT[who][0])),
    el('div', 'stats', stat(T.stats.row, T.station(g.row)), stat(T.stats.fights, T.fightsN(s.tally.fights)), stat(T.stats.dealt, String(s.tally.dealt)), stat(T.stats.cards, T.cardsN(s.deck.length)), stat(T.stats.seed, String(s.seed))),
    el('div', 'row', first(button('big', () => begin(), T.again)), button('plain', () => begin(s.seed), T.same), button('plain', () => home(), T.back)));
}

// ---- pages over it ----------------------------------------------------------------------------------
function sheet(...kids: Child[]): void { unpop(); const s = $('sheet'); s.replaceChildren(...kids.filter((k): k is Node => !!k)); s.hidden = false; s.scrollTop = 0; if (pad.active) (s.querySelector<HTMLElement>('[data-first]') ?? s.querySelector('button'))?.focus({ preventScroll: true }); }
const shut = () => { $('sheet').hidden = true; if (game && !$('run').hidden) refresh(); };
function pile(name: string, cards: readonly Card[]): void {
  const order = ['hit', 'guard', 'trick', 'run', 'junk'];
  const box = el('div', 'cards', ...[...cards].sort((a, b) => order.indexOf(def(a.id).kind) - order.indexOf(def(b.id).kind) || a.id.localeCompare(b.id)).map((c) => keyCap(c)));
  box.style.setProperty('--cw', 'clamp(100px,min(28vw,18vh),140px)');
  sheet(el('h2', '', `${name}，${T.cardsN(cards.length)}`), box, foot(first(button('big', shut, T.close))));
}
function rules(): void { sheet(el('h2', '', T.how), el('div', 'rules', ...T.rules.map(([h, t]) => el('div', '', el('h3', '', h), el('p', '', pad.fill(t.replace('{yes}', `{${pad.yes}}`)))))), foot(first(button('big', shut, T.close)))); }
function menuSheet(): void {
  const list = el('div', '', first(button('big', shut, T.resume)), button('plain', rules, T.how), button('plain', () => { sound.muted = !sound.muted; save(); menuSheet(); }, sound.muted ? T.unmute : T.mute), button('plain', home, T.home), button('plain', () => { left = null; game = null; save(); home(); }, T.giveUp));
  list.id = 'menu-list';
  sheet(el('h2', '', T.menu), el('p', '', `${T.seed} ${game!.s.seed}`), list);
}
function home(): void {
  if (game && !['won', 'lost'].includes(game.s.phase)) left = game.s;
  save();
  game = null; then = null; still = false; drag = null;
  unpop();
  $('sheet').hidden = true; $('run').hidden = true; $('title').hidden = false;
  $('resume').hidden = !left;
  $('start').className = left ? 'plain' : 'big';
  (left ? $('resume') : $('start')).dataset.first = '';
}
function open(g: Game): void { game = g; left = null; still = false; then = null; chosen = null; sound.wake(); $('title').hidden = true; $('sheet').hidden = true; $('run').hidden = false; save(); enter(); }
function begin(seed?: number): void { open(Game.start(seed ?? (Math.floor(Math.random() * 999999) + 1))); }
$('start').onclick = () => {
  const n = parseInt($<HTMLInputElement>('seed').value, 10), go = () => begin(n > 0 ? n : undefined);
  if (left) sheet(el('h2', '', T.sure), el('div', 'row', button('plain', go, T.yes), first(button('big', shut, T.no)))); else go();
};
$('resume').onclick = () => { if (left) open(new Game(left)); };
$('how').onclick = rules;
$('b-deck').onclick = () => pile(T.deck, game!.s.deck);
$('b-menu').onclick = menuSheet;

// ---- keys and gamepad ---------------------------------------------------------------------------------
function sideways(by: number): void { const l = living(); if (!l.length) return; tgt = l[(l.indexOf(tgt) + by + l.length) % l.length]; drawAim(); }
onPress((e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).tagName === 'INPUT') return;
  sound.wake();
  if (e.code === 'Escape') { if (!$('sheet').hidden) shut(); else if (sel !== null || eating >= 0) { eating = -1; pick(null); refresh(); } else if (!$('pop').hidden) unpop(); else if (game) menuSheet(); return; }
  if (!game || !$('sheet').hidden) return;
  if (e.code === 'KeyD') { pile(T.deck, game.s.deck); return; }
  if (!mine()) return;
  const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
  if (n) { const i = +n[1] - 1; if (fight().s.hand[i]) tapKey(i); return; }
  const keys: Record<string, () => void> = { KeyV: () => { if (fight().s.clip) tapKey(-1); }, KeyC: () => { if (sel !== null && sel >= 0) cutIt(sel); }, KeyE: endTurn, ArrowLeft: () => sideways(-1), ArrowRight: () => sideways(1), Enter: fire, Space: fire };
  if (keys[e.code]) { e.preventDefault(); keys[e.code](); }
});
function fire(): void { if (eating >= 0) onFoe(tgt); else if (sel !== null) go(sel); }
function tapKey(i: number): void { if (sel === i && !aims(i)) go(i); else pick(i); }

/** Whether the bar is being chosen from, and whether a foe is being chosen for the picked card. */
let bar = false, aiming = false;
const pad = new Pad({}, () => false, () => {
  if (pad.active) sound.wake(); else { bar = false; aiming = false; }
  document.body.classList.toggle('gamepad', pad.active);
  for (const k of document.querySelectorAll<HTMLElement>('kbd[data-cap]')) k.textContent = pad.cap(k.dataset.cap as 'l1');
});
const root = (): HTMLElement | null => (!$('title').hidden && $('sheet').hidden ? $('title') : !$('sheet').hidden ? $('sheet') : $('pop').querySelector('button') && !$('pop').hidden ? $('pop') : bar ? $('bar') : game?.fight ? null : $('view'));
const menu = new Menu(pad, root, () => { if (!$('sheet').hidden) shut(); else if (popFor && $('pop').querySelector('button')) unpop(); else if (bar) { bar = false; unpop(); } else if (game?.s.phase === 'pick') act({ do: 'pick', n: -1 }); });
const nudges = new Nudges(pad);
function command(dt: number): void {
  pad.read();
  if (!pad.active) return;
  if (pad.pressed('menu') && game) { if ($('sheet').hidden) menuSheet(); else shut(); return; }
  if (pad.pressed('l1') && game) { if ($('sheet').hidden) pile(T.deck, game.s.deck); else shut(); return; }
  if (pad.pressed('r1') && game && $('sheet').hidden) { bar = !bar; aiming = false; unpop(); (document.activeElement as HTMLElement | null)?.blur(); if (bar) $('cookies').querySelector('button')?.focus(); return; }
  if (eating >= 0) bar = false;
  menu.read(dt);
  if (root() || !mine()) return;
  const way = nudges.read(dt), s = fight().s;
  if (eating >= 0) { if (way?.[0]) sideways(way[0]); else if (pad.pressed(pad.yes)) onFoe(tgt); else if (pad.pressed(pad.no)) { eating = -1; refresh(); } return; }
  if (pad.pressed('north')) { aiming = false; endTurn(); return; }
  if (sel === null && (s.hand.length || s.clip)) { aiming = false; pick(s.hand.length ? 0 : -1); return; }
  if (aiming) { if (way?.[0]) sideways(way[0]); else if (pad.pressed(pad.yes)) { aiming = false; go(sel!); } else if (pad.pressed(pad.no)) aiming = false; return; }
  if (way?.[0]) { const from = s.clip ? -1 : 0, n = s.hand.length - from; if (n) pick(((sel! - from + way[0] + n) % n) + from); } else if (way?.[1]) sideways(-way[1]);
  else if (pad.pressed('west')) { if (sel! >= 0) cutIt(sel!); } else if (pad.pressed(pad.yes)) { if (aims(sel!) && living().length > 1 && !why(cardAt(sel!)!, sel! < 0)) { aiming = true; say(T.pickFoe); drawHint(); } else go(sel!, living()[0]); }
}

// ---- the clock ---------------------------------------------------------------------------------------
let feet = 0;
const loop = new Loop((dt) => {
  command(dt);
  if (!game || !$('sheet').hidden) return;
  if (poseFor > 0 && (poseFor -= dt) <= 0) heroPose(calm(), 0);
  if (then && (wait -= dt) <= 0) { const go = then; then = null; go(); }
  // They shift from one foot to the other.
  if (game.s.phase === 'fight' && game.fight && !still && (feet += dt) > 0.5) { feet = 0; tread = (tread + 1) % 4; game.fight.s.foes.forEach((e, i) => { const c = $('foes').children[i]?.children[1] as HTMLCanvasElement | undefined; if (c && e.hp > 0) drawFoe(c, e, [0, 1, 0, 2][(tread + i) % 4]); }); }
});
let tread = 0;
addEventListener('resize', () => { if (game?.s.phase === 'fight' && !still) squeeze(); });

for (const e of document.querySelectorAll<HTMLElement>('[data-t]')) e.textContent = T[e.dataset.t as 'title'];
$<HTMLInputElement>('seed').placeholder = T.seedHint;
$('face').append(pose('up'), foePic('trapSub'));
home();
loop.start();
// For the tests.
Object.assign(window, { stack: { get game() { return game; }, begin, open, act, Game, fightMove, enter, get still() { return still; }, get sel() { return sel; }, set(s: State) { open(new Game(s)); }, aims: (id: CardId) => !!def(id).aim, ids: Object.keys(CARD_TEXT), groups: [...EASY, ...HARD, ...ELITES, BOSS, ['allowBox', 'popup', 'popup']], fightWith(kinds: FoeId[]) { game!.s.fight = Fight.start(game!, kinds, 5); game!.fight = new Fight(game!, game!.s.fight); game!.s.phase = 'fight'; enter(); } } });
