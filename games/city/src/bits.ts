// What flies about for a moment in the city and in the popup tide: chips, smoke, flashes, words.
import { BitArt, Bits } from '../../../shared/engine';

export type Fleck = 'sq' | 'smoke' | 'flash' | 'blast' | 'text';
export type Flecks = Bits<Fleck>;
export const MOST = 520;

const ART: Record<Fleck, BitArt<string>> = {
  sq: (c, q, a) => {
    c.globalAlpha = Math.min(1, a * 2);
    c.fillStyle = q.color;
    c.fillRect(q.x - q.r / 2, q.y - q.r / 2, q.r, q.r);
  },
  smoke: (c, q, a) => {
    c.globalAlpha = a * 0.45;
    c.fillStyle = q.color;
    c.beginPath();
    c.arc(q.x, q.y, q.r * (1.6 - a), 0, 6.283);
    c.fill();
  },
  flash: (c, q, a) => {
    c.globalAlpha = a;
    c.fillStyle = q.color;
    c.beginPath();
    c.arc(q.x, q.y, q.r * (0.4 + 0.6 * a), 0, 6.283);
    c.fill();
  },
  blast: (c, q, a) => {
    c.globalAlpha = a;
    c.strokeStyle = q.color;
    c.lineWidth = 3 + 5 * a;
    c.beginPath();
    c.arc(q.x, q.y, q.r * (1 - a), 0, 6.283);
    c.stroke();
  },
  /** Words torn from the page fly in the page's own font. */
  text: (c, q) => {
    c.save();
    c.translate(q.x, q.y);
    c.rotate(q.turn || 0);
    c.font = q.font || '14px sans-serif';
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    if (q.edge) {
      c.strokeStyle = q.edge;
      c.lineWidth = 4;
      c.lineJoin = 'round';
      c.strokeText(q.word || '', 0, 0);
    }
    c.fillStyle = q.color;
    c.fillText(q.word || '', 0, 0);
    c.restore();
  },
};

export const makeFlecks = (): Flecks => new Bits('#0b0f1a', ART, MOST);
