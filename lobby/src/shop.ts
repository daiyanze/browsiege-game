// The gift shop: everything there is to use up in the hall or to wear, each with its price. Nothing here is drawn by lot.
// The gadget one bought last is the one that is at hand in the hall; another can be taken along here.
import { coins } from '../../shared/content/coins';
import { COIN_SVG, COIN_WORDS } from '../../shared/content/coin-words';
import { TIERS, TOOLS, WEARS, buyTool, buyWear, hold, putOn, stuff, toolOf, wearOf } from './goods';
import { doesOf, nameOf, say } from './goods-words';
import { Pages } from './pages';
import { prefs } from './prefs';
import { icon, type Outfit, type Slot } from './wear/dress';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
interface Asks {
  say(text: string): void; sing(what: 'back' | 'win' | 'move' | 'pick'): void; land(p: Pages): void;
  /** Oneself with nothing but this on. */ alone(on: Outfit, slot: Slot): HTMLCanvasElement;
  /** One wears something else now. */ looks(): void;
}
const AISLES = ['tool', 'wear'] as const;
type Aisle = (typeof AISLES)[number];

export class Shop {
  readonly pages: Pages;
  private aisle: Aisle = 'tool';
  private at: Record<Aisle, string> = { tool: TOOLS[0].id, wear: WEARS[0].id };
  private tiles = new Map<string, HTMLButtonElement>();
  private tabs: HTMLButtonElement[];
  constructor(private asks: Asks) {
    this.pages = new Pages($('shop'), () => (innerHeight < 480 ? { min: 96, max: 150, tall: 0, foot: 92, gap: 6 } : innerWidth < 760 ? { min: 98, max: 150, tall: 0, foot: innerHeight < 700 ? 108 : 132, gap: 8 } : { min: 150, max: 230, tall: 0, foot: 178, gap: 14 }), (byHand) => { if (byHand) { asks.sing('move'); asks.land(this.pages); } });
    this.tabs = AISLES.map((a) => { const b = document.createElement('button'); b.onclick = () => { asks.sing('move'); this.go(a); }; $('aisles').append(b); return b; });
    for (const { id } of [...TOOLS, ...WEARS]) {
      const b = document.createElement('button');
      b.dataset.id = id; b.hidden = true;
      b.append(document.createElement('div'), document.createElement('b'), document.createElement('i'), document.createElement('em'));
      if (toolOf(id)) { const c = icon(id); c.className = 'pix'; b.firstElementChild!.append(c); }
      b.onfocus = () => this.choose(id);
      b.onpointerenter = (e) => { if (e.pointerType === 'mouse') this.choose(id); };
      // A tile only shows what it is. The button below takes the money.
      b.onclick = () => { this.choose(id); $('shopBuy').focus({ preventScroll: true }); };
      $('shopList').append(b);
      this.tiles.set(id, b);
    }
    $('shopBuy').onclick = () => this.act();
    $('shopTake').onclick = () => { hold(this.at.tool); asks.sing('pick'); asks.say(say('taken', { what: nameOf(this.at.tool) })); this.show(); $('shopBuy').focus({ preventScroll: true }); };
  }
  open(): void { this.go(this.aisle); }
  go(a: Aisle, from = Math.sign(AISLES.indexOf(a) - AISLES.indexOf(this.aisle))): void {
    this.aisle = a;
    const mine = (a === 'tool' ? TOOLS : WEARS).map((g) => this.tiles.get(g.id)!);
    // One's own animal is in these, and it may be another one by now.
    if (a === 'wear') for (const w of WEARS) this.tiles.get(w.id)!.firstElementChild!.replaceChildren(this.asks.alone({ [w.slot]: w.id }, w.slot));
    this.pages.set(mine, from); this.show();
    for (const e of this.tiles.values()) if (!mine.includes(e)) e.hidden = true;
    const b = this.tiles.get(this.at[a])!;
    this.pages.show(b); b.focus({ preventScroll: true });
  }
  by(n: number): void { this.asks.sing('move'); this.go(AISLES[(AISLES.indexOf(this.aisle) + n + AISLES.length) % AISLES.length], n); }
  private choose(id: string): void { if (id !== this.at[this.aisle]) { this.at[this.aisle] = id; this.show(); } }
  private act(): void {
    const id = this.at[this.aisle], w = wearOf(id), s = stuff();
    if (w && s.own.includes(id)) { putOn(w.slot, s.on[w.slot] === id ? undefined : id); this.asks.sing('pick'); this.asks.looks(); return this.show(); }
    const price = w ? TIERS[w.tier] : toolOf(id)!.price;
    if (!(w ? buyWear(id) : buyTool(id))) { this.asks.sing('back'); return this.asks.say(coins() < price ? say('tooFew', { n: price - coins() }) : `${nameOf(id)} ×${s.bag[id]}`); }
    this.asks.sing('win'); this.asks.say(`${say('bought')}: ${nameOf(id)}`);
    if (w) this.asks.looks();
    this.show();
  }
  show(): void {
    const s = stuff(), id = this.at[this.aisle], t = toolOf(id), w = wearOf(id), stop = prefs.lang === 'zh' ? '，' : ', ', own = !!w && s.own.includes(id);
    $('shop').setAttribute('aria-label', say('shop'));
    this.tabs.forEach((b, i) => { b.textContent = say(AISLES[i] === 'tool' ? 'gadgets' : 'outfits'); b.setAttribute('aria-pressed', String(AISLES[i] === this.aisle)); });
    $('shopPurse').innerHTML = COIN_SVG; $('shopPurse').append(coins().toLocaleString(prefs.lang)); $('shopPurse').setAttribute('aria-label', say('coins', { n: coins() }));
    for (const [i, b] of this.tiles) {
      const g = wearOf(i), n = s.bag[i] ?? 0, has = !!g && s.own.includes(i), price = g ? TIERS[g.tier] : toolOf(i)!.price;
      b.children[1].textContent = nameOf(i);
      if (has) b.children[2].textContent = s.on[g.slot] === i ? say('wears') : say('has'); else b.children[2].innerHTML = `${COIN_SVG}${price}`;
      b.children[3].textContent = n ? `×${n}` : '';
      b.classList.toggle('under', i === id); b.classList.toggle('has', has || (!!n && s.held === i));
      if (g) b.dataset.tier = String(g.tier);
      b.setAttribute('aria-label', `${nameOf(i)}: ${has ? say('mine') : `${price} ${COIN_WORDS[prefs.lang].name}`}${n ? `, ×${n}` : ''}`);
    }
    $('shopThing').textContent = nameOf(id);
    $('shopLine').textContent = t ? [doesOf(id), ...(t.secs ? [say('secs', { s: t.secs })] : []), ...(s.bag[id] && s.held === id ? [say('atHand')] : [])].join(stop) : [say(`tier${w!.tier}`), say(w!.slot), ...(own ? [say('mine')] : [])].join(stop);
    $('shopTake').hidden = !t || !s.bag[id] || s.held === id; $('shopTake').lastElementChild!.textContent = say('take');
    const b = $('shopBuy').lastElementChild as HTMLElement;
    if (own) b.textContent = s.on[w!.slot] === id ? say('takeOff') : say('putOn');
    else { b.innerHTML = `<b></b>${COIN_SVG}${w ? TIERS[w.tier] : t!.price}`; b.firstElementChild!.textContent = say('buy'); }
  }
}
