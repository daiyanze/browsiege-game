// A camera that goes along sideways, can be kept inside a stretch of the way, and shakes.
export class Camera {
  /** The left and upper edge of the picture, in the world. */
  x = 0;
  y = 0;
  w = 1600;
  h = 900;
  /** Canvas pixels for each unit of the world. */
  scale = 1;
  private force = 0;
  private t = 0;

  /** A picture `h` high whose lower edge is at `bottom`; how wide it is depends on the canvas, up to `most`. */
  fit(canvas: { width: number; height: number }, h: number, bottom: number, most: number): void {
    this.scale = Math.max(canvas.height / h, canvas.width / most);
    this.w = canvas.width / this.scale;
    this.h = canvas.height / this.scale;
    this.y = bottom - this.h;
  }
  /** Follows `x`, and never shows what is left of `from` or right of `to`. */
  follow(x: number, from: number, to: number, dt: number, quick = 5): void {
    const goal = to - from <= this.w ? (from + to - this.w) / 2 : Math.max(from, Math.min(to - this.w, x - this.w / 2));
    this.x += (goal - this.x) * (1 - Math.exp(-dt * quick));
  }
  jump(x: number, from: number, to: number): void { this.x = Math.max(from, Math.min(to - this.w, x - this.w / 2)); this.force = 0; }
  shake(force: number): void { this.force = Math.max(this.force, force); }
  /** Puts the world in front of the camera. `far` below 1 is for what is further away and moves less. */
  look(g: CanvasRenderingContext2D, dt: number, far = 1, still = false): void {
    if (dt) { this.t += dt; this.force = Math.max(0, this.force - dt * 45); }
    const by = still ? 0 : this.force;
    g.setTransform(this.scale, 0, 0, this.scale, (-this.x * far + Math.sin(this.t * 114) * by) * this.scale, (-this.y + Math.cos(this.t * 138) * by) * this.scale);
  }
}
