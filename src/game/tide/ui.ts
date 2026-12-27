// Panels of the popup tide: health, wave clock, weapon slots, and the card screens
// (starting weapon, shop, result). They live in the HUD's shadow root.

import { T, lang, say } from '../../i18n/game';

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
.tide-ui .arms div{width:46px;height:46px;display:grid;place-items:center;background:#141a29;color:#5c6580;font-size:15px}
.tide-ui .arms div.on{background:#1f2a45;color:#3df5ff;font-weight:700}
.tide-ui .arms.words div{width:66px;font-size:12px;line-height:1.35;text-align:center;padding:0 2px}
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
.card.arm .top{color:#3df5ff}.card.up .top{color:#ffe14d}
.box kbd{display:inline-block;min-width:22px;text-align:center;padding:0 6px;border:1px solid #8a93a6;border-bottom-width:3px;color:#f2f5ff;background:#1a2032;font:inherit;font-size:12px}
.card .name{font-size:18px;font-weight:700;margin:12px 0 5px}
.card .about{color:#c4ccdf}
.card .price{margin-top:auto;padding-top:8px;color:#ffe14d;font-weight:700;font-size:16px}
.box .notes{color:#c4ccdf;margin-top:14px;display:flex;justify-content:space-between;gap:6px 24px;flex-wrap:wrap}
.acts{display:flex;gap:10px 14px;flex-wrap:wrap;margin-top:16px}
.act{border:2px solid #2c3550;padding:6px 12px;font-size:15px}
.act.over{border-color:#3df5ff;background:#1a2338}
.act.off{opacity:.45}
`;

export interface Card {
  key: string;
  tag: string;
  tone: 'arm' | 'up' | 'boost';
  name: string;
  about: string;
  price?: number;
  off?: boolean;
}

export interface Act {
  /** KeyboardEvent.code */
  key: string;
  cap: string;
  label: string;
  off?: boolean;
}

export interface Screen {
  title: string;
  lead?: string;
  bytes?: number;
  cards?: Card[];
  notes?: string[];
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
  private hot: { el: HTMLElement; key: string }[] = [];
  private cache: Record<string, string> = {};

  constructor(private root: HTMLElement) {
    this.style.textContent = CSS;
    root.appendChild(this.style);
    root.classList.add('tide');
    this.layer = div('tide-ui', root);
    const hp = div('panel hp', this.layer);
    this.hpText = div('k', hp);
    this.hpBar = div('bar', hp);
    this.fill = this.hpBar.appendChild(document.createElement('i'));
    const row = div('row', hp);
    this.bytesText = div('k', row);
    this.bytes = div('money', row);
    this.clock = div('panel clock', this.layer);
    const label = div('k', this.clock);
    this.waveText = label.appendChild(document.createTextNode(''));
    this.secs = this.clock.appendChild(document.createElement('b'));
    this.arms = div('panel arms', this.layer);
    this.bossEl = div('panel boss', this.layer);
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

  stats(hp: number, maxHp: number, bytes: number, wave: string, secs: number, late: boolean, arms: string[], slots: number): void {
    const shown = Math.max(0, Math.ceil(hp));
    this.set('hp', shown + '/' + maxHp, () => {
      this.hpText.textContent = say(T.tide.hp, { hp: shown, max: maxHp });
      this.fill.style.width = clampPct(hp / maxHp);
      this.hpBar.classList.toggle('low', hp < maxHp * 0.3);
    });
    this.set('bytes', String(bytes), () => (this.bytes.textContent = '◈ ' + bytes));
    this.set('wave', wave, () => (this.waveText.data = wave));
    const left = String(Math.max(0, Math.ceil(secs)));
    this.set('secs', left + late, () => {
      this.secs.textContent = left;
      this.clock.classList.toggle('late', late);
    });
    this.set('arms', arms.join(), () => {
      this.arms.textContent = '';
      for (let i = 0; i < slots; i++) div(i < arms.length ? 'on' : '', this.arms, arms[i] || T.tide.empty);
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

  screen(s: Screen | null): void {
    this.hot = [];
    this.screenEl.textContent = '';
    this.screenEl.classList.toggle('on', !!s);
    if (!s) return;
    const box = div(s.lost ? 'box lost' : 'box', this.screenEl);
    const head = div('head', box);
    head.appendChild(document.createElement('h2')).textContent = s.title;
    if (s.bytes !== undefined) div('bytes', head, say(T.tide.price, { n: s.bytes }));
    if (s.lead) div('lead', box, s.lead);
    if (s.cards) {
      const cards = div('cards', box);
      s.cards.forEach((k) => {
        const e = div(`card ${k.tone}${k.off ? ' off' : ''}`, cards);
        const top = div('top', e);
        top.appendChild(document.createElement('kbd')).textContent = k.key.replace('Digit', '');
        div('', top, k.tag);
        div('name', e, k.name);
        div('about', e, k.about);
        if (k.price !== undefined) div('price', e, '◈ ' + k.price);
        if (!k.off) this.hot.push({ el: e, key: k.key });
      });
    }
    if (s.notes) {
      const notes = div('notes', box);
      for (const n of s.notes) div('', notes, n);
    }
    const acts = div('acts', box);
    for (const a of s.acts) {
      const e = div(a.off ? 'act off' : 'act', acts);
      e.appendChild(document.createElement('kbd')).textContent = a.cap;
      e.append(' ' + a.label);
      if (!a.off) this.hot.push({ el: e, key: a.key });
    }
  }

  /** The key of the card or button under the mouse. Also lights it up. */
  under(x: number, y: number): string | null {
    let key: string | null = null;
    for (const h of this.hot) {
      const r = h.el.getBoundingClientRect();
      const on = x >= r.left && x < r.right && y >= r.top && y < r.bottom;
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
