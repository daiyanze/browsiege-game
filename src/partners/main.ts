// The page around the card game: the table, my hand, the pace of the computer players and the end.
import { Loop, keep, kept } from '../engine';
import FACES from 'virtual:faces';
import { CAST, type HeroId } from '../content/cast';
import { SKILLS, decide, foe, hints } from './bots';
import { ACE, Game, RANKS, REDS, TEN, isPublic, isRed10, rank, read, suit, view, type Act, type Card, type Said } from './rules';
import { sound } from './sound';
import { WORDS, type Lang } from './words';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const ME = 0;
/** Seconds between what one player does and what the next does. */
const PACE = 0.95;
/** Who is drawn on the jack, the queen and the king. */
const COURT: Partial<Record<number, HeroId>> = { 8: 'raccoon', 9: 'flamingo', 10: 'lion' };

const last = kept('partners');
let lang: Lang = last.lang === 'en' || last.lang === 'zh' ? last.lang : navigator.language.startsWith('zh') ? 'zh' : 'en';
let level = SKILLS[last.level as number] ? (last.level as number) : 1;
let hero: HeroId = CAST.includes(last.hero as HeroId) ? (last.hero as HeroId) : 'badger';
sound.muted = last.muted === true;
let T = WORDS[lang];
let game: Game | null = null;
let who: HeroId[] = [];
let total = [0, 0, 0, 0];
let lead = -1;
/** Seconds until the next thing happens. While it runs, what was just laid stays to be seen. */
let wait = 0;
let resting = true;
let picked = new Set<Card>();
let hint = -1;
let note = '';
const save = () => keep('partners', { lang, level, hero, muted: sound.muted });

// ---- drawing ---------------------------------------------------------------------------------------
function el(tag: string, cls = '', text = ''): HTMLElement { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
function pic(h: HeroId, slap = false): HTMLImageElement { const i = new Image(); i.src = FACES[h][+slap]; i.alt = ''; i.draggable = false; return i; }
const SVG = 'http://www.w3.org/2000/svg';
function pip(s: number, cls: string): SVGElement { const v = document.createElementNS(SVG, 'svg'); v.setAttribute('class', cls); v.setAttribute('viewBox', '0 0 20 20'); const u = document.createElementNS(SVG, 'use'); u.setAttribute('href', `#${'hdsc'[s]}`); v.append(u); return v; }
const suitName = () => (lang === 'zh' ? ['红桃', '方片', '黑桃', '梅花'] : ['hearts', 'diamonds', 'spades', 'clubs']);
const nameOf = (c: Card) => (lang === 'zh' ? `${suitName()[suit(c)]} ${RANKS[rank(c)]}` : `${RANKS[rank(c)]} of ${suitName()[suit(c)]}`);
function card(c: Card, button = false): HTMLElement {
  const e = el(button ? 'button' : 'span', `card${suit(c) < 2 ? ' red' : ''}${isRed10(c) ? ' ten' : ''}`);
  if (!button) e.setAttribute('role', 'img');
  e.setAttribute('aria-label', nameOf(c));
  e.append(el('b', '', RANKS[rank(c)]), pip(suit(c), 'tiny'));
  const court = COURT[rank(c)];
  e.append(court ? pic(court) : pip(suit(c), 'pip'));
  return e;
}
/** In the order they are read: by rank, and in 4 4 A the ace last. */
const sorted = (cards: readonly Card[]) => [...cards].sort((a, b) => a - b);
function fan(cards: readonly Card[]): HTMLElement { const f = el('div', 'fan'); f.append(...sorted(cards).map((c) => card(c))); return f; }
function called(cards: readonly Card[]): string {
  const c = read(cards)!;
  return c.blackTens ? T.blackTens : c.kind === 'bomb' && c.high > ACE + 1 ? T.topBomb : T.kinds[c.kind];
}

/** What each seat last did in this round. */
function shown(): (Said | null)[] {
  const log = game!.s.log;
  let from = log.length;
  if (!resting && log[from - 1]?.act === 'lead') from--;
  let a = from;
  while (a > 0 && log[a - 1].act !== 'lead') a--;
  const out: (Said | null)[] = [null, null, null, null];
  const early = log.slice(a, from).some((e) => e.act === 'play');
  for (const e of log.slice(a, from)) {
    if (!isPublic(e)) continue;
    if (early && ['show', 'call', 'raise'].includes(e.act)) continue;
    out[e.seat] = e;
  }
  return out;
}
/** The last thing everybody saw. */
const latest = () => [...game!.s.log].reverse().find((e) => e.act !== 'lead' && isPublic(e));

function laid(box: HTMLElement, e: Said | null): void {
  const s = game!.s;
  box.replaceChildren();
  const fresh = !!e && e === latest() && !resting;
  const top = !!e?.cards && [...s.log].reverse().find((x) => x.act === 'play' || x.act === 'fork' || x.act === 'hook') === e;
  box.className = `laid${fresh ? ' new' : ''}${e?.cards && !top && e.act !== 'call' ? ' old' : ''}`;
  if (!e) return;
  if (e.cards) box.append(fan(e.cards));
  const loud = e.act !== 'play' && e.act !== 'no';
  if (loud) box.classList.add('loud');
  box.append(el('em', '', e.act === 'no' ? T.pass : loud ? T.does[e.act as keyof typeof T.does] : called(e.cards!)));
}

function badge(p: number): HTMLElement {
  const g = game!;
  const v = view(g, ME);
  const s = g.s;
  const e = el('div', `who${s.ask === p && !s.end && resting ? ' now' : ''}`);
  const doing = s.log[s.log.length - 1];
  e.append(pic(who[p], !resting && doing?.seat === p && !!doing.cards), el('b', '', p === ME ? T.you : T.name(who[p])));
  const place = s.out.indexOf(p);
  e.append(el('span', '', place >= 0 ? T.place(place + 1) : T.left(s.hands[p].length)));
  if (p === ME) { const red = g.team(ME) === 1; e.append(el('span', `side${red ? ' tens' : ''}`, red ? T.red : T.plain)); return e; }
  const f = foe(v, p);
  e.append(el('span', `side${f === 1 ? ' foe' : f === 0 ? ' friend' : ''}`, f === 1 ? T.foe : f === 0 ? T.friend : T.unsure));
  return e;
}

function draw(): void {
  const g = game!;
  const s = g.s;
  const now = shown();
  for (const p of [1, 2, 3]) { const box = $(`s${p}`); const l = el('div'); laid(l, now[p]); box.replaceChildren(badge(p), l); }
  laid($('mine-laid'), now[ME]);
  $('my').replaceChildren(badge(ME));
  $('times').hidden = s.times === 1;
  $('times').textContent = T.times(s.times);
  drawHand();
  drawActs();
}
function drawHand(): void {
  const focus = (document.activeElement as HTMLElement | null)?.dataset.c;
  $('hand').replaceChildren(...sorted(game!.s.hands[ME]).reverse().map((c) => {
    const b = card(c, true);
    b.dataset.c = String(c);
    b.classList.toggle('up', picked.has(c));
    b.setAttribute('aria-pressed', String(picked.has(c)));
    b.onclick = () => { sound.play('pick'); if (!picked.delete(c)) picked.add(c); hint = -1; note = ''; drawHand(); drawActs(); };
    if (focus === String(c)) queueMicrotask(() => b.focus());
    return b;
  }));
}
function button(text: string, go: () => void, cls = '', off = false): HTMLButtonElement { const b = el('button', cls, text) as HTMLButtonElement; b.disabled = off; b.onclick = go; return b; }
function drawActs(): void {
  const g = game!;
  const s = g.s;
  const acts = $('acts');
  acts.replaceChildren();
  $('say').textContent = '';
  if (s.end) return;
  if (s.ask !== ME || !resting) { if (s.phase === 'play' && resting) $('say').textContent = T.waiting(T.name(who[s.ask])); return; }
  const me = (a: Act) => { if (g.act(ME, a)) after(); };
  if (s.phase === 'play') {
    const cards = [...picked];
    const ok = g.fits(cards);
    const can = g.moves().length > 0;
    $('say').textContent = note || (!can ? T.nothing : cards.length && !read(cards) && cards.length > 1 ? T.wrong : cards.length && read(cards) && !ok ? T.small : s.top ? T.yourTurn : T.yourLead);
    if (s.top) acts.append(button(T.pass, pass, can ? '' : 'go'));
    acts.append(button(T.hint, suggest, '', !can), button(T.play, play, 'go', !ok));
    return;
  }
  const r = s.top ? RANKS[rank(s.top.cards[0])] : '';
  const ask = s.phase as 'show' | 'raise' | 'yield' | 'fork' | 'hook';
  const calling = ask === 'show' && !g.canShow(ME);
  $('say').textContent = calling ? T.asks.call : ask === 'show' ? (g.solo ? T.asks.showTwo : T.asks.show) : ask === 'fork' || ask === 'hook' ? T.asks[ask](r) : T.asks[ask];
  acts.append(
    button(T.doesNot, () => me({ do: 'no' })),
    button(T.does[calling ? 'call' : ask], () => me(calling ? { do: 'call', cards: g.bombs(ME).sort((a, b) => a.length - b.length || rank(a[0]) - rank(b[0]))[0] } : { do: ask } as Act), 'go'),
  );
}
const mine = () => !!game && resting && !game.s.end && game.s.ask === ME && !$('game').hidden && $('rules').hidden;
function play(): void { if (mine() && game!.s.phase === 'play' && game!.act(ME, { do: 'play', cards: [...picked] })) after(); }
function pass(): void { if (mine() && game!.s.phase === 'play' && game!.act(ME, { do: 'no' })) after(); }
function suggest(): void {
  if (!mine() || game!.s.phase !== 'play') return;
  const all = hints(view(game!, ME));
  if (!all.length) return;
  hint = (hint + 1) % all.length;
  picked = new Set(all[hint]);
  sound.play('pick');
  drawHand();
  drawActs();
}

// ---- the pace --------------------------------------------------------------------------------------
/** Something has just happened: show it, let it be heard, and give everybody a moment. */
function after(): void {
  const s = game!.s;
  let e = s.log[s.log.length - 1];
  if (e.act === 'lead') e = s.log[s.log.length - 2];
  // A quiet no takes no time, which could tell.
  if (!isPublic(e)) { resting = true; draw(); return; }
  picked = new Set([...picked].filter((c) => s.hands[ME].includes(c)));
  hint = -1;
  note = '';
  const kind = e.cards && read(e.cards)?.kind;
  sound.play(e.act === 'no' ? 'pass' : e.act === 'play' ? (kind === 'reds' ? 'reds' : kind === 'bomb' || kind === 'four' ? 'bomb' : 'lay') : e.act === 'fork' || e.act === 'hook' ? 'cut' : 'show');
  wait = s.end ? 1.6 : e.act === 'no' ? PACE * 0.7 : e.act === 'play' ? PACE : PACE * 1.7;
  resting = false;
  draw();
}
function step(): void {
  const g = game!;
  // Those who keep quiet do so at once, so that a pause never tells that somebody could have.
  for (let n = 0; n < 12 && !g.s.end && g.s.ask !== ME; n++) {
    const p = g.s.ask;
    g.act(p, decide(view(g, p), SKILLS[level], (g.s.seed ^ (g.s.log.length * 7919 + p)) | 0));
    const log = g.s.log;
    if (!isPublic(log[log.length - 1].act === 'lead' ? log[log.length - 2] : log[log.length - 1])) continue;
    after();
    return;
  }
  resting = true;
  if (g.s.ask === ME && !g.s.end) sound.play('turn');
  draw();
}
const loop = new Loop((dt) => {
  if (!game || $('game').hidden || !$('rules').hidden || !$('done').hidden) return;
  if (resting && !game.s.end && game.s.ask === ME) return;
  wait -= dt;
  if (wait > 0) return;
  if (game.s.end) { finish(); return; }
  if (!resting) { resting = true; draw(); if (game.s.ask !== ME) { wait = 0.25; return; } }
  step();
});

// ---- pages ----------------------------------------------------------------------------------------
function show(id: 'title' | 'game'): void { for (const p of ['title', 'game', 'done', 'rules']) $(p).hidden = p !== id; }
function deal(seed = (Math.random() * 2 ** 31) | 0): void {
  sound.wake();
  save();
  game = Game.deal(seed, lead);
  picked.clear();
  hint = -1;
  resting = true;
  wait = 0.9;
  sound.play('deal');
  show('game');
  draw();
  if (game.s.ask === ME) step();
}
function begin(): void {
  total = [0, 0, 0, 0];
  lead = -1;
  const others = CAST.filter((h) => h !== hero);
  who = [hero];
  while (who.length < 4) who.push(others.splice(Math.floor(Math.random() * others.length), 1)[0]);
  deal();
}
function finish(): void {
  const g = game!;
  const end = g.s.end!;
  const won = end.won.includes(ME);
  const alone = g.solo && g.team(ME) === 1;
  end.points.forEach((n, p) => (total[p] += n));
  lead = end.gave ? g.s.first : g.s.out[0];
  $('result').textContent = won ? (alone ? T.wonAlone : T.won) : alone ? T.lostAlone : T.lost;
  $('why').textContent = end.gave ? T.gave : T.why(end.left, g.s.times);
  const sign = (n: number) => (n > 0 ? `+${n}` : `${n}`.replace('-', '−'));
  $('ends').replaceChildren(...[0, 1, 2, 3].sort((a, b) => g.team(b) - g.team(a) || a - b).map((p) => {
    const e = el('div', `end${end.won.includes(p) ? ' win' : ''}`);
    const n = el('b', '', p === ME ? T.you : T.name(who[p]));
    n.append(el('small', '', g.team(p) ? T.red : T.plain));
    const place = g.s.out.indexOf(p);
    const cards = g.s.hands[p].length ? fan(g.s.hands[p]) : el('span', '', place >= 0 ? T.place(place + 1) : '');
    const points = el('i', '', sign(end.points[p]));
    points.prepend(el('small', '', `${T.hand} `));
    const sum = el('i', '', sign(total[p]));
    sum.prepend(el('small', '', `${T.total} `));
    e.append(pic(who[p]), n, cards, points, sum);
    return e;
  }));
  sound.play(won ? 'won' : 'lost');
  $('done').hidden = false;
  $('again').focus({ preventScroll: true });
  $('done').scrollTop = 0;
}
const parse = (t: string) => t.split(' ').map((x) => RANKS.indexOf(x.slice(0, -1) as (typeof RANKS)[number]) * 4 + 'hdsc'.indexOf(x.slice(-1)));
function talk(): void {
  T = WORDS[lang];
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  for (const e of document.querySelectorAll<HTMLElement>('[data-t]')) e.textContent = T[e.dataset.t as 'title'];
  $('b-mute').textContent = sound.muted ? T.unmute : T.mute;
  $('levels').setAttribute('aria-label', T.level);
  $('levels').replaceChildren(...T.levels.map((t, i) => { const b = button(t, () => { level = i; talk(); }, 'plain'); b.setAttribute('aria-pressed', String(i === level)); return b; }));
  $('heroes').replaceChildren(...CAST.map((h) => { const b = el('button'); b.append(pic(h)); b.title = T.name(h); b.setAttribute('aria-label', T.name(h)); b.setAttribute('aria-pressed', String(h === hero)); b.onclick = () => { hero = h; for (const x of $('heroes').children) x.setAttribute('aria-pressed', String(x === b)); }; return b; }));
  $('list').replaceChildren(...T.tableRules.map((r) => {
    const a = el('article');
    a.append(el('h3', '', r.head), el('p', '', r.text));
    if (r.cards) { const d = el('div'); d.append(...r.cards.map((c) => fan(parse(c)))); a.append(d); }
    return a;
  }));
  $('show').replaceChildren(card(REDS[0]), card(REDS[1]));
}
const rules = () => { $('rules').hidden = false; $('rules').scrollTop = 0; $('close').focus({ preventScroll: true }); };
$('start').onclick = begin;
$('again').onclick = () => deal();
$('home').onclick = $('b-quit').onclick = () => { game = null; show('title'); };
$('read').onclick = $('b-rules').onclick = rules;
$('close').onclick = () => { $('rules').hidden = true; };
$('lang').onclick = () => { lang = lang === 'zh' ? 'en' : 'zh'; save(); talk(); };
$('b-mute').onclick = () => { sound.muted = !sound.muted; save(); talk(); if (game) draw(); };
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  if (e.code === 'Escape' && !$('rules').hidden) { $('rules').hidden = true; return; }
  if (!mine()) return;
  const cards = [...$('hand').children] as HTMLElement[];
  const at = cards.indexOf(document.activeElement as HTMLElement);
  const moves: Record<string, () => void> = {
    ArrowLeft: () => cards[at < 0 ? cards.length - 1 : (at + cards.length - 1) % cards.length].focus(), ArrowRight: () => cards[(at + 1) % cards.length].focus(),
    ArrowUp: () => cards[at]?.click(), ArrowDown: () => cards[at]?.click(), KeyH: suggest, KeyP: pass,
    Enter: () => { if (picked.size) play(); else (document.activeElement as HTMLElement | null)?.click(); },
  };
  if (moves[e.code] && game!.s.phase === 'play') { e.preventDefault(); moves[e.code](); }
});
talk();
show('title');
loop.start();
// For the tests.
Object.assign(window, { partners: { deal, get game() { return game; }, get resting() { return resting; }, set(g: Game, names: HeroId[]) { game = g; who = names; resting = true; wait = 0.1; picked.clear(); show('game'); draw(); if (g.s.ask === ME) step(); }, Game } });
