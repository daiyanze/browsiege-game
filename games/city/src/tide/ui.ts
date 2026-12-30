// Panels of the popup tide: health, wave clock, weapon slots, and the card screens
// (starting weapon, shop, result). They live in the HUD's shadow root.

import { T, lang, pad, say } from '../../i18n/game';
import { STICK_R, Stick } from '../../../../shared/engine';
import { Pic } from './art';
import { LEVEL_COLORS } from './data';

const CSS = `
.tide .city{display:none !important}
.tide-ui{display:none}
.tide .tide-ui{display:block}
.tide-ui .panel{background:rgba(11,15,26,.97)}
.tide-ui .hp{left:14px;top:14px;padding:9px 12px;width:214px}
.tide-ui .clock{left:50%;top:14px;transform:translateX(-50%);padding:6px 22px 4px;text-align:center}
.tide-ui .clock b{display:block;font-size:26px;line-height:1.2}
.tide-ui .clock.late b{color:#ff4d4d}
.tide-ui .boss{left:50%;top:86px;transform:translateX(-50%);width:min(420px,60vw);padding:6px 10px 8px;display:none}
.tide-ui .boss.on{display:block}
.tide-ui .boss .bar{margin:4px 0 0}
.tide-ui .boss .bar i{background:#ff3d9a}
.tide-ui .boss.shut .bar i{background:#8a93a6}
.tide:has(.boss.on) .banner{top:150px}
.tide-ui .arms{right:14px;top:14px;padding:8px;display:flex;gap:6px}
.tide-ui .arms>div{width:52px;height:56px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;background:#141a29;color:#5c6580;font-size:13px}
.tide-ui canvas{image-rendering:pixelated;display:block}
.tide-ui .arms>div.on{background:#1f2a45;color:#f2f5ff;font-weight:700;border-bottom:3px solid var(--lv)}
.l1{--lv:${LEVEL_COLORS[1]}}.l2{--lv:${LEVEL_COLORS[2]}}.l3{--lv:${LEVEL_COLORS[3]}}.l4{--lv:${LEVEL_COLORS[4]}}.l5{--lv:${LEVEL_COLORS[5]}}
.pips{display:flex;gap:2px;justify-content:center}
.pips i{width:7px;height:5px;background:var(--lv)}
.tide-ui .arms.words>div{width:66px;font-size:12px;line-height:1.35;text-align:center;padding:0 2px}
.tide .banner{top:88px}
.tide .toasts{top:190px}
.tide:has(.screen.on) .banner{display:none !important}
.screen{position:absolute;inset:0;background:rgba(5,8,16,.62);display:none;place-items:center}
.screen.on{display:grid}
.box{position:relative;width:min(980px,94vw);max-height:96vh;overflow:hidden;background:#0b0f1a;border:2px solid #3df5ff;box-shadow:8px 8px 0 rgba(0,0,0,.45);padding:22px 26px;font-size:14px}
.box.lost{border-color:#ff4d4d}.box.lost h2{color:#ff8f8f}
.box .head{display:flex;justify-content:space-between;align-items:baseline;gap:20px}
.box h2{font-size:23px;color:#3df5ff;font-weight:800}
.box .bytes{color:#ffe14d;font-size:20px;font-weight:700;white-space:nowrap}
.box .lead{color:#c4ccdf;margin-top:6px}
.cards{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:14px;margin:18px 0}
.card{border:2px solid #2c3550;background:#141a29;padding:13px;min-height:172px;display:flex;flex-direction:column}
.card.over{border-color:#3df5ff;background:#1a2338}
.card.off{opacity:.45}
.card .top{display:flex;justify-content:space-between;align-items:center;color:#5dff8f}
.card.arm,.card.up{border-top-color:var(--lv)}.card.arm .top,.card.up .top{color:var(--lv)}
.card .art{position:relative}.card .pips{position:absolute;left:0;right:0;bottom:4px}
.box kbd{display:inline-block;min-width:22px;text-align:center;padding:0 6px;border:1px solid #8a93a6;border-bottom-width:3px;color:#f2f5ff;background:#1a2032;font:inherit;font-size:12px}
.card .art{height:66px;margin-top:10px;display:grid;place-items:center;background:#0b0f1a}
.card .name{font-size:18px;font-weight:700;margin:12px 0 5px}
.card .about{color:#c4ccdf}
.card .cost{display:block;margin-top:2px}
.heroes{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:4px;margin:14px 0 12px}
.hero{border:2px solid #2c3550;background:#141a29;padding:5px 0 4px;text-align:center;font-size:10.5px;letter-spacing:-.02em;line-height:1.2;color:#c4ccdf}
.hero .figure{height:86px;display:grid;place-items:end center}
.hero.over{border-color:#8a93a6}.hero.on{border-color:#ffe14d;background:#26304c;color:#fff;font-weight:700}
.trick{min-height:86px}.trick .name{font-size:20px;font-weight:700;color:#fff}.trick .name span{color:#ffe14d;font-size:14px;margin-left:12px}
.trick .about{font-size:15px;margin-top:4px}.trick .build{color:#8a93a6;margin-top:3px}
.box .good{color:#8ff0b0}.box .cost{color:#ff9a9a}
.card.t0{border-top-color:#8a93a6}.card.t1{border-top-color:#3df5ff}.card.t2{border-top-color:#ffe14d}
.card.t0 .top{color:#c9d2e6}.card.t1 .top{color:#3df5ff}.card.t2 .top{color:#ffe14d}
.items{display:flex;flex-wrap:wrap;margin-top:12px;gap:6px;align-items:center;color:#c4ccdf}
.item{position:relative;width:44px;height:44px;display:grid;place-items:center;background:#141a29;border-bottom:3px solid #8a93a6}
.item.gun{width:52px;align-content:center;gap:2px;border-color:var(--lv)}
.tide-ui .arms.many{gap:4px}.tide-ui .arms.many>div{width:46px}
.item.t1{border-color:#3df5ff}.item.t2{border-color:#ffe14d}
.item.over,.item.picked{background:#2c3550}
.item b{position:absolute;right:2px;bottom:0;color:#fff;font-size:13px;text-shadow:1px 1px 0 #0b0f1a,-1px 1px 0 #0b0f1a,1px -1px 0 #0b0f1a,-1px -1px 0 #0b0f1a}
.tip{min-height:21px;margin-top:8px;color:#c4ccdf}
.tip b{color:#fff;margin-right:8px}.tip span{margin-right:8px}
.sheet{display:grid;grid-template-columns:repeat(2,1fr);gap:0 34px;margin:16px 0 18px;font-size:15px}
.sheet div{display:flex;justify-content:space-between;gap:12px;padding:4px 0;border-bottom:1px solid #232b40}
.sheet b{color:#fff;white-space:nowrap}
@media (max-height:720px){.box{padding:12px 20px}.cards{margin:10px 0}.card{padding:9px 12px;min-height:150px}.card .art{height:58px;margin-top:6px}.card .name{margin:7px 0 3px}.card .price{padding-top:4px}.box .notes{margin-top:8px}.items{margin-top:6px}.item{height:40px}.tip{margin-top:4px}.acts{margin-top:8px}.sheet{margin:8px 0}.sheet div{padding:2px 0}.heroes{margin:8px 0}.hero .figure{height:86px}.hero{padding:2px 0 3px}.trick{min-height:78px}}
.card .price{margin-top:auto;padding-top:8px;color:#ffe14d;font-weight:700;font-size:16px}
.box .notes{color:#c4ccdf;margin-top:14px;display:flex;justify-content:space-between;gap:6px 24px;flex-wrap:wrap}
.acts{display:flex;gap:10px 14px;flex-wrap:wrap;margin-top:16px}
.act{border:2px solid #2c3550;padding:6px 12px;font-size:15px}
.act.over{border-color:#3df5ff;background:#1a2338}
.act.off{opacity:.45}
.gear{margin-top:10px;padding-top:8px;border-top:1px solid #232b40}
.gear .items{margin-top:8px}
`;

// Held upright in one hand. The level pages are drawn about a quarter smaller on a phone, so
// sizes here are larger than they will look: 60px is about as wide as a fingertip.
const TOUCH_CSS = `
.touch .tide-ui .k{font-size:15px}
.tide-ui .strip{position:absolute;left:0;right:0;top:0;height:var(--bar);background:#0b0f1a;border-bottom:3px solid #232b40}
.touch .strip .panel{box-shadow:none;border:0;background:none}
.touch .tide-ui .hp{left:14px;top:0;bottom:3px;width:auto;padding:0;display:flex;align-items:center;gap:16px}
.touch .tide-ui .money{font-size:23px;line-height:1;white-space:nowrap}
.heart.faint{animation:faint 2.4s ease-in-out infinite}
@keyframes faint{50%{opacity:.45}}
@media (prefers-reduced-motion:reduce){.heart.faint{animation:none}}
.touch .tide-ui .clock{left:150px;right:78px;top:0;bottom:3px;transform:none;padding:0;display:flex;align-items:center;justify-content:flex-end;gap:12px;white-space:nowrap}
.touch .tide-ui .clock .k{font-size:16px}
.touch .tide-ui .clock b{font-size:28px;line-height:1;min-width:36px}
.touch .tide-ui .boss{left:165px;right:78px;top:0;bottom:3px;width:auto;transform:none;padding:0}
.touch .tide-ui .boss.on{display:grid;align-content:center;gap:5px}
.touch .tide-ui .boss .k{font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#f2f5ff}
.touch .tide-ui .boss .bar{margin:0}
.touch .strip:has(.boss.on) .clock{display:none}
.touch .toasts{top:calc(var(--bar) + 6px);width:92vw;opacity:.92}
.touch .toast{padding:2px 12px;font-size:16px}
.touch.tide .banner{top:calc(var(--bar) + 6px)}
.touch.tide .banner .big{font-size:20px;padding:3px 14px;border-width:2px;box-shadow:none;letter-spacing:.03em}
.touch.tide .banner .sub{font-size:16px;margin-top:3px}
.touch.tide .banner .sub span{padding:2px 10px}
.touch.tide:has(.banner[style*="block"]) .toasts{top:calc(var(--bar) + 88px)}
.touch .strip .pause{right:0;top:0;bottom:3px;width:66px;display:flex;align-items:center;justify-content:center;gap:9px;border-left:3px solid #232b40}
.pause i{width:8px;height:26px;background:#f2f5ff}
.stick,.stick i{position:absolute;left:0;top:0;border-radius:50%}
.stick{width:${STICK_R * 2}px;height:${STICK_R * 2}px;margin:-${STICK_R}px;border:3px solid rgba(11,15,26,.4);background:rgba(11,15,26,.16);will-change:transform}
.stick i{left:50%;top:50%;width:56px;height:56px;margin:-28px;background:rgba(61,245,255,.6);border:3px solid rgba(11,15,26,.4);will-change:transform}
.touch .gear .tip{min-height:46px}
.touch .screen{background:rgba(5,8,16,.8);z-index:1}
.touch .box{width:min(560px,95vw);padding:20px 18px;font-size:18px;box-shadow:none}
.touch .box h2{font-size:28px}
.touch .box .bytes{font-size:22px}
.touch .cards{grid-auto-flow:row;gap:10px;margin:14px 0}
.touch .card{min-height:84px;display:grid;grid-template-columns:1fr auto;align-content:center;gap:2px 14px;padding:11px 14px}
.touch .card.pic{grid-template-columns:78px 1fr auto}
.touch .card .art{order:0;grid-row:1/3;height:100%;min-height:60px;margin:0}
.touch .heroes{grid-template-columns:repeat(6,minmax(0,1fr));gap:6px}.touch .hero{padding:4px 0}.touch .hero .figure{height:84px}
.touch .trick{min-height:142px}.touch .trick .name{font-size:22px}.touch .trick .name span{font-size:17px}.touch .trick .about{font-size:18px;line-height:1.35}.touch .trick .build{font-size:16px}
.touch .card .name{order:1;margin:0;font-size:22px}
.touch .card .top{order:2;justify-content:flex-end}
.touch .card .about{order:3;font-size:17px;line-height:1.35}
.touch .card .price{order:4;margin:0;padding:0;font-size:21px;text-align:right;align-self:center;white-space:nowrap}
.touch .items{gap:5px}
.touch .item{width:46px;height:46px}
.touch .tip{font-size:16px;min-height:48px;line-height:1.35}
.touch .shop .tip{display:none}
.touch .shop .act{flex-basis:28%;padding:6px 4px;font-size:16px;line-height:1.2}
.touch .items{margin-top:8px}
.touch .shop .card{position:relative}
.touch .shop .card .top{position:absolute;right:14px;top:9px;font-size:16px}
.touch .shop .card .name{grid-column:2/4;padding-right:122px}
.touch .shop .items{flex-wrap:nowrap;white-space:nowrap}
.touch .shop .item{flex:none;width:38px;height:38px}
.touch .shop .item b{font-size:12px}
.touch .sheet{gap:0 20px;font-size:16px;margin:12px 0}
.touch .box .notes{margin-top:0;font-size:16px;line-height:1.35;flex-direction:column;gap:3px}
.touch .box.lost .notes{margin-top:14px;font-size:18px}
.touch .box kbd{display:none}
.touch .acts{gap:10px;margin-top:14px}
.touch .act{flex:1 1 40%;min-height:60px;display:flex;align-items:center;justify-content:center;text-align:center;font-size:18px;background:#141a29}
.touch .act:last-child:not(.quiet){flex-basis:100%;background:#3df5ff;border-color:#3df5ff;color:#0b0f1a;font-weight:700;font-size:21px}
@media (max-height:960px){.touch .shop .card.pic{grid-template-columns:62px 1fr auto;gap:0 12px;min-height:70px}.touch .shop .card .about{font-size:15px;line-height:1.25}.touch .shop .card .name{font-size:20px}.touch .shop .act{min-height:48px}.touch .shop .cards{gap:7px;margin:10px 0}.touch .shop .card{padding:8px 12px}.touch .shop .acts{gap:8px;margin-top:10px}.touch .shop .act:last-child{min-height:56px}}
@media (max-height:800px){.touch .box{padding:12px 14px}.touch .card{min-height:74px;padding:7px 12px}.touch .cards{gap:7px;margin:9px 0}.touch .acts{margin-top:9px}.touch .hero{padding:3px 0}.touch .hero .figure{height:76px}.touch .heroes{margin:8px 0}.touch .trick{min-height:132px}.touch .trick .about{font-size:17px}}
`;

/** Items in the shop's one row, on a phone and else. */
const ROW = [9, 16];

/** Below this share of health the heart breathes. */
const FAINT = 0.1;

/** Taps right after a card screen came up were still meant for the fight. */
const SETTLE_MS = 350;

export interface Card {
  key: string;
  tag: string;
  tone: 'arm' | 'up' | 'boost';
  /** Weapons: the level it will have. */
  level?: number;
  pic?: Pic;
  name: string;
  about: string;
  /** What it takes in return. */
  cost?: string;
  /** Items: 0 common, 1 uncommon, 2 rare. */
  tier?: number;
  price?: number;
  off?: boolean;
}

/** Something the player owns, `n` times. */
export interface Item {
  id: string;
  pic: Pic;
  n: number;
  tier: number;
  name: string;
  about: string;
  cost?: string;
}

export interface Act {
  /** KeyboardEvent.code */
  key: string;
  cap: string;
  label: string;
  off?: boolean;
  /** Never the button that stands out. */
  quiet?: boolean;
}

export interface Screen {
  title: string;
  lead?: string;
  bytes?: number;
  cards?: Card[];
  /** Everyone to choose from, and what the chosen one does. */
  heroes?: { id: string; pic: Pic; name: string }[];
  hero?: { id: string; name: string; tag: string; about: string; cost: string };
  notes?: string[];
  /** Two columns of names and values. */
  stats?: [name: string, value: string][];
  /** The weapons at hand, `tier` is the level less one. */
  weapons?: Item[];
  items?: Item[];
  /** The item whose text is shown to begin with. */
  picked?: string;
  acts: Act[];
  lost?: boolean;
}

function div(cls: string, parent: Node, text = ''): HTMLElement {
  const e = document.createElement('div');
  e.className = cls;
  if (text) e.textContent = text;
  parent.appendChild(e);
  return e;
}

/** The level once more, as a count: not everybody tells the colours apart. */
function pips(level: number): HTMLElement {
  const e = document.createElement('div');
  e.className = 'pips';
  for (let i = 0; i < level; i++) e.appendChild(document.createElement('i'));
  return e;
}

/** A copy of a weapon's picture that fits into a box. A canvas can only be in one place. */
function art(pic: Pic, w: number, h: number): HTMLCanvasElement {
  const e = document.createElement('canvas');
  e.width = pic.img.width;
  e.height = pic.img.height;
  e.getContext('2d')!.drawImage(pic.img, 0, 0);
  const k = Math.min(w / e.width, h / e.height);
  // Whole steps keep the pixels even; small boxes can't be that picky.
  const s = k >= 2 ? Math.floor(k) : k;
  e.style.width = e.width * s + 'px';
  e.style.height = e.height * s + 'px';
  return e;
}

/** Something that can be tapped or pointed at. An item says what it does in `tip`. */
interface Hot {
  el: HTMLElement;
  key: string;
  item?: Item;
  tip?: HTMLElement;
}

/** Rows of a heart, from the left: where it is filled. */
const HEART = ['.##...##.', '####.####', '#########', '#########', '#########', '.#######.', '..#####..', '...###...', '....#....'];
const HEART_COLORS: [above: number, color: string, spent: string][] = [[0.7, '#5dff8f', '#2f8a52'], [0.4, '#ffe14d', '#8f7c1f'], [0.2, '#ff9a3d', '#96531a'], [-1, '#ff4d4d', '#a02a32']];

/** Health as one heart. The colour says how much is left. What is spent keeps a darker
 * shade of it, so that those who can't tell the colours apart see a level. */
function drawHeart(e: HTMLCanvasElement, share: number): void {
  const c = e.getContext('2d')!;
  const [, color, spent] = HEART_COLORS.find(([above]) => share > above)!;
  // Never quite empty while there is any health.
  const empty = share > 0 ? Math.min(HEART.length - 1, Math.round((1 - share) * HEART.length)) : HEART.length;
  const put = (x: number, y: number) => {
    if (HEART[y][x] === '#') c.fillRect(x + 1, y + 1, 1, 1);
  };
  c.clearRect(0, 0, e.width, e.height);
  for (let y = 0; y < HEART.length; y++)
    for (let x = 0; x < HEART[y].length; x++) {
      c.fillStyle = y < empty ? spent : color;
      put(x, y);
    }
  c.fillStyle = 'rgba(255,255,255,.75)';
  if (!empty) {
    put(2, 1);
    put(1, 2);
  }
}

export class TideUi {
  private style = document.createElement('style');
  private layer: HTMLElement;
  private fill: HTMLElement;
  private hpBar: HTMLElement;
  private hpText: HTMLElement;
  private bytes: HTMLElement;
  private bytesText: HTMLElement;
  private clock: HTMLElement;
  private waveText: Text;
  private secs: HTMLElement;
  private arms: HTMLElement;
  private bossEl: HTMLElement;
  private bossName: HTMLElement;
  private bossFill: HTMLElement;
  private screenEl: HTMLElement;
  private hot: Hot[] = [];
  private cache: Record<string, string> = {};
  private pauseEl: HTMLElement | null = null;
  private stickEl: HTMLElement | null = null;
  private heart: HTMLCanvasElement | null = null;
  private kit: Hot[] = [];
  private shownAt = 0;
  /** Another one for every kind of screen, and where a choice begins there. */
  kind = '';
  private start: HTMLElement | undefined;

  constructor(private root: HTMLElement, private touch = false, private caps: (code: string, shop: boolean, grid: boolean) => { cap: string; always: boolean } | null = () => null) {
    this.style.textContent = touch ? CSS + TOUCH_CSS : CSS;
    root.appendChild(this.style);
    root.classList.add('tide');
    this.layer = div('tide-ui', root);
    // On a phone everything at the top sits in one strip, and the arena begins below it.
    const top = touch ? div('strip', this.layer) : this.layer;
    const hp = div('panel hp', top);
    this.hpText = document.createElement('div');
    this.hpBar = document.createElement('div');
    this.hpText.className = 'k';
    this.hpBar.className = 'bar';
    this.fill = this.hpBar.appendChild(document.createElement('i'));
    this.bytesText = document.createElement('div');
    this.bytesText.className = 'k';
    if (touch) {
      const e = (this.heart = document.createElement('canvas'));
      e.className = 'heart';
      e.width = e.height = 11;
      e.style.width = e.style.height = '44px';
      e.setAttribute('role', 'img');
      hp.append(e);
      this.bytes = div('money', hp);
    } else {
      hp.append(this.hpText, this.hpBar);
      const row = div('row', hp);
      row.append(this.bytesText);
      this.bytes = div('money', row);
    }
    this.clock = div('panel clock', top);
    const label = div('k', this.clock);
    this.waveText = label.appendChild(document.createTextNode(''));
    this.secs = this.clock.appendChild(document.createElement('b'));
    this.arms = document.createElement('div');
    this.arms.className = 'panel arms';
    if (touch) {
      this.pauseEl = div('panel pause', top);
      for (let i = 0; i < 2; i++) this.pauseEl.appendChild(document.createElement('i'));
      this.stickEl = div('stick', this.layer);
      this.stickEl.appendChild(document.createElement('i'));
    } else this.layer.append(this.arms);
    this.bossEl = div('panel boss', top);
    this.bossName = div('k', this.bossEl);
    this.bossFill = div('bar', this.bossEl).appendChild(document.createElement('i'));
    this.screenEl = div('screen', this.layer);
    this.relabel();
  }

  /** Sets what depends on the language and lets the rest be set again. */
  relabel(): void {
    this.bytesText.textContent = T.tide.bytes;
    this.arms.classList.toggle('words', lang !== 'zh');
    this.cache = {};
  }

  private set(key: string, value: string, apply: () => void): void {
    if (this.cache[key] === value) return;
    this.cache[key] = value;
    apply();
  }

  stats(hp: number, maxHp: number, bytes: number, wave: string, secs: number, late: boolean, arms: { label: string; level: number; pic: Pic }[], slots: number): void {
    const shown = Math.max(0, Math.ceil(hp));
    this.set('hp', shown + '/' + maxHp, () => {
      this.hpText.textContent = say(T.tide.hp, { hp: shown, max: maxHp });
      this.fill.style.width = clampPct(hp / maxHp);
      this.hpBar.classList.toggle('low', hp < maxHp * 0.3);
      if (!this.heart) return;
      drawHeart(this.heart, Math.max(0, hp) / maxHp);
      this.heart.classList.toggle('faint', hp > 0 && hp < maxHp * FAINT);
      this.heart.setAttribute('aria-label', this.hpText.textContent);
    });
    this.set('bytes', String(bytes), () => (this.bytes.textContent = '◈ ' + bytes));
    this.set('wave', wave, () => (this.waveText.data = wave));
    const left = String(Math.max(0, Math.ceil(secs)));
    this.set('secs', left + late, () => {
      this.secs.textContent = left;
      this.clock.classList.toggle('late', late);
    });
    this.set('arms', arms.map((a) => a.label + a.level).join() + slots, () => {
      this.arms.textContent = '';
      this.arms.classList.toggle('many', slots > 6);
      for (let i = 0; i < slots; i++) {
        const e = div(i < arms.length ? 'on l' + arms[i].level : '', this.arms);
        if (arms[i]) e.append(art(arms[i].pic, 42, 24));
        e.append(arms[i]?.label ?? T.tide.empty);
        if (arms[i]) e.append(pips(arms[i].level));
      }
    });
  }

  /** The boss's health under the clock. Grey while nothing can hurt it. */
  boss(b: { name: string; left: number; shut: boolean } | null): void {
    this.set('boss', b ? `${b.name}/${b.left.toFixed(3)}/${b.shut}` : '', () => {
      this.bossEl.className = `panel boss${b ? ' on' : ''}${b?.shut ? ' shut' : ''}`;
      if (!b) return;
      this.bossName.textContent = b.name;
      this.bossFill.style.width = clampPct(b.left);
    });
  }

  /** Draws the stick under the thumb. Without a thumb there is none. */
  stick(s: Stick | null, shown: boolean): void {
    const e = this.stickEl;
    if (!e) return;
    e.style.display = shown && s ? '' : 'none';
    if (!s) return;
    e.style.transform = `translate(${s.baseX}px,${s.baseY}px)`;
    (e.firstElementChild as HTMLElement).style.transform = `translate(${s.x - s.baseX}px,${s.y - s.baseY}px)`;
  }

  /** The pause button, with some room around it for a thumb. */
  onPause(x: number, y: number): boolean {
    if (!this.pauseEl) return false;
    const r = this.pauseEl.getBoundingClientRect();
    return x > r.left - 10 && y < r.bottom + 10;
  }

  /** Another choice took the place of the last one: a second tap was still meant for that. */
  unsettle(): void {
    this.shownAt = performance.now();
  }

  /** Heroes in a row. */
  get heroRow(): number {
    return this.touch ? 6 : 12;
  }

  /** How many heroes the screen shows at once. */
  get heroPage(): number {
    return this.touch ? 18 : 36;
  }

  settled(): boolean {
    return !this.touch || performance.now() - this.shownAt > SETTLE_MS;
  }

  screen(s: Screen | null): void {
    if (s && !this.screenEl.classList.contains('on')) this.shownAt = performance.now();
    this.hot = [];
    this.kind = !s ? '' : s.heroes ? 'heroes' : s.cards ? (s.items ? 'shop' : 'arms') : s.stats ? 'sheet' : 'end';
    this.start = undefined;
    const cap = (e: HTMLElement, code: string, plain: string) => {
      const b = this.caps(code, this.kind === 'shop' || this.kind === 'sheet', this.kind === 'heroes');
      const k = e.appendChild(document.createElement('kbd'));
      k.textContent = b?.cap ?? plain;
      if (b && !b.always) k.className = 'if';
    };
    this.screenEl.textContent = '';
    this.screenEl.classList.toggle('on', !!s);
    if (!s) return;
    const box = div(`box${s.lost ? ' lost' : ''}${s.items && s.cards ? ' shop' : ''}`, this.screenEl);
    const head = div('head', box);
    head.appendChild(document.createElement('h2')).textContent = s.title;
    if (s.bytes !== undefined) div('bytes', head, say(T.tide.price, { n: s.bytes }));
    if (s.lead) div('lead', box, s.lead);
    if (s.heroes && s.hero) {
      const all = div('heroes', box);
      for (const h of s.heroes) {
        const e = div(`hero${h.id === s.hero.id ? ' on' : ''}`, all);
        // One size for all, so that they can be compared.
        const z = 1.25;
        div('figure', e).append(art(h.pic, h.pic.w * z, h.pic.h * z));
        // Six in a row leave no room for names on a phone. The one picked is named below.
        if (this.touch) e.setAttribute('aria-label', h.name);
        else {
          const name = div('', e, h.name);
          // Long names in smaller letters, so that they fit.
          if (h.name.length > 11) name.style.fontSize = Math.floor(110 / h.name.length) + 'px';
        }
        this.hot.push({ el: e, key: 'hero:' + h.id });
      }
      const more = div('trick', box);
      const name = div('name', more, s.hero.name);
      name.appendChild(document.createElement('span')).textContent = s.hero.tag;
      div('about', more, s.hero.about);
      div('build', more, s.hero.cost);
    }
    if (s.cards) {
      const cards = div('cards', box);
      s.cards.forEach((k) => {
        const e = div(`card ${k.tone}${k.off ? ' off' : ''}${k.pic ? ' pic' : ''}${k.tier === undefined ? '' : ' t' + k.tier}${k.level ? ' l' + k.level : ''}`, cards);
        const top = div('top', e);
        cap(top, k.key, k.key.replace('Digit', ''));
        div('', top, k.tag);
        if (k.pic) {
          const box = div('art', e);
          box.append(art(k.pic, this.touch ? 70 : 110, k.level ? 46 : 56));
          if (k.level) box.append(pips(k.level));
        }
        div('name', e, k.name);
        const about = div('about', e);
        if (k.tier === undefined) about.textContent = k.about;
        else this.effects(about, k);
        if (k.price !== undefined) div('price', e, '◈ ' + k.price);
        if (!k.off) this.hot.push({ el: e, key: k.key });
      });
    }
    if (s.notes) {
      const notes = div('notes', box);
      s.notes.forEach((n) => div('', notes, n));
    }
    if (s.stats) {
      const sheet = div('sheet', box);
      for (const [name, value] of s.stats) {
        const row = div('', sheet, name);
        row.appendChild(document.createElement('b')).textContent = value;
      }
    }
    if (s.items) this.hot.push(...this.items(box, s.items, !!s.cards, s.picked, s.weapons));
    if (!s.acts.length) return;
    const acts = div('acts', box);
    for (const a of s.acts) {
      const e = div(`act${a.off ? ' off' : ''}${a.quiet ? ' quiet' : ''}`, acts);
      cap(e, a.key, a.cap);
      e.append(' ' + a.label);
      if (!a.off) this.hot.push({ el: e, key: a.key });
    }
    const by = (key: string) => this.hot.find((h) => h.key.startsWith(key))?.el;
    this.start = by('Digit') ?? by(s.cards ? 'KeyE' : s.stats ? 'KeyT' : 'KeyR');
  }

  /** What an item does: the good in green, the price of it in red. */
  private effects(to: HTMLElement, i: { about: string; cost?: string }): void {
    const say = (cls: string, text: string) => {
      const e = to.appendChild(document.createElement('span'));
      e.className = cls;
      e.textContent = text;
    };
    say('good', i.about);
    if (!i.cost) return;
    to.append(' ');
    say('cost', i.cost);
  }

  private items(box: HTMLElement, items: Item[], brief: boolean, picked?: string, weapons: Item[] = []): Hot[] {
    const hot: Hot[] = [];
    if (weapons.length) {
      const row = div('items', box, T.tide.ownWeapons);
      for (const item of weapons) {
        const e = div(`item gun l${item.tier + 1}`, row);
        e.append(art(item.pic, 40, 28), pips(item.tier + 1));
        hot.push({ el: e, key: 'item:' + item.id, item });
      }
    }
    const row = div('items', box, `${T.tide.ownItems}${items.length ? '' : ' · ' + T.tide.none}`);
    // The shop has room for one row. The rest is on the sheet.
    const most = ROW[this.touch ? 0 : 1];
    const shown = brief && items.length > most ? items.slice(0, most - 1) : items;
    for (const item of shown) {
      const e = div(`item t${item.tier}${item.id === picked ? ' picked' : ''}`, row);
      e.append(art(item.pic, 36, 36));
      if (item.n > 1) e.appendChild(document.createElement('b')).textContent = '×' + item.n;
      hot.push({ el: e, key: 'item:' + item.id, item });
    }
    if (shown.length < items.length) hot.push({ el: div('item t0', row, '+' + (items.length - shown.length)), key: 'KeyT' });
    if (!items.length && !weapons.length) return hot;
    const tip = div('tip', box, pad ? T.pad.itemTip : this.touch ? T.tide.itemTap : T.tide.itemTip);
    for (const h of hot) h.tip = tip;
    const first = hot.find((h) => h.item && h.item.id === picked);
    if (first) this.tip(first);
    return hot;
  }

  /** What the player has, for the pause menu. */
  gear(hp: string, weapons: Item[], items: Item[]): HTMLElement {
    const e = document.createElement('div');
    e.className = 'gear';
    div('', e, hp);
    this.kit = this.items(e, items, false, undefined, weapons);
    return e;
  }

  /** Everything that can be chosen on the card screen, and where to begin. */
  spots(): { els: HTMLElement[]; first: HTMLElement | undefined } {
    return { els: this.hot.map((h) => h.el), first: this.start ?? this.hot[0]?.el };
  }

  /** The things in the pause menu. */
  gearSpots(): HTMLElement[] {
    return this.kit.map((h) => h.el);
  }

  pointGear(x: number, y: number): void {
    this.light(this.kit, x, y);
  }

  private tip({ item: i, tip: e }: Hot): void {
    if (!i || !e) return;
    e.textContent = '';
    e.appendChild(document.createElement('b')).textContent = i.name + (i.n > 1 ? ' ×' + i.n : '');
    this.effects(e, i);
  }

  /** The key of the card, item or button under the mouse. Also lights it up. */
  under(x: number, y: number): string | null {
    return this.light(this.hot, x, y);
  }

  private light(hot: Hot[], x: number, y: number): string | null {
    let key: string | null = null;
    for (const h of hot) {
      const r = h.el.getBoundingClientRect();
      const on = x >= r.left && x < r.right && y >= r.top && y < r.bottom;
      if (on && !h.el.classList.contains('over')) this.tip(h);
      h.el.classList.toggle('over', on);
      if (on) key = h.key;
    }
    return key;
  }

  dispose(): void {
    this.layer.remove();
    this.style.remove();
    this.root.classList.remove('tide');
  }
}

function clampPct(f: number): string {
  return Math.max(0, Math.min(1, f)) * 100 + '%';
}
