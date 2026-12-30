// The five foes that come in after wave 10. Each asks for something else than running in
// circles: hit the update first, step aside for the spinner, shoot live chat's lines, get behind
// the paywall, wait for the private window. Numbers are in data.ts, pictures in content/latefoes.ts.
import { FoeKind, HELP, LateFoe, PAYWALL, PRIVATE, SPINNER, UPDATE } from "./data";
import { Foe, Tide } from './tide';
import { angDiff, clamp, dist } from '../types';
import { FACES } from '../../../../shared/content/latefoes';
import { NewFoes, isNewSmall } from './foes-new';

const HAND_Z = 18;
const GREEN = '#17b890';

export function isLate(kind: string): kind is LateFoe {
  return kind in FACES || isNewSmall(kind);
}

/** It can't be seen, so nothing aims at it or hits it. */
export function unseen(f: Foe): boolean {
  return (f.kind === 'privateTab' && f.state === 'guard') || (f.kind === 'toolTip' && (f.state === 'guard' || f.state === 'aim'));
}

export class LateFoes {
  /** The second batch. */
  readonly fresh: NewFoes;

  constructor(private readonly m: Tide) {
    this.fresh = new NewFoes(m);
  }

  /** What a new one starts with. */
  born(f: Foe): void {
    if (isNewSmall(f.kind)) return this.fresh.born(f);
    const p = this.m.g.player;
    if (f.kind === 'autoUpdate') f.fireT = UPDATE.first;
    if (f.kind === 'helpChat') f.fireT = HELP.first;
    if (f.kind === 'payWall') f.face = Math.atan2(p.y - f.y, p.x - f.x);
    if (f.kind === 'privateTab') f.state = 'guard';
    if (f.kind === 'chatLine') f.t = HELP.secs;
  }

  move(f: Foe, speed: number, to: { x: number; y: number }, dt: number): void {
    if (isNewSmall(f.kind)) return this.fresh.move(f, speed, to, dt);
    const a = Math.atan2(to.y - f.y, to.x - f.x);
    const d = dist(f.x, f.y, to.x, to.y);
    switch (f.kind as LateFoe) {
      case 'autoUpdate':
        this.keep(f, a, d, UPDATE.keep, speed, dt);
        return this.load(f, dt);
      case 'pageLoad':
        return this.charge(f, a, d, speed, dt);
      case 'helpChat':
        this.keep(f, a, d, HELP.keep, speed, dt);
        return this.write(f, a, dt);
      case 'chatLine':
        if ((f.t -= dt) <= 0) f.dead = true;
        return this.m.stride(f, a, d > 6 ? speed : 0, dt);
      case 'payWall':
        f.face = f.face! + clamp(angDiff(a, f.face!), -PAYWALL.turn * dt, PAYWALL.turn * dt);
        return this.m.stride(f, a, d > 14 ? speed : 0, dt);
      case 'privateTab':
        return this.lurk(f, a, d, speed, dt);
    }
  }

  /** Whether a blow that pushes along dx, dy lands on the paywall's front. */
  blocks(f: Foe, dx: number, dy: number): boolean {
    return f.kind === 'payWall' && (dx !== 0 || dy !== 0) && Math.abs(angDiff(Math.atan2(-dy, -dx), f.face!)) < PAYWALL.cone;
  }

  /** Stays about `far` away and works from there. */
  private keep(f: Foe, a: number, d: number, far: number, speed: number, dt: number): void {
    this.m.stride(f, d < far - 80 ? a + Math.PI : a, d < far && d >= far - 80 ? 0 : speed, dt);
  }

  private load(f: Foe, dt: number): void {
    const m = this.m;
    if ((f.fireT -= dt) > 0) return;
    f.fireT = UPDATE.every;
    for (const o of m.foes) {
      if (o.dead || o.kind === f.kind || o.kind === 'chatLine' || m.rules.foes[o.kind].heavy || dist(o.x, o.y, f.x, f.y) > UPDATE.r) continue;
      o.hp = Math.min(o.maxHp, o.hp + o.maxHp * UPDATE.heal);
      o.fastT = UPDATE.secs;
    }
    m.g.puff(f.x, f.y - 8, 'ring', UPDATE.r, GREEN, 0.45);
    m.g.audio.play('ok');
  }

  private charge(f: Foe, a: number, d: number, speed: number, dt: number): void {
    const m = this.m;
    f.t -= dt;
    if (f.state === 'chase') {
      m.stride(f, a, speed, dt);
      if (d > SPINNER.near || !m.g.world.segClear(f.x, f.y, f.x + Math.cos(a) * d, f.y + Math.sin(a) * d)) return;
      f.state = 'aim';
      f.t = SPINNER.aim;
      f.face = a;
    } else if (f.state === 'aim') {
      if (f.t > SPINNER.lock) f.face = a;
      if (f.t > 0) return;
      f.state = 'dash';
      f.t = SPINNER.len / SPINNER.speed;
      f.cd = 0;
      m.g.audio.play('rocket');
    } else if (f.state === 'dash') {
      const n = Math.ceil((SPINNER.speed * dt) / 8);
      let wall = null;
      for (let i = 0; i < n && !wall; i++) {
        f.x += (Math.cos(f.face!) * SPINNER.speed * dt) / n;
        f.y += (Math.sin(f.face!) * SPINNER.speed * dt) / n;
        wall = m.g.world.resolve(f, 12);
      }
      if (wall) m.damageBlock(wall, SPINNER.blockDmg, Math.cos(f.face!), Math.sin(f.face!), false);
      if (f.t > 0 && !wall) return;
      f.state = 'rest';
      f.t = SPINNER.rest;
    } else if (f.t <= 0) f.state = 'chase';
  }

  private write(f: Foe, a: number, dt: number): void {
    const m = this.m;
    if ((f.fireT -= dt) > 0) return;
    f.fireT = HELP.every;
    if (m.foes.filter((o) => o.kind === 'chatLine').length >= HELP.max) return;
    m.addFoe('chatLine', f.x + Math.cos(a) * 34, f.y + Math.sin(a) * 14, true);
    m.g.audio.play('door');
  }

  private lurk(f: Foe, a: number, d: number, speed: number, dt: number): void {
    const m = this.m;
    const p = m.g.player;
    f.t -= dt;
    if (f.state === 'guard') {
      m.stride(f, a, speed, dt);
      if (d > PRIVATE.near) return;
      f.state = 'aim';
      f.t = PRIVATE.aim;
      m.g.puff(f.x, f.y - HAND_Z, 'ring', 34, '#9b7bff', 0.3);
      m.g.audio.play('door');
    } else if (f.state === 'aim') {
      if (f.t > 0) return;
      f.state = 'dash';
      f.t = PRIVATE.jump;
      f.face = a;
      f.hitPlayer = false;
    } else if (f.state === 'dash') {
      m.stride(f, f.face!, PRIVATE.speed, dt);
      if (!f.hitPlayer && Math.abs(f.x - p.x) < 30 && Math.abs(f.y - p.y) < 22) {
        f.hitPlayer = true;
        m.hurt(PRIVATE.dmg);
      }
      if (f.t > 0) return;
      f.state = 'rest';
      f.t = PRIVATE.open;
    } else {
      m.stride(f, a, d > 40 ? speed * PRIVATE.pace : 0, dt);
      if (f.t > 0) return;
      f.state = 'guard';
      m.g.puff(f.x, f.y - HAND_Z, 'smoke', 20, '#6a6f86', 0.4);
    }
  }

  /** On the ground, below everyone: the spinner's lane and the reach of an update about to finish. */
  ground(c: CanvasRenderingContext2D): void {
    this.fresh.ground(c);
    for (const f of this.m.foes) {
      if (f.kind === 'pageLoad' && f.state === 'aim') {
        const k = 1 - f.t / SPINNER.aim;
        const h = SPINNER.half;
        c.save();
        c.translate(f.x, f.y);
        c.rotate(f.face!);
        c.fillStyle = `rgba(255,61,100,${0.12 + 0.16 * k})`;
        c.fillRect(0, -h, SPINNER.len, h * 2);
        c.fillStyle = `rgba(255,61,100,${0.2 + 0.2 * k})`;
        c.fillRect(0, -h, SPINNER.len * k, h * 2);
        c.strokeStyle = '#ff3d64';
        c.lineWidth = 2;
        c.setLineDash([10, 8]);
        c.strokeRect(0, -h, SPINNER.len, h * 2);
        c.restore();
      }
      if (f.kind === 'autoUpdate' && f.fireT < 1.5) {
        c.strokeStyle = GREEN;
        c.lineWidth = 3;
        c.setLineDash([10, 7]);
        c.beginPath();
        c.arc(f.x, f.y, UPDATE.r, 0, 6.283);
        c.stroke();
        c.setLineDash([]);
      }
      if (f.kind === 'payWall') {
        // The side it guards.
        for (const [w, color] of [[9, 'rgba(11,15,26,.85)'], [5, '#8ea5d2']] as const) {
          c.strokeStyle = color;
          c.lineWidth = w;
          c.beginPath();
          c.ellipse(f.x, f.y - 2, 46, 30, 0, f.face! - PAYWALL.cone, f.face! + PAYWALL.cone);
          c.stroke();
        }
      }
    }
  }

  /** What is drawn over a foe's picture, whose upper left corner is at x, y. */
  over(c: CanvasRenderingContext2D, f: Foe, x: number, y: number): void {
    if (isNewSmall(f.kind)) this.fresh.over(c, f);
    if (f.kind === 'autoUpdate') {
      const k = clamp(1 - f.fireT / UPDATE.every, 0, 1);
      c.fillStyle = k > 0.77 && Math.floor(f.fireT * 8) % 2 ? '#ffffff' : GREEN;
      c.fillRect(x + 9, y + 57, Math.round(40 * k), 3);
    }
    if (f.fastT && f.fastT > 0) {
      // An arrow up: it got the update.
      const top = y - 20 - Math.abs(Math.sin(f.walk * 6)) * 3;
      for (const [dx, dy, w, h] of [[-1, 0, 2, 2], [-3, 2, 6, 2], [-5, 4, 10, 2], [-2, 6, 4, 6]]) {
        c.fillStyle = '#0b0f1a';
        c.fillRect(f.x + dx - 1.5, top + dy - 1.5, w + 3, h + 3);
      }
      c.fillStyle = '#5df2c0';
      for (const [dx, dy, w, h] of [[-1, 0, 2, 2], [-3, 2, 6, 2], [-5, 4, 10, 2], [-2, 6, 4, 6]]) c.fillRect(f.x + dx, top + dy, w, h);
    }
  }

  /** Which of its pictures a foe shows. */
  look(f: Foe): { step: number; act: boolean | number } {
    if (isNewSmall(f.kind)) return this.fresh.look(f);
    const walks = f.state === 'aim' || f.state === 'guard' ? 0 : 1 + (Math.floor(f.walk * 7) & 1);
    switch (f.kind as FoeKind) {
      case 'autoUpdate':
        return { step: walks, act: f.fireT < 1.5 };
      case 'pageLoad':
        return { step: Math.floor(f.walk * (f.state === 'chase' ? 8 : 20)) & 7, act: f.state === 'aim' || f.state === 'dash' };
      case 'helpChat':
        return { step: 0, act: f.fireT < 0.5 };
      case 'payWall':
        // From behind while it faces away from the viewer.
        return { step: walks, act: Math.sin(f.face!) < -0.35 };
      case 'privateTab':
        return { step: walks, act: f.state === 'aim' || f.state === 'dash' };
      default:
        return { step: 0, act: false };
    }
  }
}
