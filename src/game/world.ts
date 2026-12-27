// The world is the page. This module turns DOM elements into game "blocks" and keeps a
// spatial grid of them. Performance rules it follows:
//   * The scan only reads layout (never writes), so the browser never has to re-layout.
//   * The scan is time-sliced: a few milliseconds per frame, resumable, capped in size.
//   * Per-frame work only touches blocks near the viewport, found through the grid.
import { Block, Kind, clamp, footDist, rectDist, truncate } from './types';
import { T } from '../i18n/game';

const CELL = 128;
const MAX_BLOCKS = 3600;
const MAX_PORTALS = 800;
const MAX_CARDS = 600;
const MAX_BARS = 8;
const MIN_WALL = 3;

const SKIP = new Set([
  'script', 'style', 'noscript', 'template', 'head', 'meta', 'link', 'br', 'hr', 'option', 'optgroup',
  'area', 'map', 'datalist', 'track', 'source', 'param', 'wbr', 'title', 'base', 'dialog',
]);
const TABLE = new Set(['table', 'thead', 'tbody', 'tfoot', 'tr', 'td', 'th', 'li', 'pre', 'code']);
const AD_RE = /(^|[\s_-])(ads?|adv|adverts?|advertisement|adsbygoogle|adslot|adunit|adbox|sponsor(ed)?|promoted)([\s_-]|\d|$)/i;
const AD_HOST_RE = /doubleclick|googlesyndication|adservice|amazon-adsystem|adnxs|taboola|outbrain|criteo|adsystem/i;
const AD_LABEL_RE = /advertis|sponsor|广告|赞助|推广/i;
const RICH_LINK_SEL = 'img,picture,video,svg,canvas,h1,h2,h3,button';

interface Clip {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

function hpFor(kind: Kind, w: number, h: number): number {
  const a = w * h;
  switch (kind) {
    case 'building':
      return clamp(30 + a / 350, 40, 420);
    case 'ad':
      return clamp(60 + a / 500, 80, 320);
    case 'facility':
      return 30;
    case 'vault':
      return 70;
    case 'landmark':
      return clamp(30 + a / 300, 40, 160);
    default:
      return 1e9;
  }
}

/** How high the wall under a block would like to be. Tight spots get less, see `raiseWalls`. */
function wantWall(kind: Kind, w: number, h: number): number {
  switch (kind) {
    case 'building':
      // Icons and avatars get thin edges, real pictures become proper buildings.
      return Math.min(w, h) < 100 ? clamp(Math.round(Math.min(w, h) * 0.16), 4, 14) : clamp(Math.round(Math.min(w, h) * 0.3), 14, 32);
    case 'ad':
      return clamp(Math.round(h * 0.3), 12, 28);
    case 'facility':
      return clamp(Math.round(h * 0.36), 6, 18);
    case 'vault':
      return clamp(Math.round(h * 0.3), 6, 14);
    case 'portal': // a link the page draws as a button
      return 10;
    case 'card':
      return 12;
    default:
      return 0;
  }
}

/** Alpha of a computed CSS colour. */
function alphaOf(color: string): number {
  if (color === 'transparent') return 0;
  const m = /^rgba\(.*,\s*([\d.]+)\)$/.exec(color) || /\/\s*([\d.]+)\)$/.exec(color);
  return m ? +m[1] : 1;
}

/** The block's own name from the page, or one of ours in the current language. */
export function blockLabel(b: Block): string {
  if (b.label === null) b.label = truncate(ownLabel(b), 22);
  return b.label || spareLabel(b);
}

function spareLabel(b: Block): string {
  switch (b.kind) {
    case 'ad':
      return T.adSlot;
    case 'building':
      return b.el.localName === 'video' ? T.video : b.el.localName === 'iframe' ? T.frame : T.picture;
    case 'facility':
      return T.button;
    case 'vault':
      return T.field;
    default:
      return '';
  }
}

function ownLabel(b: Block): string {
  const el = b.el as HTMLElement;
  let s = '';
  switch (b.kind) {
    case 'ad':
      break;
    case 'building':
      s = el.getAttribute('alt') || el.getAttribute('title') || el.getAttribute('aria-label') || '';
      break;
    case 'facility':
      s = (el.textContent || '').trim() || (el as HTMLInputElement).value || el.getAttribute('aria-label') || el.getAttribute('title') || '';
      break;
    case 'vault':
      s = el.getAttribute('placeholder') || el.getAttribute('aria-label') || el.getAttribute('name') || '';
      break;
    default:
      s = (el.textContent || '').trim() || el.getAttribute('aria-label') || el.getAttribute('title') || '';
  }
  return String(s);
}

export class World {
  blocks: Block[] = [];
  /** Landmarks (h1 to h3) sorted top to bottom. They name the districts. */
  headings: Block[] = [];
  pageW = 0;
  pageH = 0;
  /** Bumped whenever the block set changes, so cached views (minimap) know to redraw. */
  version = 0;
  scanning = false;
  scanMs = 0;
  scanCount = 0;
  visited = 0;
  dirty = false;
  private lastScanEnd = 0;
  private scanAcc = 0;
  private grid = new Map<number, Block[]>();
  private byEl = new WeakMap<Element, Block>();
  private floating = new WeakSet<Element>();
  private stack: Element[] = [];
  private clips: (Clip | null)[] = [];
  private stamp = 0;
  private nextId = 1;
  private scanSeq = 0;
  private portals = 0;
  private cards = 0;
  /** Fixed and sticky bars. They float over the city, so walls must not be painted on them. */
  private bars: { el: Element; sticky: boolean }[] = [];
  private newBars: { el: Element; sticky: boolean }[] = [];
  private mo: MutationObserver | null = null;
  private range: Range | null = null;
  private tmp: Block[] = [];

  observe(): void {
    if (!document.body) return;
    this.mo = new MutationObserver(() => {
      this.dirty = true;
    });
    this.mo.observe(document.body, { childList: true, subtree: true });
  }

  dispose(): void {
    this.mo?.disconnect();
    this.mo = null;
    this.blocks = [];
    this.grid.clear();
  }

  measurePage(): boolean {
    const de = document.documentElement;
    const b = document.body;
    const w = Math.max(de.scrollWidth, b ? b.scrollWidth : 0, window.innerWidth);
    const h = Math.max(de.scrollHeight, b ? b.scrollHeight : 0, window.innerHeight);
    const changed = w !== this.pageW || h !== this.pageH;
    this.pageW = w;
    this.pageH = h;
    return changed;
  }

  // ---- scanning -------------------------------------------------------------

  startScan(): void {
    if (!document.body) return;
    this.measurePage();
    this.scanSeq++;
    this.stack = [document.body];
    this.clips = [null];
    this.newBars = [];
    this.scanning = true;
    this.scanAcc = 0;
    this.visited = 0;
    this.dirty = false;
  }

  /** Runs a slice of the scan. Returns true when the scan has finished. */
  scanStep(budgetMs: number): boolean {
    if (!this.scanning) return true;
    const t0 = performance.now();
    const sx = window.scrollX;
    const sy = window.scrollY;
    const stack = this.stack;
    const clips = this.clips;
    let n = 0;
    while (stack.length) {
      const el = stack.pop()!;
      const clip = clips.pop()!;
      this.visit(el, clip, sx, sy);
      if ((++n & 31) === 0 && performance.now() - t0 > budgetMs) {
        this.visited += n;
        this.scanAcc += performance.now() - t0;
        return false;
      }
    }
    this.visited += n;
    this.scanAcc += performance.now() - t0;
    this.finishScan();
    return true;
  }

  /** Rescans when the page changed, but never more often than the page can afford. */
  maybeRescan(now: number): void {
    if (this.scanning) return;
    if (this.measurePage()) this.dirty = true;
    if (!this.dirty) return;
    const gap = clamp(this.scanMs * 25, 1500, 8000);
    if (now - this.lastScanEnd > gap) this.startScan();
  }

  private finishScan(): void {
    this.scanning = false;
    this.scanMs = this.scanAcc;
    this.scanCount++;
    this.lastScanEnd = performance.now();
    const keep: Block[] = [];
    let portals = 0;
    let cards = 0;
    this.bars = this.newBars;
    for (const b of this.blocks) {
      if (b.gone) continue;
      if (b.seen !== this.scanSeq && !b.el.isConnected) {
        this.drop(b);
        continue;
      }
      if (b.alive && this.isBackdrop(b)) {
        this.floating.add(b.el);
        this.drop(b);
        continue;
      }
      if (b.kind === 'portal') portals++;
      else if (b.kind === 'card') cards++;
      keep.push(b);
    }
    this.blocks = keep;
    this.portals = portals;
    this.cards = cards;
    this.headings = keep.filter((b) => b.kind === 'landmark').sort((a, b) => a.y - b.y);
    this.version++;
  }

  private visit(el: Element, clip: Clip | null, sx: number, sy: number): void {
    const tag = el.localName;
    if (SKIP.has(tag)) return;
    if (tag === 'svg') {
      this.add(el, 'building', 24, 24, clip, sx, sy);
      return;
    }
    if (!(el instanceof HTMLElement)) return;
    if (el.offsetParent === null && tag !== 'body') {
      // No offsetParent means display:none, position:fixed, or display:contents.
      // Fixed bars float over the map, so they are not part of the city.
      const cs = getComputedStyle(el);
      if (cs.display !== 'contents') {
        if (cs.position === 'fixed') this.addBar(el, cs, false);
        return;
      }
    }
    switch (tag) {
      case 'img':
      case 'video':
      case 'canvas':
      case 'picture':
      case 'object':
      case 'embed':
        this.add(el, this.isAd(el) ? 'ad' : 'building', 24, 24, clip, sx, sy);
        return;
      case 'iframe':
        this.add(el, this.isAdFrame(el as HTMLIFrameElement) ? 'ad' : 'building', 40, 40, clip, sx, sy);
        return;
      case 'button':
      case 'select':
      case 'summary':
        if (!el.closest('pre,code')) this.addButton(el, clip, sx, sy);
        return;
      case 'input': {
        const type = (el as HTMLInputElement).type;
        if (type === 'hidden') return;
        const press = type === 'button' || type === 'submit' || type === 'reset' || type === 'image' ||
          type === 'checkbox' || type === 'radio' || type === 'range' || type === 'color' || type === 'file';
        this.add(el, press ? 'facility' : 'vault', 12, 12, clip, sx, sy);
        return;
      }
      case 'textarea':
        this.add(el, 'vault', 14, 14, clip, sx, sy);
        return;
      case 'h1':
      case 'h2':
      case 'h3':
        this.add(el, 'landmark', 10, 10, clip, sx, sy);
        return;
      case 'a': {
        const href = this.portalHref(el as HTMLAnchorElement);
        if (href && !el.querySelector(RICH_LINK_SEL)) {
          if (this.portals < MAX_PORTALS || this.byEl.has(el)) this.add(el, 'portal', 8, 8, clip, sx, sy, href, el.clientHeight >= 24 && el.clientWidth >= 40 && this.looksRaised(el, getComputedStyle(el)));
          return;
        }
        break;
      }
    }
    if (el.getAttribute('role') === 'button') {
      // Tiny "buttons" inside code samples are hover hints, not vending machines.
      if (!el.closest('pre,code')) this.addButton(el, clip, sx, sy);
      return;
    }
    const idc = el.id + ' ' + el.className;
    if (idc.length > 2 && typeof el.className === 'string' && AD_RE.test(idc)) {
      if (this.add(el, 'ad', 60, 40, clip, sx, sy)) return;
    }
    const cw = el.clientWidth;
    const ch = el.clientHeight;
    if (cw >= 110 && ch >= 40 && tag !== 'body') {
      const cs = getComputedStyle(el);
      if (cs.position === 'sticky') {
        this.addBar(el, cs, true);
      } else if (cw <= 760 && ch >= 60 && ch <= 640 && cw < this.pageW * 0.7 && !TABLE.has(tag) && this.cards < MAX_CARDS && this.looksRaised(el, cs)) {
        this.add(el, 'card', 110, 60, clip, sx, sy);
      }
    }
    const kids = el.childElementCount;
    if (kids === 0 && !el.shadowRoot) {
      // An empty box with a background image is a picture in disguise.
      if (el.clientWidth >= 40 && el.clientHeight >= 40 && !el.firstChild) {
        const bg = getComputedStyle(el).backgroundImage;
        if (bg && bg.includes('url(')) this.add(el, 'building', 40, 40, clip, sx, sy);
      }
      return;
    }
    // Children of a clipping box only count where they are actually visible.
    let c = clip;
    if (tag !== 'body' && (el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 2) && el.clientWidth > 0) {
      const cs = getComputedStyle(el);
      if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') {
        const r = el.getBoundingClientRect();
        const x0 = r.left + sx;
        const y0 = r.top + sy;
        c = c
          ? { x0: Math.max(c.x0, x0), y0: Math.max(c.y0, y0), x1: Math.min(c.x1, x0 + r.width), y1: Math.min(c.y1, y0 + r.height) }
          : { x0, y0, x1: x0 + r.width, y1: y0 + r.height };
        if (c.x1 - c.x0 < 4 || c.y1 - c.y0 < 4) return;
      }
    }
    const stack = this.stack;
    const clips = this.clips;
    for (let k = el.lastElementChild; k; k = k.previousElementSibling) {
      stack.push(k);
      clips.push(c);
    }
    const sr = el.shadowRoot;
    if (sr) {
      for (let k = sr.lastElementChild; k; k = k.previousElementSibling) {
        stack.push(k);
        clips.push(c);
      }
    }
  }

  /** Cards are boxes the page itself draws as raised or framed: a shadow, a full border, or their own background. */
  private looksRaised(el: HTMLElement, cs: CSSStyleDeclaration): boolean {
    if (cs.boxShadow !== 'none' && !cs.boxShadow.includes('inset') && !/^rgba\(0, 0, 0, 0\)[^)]*$/.test(cs.boxShadow)) return true;
    if (parseFloat(cs.borderTopWidth) >= 1 && parseFloat(cs.borderBottomWidth) >= 1 && parseFloat(cs.borderLeftWidth) >= 1 && parseFloat(cs.borderRightWidth) >= 1 && alphaOf(cs.borderBottomColor) > 0.05) return true;
    if (alphaOf(cs.backgroundColor) < 0.5) return false;
    // Its own background only counts when it differs from what is behind it.
    for (let p = el.parentElement, i = 0; p && i < 12; p = p.parentElement, i++) {
      const bg = getComputedStyle(p).backgroundColor;
      if (alphaOf(bg) > 0.5) return bg !== cs.backgroundColor;
    }
    return cs.backgroundColor !== 'rgb(255, 255, 255)';
  }

  /** A button that is only text or an icon lies flat, like the text around it. */
  private addButton(el: HTMLElement, clip: Clip | null, sx: number, sy: number): void {
    this.add(el, 'facility', 14, 14, clip, sx, sy, undefined, this.looksRaised(el, getComputedStyle(el)));
  }

  /**
   * A picture with headings, cards or several controls on top of it is scenery behind the
   * content, not a building: a hero background, for example. It becomes part of the ground.
   */
  private isBackdrop(b: Block): boolean {
    if (b.kind !== 'building' || b.w * b.h < 40000) return false;
    let score = 0;
    for (const o of this.query(b.x, b.y, b.x + b.w, b.y + b.h, this.tmp)) {
      if (o === b || o.x < b.x - 2 || o.y < b.y - 2 || o.x + o.w > b.x + b.w + 2 || o.y + o.h > b.y + b.h + 2) continue;
      if (b.el.contains(o.el) || o.el.contains(b.el)) continue;
      // A frame or link of about the same size belongs to the picture itself.
      if (o.w * o.h > b.w * b.h * 0.6) continue;
      score += o.kind === 'landmark' || o.kind === 'card' || o.kind === 'vault' ? 3 : o.kind === 'facility' || o.kind === 'portal' ? 1 : 0;
      if (score >= 3) return true;
    }
    return false;
  }

  private addBar(el: HTMLElement, cs: CSSStyleDeclaration, sticky: boolean): void {
    if (this.newBars.length >= MAX_BARS || el.hasAttribute('data-browsiege') || cs.visibility !== 'visible' || +cs.opacity < 0.5) return;
    const inner = el.firstElementChild;
    if (alphaOf(cs.backgroundColor) < 0.5 && cs.backdropFilter === 'none' && !(inner && alphaOf(getComputedStyle(inner).backgroundColor) >= 0.5)) return;
    const r = el.getBoundingClientRect();
    if (r.width < 40 || r.height < 16 || r.width * r.height > window.innerWidth * window.innerHeight * 0.6) return;
    this.newBars.push({ el, sticky });
  }

  /** Viewport rectangles of the bars that currently float over the page. */
  floatingBars(): DOMRect[] {
    const out: DOMRect[] = [];
    for (const b of this.bars) {
      const r = b.el.getBoundingClientRect();
      if (r.width > 0 && r.bottom > 0 && r.top < window.innerHeight) out.push(r);
    }
    return out;
  }

  private portalHref(a: HTMLAnchorElement): string | null {
    const raw = a.getAttribute('href');
    if (!raw || raw === '#') return null;
    if (a.hasAttribute('download')) return null;
    const p = a.protocol;
    if (p !== 'http:' && p !== 'https:') return null;
    return a.href;
  }

  private isAd(el: Element): boolean {
    const idc = el.id + ' ' + (el.getAttribute('class') || '');
    if (AD_RE.test(idc)) return true;
    const label = el.getAttribute('aria-label') || el.getAttribute('alt') || '';
    return label.length > 0 && label.length < 40 && AD_LABEL_RE.test(label);
  }

  private isAdFrame(el: HTMLIFrameElement): boolean {
    const src = el.getAttribute('src') || '';
    if (AD_HOST_RE.test(src)) return true;
    if (el.id.startsWith('google_ads_iframe')) return true;
    const label = el.getAttribute('title') || el.getAttribute('aria-label') || '';
    if (label && AD_LABEL_RE.test(label)) return true;
    return this.isAd(el);
  }

  private rectOf(el: Element, kind: Kind): DOMRect {
    if (kind === 'landmark') {
      // A heading box is as wide as its column. The text itself is the landmark.
      const range = this.range || (this.range = document.createRange());
      range.selectNodeContents(el);
      const r = range.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) return r;
    }
    return el.getBoundingClientRect();
  }

  private add(el: Element, kind: Kind, minW: number, minH: number, clip: Clip | null, sx: number, sy: number, href?: string, raised = false): boolean {
    if (this.floating.has(el)) return false;
    const old = this.byEl.get(el);
    if (old) {
      old.seen = this.scanSeq;
      if (!old.alive || old.gone) return true;
    } else if (this.blocks.length >= MAX_BLOCKS) {
      return false;
    }
    const r = this.rectOf(el, kind);
    if (r.width < minW || r.height < minH) return false;
    // Headings taller than this hold hidden or displaced text, there is nothing to see there.
    if (kind === 'landmark' && r.height > 320) return false;
    let x = r.left + sx;
    let y = r.top + sy;
    let w = r.width;
    let h = r.height;
    if (clip) {
      const x0 = Math.max(x, clip.x0);
      const y0 = Math.max(y, clip.y0);
      const x1 = Math.min(x + w, clip.x1);
      const y1 = Math.min(y + h, clip.y1);
      if (x1 - x0 < minW * 0.5 || y1 - y0 < minH * 0.5 || (x1 - x0) * (y1 - y0) < w * h * 0.3) return false;
      x = x0;
      y = y0;
      w = x1 - x0;
      h = y1 - y0;
    }
    if (x + w <= 0 || y + h <= 0 || x >= this.pageW || y >= this.pageH) return false;
    if (kind !== 'portal') {
      // A block that fills the screen is terrain, not a building.
      if (w * h > 1.6e6 || h > window.innerHeight * 1.5 || (w > this.pageW * 0.9 && h > window.innerHeight * 0.8)) return false;
    }
    if (!old) {
      const cv = (el as HTMLElement).checkVisibility;
      if (cv && !cv.call(el, { checkOpacity: true, checkVisibilityCSS: true })) return false;
    }
    if (old) {
      if (Math.abs(old.x - x) > 1 || Math.abs(old.y - y) > 1 || Math.abs(old.w - w) > 1 || Math.abs(old.h - h) > 1) {
        this.ungrid(old);
        old.x = x;
        old.y = y;
        old.w = w;
        old.h = h;
        old.walled = false;
        this.ingrid(old);
      }
      return true;
    }
    const hp = hpFor(kind, w, h);
    let link = href || null;
    if (!link && kind !== 'portal' && kind !== 'card' && kind !== 'vault' && kind !== 'facility') {
      const a = (kind === 'landmark' ? el.querySelector('a[href]') : null) || el.closest('a[href]');
      if (a) link = this.portalHref(a as HTMLAnchorElement);
    }
    const b: Block = {
      id: this.nextId++, el, kind, solid: kind !== 'portal' && kind !== 'card',
      flat: kind === 'landmark' || ((kind === 'portal' || (kind === 'facility' && !(el instanceof HTMLInputElement))) && !raised) || (el.localName === 'svg' && w < 64 && h < 64), wall: 0, walled: false, x, y, w, h, hp, maxHp: hp, alive: true, gone: false,
      label: null, href: link, hitT: -9, robbed: false, guarded: false, q: 0, seen: this.scanSeq,
      c0x: 0, c0y: 0, c1x: -1, c1y: -1, vpTop: r.top, vpScroll: sy, target: false,
    };
    this.byEl.set(el, b);
    this.blocks.push(b);
    if (kind === 'portal') this.portals++;
    else if (kind === 'card') this.cards++;
    this.ingrid(b);
    return true;
  }

  // ---- grid -----------------------------------------------------------------

  private ingrid(b: Block): void {
    b.c0x = Math.max(0, Math.floor(b.x / CELL));
    b.c0y = Math.max(0, Math.floor(b.y / CELL));
    b.c1x = Math.max(0, Math.floor((b.x + b.w) / CELL));
    b.c1y = Math.max(0, Math.floor((b.y + b.h + b.wall) / CELL));
    for (let cy = b.c0y; cy <= b.c1y; cy++) {
      for (let cx = b.c0x; cx <= b.c1x; cx++) {
        const k = cy * 8192 + cx;
        const cell = this.grid.get(k);
        if (cell) cell.push(b);
        else this.grid.set(k, [b]);
      }
    }
  }

  private ungrid(b: Block): void {
    for (let cy = b.c0y; cy <= b.c1y; cy++) {
      for (let cx = b.c0x; cx <= b.c1x; cx++) {
        const cell = this.grid.get(cy * 8192 + cx);
        if (!cell) continue;
        const i = cell.indexOf(b);
        if (i >= 0) {
          cell[i] = cell[cell.length - 1];
          cell.pop();
        }
      }
    }
    b.c1x = -1;
    b.c1y = -1;
  }

  /** Removes a block from the world without any effect on the page. */
  drop(b: Block): void {
    if (b.gone) return;
    b.gone = true;
    this.ungrid(b);
    this.byEl.delete(b.el);
    this.version++;
  }

  /** Marks a block destroyed. It leaves the grid but stays known so rescans do not revive it. */
  kill(b: Block): void {
    b.alive = false;
    b.hp = 0;
    this.ungrid(b);
    this.version++;
  }

  /** Brings a destroyed block back, or heals a damaged one. */
  revive(b: Block, hp: number): void {
    b.hp = hp;
    if (b.alive || b.gone) return;
    b.alive = true;
    this.ingrid(b);
    this.version++;
  }

  /** Fills `out` with the blocks whose grid cells overlap the rectangle. */
  query(x0: number, y0: number, x1: number, y1: number, out: Block[]): Block[] {
    out.length = 0;
    const stamp = ++this.stamp;
    const cx0 = Math.max(0, Math.floor(x0 / CELL));
    const cy0 = Math.max(0, Math.floor(y0 / CELL));
    const cx1 = Math.max(0, Math.floor(x1 / CELL));
    const cy1 = Math.max(0, Math.floor(y1 / CELL));
    for (let cy = cy0; cy <= cy1; cy++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        const cell = this.grid.get(cy * 8192 + cx);
        if (!cell) continue;
        for (let i = 0; i < cell.length; i++) {
          const b = cell[i];
          if (b.q !== stamp) {
            b.q = stamp;
            out.push(b);
          }
        }
      }
    }
    return out;
  }

  solidAt(x: number, y: number): Block | null {
    const cell = this.grid.get(Math.max(0, Math.floor(y / CELL)) * 8192 + Math.max(0, Math.floor(x / CELL)));
    if (!cell) return null;
    for (let i = 0; i < cell.length; i++) {
      const b = cell[i];
      if (b.solid && !b.flat && x >= b.x && x <= b.x + b.w && y >= b.y + b.wall && y <= b.y + b.wall + b.h) return b;
    }
    return null;
  }

  /** What the player sees at a page position: a roof or a wall, or something flat on the ground. */
  visibleAt(x: number, y: number): Block | null {
    const cell = this.grid.get(Math.max(0, Math.floor(y / CELL)) * 8192 + Math.max(0, Math.floor(x / CELL)));
    if (!cell) return null;
    let best: Block | null = null;
    for (const b of cell) {
      if (!b.solid || x < b.x || x > b.x + b.w || y < b.y || y > b.y + b.h + b.wall) continue;
      // Of overlapping blocks the smaller one lies on top.
      if (!best || b.w * b.h < best.w * best.h) best = b;
    }
    return best;
  }

  /**
   * Gives the blocks on screen their walls. A wall hangs below its element, so it may only
   * be as high as the empty space there: it must never cover text or another element.
   * Handles a few blocks per call. Blocks whose lower edge is off screen wait their turn.
   */
  raiseWalls(vw: number, vh: number, max: number): void {
    const sx = window.scrollX;
    const sy = window.scrollY;
    const list = this.query(sx, sy, sx + vw, sy + vh, this.wallList);
    let n = 0;
    for (const b of list) {
      if (b.walled || !b.alive) continue;
      // What sits in a sticky bar moves with the bar, a wall would hang out below it.
      if (b.flat || this.bars.some((q) => q.el.contains(b.el))) {
        b.walled = true;
        continue;
      }
      const want = wantWall(b.kind, b.w, b.h);
      const bottom = b.y + b.h - sy;
      if (bottom < 0 || bottom + want + 4 > vh) {
        // At the very end of the page there is nothing further down to wait for.
        if (bottom < 0 || sy + vh < this.pageH - 2) continue;
      }
      if (n++ >= max) return;
      const wall = Math.min(want, this.spaceBelow(b, want + 4, sx, sy) - 2);
      this.ungrid(b);
      b.wall = Math.max(MIN_WALL, Math.floor(wall));
      b.walled = true;
      this.ingrid(b);
    }
  }
  private wallList: Block[] = [];

  /** Free height directly under a block, up to `want`. */
  private spaceBelow(b: Block, want: number, sx: number, sy: number): number {
    let free = want;
    const y1 = b.y + b.h;
    for (const o of this.query(b.x + 2, y1, b.x + b.w - 2, y1 + want, this.tmp)) {
      if (o === b || !o.alive || o.x >= b.x + b.w - 2 || o.x + o.w <= b.x + 2) continue;
      if (o.y >= y1 - 3) free = Math.min(free, o.y - y1);
    }
    // Text is not in the grid, so ask the browser which text sits at a few points below.
    // The caret snaps to the nearest text, so its rectangle decides.
    const cols = clamp(Math.round(b.w / 60), 1, 7);
    for (let i = 0; i < cols; i++) {
      const vx = b.x - sx + (b.w * (i + 0.5)) / cols;
      if (vx < 0 || vx >= window.innerWidth) continue;
      for (let dy = 3; dy < free; dy += 9) {
        const pos = document.caretRangeFromPoint ? document.caretRangeFromPoint(vx, y1 - sy + dy) : null;
        const node = pos && pos.startContainer;
        if (!node || node.nodeType !== 3 || b.el.contains(node)) continue;
        const range = this.range || (this.range = document.createRange());
        const at = Math.min(pos.startOffset, (node as Text).length - 1);
        if (at < 0) continue;
        range.setStart(node, at);
        range.setEnd(node, at + 1);
        const r = range.getBoundingClientRect();
        if (r.height < 1 || r.right < b.x - sx + 1 || r.left > b.x + b.w - sx - 1) continue;
        const gap = r.top - (y1 - sy);
        if (gap > -3 && gap < free) free = Math.max(0, gap);
      }
    }
    return free;
  }

  portalAt(x: number, y: number, pad: number): Block | null {
    const list = this.query(x - pad, y - pad, x + pad, y + pad, this.tmp);
    let best: Block | null = null;
    let bd = pad + 0.01;
    for (const b of list) {
      if (!b.href) continue;
      const d = b.flat ? rectDist(x, y, b.x, b.y, b.w, b.h) : footDist(x, y, b);
      if (d < bd) {
        bd = d;
        best = b;
      }
    }
    return best;
  }

  /** Nearest solid block of the given kind within `pad` px of the point. */
  nearSolid(x: number, y: number, pad: number, kind: Kind): Block | null {
    const list = this.query(x - pad, y - pad, x + pad, y + pad, this.tmp);
    let best: Block | null = null;
    let bd = pad + 0.01;
    for (const b of list) {
      if (b.kind !== kind) continue;
      const d = footDist(x, y, b);
      if (d < bd) {
        bd = d;
        best = b;
      }
    }
    return best;
  }

  /** Pushes a circle out of solid blocks and the page edge. Returns the block it touched, if any. */
  resolve(p: { x: number; y: number }, r: number): Block | null {
    let hit: Block | null = null;
    for (let pass = 0; pass < 3; pass++) {
      const list = this.query(p.x - r, p.y - r, p.x + r, p.y + r, this.tmp);
      let moved = false;
      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        if (!b.solid || b.flat) continue;
        const top = b.y + b.wall;
        const nx = clamp(p.x, b.x, b.x + b.w);
        const ny = clamp(p.y, top, top + b.h);
        let dx = p.x - nx;
        let dy = p.y - ny;
        const d2 = dx * dx + dy * dy;
        if (d2 >= r * r) continue;
        hit = b;
        moved = true;
        if (d2 > 1e-6) {
          const d = Math.sqrt(d2);
          p.x = nx + (dx / d) * r;
          p.y = ny + (dy / d) * r;
        } else {
          // The centre is inside the block: leave through the nearest side.
          const l = p.x - b.x;
          const rr = b.x + b.w - p.x;
          const t = p.y - top;
          const bt = top + b.h - p.y;
          const m = Math.min(l, rr, t, bt);
          dx = 0;
          dy = 0;
          if (m === l) p.x = b.x - r;
          else if (m === rr) p.x = b.x + b.w + r;
          else if (m === t) p.y = top - r;
          else p.y = top + b.h + r;
        }
      }
      if (!moved) break;
    }
    p.x = clamp(p.x, r, Math.max(r, this.pageW - r));
    p.y = clamp(p.y, r, Math.max(r, this.pageH - r));
    return hit;
  }

  circleFree(x: number, y: number, r: number): boolean {
    if (x < r || y < r || x > this.pageW - r || y > this.pageH - r) return false;
    const list = this.query(x - r, y - r, x + r, y + r, this.tmp);
    for (const b of list) {
      if (b.solid && !b.flat && footDist(x, y, b) < r) return false;
    }
    return true;
  }

  /** Finds an open spot near a point by walking a spiral outwards. */
  findFree(x: number, y: number, r: number, maxR = 600): { x: number; y: number } | null {
    x = clamp(x, r + 1, Math.max(r + 1, this.pageW - r - 1));
    y = clamp(y, r + 1, Math.max(r + 1, this.pageH - r - 1));
    if (this.circleFree(x, y, r)) return { x, y };
    for (let d = r; d <= maxR; d += r) {
      const n = Math.max(8, Math.floor((d * 6.28) / (r * 2)));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283 + d * 0.37;
        const px = x + Math.cos(a) * d;
        const py = y + Math.sin(a) * d;
        if (this.circleFree(px, py, r)) return { x: px, y: py };
      }
    }
    return null;
  }

  /** True when no solid block lies on the segment. */
  segClear(x0: number, y0: number, x1: number, y1: number): boolean {
    const d = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(1, Math.ceil(d / 14));
    for (let i = 1; i < n; i++) {
      const t = i / n;
      if (this.solidAt(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)) return false;
    }
    return true;
  }

  /**
   * Re-reads the position of the blocks near the viewport. This keeps the map honest when
   * images load late or content moves, and it finds sticky bars (their viewport position
   * stays put while the page scrolls) so they can be taken off the map.
   */
  refreshVisible(x0: number, y0: number, x1: number, y1: number): void {
    const list = this.query(x0, y0, x1, y1, []);
    const sx = window.scrollX;
    const sy = window.scrollY;
    for (const b of list) {
      const el = b.el;
      if (!el.isConnected) {
        this.drop(b);
        continue;
      }
      const r = this.rectOf(el, b.kind);
      if (r.width < 1 || r.height < 1) {
        this.drop(b);
        continue;
      }
      if (Math.abs(sy - b.vpScroll) > 40 && Math.abs(r.top - b.vpTop) < 1) {
        this.floating.add(el);
        this.drop(b);
        continue;
      }
      b.vpTop = r.top;
      b.vpScroll = sy;
      const x = r.left + sx;
      const y = r.top + sy;
      // Clipped blocks keep their clipped size, so only follow movement of the origin.
      if (Math.abs(x - b.x) > 1.5 || Math.abs(y - b.y) > 1.5) {
        if (r.width <= b.w + 2 && r.height <= b.h + 2) {
          this.ungrid(b);
          b.x = x;
          b.y = y;
          b.w = r.width;
          b.h = r.height;
          b.walled = false;
          this.ingrid(b);
          this.version++;
        } else {
          this.dirty = true;
        }
      }
    }
  }

  /** Name of the district (nearest heading above the point). */
  districtAt(y: number): Block | null {
    const hs = this.headings;
    let lo = 0;
    let hi = hs.length - 1;
    let res: Block | null = null;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (hs[mid].y <= y) {
        res = hs[mid];
        lo = mid + 1;
      } else hi = mid - 1;
    }
    return res;
  }

  counts(): Record<Kind, number> {
    const c: Record<Kind, number> = { building: 0, facility: 0, vault: 0, landmark: 0, ad: 0, portal: 0, card: 0 };
    for (const b of this.blocks) if (!b.gone) c[b.kind]++;
    return c;
  }
}
