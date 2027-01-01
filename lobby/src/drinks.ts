// The bar. A drink costs coins or as many cookies, is carried about in one's hand, and once it is empty one walks faster
// for a while. There is no alcohol here: children play this too.
import { coins, cookies, spend, toCoins, watchCoins } from '../../shared/content/coins';
import { COIN_SVG, COIN_WORDS } from '../../shared/content/coin-words';
import { COOKIE_SVG } from './bank';
import { stuff, useUp } from './goods';
import { say } from './goods-words';
import { cup } from './hall/art';
import { prefs } from './prefs';
import { WORDS } from './words';

/** What it costs, how many times as fast one is, and for how many seconds. */
export const DRINKS = [{ price: 20, fast: 1.2, secs: 60 }, { price: 50, fast: 1.35, secs: 90 }, { price: 100, fast: 1.6, secs: 120 }] as const;
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const pictures = DRINKS.map((_, i) => cup(i + 1).toDataURL());
export const picture = (n: number): string => pictures[n - 1];
interface Asks { say(text: string): void; sing(what: 'back' | 'win'): void; /** Which one is in one's hand already. */ has(): number; got(n: number): void }

export class Drinks {
  constructor(private asks: Asks) {
    DRINKS.forEach((d, i) => {
      const e = document.createElement('div');
      e.className = 'sort';
      e.innerHTML = `<img alt="" src="${picture(i + 1)}"><b></b><span></span><div><button class="plate">${COIN_SVG}${d.price}</button><button class="plate">${COOKIE_SVG}${d.price}</button></div>`;
      const [a, b] = Array.from(e.querySelectorAll('button'));
      a.onclick = () => this.buy(i, false); b.onclick = () => this.buy(i, true);
      $('cups').append(e);
    });
    watchCoins(() => this.show());
  }
  open(): void { this.show(); $('cups').querySelector('button')!.focus({ preventScroll: true }); }
  private buy(i: number, sweet: boolean): void {
    const t = WORDS[prefs.lang], { price } = DRINKS[i];
    if (this.asks.has()) { this.asks.sing('back'); return this.asks.say(t.holding); }
    // A cookie is worth a coin, so whoever pays with cookies changes them on the way.
    // One that was won at the wheel is paid for.
    if (!sweet && useUp(`drink${i + 1}`)) { this.asks.sing('win'); return this.asks.got(i + 1); }
    if (!(sweet ? toCoins(price) && spend(price) : spend(price))) { this.asks.sing('back'); return this.asks.say(t.tooFew); }
    this.asks.sing('win');
    this.asks.got(i + 1);
  }
  show(): void {
    const t = WORDS[prefs.lang], w = COIN_WORDS[prefs.lang];
    $('purse').textContent = w.owned(coins(), cookies());
    Array.from($('cups').children).forEach((e, i) => {
      const d = DRINKS[i], name = t[`drink_${(i + 1) as 1}`];
      e.querySelector('b')!.textContent = name;
      e.querySelector('span')!.textContent = t.does.replace('{p}', String(Math.round((d.fast - 1) * 100))).replace('{s}', String(d.secs));
      const [a, b] = Array.from(e.querySelectorAll('button'));
      const won = stuff().bag[`drink${i + 1}`];
      a.innerHTML = won ? say('free', { n: won }) : `${COIN_SVG}${d.price}`;
      a.setAttribute('aria-label', won ? `${name}: ${say('free', { n: won })}` : `${name}: ${d.price} ${w.name}`); b.setAttribute('aria-label', `${name}: ${d.price} Cookies`);
    });
  }
}
