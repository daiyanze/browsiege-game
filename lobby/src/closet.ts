// What hangs next to the dressing mirror. Whoever goes along it sees everything on their own animal at once, and pays only
// for what they keep.
import { coins } from '../../shared/content/coins';
import { COIN_SVG, COIN_WORDS, short } from '../../shared/content/coin-words';
import { WEARS, buyWear, priceOf, putOn, stuff, wearOf } from './goods';
import { doesOf, nameOf, say } from './goods-words';
import { prefs } from './prefs';
import { SLOTS, icon, type Outfit, type Slot } from './wear/dress';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
export type Tab = 'who' | Slot;
export const TABS: Tab[] = ['who', ...SLOTS];
/** The picture on each tab: the names are too long for a phone. */
const BADGE: Record<Tab, string> = { who: 'paw', hat: 'cap', face: 'glasses', neck: 'bow', coat: 'shirt', back: 'backpack', charm: 'clover', pal: 'folder' };
interface Asks {
  say(text: string): void; sing(what: 'back' | 'win' | 'pick' | 'move'): void;
  /** Another tab, with these tiles, or null for the animals. `from` is the side they come from. */ hang(tiles: HTMLElement[] | null, from: number): void;
  /** One looks different. `kept`: for good, and not only in the mirror. */ looks(kept: boolean): void;
  /** Oneself with nothing but this on, or bare. */ alone(on: Outfit, slot: Slot): HTMLCanvasElement;
}

export class Closet {
  tab: Tab = 'who';
  /** What is only tried on. */
  private tries: { slot: Slot; id: string } | null = null;
  private at = '';
  private tabs: HTMLButtonElement[];
  private tiles = new Map<string, HTMLButtonElement>();
  constructor(private asks: Asks) {
    this.tabs = TABS.map((t) => { const b = document.createElement('button'); b.append(icon(BADGE[t]), document.createElement('b')); b.firstElementChild!.className = 'pix'; b.onclick = () => { asks.sing('move'); this.go(t); }; $('slots').append(b); return b; });
    for (const { id, slot } of [...SLOTS.map((s) => ({ id: `no-${s}`, slot: s })), ...WEARS]) {
      const b = document.createElement('button');
      b.className = 'thing'; b.dataset.id = id; b.dataset.slot = slot; b.hidden = true;
      b.append(document.createElement('div'), document.createElement('span'), document.createElement('i'));
      b.onfocus = () => this.look(slot, id);
      b.onpointerenter = (e) => { if (e.pointerType === 'mouse') this.look(slot, id); };
      b.onclick = () => { this.look(slot, id); this.act(true); };
      $('list').append(b);
      this.tiles.set(id, b);
    }
    $('fitDo').onclick = () => this.act(false);
  }
  /** What one has on, with what is only tried on. */
  get on(): Outfit { const o = { ...stuff().on }, t = this.tries; if (t) { if (wearOf(t.id)) o[t.slot] = t.id; else delete o[t.slot]; } return o; }
  go(tab: Tab, from = Math.sign(TABS.indexOf(tab) - TABS.indexOf(this.tab))): void {
    this.tab = tab; this.drop();
    const mine = [...this.tiles.values()].filter((b) => b.dataset.slot === tab);
    
    if (tab !== 'who') { this.at = stuff().on[tab] ?? `no-${tab}`; this.pictures(tab); }
    this.show();
    this.asks.hang(tab === 'who' ? null : mine, from);
    for (const b of this.tiles.values()) if (!mine.includes(b)) b.hidden = true;
  }
  by(n: number): void { this.asks.sing('move'); this.go(TABS[(TABS.indexOf(this.tab) + n + TABS.length) % TABS.length], n); }
  /** The tile to begin with. */
  get first(): HTMLElement | undefined { return this.tiles.get(this.at); }
  /** Puts back what was only tried on. */
  drop(): void { if (!this.tries) return; this.tries = null; this.asks.looks(false); }
  private pictures(slot: Slot): void { for (const b of this.tiles.values()) if (b.dataset.slot === slot) { const id = b.dataset.id!; b.firstElementChild!.replaceChildren(this.asks.alone(wearOf(id) ? { [slot]: id } : {}, slot)); } }
  private look(slot: Slot, id: string): void {
    if (this.at === id && this.tries?.id === id) return;
    this.at = id; this.tries = { slot, id };
    this.asks.looks(false); this.show();
  }
  /** Puts it on or takes it off. `tile`: it was the tile that was pressed, and that does not spend anything yet. */
  private act(tile: boolean): void {
    const w = wearOf(this.at), s = stuff(), slot = this.tab as Slot;
    if (!w) putOn(slot);
    else if (s.own.includes(w.id)) putOn(slot, s.on[slot] === w.id ? undefined : w.id);
    else if (tile) return $('fitDo').focus({ preventScroll: true });
    else if (!buyWear(w.id)) { this.asks.sing('back'); return this.asks.say(say('tooFew', { n: short(priceOf(w) - coins(), true) })); }
    else { this.asks.sing('win'); this.asks.say(`${say('bought')}: ${nameOf(w.id)}`); this.tries = null; this.asks.looks(true); this.show(); return this.first?.focus({ preventScroll: true }); }
    this.asks.sing('pick'); this.tries = null; this.asks.looks(true); this.show();
  }
  show(): void {
    const s = stuff();
    this.tabs.forEach((b, i) => { b.lastChild!.textContent = say(TABS[i]); b.setAttribute('aria-label', say(TABS[i])); b.setAttribute('aria-pressed', String(TABS[i] === this.tab)); });
    $('fit').hidden = this.tab === 'who'; $('takes').hidden = this.tab !== 'who';
    for (const [id, b] of this.tiles) {
      const w = wearOf(id), on = w ? s.on[w.slot] === id : !s.on[b.dataset.slot as Slot], own = !w || s.own.includes(id), name = w ? nameOf(id) : say('bare');
      b.children[1].textContent = name; b.setAttribute('aria-pressed', String(on)); b.classList.toggle('new', !own); b.classList.toggle('under', id === this.at);
      if (own) b.children[2].textContent = on && w ? say('wears') : ''; else b.children[2].innerHTML = `${COIN_SVG}${short(priceOf(w!))}`;
      b.setAttribute('aria-label', own ? name : `${name}: ${short(priceOf(w!))} ${COIN_WORDS[prefs.lang].name}`);
      if (w) b.dataset.tier = String(w.tier);
    }
    $('fitDo').hidden = this.tab === 'who';
    if (this.tab === 'who') return;
    const w = wearOf(this.at), own = !w || s.own.includes(w.id), stop = prefs.lang === 'zh' ? '，' : ', ', b = $('fitDo').lastElementChild as HTMLElement;
    $('fitName').textContent = w ? nameOf(w.id) : say('bare');
    $('fitLine').textContent = w ? [w.slot === 'charm' ? doesOf(w.id) : say(`tier${w.tier}`), own ? say('mine') : say('purse', { n: `${short(coins())} ${COIN_WORDS[prefs.lang].name}` })].join(stop) : say('bareLine');
    $('fitDo').hidden = !w;
    if (w && !own) { b.innerHTML = `<b></b>${COIN_SVG}${short(priceOf(w))}`; b.querySelector('b')!.textContent = say('buy'); } else b.textContent = w && s.on[w.slot] === w.id ? say('takeOff') : say('putOn');
  }
}
