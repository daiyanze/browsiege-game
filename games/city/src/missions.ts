// Missions are generated from the page: its blocks become pickup points, targets,
// checkpoints and vaults. The URL seeds the generator, so a page always offers the same
// chapter and players can compare notes.
import { Block, MTarget, Npc, dist, footDist } from './types';
import { Rng } from '../../../shared/engine';
import { World, blockLabel } from './world';
import { T, lang, pad, say } from '../i18n/game';
import { Vars } from '../i18n/lang';

export type Obj =
  | { t: 'goto'; text: () => string; at: MTarget; speed: number }
  | { t: 'destroy'; text: () => string; blocks: Block[] }
  | { t: 'hold'; text: () => string; at: MTarget; secs: number; prog: number; heat: number }
  | { t: 'kill'; text: () => string; at: MTarget; name: () => string; npc: Npc | null }
  | { t: 'checkpoints'; text: () => string; pts: MTarget[]; i: number };

export type MissionType = 'delivery' | 'demolition' | 'race' | 'heist' | 'hit';

export interface Mission {
  id: string;
  type: MissionType;
  textKey: string;
  title: string;
  brief: string;
  success: string;
  reward: number;
  objs: Obj[];
  idx: number;
  state: 'waiting' | 'offered' | 'active' | 'done';
  timeLeft: number;
  vars: Vars;
  /** Writes the texts and `vars` in the current language. */
  write(): void;
}

export interface Narrative {
  city_intro?: string;
  missions?: { id: string; title: string; brief: string; success: string }[];
}

export interface Host {
  world: World;
  pos(): { x: number; y: number; inCar: boolean };
  holding(): boolean;
  spawnTarget(x: number, y: number, name: string): Npc;
  reward(n: number): void;
  raiseHeat(level: number): void;
  toast(text: string, tone?: 'good' | 'bad' | 'info' | 'gold'): void;
  banner(big: string, sub: string, bad?: boolean): void;
  sfx(name: 'ok' | 'fail' | 'coin'): void;
  chapterDone(bonus: number): void;
}

function center(b: Block): MTarget {
  return { x: b.x + b.w / 2, y: b.y + b.h / 2, r: Math.max(b.w, b.h) / 2 + 30, block: b };
}

export class Missions {
  list: Mission[] = [];
  cur = 0;
  finished = false;
  nextPortal: Block | null = null;
  intro: string | null = null;
  private delay = 3;
  private chapter = 1;

  constructor(private host: Host) {}

  generate(seed: number, chapter: number, city: () => string, already: boolean): void {
    const world = this.host.world;
    const rng = new Rng(seed);
    this.chapter = chapter;
    const live = world.blocks.filter((b) => b.alive && !b.gone).sort((a, b) => a.y - b.y || a.x - b.x);
    const buildings = live.filter((b) => b.kind === 'building');
    const landmarks = live.filter((b) => b.kind === 'landmark');
    const ads = live.filter((b) => b.kind === 'ad');
    const vaults = live.filter((b) => b.kind === 'vault');
    const portals = live.filter((b) => b.kind === 'portal');
    const places = buildings.concat(landmarks);
    const start = this.host.pos();
    const made: Mission[] = [];
    const mk = (type: MissionType, textKey: string, reward: number, objs: Obj[], vars: () => Vars): Mission => {
      // The position is remembered, so another language tells the same variant.
      const variant = rng.int(T.missions[textKey].length);
      const m: Mission = {
        id: type, type, textKey, reward: Math.round(reward), objs, idx: 0, state: 'waiting', timeLeft: -1, vars: {}, title: '', brief: '', success: '',
        write() {
          const blurb = T.missions[textKey][variant];
          m.vars = { ...vars(), city: city() };
          m.title = blurb.title;
          m.brief = say(blurb.brief, m.vars);
          m.success = say(blurb.success, m.vars);
        },
      };
      m.write();
      return m;
    };

    // Delivery: pick up at one place, deliver to a far one against the clock.
    if (places.length >= 2) {
      const a = rng.pick(places);
      const far = places.concat(portals.slice(0, 200)).filter((b) => b !== a && dist(a.x, a.y, b.x, b.y) > 450);
      if (far.length) {
        const b = rng.pick(far);
        const d = dist(a.x, a.y, b.x, b.y);
        const va = () => blockLabel(a) || T.pickupPoint;
        const vb = () => blockLabel(b) || T.dropPoint;
        made.push(mk('delivery', 'delivery', 90 + d / 12, [
          { t: 'goto', text: () => say(T.objPickup, { name: va() }), at: center(a), speed: 0 },
          { t: 'goto', text: () => say(T.objDeliver, { name: vb() }), at: center(b), speed: 190 },
        ], () => ({ a: va(), b: vb() })));
      }
    }

    // Demolition: ad-gang turf if the page has ads, otherwise a few marked buildings.
    if (ads.length >= 1) {
      const targets = rng.shuffle(ads.slice()).slice(0, 4);
      made.push(mk('demolition', 'demolition_ad', 80 * targets.length + 60, [
        { t: 'destroy', text: () => T.objAds, blocks: targets },
      ], () => ({ n: targets.length })));
    } else if (buildings.length >= 3) {
      const soft = buildings.filter((b) => b.maxHp <= 260);
      const targets = rng.shuffle((soft.length >= 3 ? soft : buildings).slice()).slice(0, 3);
      made.push(mk('demolition', 'demolition', 70 * targets.length, [
        { t: 'destroy', text: () => T.objTargets, blocks: targets },
      ], () => ({ n: targets.length })));
    }

    // Race: checkpoints at the headings, top to bottom. Falls back to a zigzag.
    {
      const pts: MTarget[] = [];
      if (landmarks.length >= 3) {
        const n = Math.min(6, landmarks.length);
        for (let i = 0; i < n; i++) {
          const h = landmarks[Math.floor((i * (landmarks.length - 1)) / (n - 1))];
          const p = world.findFree(h.x + h.w / 2, h.y + h.h + 34, 14, 300);
          if (p) pts.push({ x: p.x, y: p.y, r: 34 });
        }
      }
      if (pts.length < 3) {
        pts.length = 0;
        const n = world.pageH > window.innerHeight * 2 ? 5 : 4;
        for (let i = 0; i < n; i++) {
          const p = world.findFree(world.pageW * (i % 2 ? 0.72 : 0.28), world.pageH * (0.12 + (0.76 * i) / (n - 1)), 14, 400);
          if (p) pts.push({ x: p.x, y: p.y, r: 34 });
        }
      }
      if (pts.length >= 3) {
        made.push(mk('race', 'race', 110 + (pts[pts.length - 1].y - pts[0].y) / 20, [
          { t: 'checkpoints', text: () => T.objRace, pts, i: 0 },
        ], () => ({ n: pts.length })));
      }
    }

    // Heist: crack a form field, then get away.
    if (vaults.length >= 1) {
      const v = rng.pick(vaults);
      const corners = [
        [world.pageW * 0.15, world.pageH * 0.1], [world.pageW * 0.85, world.pageH * 0.1],
        [world.pageW * 0.15, world.pageH * 0.9], [world.pageW * 0.85, world.pageH * 0.9], [world.pageW * 0.5, world.pageH * 0.5],
      ].sort((p, q) => dist(q[0], q[1], v.x, v.y) - dist(p[0], p[1], v.x, v.y));
      const safe = world.findFree(corners[0][0], corners[0][1], 16, 500);
      if (safe && dist(safe.x, safe.y, v.x, v.y) > 300) {
        const va = () => blockLabel(v) || T.field;
        made.push(mk('heist', 'heist', 240 + rng.int(120), [
          { t: 'goto', text: () => say(T.objSneak, { name: va() }), at: center(v), speed: 0 },
          { t: 'hold', text: () => T.objCrack, at: center(v), secs: 5, prog: 0, heat: 3 },
          { t: 'goto', text: () => T.objEscape, at: { x: safe.x, y: safe.y, r: 40 }, speed: 0 },
        ], () => ({ a: va() })));
      }
    }

    // Hit: a fictional spam bot hides near a far-away place.
    if (places.length >= 1 || world.pageH > window.innerHeight * 1.5) {
      const far = places.filter((b) => dist(b.x, b.y, start.x, start.y) > 500);
      const near = far.length ? rng.pick(far) : null;
      const p = near
        ? world.findFree(near.x + near.w / 2, near.y + near.h + 30, 14, 400)
        : world.findFree(world.pageW * rng.range(0.2, 0.8), world.pageH * rng.range(0.55, 0.9), 14, 400);
      if (p) {
        const bot = rng.int(T.bots.length);
        const no = 10 + rng.int(89);
        const name = () => T.bots[bot] + '_' + no;
        made.push(mk('hit', 'hit', 170 + rng.int(60), [
          { t: 'kill', text: () => say(T.objBot, { name: name() }), at: { x: p.x, y: p.y, r: 60 }, name, npc: null },
        ], () => ({ a: name() })));
      }
    }

    rng.shuffle(made);
    this.list = made.slice(0, 3);
    this.cur = 0;
    this.finished = already || this.list.length === 0;
    this.delay = 3.5;

    const here = location.href.split('#')[0];
    const exits = portals.filter((b) => b.href && b.href.split('#')[0] !== here && b.w > 20);
    this.nextPortal = exits.length ? rng.pick(exits) : null;
  }

  /** The language changed. AI text goes back to the templates until it arrives in the new language. */
  relabel(): void {
    for (const m of this.list) {
      m.write();
      for (const o of m.objs) if (o.t === 'kill' && o.npc) o.npc.name = o.name();
    }
  }

  /** Replaces template text with AI-written text for missions that have not started yet. */
  applyNarrative(n: Narrative): void {
    // Letters carry less than Chinese characters, so the same text needs more of them.
    const k = lang === 'zh' ? 1 : 2;
    if (typeof n.city_intro === 'string') this.intro = n.city_intro.slice(0, 120 * k);
    for (const m of n.missions || []) {
      const mine = this.list.find((x) => x.id === m.id);
      if (!mine || mine.state === 'active' || mine.state === 'done') continue;
      if (typeof m.title === 'string' && m.title) mine.title = m.title.slice(0, 24 * k);
      if (typeof m.brief === 'string' && m.brief) mine.brief = m.brief.slice(0, 160 * k);
      if (typeof m.success === 'string' && m.success) mine.success = m.success.slice(0, 80 * k);
    }
  }

  current(): Mission | null {
    return this.finished ? null : this.list[this.cur] || null;
  }

  active(): Mission | null {
    const m = this.current();
    return m && m.state === 'active' ? m : null;
  }

  offered(): Mission | null {
    const m = this.current();
    return m && m.state === 'offered' ? m : null;
  }

  accept(): void {
    const m = this.offered();
    if (!m) return;
    m.state = 'active';
    m.idx = 0;
    m.timeLeft = -1;
    for (const o of m.objs) {
      if (o.t === 'hold') o.prog = 0;
      if (o.t === 'checkpoints') o.i = 0;
      if (o.t === 'destroy') for (const b of o.blocks) b.target = b.alive;
    }
    this.begin(m);
  }

  private begin(m: Mission): void {
    const o = m.objs[m.idx];
    const p = this.host.pos();
    if (o.t === 'goto' && o.speed > 0) m.timeLeft = dist(p.x, p.y, o.at.x, o.at.y) / o.speed + 9;
    else if (o.t === 'goto') m.timeLeft = -1;
    if (o.t === 'checkpoints') {
      let len = 0;
      let x = p.x;
      let y = p.y;
      for (const c of o.pts) {
        len += dist(x, y, c.x, c.y);
        x = c.x;
        y = c.y;
      }
      m.timeLeft = len / 150 + 12;
    }
    if (o.t === 'kill' && (!o.npc || o.npc.dead)) o.npc = this.host.spawnTarget(o.at.x, o.at.y, o.name());
  }

  fail(reason: string): void {
    const m = this.active();
    if (!m) return;
    m.state = 'waiting';
    m.timeLeft = -1;
    for (const o of m.objs) if (o.t === 'destroy') for (const b of o.blocks) b.target = false;
    this.delay = 4;
    this.host.banner(T.missionFailed, reason, true);
    this.host.sfx('fail');
  }

  objective(): string {
    const m = this.active();
    if (!m) return '';
    const o = m.objs[m.idx];
    if (o.t === 'destroy') return say(T.left, { text: o.text(), n: o.blocks.filter((b) => b.alive && !b.gone).length });
    if (o.t === 'checkpoints') return say(T.progress, { text: o.text(), i: o.i, n: o.pts.length });
    return o.text();
  }

  target(): MTarget | null {
    const m = this.active();
    if (!m) return null;
    const o = m.objs[m.idx];
    switch (o.t) {
      case 'goto':
      case 'hold':
        return o.at;
      case 'kill':
        return o.npc && !o.npc.dead ? { x: o.npc.x, y: o.npc.y, r: 30 } : o.at;
      case 'destroy': {
        const p = this.host.pos();
        let best: Block | null = null;
        let bd = Infinity;
        for (const b of o.blocks) {
          if (!b.alive || b.gone) continue;
          const d = footDist(p.x, p.y, b);
          if (d < bd) {
            bd = d;
            best = b;
          }
        }
        return best ? center(best) : null;
      }
      default:
        return null;
    }
  }

  /** Kind of the current objective, for the test driver. */
  objType(): string {
    const m = this.active();
    return m ? m.objs[m.idx].t : '';
  }

  checkpoints(): { pts: MTarget[]; i: number } | null {
    const m = this.active();
    if (!m) return null;
    const o = m.objs[m.idx];
    return o.t === 'checkpoints' ? o : null;
  }

  holdProg(): number {
    const m = this.active();
    if (!m) return 0;
    const o = m.objs[m.idx];
    return o.t === 'hold' ? o.prog / o.secs : 0;
  }

  /** True while the player stands where a hold objective wants the E key. */
  wantsHold(): boolean {
    const m = this.active();
    if (!m) return false;
    const o = m.objs[m.idx];
    return o.t === 'hold' && this.reached(o.at);
  }

  private reached(at: MTarget): boolean {
    const p = this.host.pos();
    const pad = p.inCar ? 52 : 34;
    if (at.block) return footDist(p.x, p.y, at.block) < pad;
    return dist(p.x, p.y, at.x, at.y) < at.r + (p.inCar ? 14 : 0);
  }

  update(dt: number): void {
    const m = this.current();
    if (!m) return;
    if (m.state === 'waiting') {
      this.delay -= dt;
      if (this.delay <= 0) {
        m.state = 'offered';
        this.host.toast(pad ? say(T.pad.newMission) : T.newMission, 'info');
      }
      return;
    }
    if (m.state !== 'active') return;
    if (m.timeLeft >= 0) {
      m.timeLeft -= dt;
      if (m.timeLeft <= 0) {
        this.fail(T.timeUp);
        return;
      }
    }
    const o = m.objs[m.idx];
    let done = false;
    switch (o.t) {
      case 'goto':
        done = this.reached(o.at);
        break;
      case 'destroy':
        done = o.blocks.every((b) => !b.alive || b.gone);
        break;
      case 'hold':
        if (this.reached(o.at) && this.host.holding() && !this.host.pos().inCar) o.prog += dt;
        else o.prog = Math.max(0, o.prog - dt * 2);
        if (o.prog >= o.secs) {
          done = true;
          this.host.raiseHeat(o.heat);
        }
        break;
      case 'kill':
        done = !!o.npc && o.npc.dead;
        break;
      case 'checkpoints': {
        const p = this.host.pos();
        const c = o.pts[o.i];
        if (c && dist(p.x, p.y, c.x, c.y) < c.r + (p.inCar ? 16 : 4)) {
          o.i++;
          this.host.sfx('coin');
        }
        done = o.i >= o.pts.length;
        break;
      }
    }
    if (!done) return;
    if (m.idx < m.objs.length - 1) {
      m.idx++;
      this.host.sfx('coin');
      this.begin(m);
      return;
    }
    m.state = 'done';
    m.timeLeft = -1;
    this.host.reward(m.reward);
    this.host.banner(T.missionDone, say(T.missionPaid, { text: m.success, n: m.reward }));
    this.host.sfx('ok');
    this.cur++;
    this.delay = 5;
    if (this.cur >= this.list.length) {
      this.finished = true;
      this.host.chapterDone(150 + 50 * this.chapter);
    }
  }
}
