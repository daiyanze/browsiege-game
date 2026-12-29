// The heroes side by side, to choose who walks through the city. A small window shows them in pages.
import { T } from '../i18n/game';
import { PlayerArt } from '../pack';
import { HEROES, HeroId } from './tide/data';
import { heroArt, portrait } from './tide/heroes';

export const HERO_IDS = Object.keys(HEROES) as HeroId[];
/** Width of a cell with the gap beside it. */
const CELL = 78;
/** Height of a cell with the gap below it, and what the dialog needs around all of them. */
const TALL = 109;
const AROUND = 270;

export const WARDROBE_CSS = `
.dialog.wide{width:max-content;max-width:94vw}
.wardrobe{display:grid;gap:6px;margin-top:10px}
.wardrobe div{width:${CELL - 6}px;height:98px;border:2px solid #2c3550;background:#141a29;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;text-align:center;padding-bottom:3px;font-size:10px;line-height:12px;color:#c4ccdf;overflow:hidden}
.wardrobe div.on{border-color:#ffe14d;background:#26304c;color:#fff}
.wardrobe canvas{image-rendering:pixelated;display:block}
`;

export class Wardrobe {
  readonly el = document.createElement('div');
  /** How many stand in a row. As many as fit, so that none is cut off. */
  readonly row = Math.max(4, Math.min(18, Math.floor((window.innerWidth * 0.94 - 44) / CELL)));

  /** How many the window has room for, and which of them are to be seen. */
  readonly size = this.row * Math.max(2, Math.floor((window.innerHeight - AROUND) / TALL));
  readonly pages = Math.ceil(HERO_IDS.length / this.size);
  readonly page: number;
  private readonly ids: HeroId[];

  /** `own` is the look of whoever plays without a hero: the badger, or an outfit of the player's. */
  constructor(on: HeroId, own: PlayerArt) {
    this.el.className = 'wardrobe';
    this.el.style.gridTemplateColumns = `repeat(${this.row},${CELL - 6}px)`;
    this.page = Math.floor(HERO_IDS.indexOf(on) / this.size);
    this.ids = HERO_IDS.slice(this.page * this.size, (this.page + 1) * this.size);
    for (const id of this.ids) {
      const cell = this.el.appendChild(document.createElement('div'));
      cell.classList.toggle('on', id === on);
      const pic = portrait(heroArt(id) || own);
      const cv = cell.appendChild(document.createElement('canvas'));
      // An outfit may be larger than the cell.
      const k = Math.min(1, 58 / pic.w, 68 / pic.h);
      cv.width = pic.w;
      cv.height = pic.h;
      cv.style.width = pic.w * k + 'px';
      cv.getContext('2d')!.drawImage(pic.img, 0, 0);
      const { name } = T.tide.heroes[id];
      // Long names in smaller letters, so that they fit.
      if (name.length > 11) cell.style.fontSize = Math.floor(110 / name.length) + 'px';
      cell.append(name);
    }
  }

  /** Whoever stands at this point of the screen. */
  at(x: number, y: number): HeroId | null {
    const i = [...this.el.children].findIndex((e) => {
      const r = e.getBoundingClientRect();
      return x >= r.left && x < r.right && y >= r.top && y < r.bottom;
    });
    return this.ids[i] || null;
  }
}
