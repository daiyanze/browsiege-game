// Pixels that are painted and then covered cost a phone as much as those that are seen. These two leave them out.
type G = CanvasRenderingContext2D;

/**
 * Paints the whole canvas in the `fillStyle` that is set, but for a place that is covered completely right after. The place is given
 * in the units that are set, which must not be turned. What covers it has to be opaque up to its edges.
 */
export function around(g: G, x: number, y: number, w: number, h: number): void {
  const t = g.getTransform(), { width, height } = g.canvas;
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  but(g, 0, 0, width, height, x * t.a + t.e, y * t.d + t.f, w * t.a, h * t.d);
  g.restore();
}
/** The same for a part of the canvas: paints `x, y, w, h` without the place inside of it. */
export function but(g: G, x: number, y: number, w: number, h: number, ix: number, iy: number, iw: number, ih: number): void {
  // One more all around, as edges between two pixels let something through.
  const l = Math.max(x, Math.ceil(ix) + 1), t = Math.max(y, Math.ceil(iy) + 1), r = Math.min(x + w, Math.floor(ix + iw) - 1), b = Math.min(y + h, Math.floor(iy + ih) - 1);
  if (r <= l || b <= t) { g.fillRect(x, y, w, h); return; }
  if (t > y) g.fillRect(x, y, w, t - y);
  if (b < y + h) g.fillRect(x, b, w, y + h - b);
  if (l > x) g.fillRect(x, t, l - x, b - t);
  if (r < x + w) g.fillRect(r, t, x + w - r, b - t);
}

/** Where a picture that is mostly empty has something: left, top, width and height, with a little room. Ask once for each picture, it takes a moment. */
export function used(c: HTMLCanvasElement): [x: number, y: number, w: number, h: number] {
  const k = 8, s = document.createElement('canvas'), w = (s.width = Math.ceil(c.width / k)), h = (s.height = Math.ceil(c.height / k)), g = s.getContext('2d', { willReadFrequently: true })!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(c, 0, 0, c.width / k, c.height / k);
  const d = g.getImageData(0, 0, w, h).data;
  let l = w, t = h, r = -1, b = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3]) { l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); }
  if (r < 0) return [0, 0, 0, 0];
  const x = Math.max(0, l - 1) * k, y = Math.max(0, t - 1) * k;
  return [x, y, Math.min(c.width, (r + 2) * k) - x, Math.min(c.height, (b + 2) * k) - y];
}
