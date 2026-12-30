// What makes the walls of the city look like a city: lit windows and a door under pictures,
// neon under ads. The plain wall comes from the engine.
import { WallStyle } from '../../../shared/engine';
import { Block, COLORS } from './types';

export const FACADE: WallStyle<Block> = {
  side: (b) => (b.kind === 'ad' ? [122, 30, 88] : null),
  decorate(c, b) {
    const { w, h, wall: H } = b;
    if (b.kind === 'building' && H >= 18 && w >= 90) windows(c, b.id, w, h, H);
    if (b.kind === 'ad' && H >= 10) {
      c.fillStyle = COLORS.magenta;
      for (let x = 6; x < w - 10; x += 16) c.fillRect(x, h + Math.round(H / 2) - 2, 8, 3);
    }
  },
};

function windows(c: CanvasRenderingContext2D, id: number, w: number, h: number, H: number): void {
  const n = Math.floor((w - 12) / 24);
  const off = Math.round((w - n * 24) / 2) + 6;
  const y = h + Math.round(H * 0.25);
  const wh = Math.round(H * 0.34);
  const door = n >> 1;
  for (let i = 0; i < n; i++) {
    const x = off + i * 24;
    c.fillStyle = '#0b0f1a';
    if (i === door) {
      c.fillRect(x - 4, y, 20, H);
      c.fillStyle = '#7ee8ff';
      c.fillRect(x - 2, y + 2, 7, H);
      c.fillRect(x + 7, y + 2, 7, H);
      continue;
    }
    c.fillRect(x - 2, y - 2, 16, wh + 4);
    c.fillStyle = (i * 7 + id * 3) % 5 < 3 ? '#ffe08a' : '#4a5a86';
    c.fillRect(x, y, 12, wh);
    c.fillStyle = '#0b0f1a';
    c.fillRect(x + 5, y, 2, wh);
  }
}
