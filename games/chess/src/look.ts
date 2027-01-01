// How the board looks: squares in the colours of a browser window, with letters and numbers in the corners of those at the edge.
import type { Look } from '../../../shared/board/view';
import { animal, animals, crown } from './animals';
import { draw } from './art';

const LIGHT = '#dfe3ff', DARK = '#7683d6', FRAME = '#1b1740';
/** Pictures of the pieces, drawn once in one size by the browser. A piece that is not ready yet is drawn as soon as it is. */
const pictures = new Map<number, HTMLImageElement>();
/** Which pieces are on the board: 0 our animals, 1 the old shapes. */
let skin = 0;
export const wear = (i: number): void => { skin = i; };
/** Waits until all pieces can be drawn. */
export const ready = Promise.all([animals, ...[1, 2, 3, 4, 5, 6].flatMap((p) => [p, -p]).map((p) => {
  // Safari draws an SVG only sharply, or at all, if it says how large it is.
  const i = new Image(), url = `data:image/svg+xml,${encodeURIComponent(draw(p).replace('<svg ', '<svg width="256" height="256" '))}`;
  pictures.set(p, i);
  return new Promise<void>((done) => { i.onload = i.onerror = () => done(); i.src = url; });
})]);

export const look: Look = {
  edge: 0.1, size: 0.98, reach: 1.2, stretch: 1,
  sides(who, faces) { for (const s of [0, 1]) crown(who[s], !s, faces[s][0]); },
  board(g, u, flip, f) {
    const w = u * 8, e = u * 0.1;
    // The squares go on to every edge of the window, only darker.
    g.fillStyle = '#2c2766'; g.fillRect(f!.left, f!.top, f!.right - f!.left, f!.bottom - f!.top);
    g.fillStyle = '#332e73';
    for (let y = Math.floor(f!.top / u); y * u < f!.bottom; y++) for (let x = Math.floor(f!.left / u); x * u < f!.right; x++) if (!((x + y) & 1)) g.fillRect(x * u, y * u, u, u);
    g.fillStyle = FRAME; g.beginPath(); g.roundRect(-e, -e, w + e * 2, w + e * 2, u * 0.16); g.fill();
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? DARK : LIGHT; g.fillRect(x * u, y * u, u + 0.5, u + 0.5); }
    g.font = `800 ${Math.max(9, u * 0.19)}px system-ui,sans-serif`;
    for (let i = 0; i < 8; i++) {
      g.textAlign = 'right'; g.textBaseline = 'alphabetic'; g.fillStyle = i % 2 ? DARK : LIGHT;
      g.fillText('abcdefgh'[flip ? 7 - i : i], (i + 1) * u - u * 0.05, w - u * 0.06);
      g.textAlign = 'left'; g.textBaseline = 'top'; g.fillStyle = i % 2 ? LIGHT : DARK;
      g.fillText(String(flip ? i + 1 : 8 - i), u * 0.05, i * u + u * 0.05);
    }
  },
  piece(g, code, u) {
    if (!skin) return animal(g, code, u);
    const i = pictures.get(code), s = u * 0.94; if (i?.complete && i.naturalWidth) g.drawImage(i, -s / 2, -s / 2, s, s);
  },
  last: '#ffb81f', may: '#1f9d6b', pick: '#ff7a1a', cursor: '#ff2f6e', danger: '#ff2020',
};
