// Runs the popup tide inside a page of ours: BrowsiegeArcade.play(box, options). The game and
// the mod share one frame that is cut off from everything else. It has no origin, so it cannot
// see this page, its storage or its cookies, and its content policy lets it load nothing. What
// it needs is written into it. It can only send the few messages in messages.ts.
import { FILES, GAME, LEVELS } from 'virtual:parts';
import { bestTideHere, keysHere, saveKeysHere, saveTideHere } from '../src/store';
import { Lang, pickLang } from '../i18n/lang';
import { coins, earn } from '../../../shared/content/coins';
import { readKeys } from '../src/keys';
import { FrameConfig, FromFrame } from './messages';

export interface PlayOptions {
  lang?: string;
  /** Upright and played with a thumb. Left out, it depends on the device. */
  touch?: boolean;
  mod?: {
    text: string;
    script: boolean;
    /** Under which name results are kept. Never taken from the mod itself, which could lie. */
    key: string;
  };
  /** The shop shows the mod's own items first, for trying out what was just made. */
  fresh?: boolean;
  /** The player wants to leave. */
  onExit?: () => void;
  onReady?: (mod: { id: string | null; version: string; name: string }) => void;
  onError?: (text: string, fatal: boolean) => void;
  debug?: boolean;
  /** A script that runs in the frame before everything else. Our own only, never one from a mod. */
  before?: string;
}

/** What one message may bring at the most. */
const MOST = 100;
const POLICY = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:";

/** Text that may stand inside a <script> of a page. */
const inScript = (js: string): string => js.replace(/<(?=\/script|!--|script)/gi, '\\x3c');

function page(level: string, config: FrameConfig, before = ''): string {
  // Longest first, and functions as replacements, because data may contain $.
  const body = level.replace(/((?:src="|url\())([\w/-]+\.(?:svg|woff2))/g, (_, before: string, f: string) => before + FILES[f]);
  const json = JSON.stringify(config).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, (c) => (c === '\u2028' ? '\\u2028' : '\\u2029'));
  return body
    .replace('<head>', () => `<head><meta http-equiv="Content-Security-Policy" content="${POLICY}"><script>browsiegeFrame=${json}</script>${before && `<script>${inScript(before)}</script>`}`)
    .replace('</body>', () => `<script>${inScript(GAME)}</script></body>`);
}

/**
 * The game needs a fair field: 520 by 860 upright, 1100 by 680 wide. Smaller places get it drawn
 * smaller. When it fills a phone, the phone is asked to lay the page out that wide instead, which
 * leaves the frame unscaled. games/city/web/index.html does the same.
 */
function fit(frame: HTMLIFrameElement, box: HTMLElement, touch: boolean, view: HTMLMetaElement | null): void {
  const w = box.clientWidth;
  const h = box.clientHeight;
  if (!w || !h) return;
  if (touch && view && Math.abs(w - innerWidth) < 2 && Math.abs(h - innerHeight) < 2) {
    const want = Math.max(520, Math.round((860 * w) / h));
    if (Math.abs(want - (parseInt(view.content.slice(6), 10) || 0)) > 4) view.content = `width=${want}`;
  }
  let k = touch ? Math.min(w / 520, h / 860) : Math.max(Math.min(1, w / 1100, h / 680), w / 1900);
  if (Math.abs(k - 1) < 0.02) k = 1;
  const W = Math.round(touch ? Math.min(w / k, 660) : w / k);
  const x = Math.max(0, (w - W * k) / 2);
  frame.style.width = W + 'px';
  frame.style.height = Math.round(h / k) + 'px';
  frame.style.left = (k === 1 ? x : 0) + 'px';
  frame.style.transform = k === 1 ? '' : `translateX(${x}px) scale(${k})`;
}

/** A computer with a mouse gets the wide level, unless its window is upright. */
export function wantsTouch(): boolean {
  return !matchMedia('(hover:hover) and (pointer:fine)').matches || innerWidth < innerHeight;
}

/**
 * A sandboxed frame may still send itself to another address, and a mod could show a false page
 * there. This page allows frames only without an address, like ours.
 */
function lockFrames(): void {
  if (document.head.querySelector('meta[data-frames]')) return;
  const m = document.createElement('meta');
  m.httpEquiv = 'Content-Security-Policy';
  m.content = "frame-src 'none'";
  m.dataset.frames = '';
  document.head.appendChild(m);
}

/** `box` must have a size of its own and position other than static. */
export function play(box: HTMLElement, o: PlayOptions = {}): { stop(): void } {
  lockFrames();
  const lang: Lang = pickLang((o.lang || document.documentElement.lang).slice(0, 2));
  const touch = o.touch ?? wantsTouch();
  const place = o.mod ? `mod:${o.mod.key}` : 'arcade';
  const room = o.mod ? ` ${place}` : '';
  const frame = document.createElement('iframe');
  frame.title = 'Browsiege';
  frame.setAttribute('sandbox', 'allow-scripts');
  frame.allow = 'autoplay; gamepad';
  frame.style.cssText = 'position:absolute;left:0;top:0;border:0;transform-origin:0 0';
  frame.srcdoc = page(LEVELS[touch ? 'touch' : 'keys'][lang], {
    fresh: !!o.fresh,
    lang, touch, mod: o.mod ? { text: o.mod.text, script: o.mod.script } : null, hall: !!o.onExit, debug: !!o.debug, coins: coins(), keys: keysHere(room) ?? keysHere(),
  }, o.before);

  // Keys go to the frame that has the focus. A thumb needs none.
  const focus = () => void (touch || frame.focus());
  const count = (n: unknown): number => (Number.isInteger(n) && (n as number) >= 0 && (n as number) < 1e6 ? (n as number) : 0);
  const listen = (e: MessageEvent) => {
    if (e.source !== frame.contentWindow || typeof e.data !== 'object' || !e.data) return;
    const m = e.data as FromFrame;
    if (m.browsiege === 'ready') {
      frame.contentWindow!.postMessage({ browsiegeBest: bestTideHere(place)?.waves || 0 }, '*');
      focus();
      o.onReady?.({ id: typeof m.id === 'string' ? m.id : null, version: String(m.version), name: String(m.name) });
    } else if (m.browsiege === 'result') saveTideHere(place, { waves: count(m.waves), kills: count(m.kills) });
    else if (m.browsiege === 'coins') { if (!o.mod) earn(Math.min(MOST, count(m.n))); }
    else if (m.browsiege === 'keys') saveKeysHere(readKeys(m.keys), room);
    else if (m.browsiege === 'hall') o.onExit?.();
    else if (m.browsiege === 'error') o.onError?.(String(m.text).slice(0, 2000), !!m.fatal);
  };
  window.addEventListener('message', listen);
  window.addEventListener('focus', focus);
  const view = document.querySelector<HTMLMetaElement>('meta[name=viewport]');
  const before = view?.content;
  const size = new ResizeObserver(() => fit(frame, box, touch, view));
  size.observe(box);
  box.appendChild(frame);
  fit(frame, box, touch, view);
  return {
    stop() {
      size.disconnect();
      window.removeEventListener('message', listen);
      window.removeEventListener('focus', focus);
      frame.remove();
      if (view) view.content = before!;
    },
  };
}

(globalThis as unknown as { BrowsiegeArcade: unknown }).BrowsiegeArcade = { play, wantsTouch, best: (key?: string) => bestTideHere(key ? `mod:${key}` : 'arcade') };
