// The books of one's own arcade: today, the bills, the shop and its money, each on a page of its own, and before there is one
// what it takes to open it. Every button has a key and a button of the gamepad of its own, printed on it.
import { COIN_SVG, short } from '../../../shared/content/coin-words';
import type { Own } from './own';
import { CLERK, DAY, DRAW, FOUND, MATCH, STAGES, WHYS, spent, taken, type Bill, type Why } from './sim';
import { own, type OwnKey } from './words';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const TABS = ['today', 'bills', 'shop', 'money'] as const;
type Tab = (typeof TABS)[number];
const SUMS = [10, 50, 100, 0];
export interface Asks {
  say(text: string): void; sing(what: 'move' | 'pick' | 'back' | 'win'): void;
  /** One has just opened one's own shop. */ founded(): void; /** To the hall, where one earns. */ hall(): void;
  /** The doors open. */ open(): void; arrange(): void; /** It has become larger. */ grown(): void; /** What a game is called. */ named(of: string): string; /** The money or the staff is otherwise now. */ changed(): void;
}
export const time = (m: number): string => `${Math.floor(m / 60)}:${String(Math.floor(m % 60)).padStart(2, '0')}`;
/** Whole money, as all pages write it. `up` is for what is still missing. */
export const fine = (n: number, up = false): string => short(Math.round(n), up);
const WHY: Record<Why, OwnKey> = { glad: 'glad', full: 'full', taste: 'taste', thirst: 'thirst', crowd: 'crowd', broken: 'broke', dull: 'dull' };
const el = (tag: string, cls = '', text = ''): HTMLElement => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
/** A number with what it is. */
const fact = (name: string, value: string, cls = ''): HTMLElement => { const e = el('div', `bk-fact ${cls}`.trim()); e.append(el('span', '', name), el('b', '', value)); return e; };

export class Books {
  private tab: Tab = 'today';
  /** Which bill, from the newest. */
  private back = 0;
  private sum = 0;
  constructor(private shop: Own, private asks: Asks) {
    for (const t of TABS) { const b = document.createElement('button'); b.onclick = () => this.open(t); $('bookTabs').append(b); }
    $('bookAct').onclick = () => this.act(); $('bookMore').onclick = () => this.more(); $('bookMake').onclick = () => asks.arrange();
    $('bookLess').onclick = () => this.step(-1); $('bookNext').onclick = () => this.step(1);
  }
  open(t: Tab = this.tab): void { if (t !== 'bills' || this.tab !== 'bills') this.back = 0; this.tab = t; this.show(); $('bookAct').hidden ? $(this.shop.founded ? 'bookTabs' : 'bookMore').focus?.({ preventScroll: true }) : $('bookAct').focus({ preventScroll: true }); }
  by(n: number): void { if (!this.shop.founded) return; this.asks.sing('move'); this.open(TABS[(TABS.indexOf(this.tab) + n + TABS.length) % TABS.length]); }
  private step(n: number): void {
    if (this.tab === 'bills') this.back = Math.max(0, Math.min(this.shop.bills.length - 1, this.back - n)); else if (this.tab === 'money') this.sum = (this.sum + n + SUMS.length) % SUMS.length; else if (this.tab === 'today' && n > 0 && this.shop.cupIn !== null && !this.shop.today) return this.cup(); else return;
    this.asks.sing('move'); this.show();
  }
  /** A cup for the next day, or none after all. */
  private cup(): void {
    const { shop, asks } = this; if (shop.plan(!shop.plans)) { asks.sing('pick'); this.show(); return; }
    asks.sing('back'); asks.say(shop.cupIn ? own('cupIn', { n: shop.cupIn }) : own('dear', { n: fine(MATCH.cost - shop.fund, true) }));
  }
  /** The first button: whatever this page is for. */
  private act(): void {
    const { shop, asks } = this;
    if (!shop.founded) { if (!shop.found()) { asks.sing('back'); return asks.say(own('lack', { n: fine(FOUND.price - shop.purse, true) })); } asks.sing('win'); return asks.founded(); }
    if (this.tab === 'today') { if (!shop.room.games.length) { asks.sing('back'); asks.say(own('noGame')); return asks.arrange(); } return asks.open(); }
    if (this.tab === 'shop') { if (!shop.grow()) { asks.sing('back'); return asks.say(own('notYet')); } asks.sing('win'); return asks.grown(); }
    if (this.tab === 'money') { const n = SUMS[this.sum] || shop.purse; if (!shop.put(n)) { asks.sing('back'); return asks.say(own('lack', { n: fine(Math.max(1, n - shop.purse), true) })); } asks.sing('pick'); asks.changed(); this.show(); }
  }
  private more(): void {
    const { shop, asks } = this;
    if (!shop.founded) return asks.hall();
    if (this.tab === 'today') { if (!shop.today) { shop.set(shop.how === 'fast' ? 'real' : 'fast'); asks.sing('pick'); this.show(); } }
    else if (this.tab === 'shop') { if (!shop.hire(!shop.clerk)) { asks.sing('back'); return asks.say(own('clerkLater')); } asks.sing('pick'); asks.changed(); this.show(); }
    else if (this.tab === 'money') { const n = shop.draw(SUMS[this.sum] || DRAW); asks.sing(n ? 'win' : 'back'); asks.changed(); this.show(); }
  }

  // ---- what it says ----
  show(): void {
    const { shop } = this, box = $('bookBody'), has = shop.founded;
    document.querySelector<HTMLElement>('#books .sorts')!.hidden = !has; $('books').setAttribute('aria-label', own('title')); $('bookName').textContent = own('title');
    TABS.forEach((t, i) => { const b = $('bookTabs').children[i]; b.textContent = own(`tab_${t}`); b.setAttribute('aria-pressed', String(t === this.tab)); });
    const put = (id: string, text: string | null, off = false): void => { const b = $<HTMLButtonElement>(id); b.hidden = text === null; b.classList.toggle('off', off); b.querySelector('span')!.textContent = text ?? ''; };
    put('bookLess', null); put('bookNext', null); put('bookMake', has ? own('arrange') : null);
    box.dataset.tab = has ? this.tab : 'intro';
    if (!has) { box.replaceChildren(...this.intro()); put('bookAct', own('found'), shop.purse < FOUND.price); put('bookMore', own('earn')); return; }
    if (this.tab === 'today') { box.replaceChildren(...this.day()); put('bookAct', shop.today ? null : own('doors'), !shop.room.games.length); put('bookMore', shop.today ? null : own('change')); if (shop.cupIn !== null && !shop.today) put('bookNext', own(shop.plans ? 'noCup' : 'cup'), !!shop.cupIn || shop.fund < MATCH.cost); }
    else if (this.tab === 'bills') { box.replaceChildren(...this.bill()); put('bookAct', null); put('bookMore', null); if (shop.bills.length > 1) { put('bookLess', own('before'), this.back >= shop.bills.length - 1); put('bookNext', own('after'), !this.back); } }
    else if (this.tab === 'shop') { box.replaceChildren(...this.store()); put('bookAct', STAGES[shop.stage + 1] ? own('grow') : null, !shop.ready); put('bookMore', own(shop.clerk ? 'fire' : 'hire'), shop.stage < CLERK.from); }
    else { box.replaceChildren(...this.money()); put('bookAct', own('put'), shop.purse < (SUMS[this.sum] || 1)); put('bookMore', own('draw'), !shop.draws); put('bookNext', own('amount')); }
  }
  private intro(): HTMLElement[] {
    const { shop } = this, have = el('p', 'bk-big'); have.innerHTML = `${COIN_SVG}<b></b>`; have.querySelector('b')!.textContent = own('have', { n: fine(shop.purse) });
    const lack = FOUND.price - shop.purse, bar = this.bar(Math.min(1, shop.purse / FOUND.price));
    const all = el('div', 'bk-intro'), text = el('div'), pic = document.createElement('img'); pic.src = 'art/own.webp'; pic.alt = '';
    text.append(el('h2', '', own('title')), el('p', '', own('intro')), el('p', '', own('intro2', { n: fine(FOUND.price), m: fine(FOUND.fund) })), have, bar, ...(lack > 0 ? [el('p', 'bk-soft', own('lack', { n: fine(lack, true) }))] : []));
    all.append(text, pic); return [all];
  }
  private bar(k: number): HTMLElement { const b = el('div', 'bk-bar'), i = el('i'); i.style.width = `${Math.round(k * 100)}%`; b.append(i); return b; }
  private day(): HTMLElement[] {
    const { shop } = this, t = shop.today, head = el('div', 'bk-head'), facts = el('div', 'bk-facts'), ways = el('div', 'bk-two');
    head.append(el('h2', '', own('day', { n: shop.day })), el('p', t ? 'bk-on' : 'bk-soft', t ? `${own('runs')} · ${time(shop.hour)}` : own('shut')));
    facts.append(fact(own('fund'), fine(shop.fund)), fact(own('fame'), `${Math.round(shop.fame)}`), ...(t ? [fact(own('took'), fine(taken(t.bill))), fact(own('paid'), fine(spent(t.bill))), fact(own('inside'), fine(t.guests.length)), fact(own('came'), fine(t.bill.guests))] : []));
    for (const how of ['fast', 'real'] as const) {
      const b = el('button', 'bk-card') as HTMLButtonElement; b.append(el('b', '', own(how)), el('span', '', own(how === 'fast' ? 'fastLine' : 'realLine')));
      b.setAttribute('aria-pressed', String(shop.how === how)); b.disabled = !!t; b.onclick = () => { if (shop.how !== how) { shop.set(how); this.asks.sing('pick'); this.show(); } (document.querySelectorAll('#books .bk-card')[+(how === 'real')] as HTMLElement | undefined)?.focus({ preventScroll: true }); }; ways.append(b);
    }
    return [head, ...(t ? [this.bar(t.t / DAY)] : []), facts, ways, t?.match ? el('p', 'bk-on', own('cupOn', { name: this.asks.named(t.match) })) : shop.cupIn === null || t ? el('p', 'bk-soft', own('same')) : el('p', shop.plans ? 'bk-on' : 'bk-soft', shop.plans ? own('cupOn', { name: this.asks.named(shop.cupOf) }) : shop.cupIn ? own('cupIn', { n: shop.cupIn }) : own('cupLine', { n: MATCH.cost }))];
  }
  private bill(): HTMLElement[] {
    const all = this.shop.bills, b = all[all.length - 1 - this.back]; if (!b) return [el('h2', '', own('tab_bills')), el('p', '', own('noBill'))];
    const head = el('div', 'bk-head'), two = el('div', 'bk-two'), left = el('div', 'bk-list'), right = el('div', 'bk-list'), net = taken(b) - spent(b), row = (to: HTMLElement, k: string, n: number, cls = ''): void => { const r = el('div', cls); r.append(el('span', '', k), el('b', '', fine(n))); to.append(r); };
    head.append(el('h2', '', own('day', { n: b.day })), el('p', net < 0 ? 'bk-bad' : 'bk-on', `${own('left')} ${net > 0 ? '+' : ''}${fine(net)} · ${own('fame')} ${b.fame >= 0 ? '+' : ''}${b.fame.toFixed(1)}`));
    row(left, own('took'), taken(b), 'bk-sum'); row(left, own('play'), b.play); row(left, own('bites'), b.snack);
    row(left, own('paid'), spent(b), 'bk-sum'); for (const k of ['rent', 'power', 'wages', 'repair'] as const) if (b[k]) row(left, own(k), b[k]); if (b.match) row(left, own('cup'), b.match);
    right.append(el('div', 'bk-sum', own('whyTitle', { n: b.guests }))); const most = Math.max(1, ...WHYS.map((w) => b.why[w]));
    for (const w of WHYS.filter((w) => b.why[w])) { const r = el('div', `bk-why${w === 'glad' ? ' bk-glad' : ''}`), i = el('i'); i.style.width = `${(b.why[w] / most) * 100}%`; r.append(el('span', '', own(WHY[w])), i, el('b', '', String(b.why[w]))); right.append(r); }
    right.append(el('p', 'bk-tip', own(`do_${this.worst(b)}`)));
    two.append(left, right); return [head, two];
  }
  /** What to do about it: the worst of it, or praise if that is next to nothing. */
  private worst(b: Bill): Why { const bad = WHYS.filter((w) => w !== 'glad').sort((p, q) => b.why[q] - b.why[p])[0]; return b.why[bad] > b.guests * 0.06 ? bad : 'glad'; }
  private store(): HTMLElement[] {
    const { shop } = this, is = STAGES[shop.stage], next = STAGES[shop.stage + 1], r = shop.room, head = el('div', 'bk-head'), facts = el('div', 'bk-facts'), two = el('div', 'bk-two'), a = el('div', 'bk-card'), b = el('div', 'bk-card');
    head.append(el('h2', '', own(is.id)), el('p', 'bk-soft', own('rentOf', { n: is.rent })));
    facts.append(fact(own('games'), `${r.games.length} / ${is.games}`), fact(own('fame'), `${Math.round(shop.fame)}`), fact(own('seats', { n: '' }).trim().replace(/^./, (c) => c.toUpperCase()), String(r.seats)), fact(own('charm', { n: '' }).replace(/\s*%/, '').trim(), `${Math.round(r.charm * 100)}%`));
    if (next) a.append(el('b', '', own('next', { name: own(next.id) })), el('span', '', own(`next_${next.id as 'front'}`, { g: next.games })), this.bar(Math.min(1, shop.fund / next.cost, shop.fame / next.fame)), el('span', shop.ready ? 'bk-on' : 'bk-soft', own('need', { n: fine(next.cost), f: next.fame }))); else a.append(el('b', '', own(is.id)), el('span', '', own('last')));
    b.append(el('b', '', own('clerk')), el('span', '', own('clerkLine', { n: is.staff })), ...(shop.stage < CLERK.from ? [el('span', 'bk-soft', own('clerkLater'))] : []));
    two.append(a, b); return [head, facts, two];
  }
  private money(): HTMLElement[] {
    const { shop } = this, facts = el('div', 'bk-facts'), sums = el('div', 'bk-sums'), two = el('div', 'bk-two'), a = el('div', 'bk-card'), b = el('div', 'bk-card');
    facts.append(fact(own('purse'), fine(shop.purse)), fact(own('fund'), fine(shop.fund)));
    SUMS.forEach((n, i) => { const c = el('button', '', n ? fine(n) : own('all')) as HTMLButtonElement; c.setAttribute('aria-pressed', String(i === this.sum)); c.onclick = () => { this.sum = i; this.asks.sing('move'); this.show(); (document.querySelectorAll('#books .bk-sums button')[i] as HTMLElement).focus({ preventScroll: true }); }; sums.append(c); });
    a.append(el('b', '', own('put')), el('span', '', own('putLine'))); b.append(el('b', '', own('draw')), el('span', '', own('drawLine', { n: fine(DRAW), m: fine(shop.draws) })));
    two.append(a, b); return [facts, sums, two, el('p', 'bk-soft', own('not'))];
  }
  /** While it is open and a day goes on. Only what runs on is new, so that the focus stays. */
  tick(): void { if (this.tab === 'today' && this.shop.today && !$('bookBody').contains(document.activeElement)) this.show(); }
}
