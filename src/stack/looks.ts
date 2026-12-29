// How the foes look: the pictures the popup tide has, drawn as big as they are needed.
import { NEW_SMALL, NEW_SPECIAL, type Portrait } from '../content/foes';
import { foePic } from '../content/popups';
import { letters, type Foe, type FoeId } from './foes';
import { SIGN } from './words';

const SIDE = 10, TOP = 6, DPR = 3;
const ALL = { ...NEW_SMALL, ...NEW_SPECIAL } as Record<string, Portrait>;
function look(e: Foe): number {
  if (e.kind === 'rateUs') return e.move.id === 'beg' ? 1 : Math.min(5, e.move.times ?? 5);
  if (e.kind === 'weakPass') return 4;
  if (e.kind === 'noImage' || e.kind === 'deadLink') return e.memo;
  return 0;
}
const put = (c: CanvasRenderingContext2D) => (x: number, y: number, w: number, h: number, k: string) => { c.fillStyle = k; c.fillRect(x, y, w, h); };
/** Width of a foe in its own pixels, frame included. */
export function sizeOf(kind: FoeId): [number, number] {
  if (kind === 'popup') { const p = foePic('popup', 0); return [p.w, p.h]; }
  const p = ALL[kind];
  return [p.w * (kind === 'fillText' ? 5 : 1) + SIDE * 2, (kind === 'dropMenu' ? p.h + 30 : p.h) + TOP];
}
/** Draws one into a canvas of its own. `step` is 0, or 1 and 2 for the feet. */
export function drawFoe(at: HTMLCanvasElement, e: Foe, step = 0): void {
  const [w, h] = sizeOf(e.kind);
  if (at.width !== w * DPR) { at.width = w * DPR; at.height = h * DPR; at.style.setProperty('--w', String(w)); }
  const c = at.getContext('2d')!;
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  c.clearRect(0, 0, w, h);
  c.imageSmoothingEnabled = false;
  if (e.kind === 'popup') { c.drawImage(foePic('popup', step).img, 0, 0, w, h); return; }
  const p = ALL[e.kind];
  c.translate(SIDE, TOP);
  if (e.kind === 'fillText') {
    // One letter for every hit it has left.
    for (let i = 0; i < letters(e); i++) { c.save(); c.translate(i * p.w, (i % 2) * -3); p.draw(c, put(c), (step + i) % 3, i, []); c.restore(); }
    return;
  }
  p.draw(c, put(c), step, look(e), SIGN);
  if (e.kind === 'dropMenu' && e.turn % 3) for (const [i, k] of ['#aab3cf', '#4b7bff'].entries()) { const r = put(c); r(4, 34 + i * 12, 54, 14, '#0b0f1a'); r(6, 36 + i * 12, 50, 10, '#ffffff'); r(10, 39 + i * 12, 26, 4, k); }
}
