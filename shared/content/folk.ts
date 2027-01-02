// The people of the shooters "占线" and "拆包": one slim body for all, with the head and the legs of each
// animal, painted into a strip in the colour of a team. Drawn by shared/tools/folk.py into shared/assets/folk.png.
import { CAST } from './cast';

function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, read = false): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d', { willReadFrequently: read })!, w, h);
  return c;
}

/** Cells of the world for one pixel of a figure. */
export const DOT = 0.0157;
export const FRAME = { w: 64, h: 104, foot: 100, neck: 49, top: 48, low: 30, views: 5, frames: 4 };

/**
 * One hero in the colour of the team: seen from the front, from the front and the side, from the side, from the
 * back and the side, and from the back, each standing, with two steps and the blow. Head and legs are of its own, but
 * all are as wide and as tall, so that nobody is easier to hit than another. The sheet is made by shared/tools/folk.py.
 */
export function figure(sheet: CanvasImageSource, hero: number, team: string): HTMLCanvasElement {
  const { w, h, foot, neck, top, low, views, frames } = FRAME, all = views * frames, cut = foot - low, tall = h - cut;
  // Below the bodies are the heads, and below those the legs: three frames each, because the blow stands still.
  const legs = h + Math.ceil((CAST.length * views) / all) * top;
  const whole = canvas(w * all, h, (g) => {
    g.drawImage(sheet, 0, 0, w * all, h, 0, 0, w * all, h);
    const band = g.getImageData(0, 0, w * all, h), d = band.data, tones = [team, furOf(sheet, hero)].map((c) => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; });
    for (let i = 0; i < d.length; i += 4) {
      // Magenta is cloth in the colour of the team, cyan is fur; how bright it is says how much light falls there.
      const tone = d[i] === d[i + 2] && d[i + 1] < d[i] * 0.2 ? tones[0] : d[i + 1] === d[i + 2] && d[i] < d[i + 1] * 0.2 ? tones[1] : null, light = d[i + 2] / 214;
      if (tone) for (let k = 0; k < 3; k++) d[i + k] = tone[k] * light;
    }
    g.putImageData(band, 0, 0);
    for (let i = 0; i < all; i++) {
      const leg = (hero * views + Math.floor(i / frames)) * 3 + (i % frames) % 3;
      g.clearRect(i * w, cut, w, tall);
      g.drawImage(sheet, (leg % all) * w, legs + Math.floor(leg / all) * tall, w, tall, i * w, cut, w, tall);
      const at = hero * views + Math.floor(i / frames), step = i % frames === 1 || i % frames === 2 ? 1 : 0;
      g.drawImage(sheet, (at % all) * w, h + Math.floor(at / all) * top, w, top, i * w, foot - neck - top + step, w, top);
    }
  }, true);
  const flat = canvas(w * all, h, (g, a, b) => { g.drawImage(whole, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = team; g.fillRect(0, 0, a, b); });
  return canvas(w * all, h, (g) => {
    // Clipped frame by frame, or the rim of one would show at the edge of the next.
    for (let i = 0; i < all; i++) {
      g.save();
      g.beginPath();
      g.rect(i * w, 0, w, h);
      g.clip();
      for (const [x, y] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-1, -1], [1, -1], [-1, 1], [1, 1]]) g.drawImage(flat, i * w, 0, w, h, i * w + x, y, w, h);
      g.restore();
    }
    g.drawImage(whole, 0, 0);
  });
}
/** The colour that covers most of a hero, for the paws. It stands in the last line of the sheet. */
export function furOf(sheet: CanvasImageSource, hero: number): string {
  const [r, g, b] = canvas(1, 1, (c) => c.drawImage(sheet, hero, (sheet as HTMLImageElement).naturalHeight - 1, 1, 1, 0, 0, 1, 1), true).getContext('2d')!.getImageData(0, 0, 1, 1).data;
  return '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0');
}
/** Which of the five views somebody shows who looks `off` to the right of where the camera looks: 0 is the front, 4 the back. */
export const sideOf = (off: number): number => Math.round(4 - (Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) / Math.PI) * 4);
/** One of them as it stands, down to the chest, for a list to choose from. */
export const bust = (sheet: CanvasImageSource, hero: number, team: string): HTMLCanvasElement => canvas(58, 58, (g) => g.drawImage(figure(sheet, hero, team), 3, 8, 58, 58, 0, 0, 58, 58));
