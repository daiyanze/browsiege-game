// What a round pays into the purse, and what the player sees of it. Only for pages: the rules of a game know nothing of coins.
// Each game says in its own src/coins.ts what its rounds are worth, as sums over the state, so that `bun run auto` can count too. Those figures are tenths of a coin.
import { picture } from '../engine';
import { coins, earn, TENTH, TIMES, type Effort } from './coins';
import { COIN_SVG, COIN_WORDS, drawCoin } from './coin-words';

/** The steps of difficulty: three, as most games have them, and a fourth for computers that are better still. */
export const EFFORTS: Effort[] = ['easy', 'normal', 'hard', 'expert'];
const said = (lang?: string) => COIN_WORDS[(lang ?? (typeof document === 'undefined' ? 'en' : document.documentElement.lang)).slice(0, 2).toLowerCase() as 'en'] ?? COIN_WORDS.en;

/** The line on the last page, smaller where a phone lies on its side. */
const LOOK = `.coins-got{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:0 8px;margin:6px 0 0;font-size:18px;line-height:1.3;grid-column:1/-1}.coins-got svg{width:24px;height:24px;flex:none}.coins-got span{opacity:.85}
@media(max-height:480px){.coins-got{margin:1px 0 0;font-size:14px;line-height:1.2}.coins-got svg{width:17px;height:17px}}`;

/** With a mod winning can be as easy as it likes, so it pays nothing: see shared/mods/. Coins that are bet there are a purse of their own. */
const MODDED = 'syndrooFrame' in globalThis;
/** The pay of one round after the other. */
export class Pay {
  private times = 0;
  private most = 0;
  private paid = 0;
  private won = false;
  /** Coins of this round so far. */
  got = 0;

  /** A new round. `made` is what one that goes on from an earlier visit has already been paid for. */
  begin(effort: Effort, made = 0): void { this.times = TIMES[effort] * TENTH; this.most = made; this.paid = Math.floor(made * this.times + 1e-6); this.got = 0; this.won = false; }
  /**
   * What the player has made so far, all of the round together. Can be called as often as one likes: only what is new is paid, at
   * once, so that it stays with whoever leaves early. Going back to an earlier save pays nothing twice. Returns the new coins.
   */
  made(all: number): number {
    if (MODDED || !(all > this.most)) return 0;
    this.most = all;
    const n = Math.floor(all * this.times + 1e-6) - this.paid;
    this.paid += n;
    return this.add(n);
  }
  /** For winning, once a round. Whoever has made nothing gets nothing, or standing still while others win would pay. */
  prize(n: number): number {
    if (MODDED || this.won || !(n > 0) || this.most <= 0) return 0;
    this.won = true;
    return this.add(Math.round(n * this.times));
  }
  private add(n: number): number { if (n > 0) { this.got += n; earn(n); } return Math.max(0, n); }
  /** Writes the coins of the round into the last page, as the last line of `at`. In practice there is nothing to write. */
  show(at: HTMLElement, lang?: string): void {
    at.querySelector('.coins-got')?.remove();
    if (MODDED || !this.times) return;
    const el = document.createElement('span'), a = document.createElement('b'), b = document.createElement('span'), w = said(lang);
    el.className = 'coins-got';
    if (!document.getElementById('coins-look')) { const look = document.createElement('style'); look.id = 'coins-look'; look.textContent = LOOK; document.head.append(look); }
    el.innerHTML = COIN_SVG;
    a.textContent = w.got(this.got);
    b.textContent = w.have(coins());
    el.append(a, b);
    at.append(el);
  }
}

type Spot = [x: number, y: number];
interface Bit { x: number; y: number; vx: number; vy: number; floor: number; t: number; turn: number }
/** Seconds until a coin that fell flies to the player, and how long that takes. */
const LIE = 0.55, FLY = 0.3;
/**
 * Coins that fall where a foe was, and fly to the player. Only to look at: they were paid when they fell, so none can be missed.
 * Has its own canvas right above that of the game, so it needs nothing of how a game draws. Places are in pixels of the window.
 */
export class Drops {
  private el = document.createElement('canvas');
  private bits: Bit[] = [];
  private sums: { n: number; t: number }[] = [];
  private last = 0;
  private still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  private on = false;

  /** `to`: where the player is. */
  constructor(stage: HTMLElement, private to: () => Spot | null) {
    this.el.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none';
    this.el.setAttribute('aria-hidden', 'true');
    this.el.className = 'coin-drops';
    this.el.hidden = true;
    if (stage.style.zIndex) this.el.style.zIndex = stage.style.zIndex;
    stage.after(this.el);
  }
  /** Coins that were paid and not shown yet. Add to it what Pay.made() returns; what comes in small bits waits for the next fall. */
  owed = 0;
  /** Lets the owed coins fall at `at`, or only tells the number where there is no place to show. */
  fall(at: Spot | null): void {
    const n = this.owed;
    if (n <= 0) return;
    this.owed = 0;
    this.sums.push({ n, t: this.still || !at ? 0 : -LIE - FLY });
    if (at && !this.still) for (let i = Math.min(8, 1 + n * 2); i > 0 && this.bits.length < 60; i--) {
      this.bits.push({ x: at[0], y: at[1], vx: (Math.random() - 0.5) * 220, vy: -160 - Math.random() * 180, floor: at[1] + 14 + Math.random() * 16, t: -Math.random() * 0.12, turn: Math.random() });
    }
    if (this.on) return;
    this.on = true;
    this.last = performance.now();
    this.el.hidden = false;
    requestAnimationFrame(this.draw);
  }
  remove(): void { this.clear(); this.el.remove(); }
  clear(): void { this.bits = []; this.sums = []; this.owed = 0; }
  private draw = (now: number): void => {
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000)), d = picture.scale(), g = this.el.getContext('2d')!;
    this.last = now;
    const [w, h] = [Math.round(innerWidth * d), Math.round(innerHeight * d)];
    if (this.el.width !== w || this.el.height !== h) { this.el.width = w; this.el.height = h; }
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, innerWidth, innerHeight);
    const to = this.to() ?? [innerWidth / 2, innerHeight / 2];
    this.bits = this.bits.filter((b) => {
      b.t += dt; b.turn += dt * 1.6;
      if (b.t < LIE) {
        b.vy += 900 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.y > b.floor && b.vy > 0) { b.y = b.floor; b.vy *= -0.45; b.vx *= 0.5; }
        drawCoin(g, b.x, b.y, 9, b.turn);
      } else { const u = (b.t - LIE) / FLY, k = u * u; drawCoin(g, b.x + (to[0] - b.x) * k, b.y + (to[1] - b.y) * k, 9 - 3 * k, b.turn); }
      return b.t < LIE + FLY;
    });
    // What came in at about the same time is one number.
    const due = this.sums.filter((s) => s.t >= 0);
    if (due.length > 1) { const first = due[due.length - 1]; first.n = due.reduce((a, s) => a + s.n, 0); first.t = Math.min(first.t, 0.25); this.sums = this.sums.filter((s) => s === first || s.t < 0); }
    g.font = '800 20px system-ui,sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    this.sums = this.sums.filter((s) => {
      s.t += dt;
      if (s.t >= 0) {
        const text = `+${s.n}`, wide = g.measureText(text).width + 24, x = Math.max(4, Math.min(innerWidth - wide - 4, to[0] - wide / 2)), y = Math.max(20, to[1] - 34 - (this.still ? 0 : s.t * 26));
        g.globalAlpha = Math.max(0, Math.min(1, (1.1 - s.t) * 4));
        drawCoin(g, x + 9, y, 9);
        g.lineWidth = 5; g.strokeStyle = '#1b1626'; g.strokeText(text, x + 22, y); g.fillStyle = '#ffdf7a'; g.fillText(text, x + 22, y);
        g.globalAlpha = 1;
      }
      return s.t < 1.1;
    });
    if (this.bits.length || this.sums.length) { requestAnimationFrame(this.draw); return; }
    this.on = false;
    this.el.hidden = true;
  };
}
/** Where a place of the world is in the window, by what the game last drew with: keep `g.getTransform()` when the world is in place. */
export function onScreen(c: HTMLCanvasElement, eye: DOMMatrix | null, x: number, y: number): Spot | null {
  if (!eye) return null;
  const r = c.getBoundingClientRect(), k = r.width / (c.width || 1);
  return [r.left + (eye.a * x + eye.c * y + eye.e) * k, r.top + (eye.b * x + eye.d * y + eye.f) * k];
}
