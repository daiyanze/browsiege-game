import * as THREE from 'three';

/** Where a picture lies on an atlas: left, top, right and bottom, 0 to 1. */
export interface Spot { l: number; t: number; r: number; b: number }

/**
 * Many small pictures on one large one, so that all that shows them is drawn at once. Fill it before
 * the first picture is drawn, or call `changed` afterwards.
 */
export class Atlas {
  readonly canvas = document.createElement('canvas');
  /** @internal */ readonly map: THREE.CanvasTexture;
  private g: CanvasRenderingContext2D;
  private x = 0;
  private y = 0;
  private row = 0;

  /** `crisp` is for pixel art. `gap` keeps neighbours from showing at the rims, from afar too. */
  constructor(w: number, h: number, crisp = false, private gap = 4) {
    this.canvas.width = w;
    this.canvas.height = h;
    this.g = this.canvas.getContext('2d')!;
    // For faces that show a plain colour instead of a picture.
    this.g.fillStyle = '#fff';
    this.g.fillRect(w - 4, h - 4, 4, 4);
    this.map = new THREE.CanvasTexture(this.canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = 8;
    if (crisp) { this.map.magFilter = this.map.minFilter = THREE.NearestFilter; this.map.generateMipmaps = false; }
  }

  /** Puts a picture on it and says where it is. */
  add(pic: HTMLCanvasElement | HTMLImageElement): Spot {
    const { width: w, height: h } = pic, { gap, canvas: c } = this;
    if (this.x + w + gap * 2 > c.width) { this.x = 0; this.y += this.row; this.row = 0; }
    if (w + gap * 2 > c.width || this.y + h + gap * 2 > c.height) throw new Error(`atlas is full: ${w}×${h} does not fit`);
    const x = this.x + gap, y = this.y + gap;
    // The rim is carried on into the gap.
    if (gap) { this.g.drawImage(pic, 0, 0, w, h, x - gap, y - gap, w + gap * 2, h + gap * 2); this.g.clearRect(x, y, w, h); }
    this.g.drawImage(pic, x, y);
    this.x += w + gap * 2;
    this.row = Math.max(this.row, h + gap * 2);
    return { l: x / c.width, t: y / c.height, r: (x + w) / c.width, b: (y + h) / c.height };
  }
  changed(): void { this.map.needsUpdate = true; }
  dispose(): void { this.map.dispose(); }
}
