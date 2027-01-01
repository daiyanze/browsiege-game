// The exchange: cookies into coins and back, one for one. What there is and what may be changed is up to the purse that all
// games share, shared/content/coins.ts. This only chooses how many.
import { coins, cookies, toCoins, toCookies, watchCoins } from '../../shared/content/coins';
import { COIN_SVG, COIN_WORDS } from '../../shared/content/coin-words';
import { prefs } from './prefs';
import { LANGS, WORDS } from './words';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
export const COOKIE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill="#d8995e" stroke="#2b1a20" stroke-width="2"/><g fill="#4b2a22" stroke="none"><circle cx="8.2" cy="8" r="1.8"/><circle cx="15" cy="7.2" r="1.4"/><circle cx="12.4" cy="12.4" r="1.9"/><circle cx="7" cy="14.6" r="1.4"/><circle cx="17.2" cy="13.2" r="1.6"/><circle cx="13" cy="17.6" r="1.5"/></g></svg>';
const STEPS = [-1000, -100, 100, 1000];
interface Asks { say(text: string): void; sing(what: 'tick' | 'move' | 'win' | 'back'): void; /** The number of coins may be another one. */ shown(): void }

export class Bank {
  /** Whether cookies become coins, or the other way round. */
  private home = true;
  private n = 0;
  private steps: HTMLButtonElement[];
  constructor(private asks: Asks) {
    this.steps = [...STEPS, 0].map((by) => {
      const b = document.createElement('button');
      b.className = 'plate';
      b.onclick = () => { this.n = by ? this.within(this.n + by) : this.most; asks.sing('tick'); this.show(); };
      $('steps').append(b);
      return b;
    });
    const bar = $<HTMLInputElement>('amount');
    bar.oninput = () => { this.n = this.within(+bar.value); this.show(); };
    $('flip').onclick = () => { this.turn(!this.home); asks.sing('move'); };
    $('trade').onclick = () => this.trade();
    watchCoins(() => this.show());
  }
  private get most(): number { return this.home ? cookies() : coins(); }
  private within(n: number): number { return Math.max(0, Math.min(this.most, n)); }
  write(n: number): string { return new Intl.NumberFormat(LANGS[prefs.lang][0]).format(n); }
  /** With the arrows or the cross, a good step of what there is. */
  slide(way: number): void { const by = Math.max(1, 10 ** Math.floor(Math.log10(Math.max(1, this.most / 5)))); this.n = this.within(Math.round(this.n / by) * by + way * by); this.asks.sing('tick'); this.show(); }
  /** Whoever has cookies most likely wants coins for them. */
  open(): void { this.turn(cookies() > 0); $('trade').focus({ preventScroll: true }); }
  /** All cookies, but of the coins only some. */
  private turn(home: boolean): void { this.home = home; this.n = home ? this.most : Math.min(1000, this.most); this.show(); }
  private trade(): void {
    const t = WORDS[prefs.lang], n = this.n;
    if (!n || !(this.home ? toCoins(n) : toCookies(n))) { this.asks.sing('back'); this.asks.say(t.short); return this.show(); }
    this.asks.sing('win');
    this.asks.say(t.traded.replace('{n}', COIN_WORDS[prefs.lang].owned(coins(), cookies())));
    this.n = this.home ? this.most : Math.min(n, this.most);
    this.show();
  }
  /** Everything anew: the numbers may have changed in a game or in another tab, and so may the language. */
  show(): void {
    const t = WORDS[prefs.lang], w = COIN_WORDS[prefs.lang];
    this.n = this.within(this.n);
    $('desk').textContent = t.trade; $('rate').textContent = w.rate;
    for (const [id, coin] of [['give', !this.home], ['get', this.home]] as const) {
      const e = $(id);
      e.querySelector('i')!.innerHTML = coin ? COIN_SVG : COOKIE_SVG;
      e.querySelector('h2')!.textContent = coin ? w.name : prefs.lang === 'zh' ? 'Cookie' : 'Cookies';
      e.querySelector('b')!.textContent = `${!this.n ? '' : id === 'give' ? '−' : '+'}${this.write(this.n)}`;
      e.querySelector('span')!.textContent = t.owned.replace('{n}', this.write(coin ? coins() : cookies()));
    }
    const bar = $<HTMLInputElement>('amount');
    bar.max = String(this.most); bar.value = String(this.n); bar.disabled = !this.most; bar.setAttribute('aria-label', t.amount); bar.style.setProperty('--at', `${this.most ? (this.n / this.most) * 100 : 0}%`);
    this.steps.forEach((b, i) => {
      const by = STEPS[i];
      b.textContent = by ? `${by > 0 ? '+' : '−'}${this.write(Math.abs(by))}` : w.all;
      if (by) b.setAttribute('aria-label', t.step.replace('{n}', b.textContent));
    });
    this.asks.shown();
  }
}
