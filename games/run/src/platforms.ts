// Ground seen from the side: solid blocks, thin ledges to jump up through, slopes, and platforms
// that sink under a weight or travel. Everything is plain data, so a game can save and repeat it.
// x goes right and y goes down. A body stands on its feet: (x, y) is the middle of its lower edge.

export interface Platform {
  /** Left end of the top. */
  x: number;
  y: number;
  w: number;
  /** Height of the right end. The top is a slope if it is not the same as `y`. */
  y2?: number;
  /** A block this deep, solid from all sides. Without it, it is a ledge that only stops what falls on it. */
  h?: number;
  /** Goes down by up to `by` while something stands on it, `speed` pixels a second, and comes back up at `back`. */
  sink?: { by: number; speed: number; back: number };
  /** Travels to and fro by (dx, dy) in `secs` seconds there and back. */
  path?: { dx: number; dy: number; secs: number; from?: number };
  // Kept up to date by stepPlatforms.
  /** How far it is from where it was put. */
  ox?: number;
  oy?: number;
  /** How far it went in the last step. */
  mx?: number;
  my?: number;
  /** Whether anything stood on it in the last step. */
  load?: boolean;
}

export interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  /** The platform it stands on, or -1. */
  on: number;
  /** The ledge it is dropping through, or -1. */
  drop: number;
}

export interface Falling {
  gravity: number;
  /** Fastest fall. */
  fall: number;
  /** Walks up and down edges as high as this without jumping. */
  step?: number;
}

/** How much of a body's width has to be over a platform for it to stand there. */
const FOOT = 0.3;

export const topAt = (p: Platform, x: number): number =>
  p.y2 === undefined || p.y2 === p.y ? p.y : p.y + (p.y2 - p.y) * Math.max(0, Math.min(1, (x - p.x) / p.w));

/** Moves the platforms that travel or sink. Call it once a step, before the bodies move. */
export function stepPlatforms(all: Platform[], time: number, dt: number): void {
  for (const p of all) {
    if (!p.path && !p.sink) continue;
    let ox = 0;
    let oy = 0;
    if (p.path) {
      const k = (1 - Math.cos((time / p.path.secs + (p.path.from ?? 0)) * Math.PI * 2)) / 2;
      ox = p.path.dx * k;
      oy = p.path.dy * k;
    }
    if (p.sink) {
      const was = p.oy ?? 0;
      oy = p.load ? Math.min(p.sink.by, was + p.sink.speed * dt) : Math.max(0, was - p.sink.back * dt);
    }
    p.mx = ox - (p.ox ?? 0);
    p.my = oy - (p.oy ?? 0);
    p.ox = ox;
    p.oy = oy;
    p.x += p.mx;
    p.y += p.my;
    if (p.y2 !== undefined) p.y2 += p.my;
    p.load = false;
  }
}

const over = (p: Platform, x: number, half: number) => x >= p.x - half && x <= p.x + p.w + half;

/** The highest platform under (x, y), no more than `reach` below it, or -1. */
export function under(all: Platform[], x: number, y: number, reach: number): number {
  let best = -1;
  let top = y + reach;
  all.forEach((p, i) => {
    if (!over(p, x, 0)) return;
    const t = topAt(p, x);
    if (t >= y - 1 && t < top) { top = t; best = i; }
  });
  return best;
}

/**
 * One step of a body: it goes along with what it stands on, walks, falls, lands, and is stopped by
 * blocks. Returns which side a block stopped it on: -1, 1 or 0.
 */
export function moveBody(all: Platform[], b: Body, dt: number, how: Falling): number {
  const step = how.step ?? 0;
  const foot = b.w * FOOT;
  const half = b.w / 2;
  if (b.on >= 0) {
    const p = all[b.on];
    b.x += p.mx ?? 0;
    b.y += p.my ?? 0;
    if (b.vy < 0) b.on = -1;
  }
  const oldX = b.x;
  const oldY = b.y;
  b.x += b.vx * dt;
  let wall = 0;
  let onto = -1;
  all.forEach((p, i) => {
    if (p.h === undefined || i === b.on || b.x <= p.x - half || b.x >= p.x + p.w + half) return;
    const top = topAt(p, b.x);
    if (top >= b.y - 0.5 || p.y + p.h <= b.y - b.h) return;
    if (b.on >= 0 && b.y - top <= step) { if (onto < 0 || top < topAt(all[onto], b.x)) onto = i; return; }
    const left = oldX < p.x + p.w / 2;
    b.x = left ? p.x - half : p.x + p.w + half;
    b.vx = left ? Math.min(0, b.vx) : Math.max(0, b.vx);
    wall = left ? 1 : -1;
  });
  if (onto >= 0 && over(all[onto], b.x, foot)) { b.on = onto; b.y = topAt(all[onto], b.x); }

  if (b.on >= 0) {
    b.vy = 0;
    if (!over(all[b.on], b.x, foot)) {
      // The next one may go on at about the same height.
      const next = all.findIndex((p, i) => i !== b.on && i !== b.drop && over(p, b.x, foot) && Math.abs(topAt(p, b.x) - b.y) <= Math.max(2, step));
      b.on = next;
    }
    if (b.on >= 0) {
      b.y = topAt(all[b.on], b.x);
      all[b.on].load = true;
      return wall;
    }
  }

  b.vy = Math.min(how.fall, b.vy + how.gravity * dt);
  b.y += b.vy * dt;
  if (b.drop >= 0 && b.y > topAt(all[b.drop], b.x) + 24) b.drop = -1;
  if (b.vy < 0) {
    for (const p of all) {
      if (p.h === undefined || !over(p, b.x, half - 1)) continue;
      const low = p.y + p.h;
      if (oldY - b.h >= low - 1 && b.y - b.h < low) { b.y = low + b.h; b.vy = 0; }
    }
    return wall;
  }
  let best = -1;
  all.forEach((p, i) => {
    if (i === b.drop || !over(p, b.x, foot)) return;
    const top = topAt(p, b.x);
    // Where it was a step ago, seen from the platform, which may have come up to meet it.
    if (oldY > top - Math.min(0, p.my ?? 0) + 1.5 || b.y < top) return;
    if (best < 0 || top < topAt(all[best], b.x)) best = i;
  });
  if (best >= 0) {
    b.on = best;
    b.y = topAt(all[best], b.x);
    b.vy = 0;
    b.drop = -1;
    all[best].load = true;
  }
  return wall;
}
