// The engine's camera, looking at the way from the side: it follows somebody and can be kept inside a stretch.
import { Camera } from '../engine';

export class View {
  /** The left and upper edge of the picture, in the world. */
  x = 0;
  y = 0;
  w = 1600;
  h = 900;
  private cam = new Camera(1600, 900, 0, 0);
  private t = 0;

  /** A picture `h` high whose lower edge is at `bottom`; how wide it is depends on the canvas, up to `most`. */
  fit(canvas: { width: number; height: number }, h: number, bottom: number, most: number): void {
    this.cam.scale = Math.max(canvas.height / h, canvas.width / most);
    this.w = canvas.width / this.cam.scale;
    this.h = canvas.height / this.cam.scale;
    this.y = bottom - this.h;
  }
  /** Follows `x`, and never shows what is left of `from` or right of `to`. */
  follow(x: number, from: number, to: number, dt: number, quick: number): void {
    this.cam.glide(to - from <= this.w ? (from + to - this.w) / 2 : Math.max(from, Math.min(to - this.w, x - this.w / 2)), 0, dt, quick);
    this.x = this.cam.x;
  }
  jump(x: number, from: number, to: number): void { this.x = this.cam.x = Math.max(from, Math.min(to - this.w, x - this.w / 2)); this.cam.calm(); }
  shake(by: number): void { this.cam.shake(by); }
  /** Call once a frame. */
  settle(dt: number): void { this.t += dt; this.cam.settle(dt); }
  /** Puts the world in front of the camera. `far` below 1 is for what is further away and moves less. */
  look(g: CanvasRenderingContext2D, far = 1): void {
    const k = this.cam.scale;
    const [dx, dy] = this.cam.off(this.t * 60);
    g.setTransform(k, 0, 0, k, -this.x * far * k + dx, -this.y * k + dy);
  }
}
