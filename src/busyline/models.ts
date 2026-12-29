// The cars of "占线", put together from blocks: a scroll bar with tracks, a bookmark on wheels, an
// installer with its progress, a shortcut to ride on, a waiting ring that lifts something, and the
// folded paper of a send button. Also what flies out of them.
import type { Blocks } from '../engine/solid';
import { CAR } from './data';
import type { Car, Mount } from './cars';
import { TEAM_COLOR } from './paint';

const DARK = '#2a3145', STEEL = '#6d7892', PALE = '#c9d2e6', WHITE = '#f4f7ff', GLASS = '#7fd6e0', TYRE = '#262d40', HUB = '#aab3c5';
const spin = new Map<number, number>();

/** `k` draws it lower, for the view from above. `t` is the clock for what turns. */
export function drawCar(b: Blocks, c: Car, k: number, dt: number, pose: { x: number; y: number; z: number }): void {
  const team = TEAM_COLOR[c.team], busy = c.seats[0] >= 0 || !c.ground, t = CAR[c.kind];
  const was = spin.get(c.id) ?? 0, now = was + dt * (t.air ? (busy ? 26 : 0) : c.pace * 2.6);
  spin.set(c.id, now);
  const p = (x: number, y: number, ahead: number, w: number, h: number, d: number, color: string, turn = 0): void => b.put(x, y * k, -ahead, w, h * k, d, color, turn);
  b.frame(pose.x, pose.y, pose.z, c.yaw, c.pitch, c.roll);
  const wheel = (x: number, ahead: number, r: number, w: number): void => { p(x, r, ahead, w, r * 2, r * 1.5, TYRE); p(x, r, ahead, w * 0.98, r * 1.5, r * 2, TYRE); p(x, r, ahead, w + 0.04, r * 0.7, r * 0.7, HUB); };
  switch (c.kind) {
    case 'bike':
      wheel(0, 0.68, 0.34, 0.18); wheel(0, -0.68, 0.34, 0.18);
      p(0, 0.5, 0, 0.26, 0.22, 1.1, team); p(0, 0.66, 0.3, 0.3, 0.18, 0.4, WHITE); p(0, 0.66, -0.4, 0.28, 0.1, 0.7, DARK);
      p(0, 0.8, 0.52, 0.1, 0.4, 0.1, STEEL); p(0, 1, 0.48, 0.8, 0.07, 0.09, DARK); p(0, 0.78, 0.72, 0.22, 0.2, 0.1, '#ffe9a8');
      // The little arrow of a shortcut on its tail.
      p(0, 0.62, -0.88, 0.3, 0.3, 0.06, WHITE); p(0.02, 0.62, -0.92, 0.16, 0.06, 0.04, DARK); p(0.07, 0.66, -0.92, 0.06, 0.16, 0.04, DARK);
      p(0.2, 0.3, -0.35, 0.1, 0.1, 0.7, PALE);
      break;
    case 'jeep':
      for (const x of [-0.72, 0.72]) { wheel(x, 0.95, 0.4, 0.26); wheel(x, -0.95, 0.4, 0.26); }
      p(0, 0.55, 0, 1.36, 0.3, 2.9, '#5f7a68'); p(0, 0.8, 1, 1.3, 0.26, 0.9, '#6f8f78'); p(-0.66, 0.85, -0.5, 0.1, 0.35, 1.9, '#5f7a68'); p(0.66, 0.85, -0.5, 0.1, 0.35, 1.9, '#5f7a68'); p(0, 0.8, -1.42, 1.36, 0.45, 0.1, '#5f7a68');
      // The ribbon of a bookmark over the bonnet.
      p(0, 0.95, 1, 0.42, 0.04, 0.92, team); p(0, 0.72, 1.47, 0.42, 0.3, 0.04, team);
      p(-0.45, 0.72, 1.47, 0.22, 0.16, 0.05, '#ffe9a8'); p(0.45, 0.72, 1.47, 0.22, 0.16, 0.05, '#ffe9a8');
      p(0, 1.25, 0.52, 1.26, 0.5, 0.05, GLASS); p(-0.38, 0.75, -0.1, 0.5, 0.1, 0.5, DARK); p(0.38, 0.75, -0.1, 0.5, 0.1, 0.5, DARK); p(0, 0.75, -1.1, 1.2, 0.1, 0.4, DARK);
      p(0, 1.15, -0.6, 0.12, 1, 0.12, STEEL);
      break;
    case 'apc': {
      for (const x of [-0.92, 0.92]) for (const z of [1.25, 0.42, -0.42, -1.25]) wheel(x, z, 0.42, 0.28);
      p(0, 0.85, -0.05, 1.7, 0.75, 3.5, '#c8a56a'); p(0, 1.35, -0.25, 1.6, 0.4, 2.9, '#dcbb80'); p(0, 1.02, 1.75, 1.4, 0.4, 0.1, '#a98850');
      // The tape of a parcel, and how far it has got.
      p(0, 1.565, -0.25, 0.3, 0.03, 2.9, '#f3e3bd');
      const part = Math.max(0.03, c.hp / t.hp);
      for (const x of [-0.87, 0.87]) { p(x, 0.98, -0.1, 0.05, 0.3, 2.7, DARK); p(x * 1.02, 0.98, -0.1 - 1.3 + part * 1.3, 0.05, 0.18, 2.6 * part, '#5dff8f'); p(x, 1.4, 0.6, 0.06, 0.24, 0.9, team); }
      p(-0.4, 1.36, 1.22, 0.4, 0.2, 0.05, GLASS); p(0.4, 1.36, 1.22, 0.4, 0.2, 0.05, GLASS); p(0, 1.2, -1.75, 0.9, 0.5, 0.06, team);
      break;
    }
    case 'tank': {
      for (const x of [-0.92, 0.92]) {
        p(x, 0.42, 0, 0.5, 0.62, 3.3, DARK); p(x, 0.42, 0, 0.48, 0.36, 3.7, DARK);
        for (let i = 0; i < 8; i++) { const a = (((now * 0.38 + i * 0.45) % 3.6) + 3.6) % 3.6 - 1.8; p(x, 0.745, a, 0.52, 0.05, 0.16, STEEL); }
        for (const z of [-1.2, -0.4, 0.4, 1.2]) p(x * 1.27, 0.38, z, 0.05, 0.4, 0.4, STEEL);
      }
      p(0, 0.75, 0, 1.4, 0.55, 3.5, '#9aa5b8'); p(0, 1, -0.1, 2.2, 0.16, 2.9, '#b3bdd2');
      // The two arrows at the ends of the bar.
      for (const s of [1, -1]) { p(0, 1.1, 1.05 * s, 0.6, 0.04, 0.12, DARK); p(0, 1.1, 1.17 * s, 0.34, 0.04, 0.12, DARK); p(0, 1.1, 1.29 * s, 0.12, 0.04, 0.12, DARK); }
      p(-1.12, 1, 0, 0.05, 0.2, 2, team); p(1.12, 1, 0, 0.05, 0.2, 2, team); p(0, 0.82, -1.77, 1.2, 0.3, 0.05, team);
      break;
    }
    case 'heli': {
      p(0, 0.85, 0.2, 1.3, 1.1, 2.6, WHITE); p(0, 0.75, 1.65, 1.05, 0.75, 0.6, GLASS); p(0, 1.15, 1.35, 1.1, 0.5, 0.5, GLASS);
      p(0, 1.05, -1.9, 0.34, 0.4, 2, WHITE); p(0, 1.55, -2.75, 0.12, 0.9, 0.5, team); p(0, 1.05, -2.75, 0.9, 0.1, 0.4, PALE);
      p(-0.66, 0.85, 0.1, 0.06, 0.34, 2.2, team); p(0.66, 0.85, 0.1, 0.06, 0.34, 2.2, team);
      for (const x of [-0.6, 0.6]) { p(x, 0.06, 0.2, 0.1, 0.1, 2.6, DARK); p(x * 0.9, 0.22, 0.9, 0.08, 0.3, 0.08, STEEL); p(x * 0.9, 0.22, -0.5, 0.08, 0.3, 0.08, STEEL); }
      p(-0.95, 0.55, 0.7, 0.3, 0.3, 0.9, STEEL); p(0.95, 0.55, 0.7, 0.3, 0.3, 0.9, STEEL);
      p(0, 1.6, 0.1, 0.2, 0.5, 0.2, STEEL);
      // Its rotor is the ring of dots that one waits for.
      const n = 12, lead = Math.floor(now / 1.4) % n;
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, age = (lead - i + n) % n, s = 0.52 - age * 0.024; p(Math.sin(a) * 1.9, 1.9, 0.1 + Math.cos(a) * 1.9, s, 0.08, s, busy ? (['#2a3145', '#3f4a66', '#5b6787', '#7885a3', '#97a3bf', '#aeb8d0'][Math.min(5, age >> 1)]) : '#7885a3', -a); }
      p(0, 1.88, 0.1, 3.7, 0.04, 0.1, STEEL, now * 0.7); p(0, 1.88, 0.1, 0.1, 0.04, 3.7, STEEL, now * 0.7);
      p(0.14, 1.55, -2.75, 0.05, 0.8, 0.12, STEEL);
      break;
    }
    case 'plane': {
      // Two wings that get narrower to the front, and the keel of the fold.
      for (let i = 0; i < 9; i++) { const z = 1.9 - i * 0.46, w = 0.24 + i * 0.27; for (const s of [-1, 1]) p(s * w * 0.5, 0.92 + i * 0.012, z, w, 0.07, 0.47, i % 3 === 2 ? '#e3e9f7' : WHITE); }
      p(0, 0.62, -0.35, 0.12, 0.56, 3.3, PALE); p(0, 0.72, 0.9, 0.12, 0.36, 1.6, PALE);
      for (const s of [-1, 1]) { p(s * 1.7, 0.99, -1.76, 1, 0.09, 0.4, team); p(s * 0.62, 1.15, -1.72, 0.08, 0.5, 0.5, team); p(s * 0.55, 0.2, -0.7, 0.14, 0.4, 0.4, TYRE); }
      p(0, 0.2, 1.1, 0.14, 0.4, 0.4, TYRE); p(0, 1.12, 0.35, 0.42, 0.32, 0.8, GLASS); p(0, 1.1, -0.5, 0.42, 0.26, 0.6, DARK);
      p(0, 0.9, -2.15, 0.36, 0.3, 0.12, busy ? '#ffd37a' : DARK);
      break;
    }
  }
  b.frame();
}
/** The guns turn by themselves, so they are not parts of the body. */
export function drawMount(b: Blocks, c: Car, seat: number, m: Mount, x: number, y: number, z: number, k: number): void {
  const g = CAR[c.kind].seats[seat].gun!, id = CAR[c.kind].seats[seat].guns![0], team = TEAM_COLOR[c.team];
  if (id === 'missile' || id === 'planeGun') return;
  b.frame(x, y, z, m.yaw, m.pitch * (k < 1 ? 0.6 : 1), 0);
  const p = (px: number, py: number, ahead: number, w: number, h: number, d: number, color: string): void => b.put(px, py * k, -ahead, w, h * k, d, color);
  if (id === 'cannon') {
    // The thumb of the scroll bar, with its three grooves.
    p(0, 0, -0.15, 1.35, 0.6, 1.6, '#7b88a6'); p(0, 0.31, -0.15, 1.2, 0.05, 1.45, '#97a3bf');
    for (const s of [-0.25, 0, 0.25]) p(0, 0.345, -0.35 + s, 0.7, 0.04, 0.08, DARK);
    p(0, 0, 1.45, 0.24, 0.24, 1.7, '#5b6787'); p(0, 0, g.long, 0.34, 0.32, 0.3, DARK); p(0, 0.02, -0.98, 0.9, 0.3, 0.06, team);
  } else if (id === 'autoGun') { p(0, -0.1, -0.1, 0.9, 0.42, 1, '#a98850'); p(0, 0, 0.8, 0.14, 0.14, 1, DARK); p(0, 0, g.long, 0.2, 0.2, 0.16, STEEL); } else {
    p(0, 0, 0.05, 0.2, 0.2, 0.6, STEEL); p(0, 0, 0.55, 0.09, 0.09, 0.7, DARK); p(-0.18, -0.02, 0, 0.16, 0.2, 0.26, '#5f7a68');
    p(0, 0.02, 0.32, 0.6, 0.34, 0.05, '#8b98b5');
  }
  b.frame();
}
