// Heads-up display. It lives in a closed shadow root so page styles cannot leak in and
// the page cannot see it. All page-derived text is set with textContent, never as HTML.
import { WARDROBE_CSS } from './wardrobe';
import { KEYS_CSS } from './keys';
import { COLORS, MTarget, Npc, clamp } from './types';
import { World } from './world';
import { T, say } from '../i18n/game';

const CSS = `
:host{all:initial}
*{box-sizing:border-box;margin:0;padding:0}
.root{position:fixed;inset:0;pointer-events:none;font:13px/1.45 ui-monospace,"SF Mono",Menlo,Consolas,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",monospace;color:#f2f5ff;-webkit-font-smoothing:antialiased;user-select:none}
.panel{position:absolute;background:rgba(11,15,26,.9);border:2px solid #232b40;box-shadow:4px 4px 0 rgba(0,0,0,.35)}
.tl{left:14px;top:14px;padding:9px 12px;min-width:196px}
.brand{font-size:10px;letter-spacing:.24em;color:#3df5ff;margin-bottom:6px;display:flex;justify-content:space-between}
.brand b{color:#8a93a6;font-weight:400;letter-spacing:.05em}
.bar{height:10px;background:#1a2032;border:1px solid #2c3550;margin-bottom:7px;position:relative}
.bar i{display:block;height:100%;background:#5dff8f;width:100%;transition:width .12s linear}
.bar.low i{background:#ff4d4d}
.row{display:flex;justify-content:space-between;gap:14px;align-items:baseline}
.k{color:#8a93a6;font-size:11px}
.money{color:#ffe14d;font-weight:700;font-size:15px}
.tr{right:14px;top:14px;padding:9px 12px;min-width:196px}
.heat{display:flex;gap:5px;margin:5px 0 8px}
.heat i{width:16px;height:16px;border:2px solid #3a4360;transform:rotate(45deg);margin:2px 3px}
.heat i.on{background:#ff3d9a;border-color:#ff9ccb;box-shadow:0 0 8px #ff3d9a}
.heat.cool i.on{animation:blink .5s steps(2) infinite}
@keyframes blink{50%{opacity:.25}}
.weapon{color:#f2f5ff}.weapon b{color:#3df5ff}
.mission{right:14px;top:122px;padding:9px 12px;width:268px;border-color:#ffe14d;display:none}
.mission .t{color:#ffe14d;font-weight:700;margin-bottom:3px}
.mission .o{color:#f2f5ff}
.mission .timer{color:#ff4d4d;font-weight:700;font-size:16px;margin-top:4px}
.dm{right:14px;top:122px;padding:8px 12px;width:268px;border-color:#3df5ff;display:none}
.dm .t{color:#3df5ff}.dm kbd,.prompt kbd,.dialog kbd{display:inline-block;min-width:20px;text-align:center;padding:0 5px;border:1px solid #8a93a6;border-bottom-width:3px;color:#f2f5ff;font:inherit;font-size:11px;margin:0 3px;background:#1a2032}
.toasts{position:absolute;left:50%;top:16px;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:6px;width:min(560px,70vw)}
.toast{background:rgba(11,15,26,.92);border:2px solid #232b40;padding:5px 12px;max-width:100%;animation:in .16s ease-out;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.toast.good{border-color:#5dff8f;color:#5dff8f}.toast.bad{border-color:#ff4d4d;color:#ff8f8f}.toast.info{border-color:#3df5ff}.toast.gold{border-color:#ffe14d;color:#ffe14d}
@keyframes in{from{opacity:0;transform:translateY(-6px)}}
.banner{position:absolute;left:0;right:0;top:30%;text-align:center;display:none}
.banner .big{display:inline-block;font-size:34px;font-weight:800;letter-spacing:.12em;padding:8px 26px;background:rgba(11,15,26,.92);border:3px solid #ffe14d;color:#ffe14d;box-shadow:6px 6px 0 rgba(0,0,0,.4)}
.banner.bad .big{border-color:#ff4d4d;color:#ff4d4d}
.banner .sub{margin-top:10px;font-size:14px}
.banner .sub span{background:rgba(11,15,26,.92);padding:4px 12px}
.prompt{left:50%;bottom:26px;transform:translateX(-50%);padding:7px 14px;display:none;white-space:nowrap;max-width:80vw;overflow:hidden;text-overflow:ellipsis}
.dialog{left:50%;top:50%;transform:translate(-50%,-50%);width:min(460px,86vw);padding:16px 18px;border-color:#3df5ff;display:none;box-shadow:8px 8px 0 rgba(0,0,0,.45)}
.dialog h2{font-size:17px;color:#3df5ff;margin-bottom:8px;font-weight:800}
.dialog .tagline{font-size:11px;color:#8a93a6;letter-spacing:.18em;margin-bottom:4px}
.dialog p{margin-bottom:6px;color:#dfe5f5;overflow-wrap:anywhere}
.dialog p.dim{color:#8a93a6;font-size:12px}
.dialog .opts{margin-top:12px;display:flex;flex-direction:column;gap:5px}
.dialog .opts div{color:#f2f5ff}
.dialog .opts div.off{color:#5c6580}
/* With a gamepad the choice is marked, and only what is marked shows a button. */
.dialog .opts div.over{outline:2px solid #3df5ff;outline-offset:2px;background:#1a2338}
.pads kbd.if{visibility:hidden}.pads .over kbd.if{visibility:visible}
.shade{position:absolute;inset:0;background:rgba(5,8,16,.45);display:none}
.map{left:14px;bottom:14px;padding:4px;line-height:0}
.map canvas{display:block;image-rendering:pixelated}
.district{position:absolute;left:14px;bottom:0;font-size:11px;color:#8a93a6;white-space:nowrap}
/* Takes every touch, so that no picture or text of the page is ever the target. Safari wants the cursor. */
.pad{position:absolute;inset:0;pointer-events:auto;touch-action:none;cursor:pointer;-webkit-tap-highlight-color:transparent;-webkit-touch-callout:none}
.touch .toast{font-size:17px}
.touch .banner .big{font-size:32px;letter-spacing:.06em;padding:8px 20px}
.touch .banner .sub{font-size:18px;padding:0 20px}
.touch .banner .sub span{display:inline-block}
.touch .dialog{width:min(460px,90vw);font-size:18px;padding:20px}
.touch .dialog h2{font-size:26px}
.touch .dialog .tagline{font-size:15px;letter-spacing:0}
.touch .dialog .opts{gap:10px;margin-top:16px}
.touch .dialog .opts div{min-height:62px;display:flex;align-items:center;justify-content:center;border:2px solid #2c3550;background:#141a29;font-size:20px}
.touch .dialog .opts div:first-child{background:#3df5ff;border-color:#3df5ff;color:#0b0f1a;font-weight:700}
.touch .dialog{z-index:2}
.touch .dialog kbd{display:none}
.perf{right:14px;bottom:14px;padding:6px 10px;font-size:11px;white-space:pre;color:#5dff8f;display:none}
`;

export interface DialogOpt {
  key: string;
  label: string;
  off?: boolean;
}

export interface DialogSpec {
  tagline?: string;
  title: string;
  lines: string[];
  dim?: string[];
  /** Shown above the choices. */
  extra?: HTMLElement;
  /** As wide as what is in it. */
  wide?: boolean;
  opts: DialogOpt[];
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, parent: Node): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  parent.appendChild(e);
  return e;
}

export class Hud {
  host: HTMLElement;
  /** Holds every panel. Modes add their own here; panels of the class `city` are hidden meanwhile. */
  readonly root: HTMLElement;
  private hpBar: HTMLElement;
  private hpFill: HTMLElement;
  private money: HTMLElement;
  /** Texts that only change with the language. */
  private fixed: [Node, () => string][] = [];
  private chapter: HTMLElement;
  private heat: HTMLElement;
  private heatIcons: HTMLElement[] = [];
  private weapon: HTMLElement;
  private mission: HTMLElement;
  private mTitle: HTMLElement;
  private mObj: HTMLElement;
  private mTimer: HTMLElement;
  private dm: HTMLElement;
  private dmText: HTMLElement;
  private toasts: HTMLElement;
  private bannerEl: HTMLElement;
  private bannerBig: HTMLElement;
  private bannerSub: HTMLElement;
  private promptEl: HTMLElement;
  private dialogEl: HTMLElement;
  private rows: { el: HTMLElement; cap: string }[] = [];
  private shade: HTMLElement;
  private mapPanel: HTMLElement;
  private map: HTMLCanvasElement;
  private mapStatic: HTMLCanvasElement;
  private mapVersion = -1;
  private districtEl: HTMLElement;
  private perfEl: HTMLElement;
  private cache: Record<string, string> = {};
  private bannerTimer = 0;
  private mapW = 132;
  private mapH = 132;
  /** The key that opens the messages. */
  news = (): string => 'T';
  /** What to write on the key caps of dialogs. Set while a gamepad is in use. */
  caps: { screen(code: string, shop: boolean, grid: boolean): { cap: string; always: boolean } | null } | null = null;

  constructor(touch = false) {
    this.host = document.createElement('div');
    this.host.setAttribute('data-browsiege', '');
    this.host.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;z-index:2147483647;pointer-events:none;';
    const sr = this.host.attachShadow({ mode: 'closed' });
    const st = document.createElement('style');
    st.textContent = CSS + WARDROBE_CSS + KEYS_CSS;
    sr.appendChild(st);
    const root = (this.root = el('div', 'root', sr));
    root.classList.toggle('touch', touch);
    if (touch) el('div', 'pad', root);
    this.shade = el('div', 'shade', root);

    const tl = el('div', 'panel tl city', root);
    const brand = el('div', 'brand', tl);
    el('span', '', brand).textContent = 'BROWSIEGE';
    this.chapter = el('b', '', brand);
    this.hpBar = el('div', 'bar', tl);
    this.hpFill = el('i', '', this.hpBar);
    const r1 = el('div', 'row', tl);
    this.label(el('span', 'k', r1), () => T.traffic);
    this.money = el('span', 'money', r1);

    const tr = el('div', 'panel tr city', root);
    this.label(el('div', 'k', tr), () => T.banLevel);
    this.heat = el('div', 'heat', tr);
    for (let i = 0; i < 5; i++) this.heatIcons.push(el('i', '', this.heat));
    this.weapon = el('div', 'weapon', tr);

    this.mission = el('div', 'panel mission city', root);
    this.mTitle = el('div', 't', this.mission);
    this.mObj = el('div', 'o', this.mission);
    this.mTimer = el('div', 'timer', this.mission);

    this.dm = el('div', 'panel dm city', root);
    this.dmText = el('div', 't', this.dm);
    const dmKey = el('div', 'k', this.dm);
    this.label(dmKey.appendChild(document.createTextNode('')), () => T.dmOpen[0]);
    this.label(el('kbd', '', dmKey), () => this.news());
    this.label(dmKey.appendChild(document.createTextNode('')), () => T.dmOpen[1]);

    this.toasts = el('div', 'toasts', root);
    this.bannerEl = el('div', 'banner', root);
    this.bannerBig = el('div', 'big', this.bannerEl);
    const sub = el('div', 'sub', this.bannerEl);
    this.bannerSub = el('span', '', sub);
    this.promptEl = el('div', 'panel prompt city', root);
    this.dialogEl = el('div', 'panel dialog', root);

    this.mapPanel = el('div', 'panel map city', root);
    this.map = el('canvas', '', this.mapPanel);
    this.mapStatic = document.createElement('canvas');
    this.districtEl = el('div', 'district city', root);
    this.perfEl = el('div', 'panel perf', root);
  }

  private label(node: Node, text: () => string): void {
    node.textContent = text();
    this.fixed.push([node, text]);
  }

  /** The language changed: rewrites the fixed texts and lets the rest be set again. */
  relabel(): void {
    for (const [node, text] of this.fixed) node.textContent = text();
    this.cache = {};
  }

  private set(key: string, value: string, apply: (v: string) => void): void {
    if (this.cache[key] === value) return;
    this.cache[key] = value;
    apply(value);
  }

  stats(hp: number, money: number, chapter: number, level: number, cooling: boolean, weapon: string, ammo: string): void {
    this.set('hp', String(Math.round(hp)), (v) => {
      this.hpFill.style.width = clamp(+v, 0, 100) + '%';
      this.hpBar.className = +v <= 30 ? 'bar low' : 'bar';
    });
    this.set('money', String(Math.floor(money)), (v) => (this.money.textContent = '◈ ' + v));
    this.set('chapter', String(chapter), (v) => (this.chapter.textContent = say(T.chapter, { n: v })));
    this.set('heat', level + (cooling ? 'c' : ''), () => {
      this.heat.className = cooling ? 'heat cool' : 'heat';
      this.heatIcons.forEach((ic, i) => (ic.className = i < level ? 'on' : ''));
    });
    this.set('weapon', weapon + '|' + ammo, () => {
      this.weapon.textContent = '';
      el('b', '', this.weapon).textContent = weapon;
      this.weapon.append(' ' + ammo);
    });
  }

  setMission(title: string | null, objective = '', timer = ''): void {
    this.set('mshow', title ? '1' : '', (v) => (this.mission.style.display = v ? 'block' : 'none'));
    if (!title) return;
    this.set('mt', title, (v) => (this.mTitle.textContent = v));
    this.set('mo', objective, (v) => (this.mObj.textContent = v));
    this.set('mtimer', timer, (v) => (this.mTimer.textContent = v));
  }

  setOffer(title: string | null): void {
    this.set('dm', title || '', (v) => {
      this.dm.style.display = v ? 'block' : 'none';
      this.dmText.textContent = say(T.dmNew, { title: v });
    });
  }

  /** `parts` alternates plain text and key caps: ['Press', 'E', 'to get in']. */
  prompt(parts: string[] | null): void {
    this.set('prompt', parts ? parts.join('\u0001') : '', (v) => {
      this.promptEl.style.display = v ? 'block' : 'none';
      this.promptEl.textContent = '';
      if (!parts) return;
      parts.forEach((p, i) => {
        if (i % 2) el('kbd', '', this.promptEl).textContent = p;
        else if (p) this.promptEl.append(p);
      });
    });
  }

  toast(text: string, tone: 'good' | 'bad' | 'info' | 'gold' = 'info', ms = 2600): void {
    const t = el('div', 'toast ' + tone, this.toasts);
    t.textContent = text;
    while (this.toasts.childElementCount > 4) this.toasts.firstElementChild!.remove();
    setTimeout(() => t.remove(), ms);
  }

  banner(big: string, sub: string, bad = false, ms = 2600): void {
    this.bannerEl.className = bad ? 'banner bad' : 'banner';
    this.bannerBig.textContent = big;
    this.bannerSub.textContent = sub;
    this.bannerSub.style.display = sub ? '' : 'none';
    this.bannerEl.style.display = 'block';
    clearTimeout(this.bannerTimer);
    this.bannerTimer = window.setTimeout(() => (this.bannerEl.style.display = 'none'), ms);
  }

  dialog(spec: DialogSpec | null): void {
    const d = this.dialogEl;
    d.textContent = '';
    this.rows = [];
    d.style.display = spec ? 'block' : 'none';
    this.shade.style.display = spec ? 'block' : 'none';
    d.classList.toggle('wide', !!spec?.wide);
    if (!spec) return;
    clearTimeout(this.bannerTimer);
    this.bannerEl.style.display = 'none';
    if (spec.tagline) el('div', 'tagline', d).textContent = spec.tagline;
    el('h2', '', d).textContent = spec.title;
    for (const l of spec.lines) el('p', '', d).textContent = l;
    for (const l of spec.dim || []) el('p', 'dim', d).textContent = l;
    if (spec.extra) d.appendChild(spec.extra);
    const opts = el('div', 'opts', d);
    for (const o of spec.opts) {
      const row = el('div', o.off ? 'off' : '', opts);
      const pad = this.caps?.screen(o.key.length > 1 ? 'Escape' : o.key, false, !!spec.wide);
      el('kbd', pad && !pad.always ? 'if' : '', row).textContent = pad?.cap ?? o.key;
      row.append(' ' + o.label);
      if (!o.off) this.rows.push({ el: row, cap: o.key });
    }
  }

  /** The lines of the dialog that can be chosen. */
  options(): HTMLElement[] {
    return this.rows.map((r) => r.el);
  }

  /** Marks the line at this point. */
  mark(x: number, y: number): void {
    for (const { el: row } of this.rows) {
      const r = row.getBoundingClientRect();
      row.classList.toggle('over', x >= r.left && x < r.right && y >= r.top && y < r.bottom);
    }
  }

  /** The key cap of the dialog line at this point. */
  optionAt(x: number, y: number): string | null {
    for (const { el: row, cap } of this.rows) {
      const r = row.getBoundingClientRect();
      if (x >= r.left && x < r.right && y >= r.top && y < r.bottom) return cap;
    }
    return null;
  }

  district(name: string): void {
    this.set('district', name, (v) => (this.districtEl.textContent = v ? say(T.district, { name: v }) : ''));
  }

  perf(text: string | null): void {
    this.perfEl.style.display = text ? 'block' : 'none';
    if (text) this.perfEl.textContent = text;
  }

  minimap(world: World, px: number, py: number, target: MTarget | null, npcs: Npc[]): void {
    const W = this.mapW;
    const H = Math.round(clamp((W * world.pageH) / Math.max(1, world.pageW), 70, 230));
    const kx = W / Math.max(1, world.pageW);
    const ky = H / Math.max(1, world.pageH);
    if (this.mapVersion !== world.version || this.mapH !== H) {
      this.mapVersion = world.version;
      this.mapH = H;
      for (const cv of [this.map, this.mapStatic]) {
        cv.width = W;
        cv.height = H;
      }
      this.map.style.width = W + 'px';
      this.map.style.height = H + 'px';
      this.districtEl.style.bottom = H + 28 + 'px';
      const s = this.mapStatic.getContext('2d')!;
      s.fillStyle = '#101624';
      s.fillRect(0, 0, W, H);
      for (const b of world.blocks) {
        if (!b.alive || b.gone || b.kind === 'portal' || b.kind === 'card') continue;
        s.fillStyle = b.kind === 'ad' ? COLORS.magenta : b.kind === 'landmark' ? COLORS.cyan : b.kind === 'vault' ? COLORS.yellow : '#56607c';
        s.fillRect(Math.floor(b.x * kx), Math.floor(b.y * ky), Math.max(1, Math.round(b.w * kx)), Math.max(1, Math.round(b.h * ky)));
      }
    }
    const c = this.map.getContext('2d')!;
    c.drawImage(this.mapStatic, 0, 0);
    c.strokeStyle = 'rgba(242,245,255,.7)';
    c.lineWidth = 1;
    c.strokeRect(Math.floor(window.scrollX * kx) + 0.5, Math.floor(window.scrollY * ky) + 0.5, Math.max(2, Math.round(window.innerWidth * kx)), Math.max(2, Math.round(window.innerHeight * ky)));
    for (const n of npcs) {
      if (n.kind !== 'mod' && n.kind !== 'admin' && n.kind !== 'goon' && n.kind !== 'target') continue;
      c.fillStyle = n.kind === 'target' ? COLORS.yellow : COLORS.red;
      c.fillRect(Math.round(n.x * kx) - 1, Math.round(n.y * ky) - 1, 2, 2);
    }
    if (target) {
      c.fillStyle = COLORS.yellow;
      c.fillRect(Math.round(target.x * kx) - 2, Math.round(target.y * ky) - 2, 5, 5);
    }
    c.fillStyle = '#0b0f1a';
    c.fillRect(Math.round(px * kx) - 3, Math.round(py * ky) - 3, 6, 6);
    c.fillStyle = COLORS.cyan;
    c.fillRect(Math.round(px * kx) - 2, Math.round(py * ky) - 2, 4, 4);
  }

  dispose(): void {
    clearTimeout(this.bannerTimer);
    this.host.remove();
  }
}
