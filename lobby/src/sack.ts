// The bag: everything that is used up in the hall. What one does not have can be bought right here, but for the drinks,
// which there are at the bar.
import { coins } from '../../shared/content/coins';
import { COIN_SVG } from '../../shared/content/coin-words';
import { TOOLS, buyTool, stuff, toolOf } from './goods';
import { doesOf, nameOf, say } from './goods-words';
import { DRINKS, picture } from './drinks';
import { Pages } from './pages';
import { prefs } from './prefs';
import { icon } from './wear/dress';
import { WORDS } from './words';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
interface Asks { say(text: string): void; sing(what: 'back' | 'win' | 'move'): void; use(id: string): void; land(p: Pages): void }

export class Sack {
  readonly pages: Pages;
  private at = 'confetti';
  private tiles: HTMLButtonElement[];
  constructor(private asks: Asks) {
    this.pages = new Pages($('sack'), () => (innerHeight < 480 ? { min: 96, max: 150, tall: 0, foot: 84, gap: 6 } : { min: 98, max: 200, tall: 0, foot: innerHeight < 640 ? 100 : 136, gap: 10 }), (byHand) => { if (byHand) { asks.sing('move'); asks.land(this.pages); } });
    this.tiles = [...TOOLS.map((t) => t.id as string), ...DRINKS.map((_, i) => `drink${i + 1}`)].map((id) => {
      const b = document.createElement('button'), drink = id.startsWith('drink');
      b.dataset.id = id;
      const pic = drink ? new Image() : icon(id);
      if (pic instanceof HTMLImageElement) { pic.alt = ''; pic.src = picture(Number(id.slice(5))); } else pic.className = 'pix';
      b.append(pic, document.createElement('b'), document.createElement('i'));
      b.onfocus = b.onpointerenter = () => this.choose(id);
      // What there is, is used. What there is not, is first looked at: the button below sells it.
      b.onclick = () => { this.choose(id); if (stuff().bag[id]) this.asks.use(id); else $('sackBuy').hidden || $('sackBuy').focus({ preventScroll: true }); };
      $('sackList').append(b);
      return b;
    });
    $('sackUse').onclick = () => { if (stuff().bag[this.at]) this.asks.use(this.at); };
    $('sackBuy').onclick = () => {
      const t = toolOf(this.at);
      if (!t) return;
      if (!buyTool(t.id)) { asks.sing('back'); return asks.say(say('tooFew', { n: Math.max(0, t.price - coins()) })); }
      asks.sing('win'); this.show();
    };
  }
  open(): void {
    this.pages.has(this.tiles[0]) ? this.pages.lay() : this.pages.set(this.tiles);
    const b = this.tiles.find((e) => e.dataset.id === this.at)!;
    this.show(); this.pages.show(b); b.focus({ preventScroll: true });
  }
  private choose(id: string): void { if (id !== this.at) { this.at = id; this.show(); } }
  show(): void {
    const { bag } = stuff(), t = toolOf(this.at), w = WORDS[prefs.lang], name = (id: string): string => (id.startsWith('drink') ? w[`drink_${id.slice(5) as '1'}`] : nameOf(id));
    $('sackName').textContent = say('bag');
    for (const e of this.tiles) { const id = e.dataset.id!, n = bag[id] ?? 0; e.querySelector('b')!.textContent = name(id); e.querySelector('i')!.textContent = `×${n}`; e.classList.toggle('no', !n); e.setAttribute('aria-label', `${name(id)} ×${n}`); e.classList.toggle('under', id === this.at); }
    $('sackThing').textContent = name(this.at);
    $('sackLine').textContent = t ? [doesOf(t.id), ...(t.secs ? [say('secs', { s: t.secs })] : [])].join(prefs.lang === 'zh' ? '，' : ', ') : say(bag[this.at] ? 'drinkIt' : 'atBar');
    $('sackBuy').hidden = !t; $('sackBuy').innerHTML = `<span></span>${COIN_SVG}<b>${t?.price ?? ''}</b>`; $('sackBuy').querySelector('span')!.textContent = say('buy');
    const use = $('sackUse'); use.textContent = say('use'); use.hidden = !bag[this.at];
    $('sackPurse').textContent = say('tickets', { n: stuff().tickets });
  }
}
