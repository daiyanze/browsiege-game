// The second batch of small foes. Each asks for something of its own: walk one off, shoot the
// head first, don't stand still, step out from under a menu. Numbers are in data.ts, pictures in
// content/foes.ts. foes-late.ts calls this.
import { ALLOW, DRAIN, FLOAT, LETTERS, LOUD, MAIL, MENU, NewSmall, PIECES, SPARK, STAB, STARS, TIP } from './data';
import { Foe, Tide } from './tide';
import { angDiff, clamp, dist } from '../types';
import { NEW_SMALL } from '../../../../shared/content/foes';

const HAND_Z = 18;
const INK = '#0b0f1a';
const RED = '#ff3d64';

export function isNewSmall(kind: string): kind is NewSmall {
  return kind in NEW_SMALL;
}

export class NewFoes {
  /** Seconds the player has stood still, and where. */
  private still = 0;
  private x = 0;
  private y = 0;
  /** How far the player got in this step. */
  private way = 0;
  /** While one makes the rest of its row. */
  private making = false;

  constructor(private readonly m: Tide) {}

  /** Before the foes move. */
  step(dt: number): void {
    const p = this.m.g.player;
    this.way = dist(p.x, p.y, this.x, this.y);
    this.still = this.way > 0.5 ? 0 : this.still + dt;
    this.x = p.x;
    this.y = p.y;
  }

  /** What those that stick to the player leave of their speed. */
  get drag(): number {
    let k = 1;
    for (const f of this.m.foes) if (f.kind === 'mailAsk' && f.state === 'open' && !f.dead) k *= MAIL.slow;
    return Math.max(MAIL.least, k);
  }

  /** What is left of the speed of all weapons. */
  get power(): number {
    const p = this.m.g.player;
    return this.m.foes.some((f) => f.kind === 'lowPower' && !f.dead && dist(f.x, f.y, p.x, p.y) < DRAIN.r) ? DRAIN.slow : 1;
  }

  born(f: Foe): void {
    const m = this.m;
    const p = m.g.player;
    const a = Math.atan2(p.y - f.y, p.x - f.x);
    if (f.kind === 'floatBall') {
      f.face = a + Math.PI;
      f.size = 1;
      f.n = Math.max(FLOAT.r, dist(f.x, f.y, p.x, p.y));
      f.dir = m.rng.next() < 0.5 ? 1 : -1;
    }
    if (f.kind === 'toolTip') {
      f.state = 'guard';
      f.t = TIP.bored * m.rng.range(0.5, 1.1);
    }
    if (f.kind === 'loudAd') f.fireT = m.rng.range(0.8, 2);
    if (this.making) return;
    this.making = true;
    if (f.kind === 'deadLink') {
      f.mate = m.addFoe('deadLink', f.x + 40, f.y, true);
      f.mate.mate = f;
      f.fireT = f.mate.fireT = SPARK.off;
      f.n = 1;
    }
    if (f.kind === 'fillText') {
      f.n = 0;
      let last = f;
      for (let i = 1; i < LETTERS.n; i++) {
        const o = m.addFoe('fillText', f.x - Math.cos(a) * i * 8, f.y - Math.sin(a) * i * 8, true);
        o.n = i;
        o.mate = last;
        last = o;
      }
    }
    this.making = false;
  }

  move(f: Foe, speed: number, to: { x: number; y: number }, dt: number): void {
    const m = this.m;
    const p = m.g.player;
    const a = Math.atan2(to.y - f.y, to.x - f.x);
    const d = dist(f.x, f.y, to.x, to.y);
    f.t -= dt;
    switch (f.kind as NewSmall) {
      case 'mailAsk':
        if (f.state === 'open') {
          // It hangs on until the player has walked it off.
          f.cd = 0.5;
          f.n! -= this.way;
          f.x = p.x + Math.cos(f.face!) * 17;
          f.y = p.y + Math.sin(f.face!) * 9 + 3;
          if (f.n! > 0) return;
          f.state = 'rest';
          f.t = MAIL.rest;
          f.vx = Math.cos(f.face!) * 420;
          f.vy = Math.sin(f.face!) * 420;
          return;
        }
        if (f.state === 'rest' && f.t <= 0) f.state = 'chase';
        m.stride(f, a, f.state === 'rest' ? 0 : speed, dt);
        if (f.state === 'rest' || dist(f.x, f.y, p.x, p.y) > MAIL.near) return;
        f.state = 'open';
        f.n = MAIL.way;
        f.face = m.rng.next() * 6.283;
        m.g.audio.play('door');
        return;
      case 'rateUs':
        return m.stride(f, a, d > 14 ? speed * (1 + STARS.haste * (STARS.n - this.stars(f))) : 0, dt);
      case 'deadLink':
        return this.link(f, a, d, speed, to, dt);
      case 'picBit':
        if (f.t <= 0) f.dead = true;
        return m.stride(f, f.face!, speed, dt);
      case 'floatBall': {
        // Round and round, closer each time. After a touch it starts over.
        f.n = Math.max(0, f.n! - FLOAT.closer * dt * (f.n! > FLOAT.r ? 5 : 1));
        if (f.cd > 0.7) f.n = FLOAT.back;
        f.face = f.face! + ((f.dir * speed) / Math.max(60, f.n)) * dt;
        const x = to.x + Math.cos(f.face) * f.n;
        const y = to.y + Math.sin(f.face) * f.n * 0.8;
        const far = dist(f.x, f.y, x, y) || 1;
        const step = Math.min(far, speed * 1.8 * dt);
        f.x += ((x - f.x) / far) * step;
        f.y += ((y - f.y) / far) * step;
        return;
      }
      case 'toolTip':
        return this.tip(f, dt);
      case 'dropMenu':
        return this.menu(f, speed, to, dt);
      case 'loudAd':
        return this.blow(f, a, d, speed, dt);
      case 'fakeMouse':
        return this.stab(f, a, d, speed, dt);
      case 'fillText':
        return this.letters(f, a, d, speed, dt);
      case 'lowPower':
        return m.stride(f, a, d > DRAIN.keep ? speed : 0, dt);
      default:
        return m.stride(f, a, d > 14 ? speed : 0, dt);
    }
  }

  private stars(f: Foe): number {
    return Math.max(1, Math.ceil((f.hp / f.maxHp) * STARS.n));
  }

  /** The two keep the player between them. While both are there the spark comes and goes. */
  private link(f: Foe, a: number, d: number, speed: number, to: { x: number; y: number }, dt: number): void {
    const m = this.m;
    const o = f.mate;
    if (!o || o.dead) return m.stride(f, a, d > 14 ? speed * 1.3 : 0, dt);
    const side = Math.atan2(f.y - o.y, f.x - o.x);
    const x = to.x + Math.cos(side) * SPARK.apart;
    const y = to.y + Math.sin(side) * SPARK.apart;
    const far = dist(f.x, f.y, x, y);
    m.stride(f, Math.atan2(y - f.y, x - f.x), far > 6 ? speed : 0, dt);
    f.fireT -= dt;
    if (f.fireT < -SPARK.on) f.fireT = SPARK.off;
    if (!f.n || !this.sparks(f)) return;
    // How far the player is from the line between them.
    const p = m.g.player;
    const [vx, vy] = [o.x - f.x, o.y - f.y];
    const k = clamp(((p.x - f.x) * vx + (p.y - f.y) * vy) / (vx * vx + vy * vy || 1), 0, 1);
    if (dist(p.x, p.y, f.x + vx * k, f.y + vy * k) < 11) m.hurt(SPARK.dmg);
  }

  private sparks(f: Foe): boolean {
    return f.fireT < 0 && dist(f.x, f.y, f.mate!.x, f.mate!.y) < SPARK.far;
  }

  private tip(f: Foe, dt: number): void {
    const m = this.m;
    const p = m.g.player;
    if (f.state === 'guard') {
      if (this.still < TIP.still && f.t > 0) return;
      // One at a time below the same feet.
      if (m.foes.some((o) => o !== f && o.kind === f.kind && !o.dead && o.state === 'aim' && dist(o.x, o.y, p.x, p.y) < 60)) return void (f.t = Math.max(f.t, 0.4));
      f.state = 'aim';
      const near = this.still >= TIP.still ? 0 : 1;
      const a = m.rng.next() * 6.283;
      f.x = p.x + Math.cos(a) * 80 * near;
      f.y = p.y + Math.sin(a) * 60 * near;
      f.t = TIP.warn;
    } else if (f.state === 'aim') {
      if (f.t > 0) return;
      f.state = 'open';
      f.t = TIP.open;
      m.g.burst(f.x, f.y - HAND_Z, 8, '#2b3042', 200, 5);
      m.g.audio.play('punch');
      if (dist(f.x, f.y * 1.2, p.x, p.y * 1.2) < TIP.r) m.hurt(TIP.dmg);
    } else if (f.t <= 0) {
      f.state = 'guard';
      f.t = TIP.bored * m.rng.range(0.6, 1.1);
      m.g.puff(f.x, f.y - HAND_Z, 'smoke', 18, '#2b3042', 0.35);
    }
  }

  /** Comes to stand over the player and drops open. */
  private menu(f: Foe, speed: number, to: { x: number; y: number }, dt: number): void {
    const m = this.m;
    const p = m.g.player;
    if (f.state === 'chase') {
      const y = Math.max(to.y - MENU.len * 0.55, m.area.y + m.top + 20);
      const far = dist(f.x, f.y, to.x, y);
      m.stride(f, Math.atan2(y - f.y, to.x - f.x), far > 8 ? speed : 0, dt);
      if (far > 26) return;
      f.state = 'aim';
      f.t = MENU.warn;
    } else if (f.state === 'aim') {
      if (f.t > 0) return;
      f.state = 'open';
      f.t = MENU.open;
      m.g.audio.play('door');
    } else if (f.state === 'open') {
      if (Math.abs(p.x - f.x) < MENU.half + 6 && p.y > f.y - 6 && p.y < f.y + this.hangs(f) + 5) m.hurt(MENU.dmg);
      if (f.t > 0) return;
      f.state = 'rest';
      f.t = MENU.rest;
    } else if (f.t <= 0) f.state = 'chase';
  }

  /** How far down the menu is out. */
  private hangs(f: Foe): number {
    return f.state === 'open' ? MENU.len * Math.min(1, (MENU.open - f.t) * 9, f.t * 7) : 0;
  }

  private blow(f: Foe, a: number, d: number, speed: number, dt: number): void {
    const m = this.m;
    const p = m.g.player;
    if (f.state === 'open') {
      f.face = f.face! + clamp(angDiff(a, f.face!), -0.7 * dt, 0.7 * dt);
      if (dist(f.x, f.y, p.x, p.y) < LOUD.range && Math.abs(angDiff(Math.atan2(p.y - f.y, p.x - f.x), f.face)) < LOUD.cone) {
        p.x += Math.cos(f.face) * LOUD.push * dt;
        p.y += Math.sin(f.face) * LOUD.push * dt;
        m.keepIn(p, p.r);
        if (!p.flies) m.g.world.resolve(p, p.r);
      }
      if (f.t > 0) return;
      f.state = 'chase';
      f.fireT = LOUD.every;
      return;
    }
    m.stride(f, d < LOUD.keep - 60 ? a + Math.PI : a, d < LOUD.keep && d >= LOUD.keep - 60 ? 0 : speed, dt);
    if ((f.fireT -= dt) > 0 || d > LOUD.range) return;
    f.state = 'open';
    f.t = LOUD.secs;
    f.face = a;
    m.g.audio.play('siren');
  }

  private stab(f: Foe, a: number, d: number, speed: number, dt: number): void {
    const m = this.m;
    if (f.state === 'chase') {
      m.stride(f, a, speed, dt);
      if (d > STAB.near) return;
      f.state = 'aim';
      f.t = STAB.aim;
      f.face = a;
    } else if (f.state === 'aim') {
      if (f.t > STAB.lock) f.face = a;
      if (f.t > 0) return;
      f.state = 'dash';
      f.t = STAB.len / STAB.speed;
      f.cd = 0;
      m.g.audio.play('rocket');
    } else if (f.state === 'dash') {
      m.stride(f, f.face!, STAB.speed, dt);
      if (f.t > 0) return;
      f.state = 'rest';
      f.t = STAB.rest;
      m.g.burst(f.x, f.y, 6, '#8f97ad', 160, 4);
    } else if (f.t <= 0) f.state = 'chase';
  }

  private letters(f: Foe, a: number, d: number, speed: number, dt: number): void {
    const m = this.m;
    const o = f.mate;
    if (o && !o.dead) {
      const far = dist(f.x, f.y, o.x, o.y);
      if (far > LETTERS.gap) m.stride(f, Math.atan2(o.y - f.y, o.x - f.x), Math.min(speed * 1.35, (far - LETTERS.gap) / Math.max(dt, 0.004)), dt);
      return;
    }
    if (o) {
      // The one ahead is gone: off in any direction, then on alone.
      f.mate = undefined;
      f.state = 'dash';
      f.t = LETTERS.scatter * m.rng.range(0.7, 1.2);
      f.face = m.rng.next() * 6.283;
    }
    if (f.state === 'dash') {
      m.stride(f, f.face!, speed * LETTERS.haste, dt);
      if (f.t <= 0) f.state = 'rest';
      return;
    }
    // The head winds its way.
    m.stride(f, a + (f.state === 'rest' ? 0 : Math.sin(m.t * 2.2 + f.id) * 0.5), d > 14 ? speed * (f.state === 'rest' ? LETTERS.haste : 1) : 0, dt);
  }

  /** How many times the damage it takes. */
  taken(f: Foe): number {
    return f.kind === 'fakeMouse' && f.state === 'rest' ? 1 + STAB.more : 1;
  }

  died(f: Foe): void {
    const m = this.m;
    if (f.kind === 'allowBox') {
      m.g.puff(f.x, f.y - 30, 'ring', 60, '#ffcf3a', 0.35);
      m.g.audio.play('ok');
      for (let i = 0; i < ALLOW.n; i++) m.summon('popup', f.x + Math.cos(i * 2.1) * 40, f.y + Math.sin(i * 2.1) * 28, false);
    }
    if (f.kind === 'noImage') {
      const from = m.rng.next() * 1.57;
      for (let i = 0; i < PIECES.n; i++) {
        const q = m.addFoe('picBit', f.x, f.y, true);
        q.face = from + (i / PIECES.n) * 6.283;
        q.t = PIECES.secs;
        q.cd = 0.25;
      }
    }
  }

  // ---- pictures -----------------------------------------------------------------------

  look(f: Foe): { step: number; act: number } {
    const step = f.state === 'aim' || f.state === 'open' || (f.state === 'rest' && f.kind !== 'fillText') ? 0 : 1 + (Math.floor(f.walk * 7) & 1);
    if (f.kind === 'rateUs') return { step, act: this.stars(f) };
    if (f.kind === 'fillText') return { step, act: f.n! };
    if (f.kind === 'deadLink') {
      const o = f.mate && !f.mate.dead ? f.mate : null;
      return { step, act: (o ? 1 : 0) + (o && o.x < f.x ? 2 : 0) };
    }
    return { step, act: 0 };
  }

  ground(c: CanvasRenderingContext2D): void {
    for (const f of this.m.foes) {
      if (f.dead) continue;
      if (f.kind === 'toolTip' && f.state === 'aim') {
        const k = 1 - f.t / TIP.warn;
        c.fillStyle = `rgba(255,61,100,${0.15 + 0.3 * k})`;
        c.strokeStyle = RED;
        c.lineWidth = 2;
        c.setLineDash([7, 5]);
        c.beginPath();
        c.ellipse(f.x, f.y, TIP.r, TIP.r * 0.8, 0, 0, 6.283);
        c.fill();
        c.stroke();
        c.setLineDash([]);
      }
      if (f.kind === 'dropMenu' && f.state === 'aim') this.lane(c, f.x, f.y, Math.PI / 2, MENU.len, MENU.half, 1 - f.t / MENU.warn);
      if (f.kind === 'fakeMouse' && f.state === 'aim') this.lane(c, f.x, f.y, f.face!, STAB.len, STAB.half, 1 - f.t / STAB.aim);
      if (f.kind === 'lowPower') {
        c.strokeStyle = 'rgba(124,98,216,.8)';
        c.fillStyle = 'rgba(124,98,216,.1)';
        c.lineWidth = 2;
        c.setLineDash([5, 8]);
        c.beginPath();
        c.arc(f.x, f.y, DRAIN.r, 0, 6.283);
        c.fill();
        c.stroke();
        c.setLineDash([]);
      }
      if (f.kind === 'loudAd' && f.state === 'open') {
        for (let i = 0; i < 4; i++) {
          const k = (this.m.t * 1.6 + i / 4) % 1;
          c.strokeStyle = `rgba(255,154,61,${0.9 * (1 - k)})`;
          c.lineWidth = 6;
          c.beginPath();
          c.arc(f.x, f.y - 10, 26 + k * (LOUD.range - 26), f.face! - LOUD.cone, f.face! + LOUD.cone);
          c.stroke();
        }
      }
    }
  }

  private lane(c: CanvasRenderingContext2D, x: number, y: number, a: number, len: number, half: number, k: number): void {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.fillStyle = `rgba(255,61,100,${0.12 + 0.16 * k})`;
    c.fillRect(0, -half, len, half * 2);
    c.fillStyle = `rgba(255,61,100,${0.2 + 0.2 * k})`;
    c.fillRect(0, -half, len * k, half * 2);
    c.strokeStyle = RED;
    c.lineWidth = 2;
    c.setLineDash([10, 8]);
    c.strokeRect(0, -half, len, half * 2);
    c.restore();
  }

  /** Over a foe's picture. */
  over(c: CanvasRenderingContext2D, f: Foe): void {
    if (f.kind === 'dropMenu') {
      const h = this.hangs(f);
      if (h < 2) return;
      c.fillStyle = INK;
      c.fillRect(f.x - 29, f.y - 6, 58, h + 8);
      for (let i = 0; i * 18 < h; i++) {
        const y = f.y - 4 + i * 18;
        c.fillStyle = i === 2 ? '#ffc4d0' : '#ffffff';
        c.fillRect(f.x - 27, y, 54, Math.min(16, f.y + h - y));
        c.fillStyle = i === 2 ? RED : '#aab3cf';
        if (y + 10 < f.y + h) c.fillRect(f.x - 21, y + 6, [30, 24, 34, 20][i % 4], 4);
      }
    }
    if (f.kind === 'deadLink' && f.n && f.mate && !f.mate.dead) {
      const on = this.sparks(f);
      if (!on && (f.fireT > 0.5 || Math.floor(f.fireT * 14) % 2)) return;
      const o = f.mate;
      for (const [w, color] of on ? ([[7, INK], [4, RED], [1.5, '#ffffff']] as const) : ([[2, 'rgba(255,61,100,.6)']] as const)) {
        c.strokeStyle = color;
        c.lineWidth = w;
        c.beginPath();
        c.moveTo(f.x, f.y - HAND_Z - 12);
        for (let i = 1; i < 8; i++) {
          const j = Math.sin(i * 7.3 + Math.floor(this.m.t * 22) * 2.1) * (on ? 9 : 3);
          c.lineTo(f.x + ((o.x - f.x) * i) / 8 - ((o.y - f.y) / 90) * j * 0.6, f.y - HAND_Z - 12 + ((o.y - f.y) * i) / 8 + j);
        }
        c.lineTo(o.x, o.y - HAND_Z - 12);
        c.stroke();
      }
    }
  }
}
