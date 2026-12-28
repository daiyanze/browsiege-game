// Pixel pictures that are bent into poses: squeezed, stretched, turned, all white for a moment, with a coloured rim.
const TAU = Math.PI * 2;

export interface Bend { turn: number; sx: number; sy: number; skew: number; /** Turns around the middle and not the feet. */ middle: boolean }
export const straight = (): Bend => ({ turn: 0, sx: 1, sy: 1, skew: 0, middle: false });

export class Figures {
  private images = new Map<string, HTMLImageElement>();
  private baked = new Map<string, HTMLCanvasElement>();
  private static readonly K = 4;
  private static readonly PAD = 3;

  /** A picture whose name ends in ` <` is one of its own for facing left, for somebody with letters on them. All others are mirrored.
   * All pictures are `w` by `h` pixels. The feet stand at `footX`, `footY`. */
  constructor(private w: number, private h: number, private footX: number, private footY: number) {}

  async load(all: Record<string, string>): Promise<void> {
    await Promise.all(Object.entries(all).map(async ([key, src]) => { const i = new Image(); i.src = src; await i.decode(); this.images.set(key, i); }));
  }
  image(key: string): HTMLImageElement { return this.images.get(key)!; }

  private look(key: string, rim: string, all: string): HTMLCanvasElement {
    const { K, PAD } = Figures;
    const id = `${key} ${rim} ${all}`;
    const had = this.baked.get(id);
    if (had) return had;
    const make = () => { const c = document.createElement('canvas'); c.width = (this.w + PAD * 2) * K; c.height = (this.h + PAD * 2) * K; const g = c.getContext('2d')!; g.imageSmoothingEnabled = false; return [c, g] as const; };
    const img = this.images.get(key)!;
    const put = (g: CanvasRenderingContext2D) => { if (key.endsWith(' <')) { g.translate((this.w + PAD * 2) * K, 0); g.scale(-1, 1); } g.drawImage(img, PAD * K, PAD * K, this.w * K, this.h * K); g.setTransform(1, 0, 0, 1, 0, 0); };
    const flat = (color: string) => { const [c, g] = make(); put(g); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height); return c; };
    const [c, g] = make();
    if (rim) { const edge = flat(rim); for (let i = 0; i < 12; i++) g.drawImage(edge, Math.cos((i / 12) * TAU) * 6, Math.sin((i / 12) * TAU) * 6); }
    if (all) g.drawImage(flat(all), 0, 0); else put(g);
    this.baked.set(id, c);
    return c;
  }

  /** Draws a picture with its feet at x, y. `px` is the size of one of its pixels, `mid` the height of its middle. */
  draw(g: CanvasRenderingContext2D, key: string, x: number, y: number, face: number, px: number, b: Bend, mid: number, rim = '', all = ''): void {
    const { PAD } = Figures;
    if (face < 0 && this.images.has(`${key} <`)) key += ' <';
    const up = b.middle ? mid : 0;
    g.save();
    g.translate(x, y - up);
    g.scale(face, 1);
    g.rotate(b.turn);
    g.transform(b.sx, 0, b.skew, b.sy, 0, 0);
    g.drawImage(this.look(key, rim, all), -(this.footX + PAD) * px, -(this.footY + PAD) * px + up, (this.w + PAD * 2) * px, (this.h + PAD * 2) * px);
    g.restore();
  }
}
