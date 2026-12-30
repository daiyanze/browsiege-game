// What flies through the ring: things of a page, each drawn around its middle.
import { FONT } from '../../../shared/engine';
import type { ShotKind } from './kits';

type G = CanvasRenderingContext2D;
const INK = '#14122b';
function card(g: G, w: number, h: number, r: number, fill: string, edge = 7): void { g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, r); g.lineWidth = edge * 2; g.strokeStyle = INK; g.stroke(); g.fillStyle = fill; g.fill(); }
function cross(g: G, r: number, wide: number, color: string): void { g.beginPath(); g.moveTo(-r, -r); g.lineTo(r, r); g.moveTo(r, -r); g.lineTo(-r, r); g.lineCap = 'round'; g.lineWidth = wide; g.strokeStyle = color; g.stroke(); }

export function thing(g: G, kind: Exclude<ShotKind, 'own'>, x: number, y: number, t: number, way: number, n: number): void {
  g.save();
  g.translate(x, y);
  switch (kind) {
    case 'enter':
      g.rotate(t * 0.16 * way);
      card(g, 122, 104, 20, '#c9cde6'); g.translate(0, -8); card(g, 100, 76, 14, '#ffffff', 0);
      g.beginPath(); g.moveTo(26, -20); g.lineTo(26, 8); g.lineTo(-22, 8); g.moveTo(-8, -7); g.lineTo(-24, 8); g.lineTo(-8, 23); g.lineWidth = 9; g.lineJoin = g.lineCap = 'round'; g.strokeStyle = '#3d4bd6'; g.stroke();
      break;
    case 'mail':
      g.rotate(Math.sin(t * 0.2) * 0.08);
      card(g, 108, 74, 9, '#fff6dc');
      g.beginPath(); g.moveTo(-50, -33); g.lineTo(0, 8); g.lineTo(50, -33); g.lineWidth = 7; g.lineJoin = 'round'; g.strokeStyle = '#d9a13c'; g.stroke();
      g.fillStyle = Math.floor(t / 8) % 2 ? '#ff4d5e' : '#a3122a'; g.beginPath(); g.arc(46, -34, 17, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = `900 26px ${FONT}`; g.textAlign = 'center'; g.fillText('1', 46, -25);
      break;
    case 'wheel':
      g.rotate(t * 0.28 * way);
      for (let i = 0; i < 10; i++) { g.rotate(Math.PI / 5); g.globalAlpha = 0.25 + (i / 9) * 0.75; g.beginPath(); g.roundRect(-9, -62, 18, 34, 9); g.lineWidth = 8; g.strokeStyle = INK; g.stroke(); g.fillStyle = '#ff8ec7'; g.fill(); }
      break;
    case 'cross':
      g.rotate(t * 0.12 * way);
      card(g, 92, 92, 24, '#ff4d5e'); cross(g, 20, 14, '#ffffff');
      break;
    case 'spam': {
      g.rotate((n % 2 ? 1 : -1) * 0.22);
      card(g, 118, 92, 12, '#ffffff'); g.fillStyle = ['#ff4d5e', '#3f9bff', '#2fb67c', '#ffb52e'][n % 4]; g.beginPath(); g.roundRect(-59, -46, 118, 28, [12, 12, 0, 0]); g.fill();
      g.save(); g.translate(42, -32); cross(g, 6, 5, '#ffffff'); g.restore();
      g.fillStyle = '#c7cce3'; g.fillRect(-42, -4, 84, 10); g.fillRect(-42, 14, 56, 10);
    }
  }
  g.restore();
}
/** Its pieces, once it has hit something. */
export const PIECES: Record<Exclude<ShotKind, 'own'>, string> = { enter: '#ffffff', mail: '#fff6dc', wheel: '#ff8ec7', cross: '#ff4d5e', spam: '#ffffff' };
