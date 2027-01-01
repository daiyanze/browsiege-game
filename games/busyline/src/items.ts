// What each of the five jobs of "占线" has for itself, on one key, and where one gets new things: the
// assault's boost, the medic's shock that gets somebody up again, the supporter's box, the
// engineer's covers and the sniper's glass. It is a part of the rules and works on the same plain
// state as `Sim`.
import { BODY, CAR, CARRY, COST, DT, GUNS, HAUL, ITEM, ITEMS, JOB, PACK, RULES, TOW, spareOf } from './data';
import type { Box, Cover, Input, Pack, Person, Sim } from './sim';
import { HOME, Rect, W, inside } from './world';
import { hyp, hyp3 } from '../../../shared/content/hyp';

export class Items {
  constructor(private sim: Sim) {}

  // ---- the key ------------------------------------------------------------------------------------

  /** Somebody on foot, with or without a finger on the key. */
  use(p: Person, i: Input): void {
    const what = ITEMS[p.kit.job], press = !!i.item && !p.busy;
    p.busy = !!i.item;
    p.glass = what === 'glass' && !!i.item && !p.run && p.ground;
    if (what === 'cover') { this.raise(p, i); return; }
    if (what === 'shock') { this.shock(p, i, press); return; }
    if (!press || what === 'glass') return;
    const no = (): void => { this.sim.events.push({ t: 'cannot', id: p.id }); };
    if (p.item <= 0 || p.cool > 0) { no(); return; }
    if (what === 'boost') {
      if (p.rush > 0) { no(); return; }
      p.rush = ITEM.boost.secs;
      this.sim.events.push({ t: 'boost', id: p.id });
    } else if (!this.drop(p)) { no(); return; }
    p.item--;
    p.safe = 0;
  }

  /** A medic kneels beside whoever is down for a while, and can neither walk nor shoot. Letting go of the key breaks it off. */
  private shock(p: Person, i: Input, press: boolean): void {
    const o = i.item && p.ground && p.item > 0 && p.cool <= 0 ? this.fallen(p) : null;
    if (!o) { if (press) this.sim.events.push({ t: 'cannot', id: p.id }); p.build = 0; return; }
    if (!p.build) this.sim.events.push({ t: 'charge', id: p.id });
    p.safe = 0;
    p.build += DT;
    // Nobody is lost while somebody is at it.
    o.down += DT;
    if (p.build < ITEM.shock.secs) return;
    p.build = 0;
    p.item--;
    p.cool = ITEM.shock.cool;
    this.getUp(o, p);
  }
  /** The medic who is just getting somebody up. */
  helper(o: Person): Person | null { return this.sim.s.people.find((p) => p.team === o.team && p.hp > 0 && p.build > 0 && p.kit.job === 'medic' && this.fallen(p) === o) ?? null; }

  /** The team-mate next to somebody who can still be helped up. */
  fallen(p: Person, r = ITEM.shock.r): Person | null {
    let best: Person | null = null, least = r;
    for (const o of this.sim.s.people) {
      if (o.team !== p.team || o.hp > 0 || o.down <= 0 || Math.abs(o.y - p.y) > 1.6) continue;
      const d = hyp(o.x - p.x, o.z - p.z);
      if (d <= least) { least = d; best = o; }
    }
    return best;
  }
  /** The medic of the own team who is nearest to somebody that is down and has something to help with. */
  medic(p: Person, able = true): { p: Person; d: number } | null {
    let best: Person | null = null, least = Infinity;
    for (const o of this.sim.s.people) {
      if (o.team !== p.team || o.hp <= 0 || o.kit.job !== 'medic' || (able && !o.item)) continue;
      const d = hyp(o.x - p.x, o.z - p.z);
      if (d < least) { least = d; best = o; }
    }
    return best && { p: best, d: least };
  }
  private getUp(o: Person, by: Person): void {
    const g = this.sim.ground;
    Object.assign(o, { hp: ITEM.shock.hp, down: 0, back: 0, y: Math.max(g.ground(o.x, o.z), g.floor(o.x, o.z, BODY.r, o.y)), vx: 0, vy: 0, vz: 0, ground: true, safe: 1, calm: 0, cd: 0.4, reload: 0, load: 0, burst: 0, heat: 0, kick: 0, white: 0, slow: 0, work: 0, build: 0, rush: 0, glass: false, zoom: false, run: false, chute: false, held: true, right: true, busy: true } satisfies Partial<Person>);
    // What lay there was still their own.
    const { s } = this.sim, own = s.packs.filter((q) => q.by === o.id).at(-1);
    if (own) s.packs.splice(s.packs.indexOf(own), 1);
    this.sim.events.push({ t: 'up', id: o.id, by: by.id });
    this.sim.give(by.id, 'up', 1, o.id);
  }

  // ---- those who are down, and what they leave ------------------------------------------------------

  /** The team-mate whom somebody could get hold of. Other work with the same key comes first. */
  towable(p: Person): Person | null {
    if (p.car >= 0 || !p.ground || p.build > 0 || this.sim.pinNear(p) || this.sim.cars.chore(p) || (p.kit.job === 'engineer' && (this.sim.cars.broken(p, JOB.engineer.r) || this.torn(p)))) return null;
    const o = this.fallen(p, TOW.r);
    return o && o.towed < 0 ? o : null;
  }
  /** Drags along who is held, for as long as the key is down. */
  drag(p: Person, i: Input): void {
    const { s, ground: g } = this.sim;
    if (p.tow < 0) {
      const o = i.use && p.work <= 0 ? this.towable(p) : null;
      if (!o) return;
      p.tow = o.id;
      o.towed = p.id;
      this.sim.events.push({ t: 'tow', id: p.id, who: o.id });
    }
    const o = s.people[p.tow];
    let dx = o.x - p.x, dz = o.z - p.z, d = hyp(dx, dz);
    if (i.use && p.car < 0 && p.ground && o.hp <= 0 && o.down > 0 && o.towed === p.id && d > TOW.gap) {
      o.x = p.x + (dx / d) * TOW.gap;
      o.z = p.z + (dz / d) * TOW.gap;
      g.push(o, BODY.r * 0.8, o.y, 0.5);
      o.y = g.floor(o.x, o.z, BODY.r * 0.8, Math.max(o.y, Math.min(p.y, o.y + 0.3)));
      dx = o.x - p.x; dz = o.z - p.z; d = hyp(dx, dz);
    }
    if (!i.use || p.car >= 0 || !p.ground || o.hp > 0 || o.down <= 0 || o.towed !== p.id || d > TOW.lose || Math.abs(o.y - p.y) > 1.3) this.free(p);
  }
  private free(p: Person): void { const o = this.sim.s.people[p.tow]; if (o?.towed === p.id) o.towed = -1; p.tow = -1; }
  /** Somebody went down: lets go of whom they dragged, and leaves a pack with all that they had. */
  leave(o: Person): void {
    const { s } = this.sim;
    if (o.tow >= 0) this.free(o);
    const ammo = Object.fromEntries(Object.entries(o.ammo).map(([k, a]) => [k, { ...a }])) as Person['ammo'];
    // Beside them, not under them.
    const at = { x: o.x + Math.cos(o.yaw) * 0.6, z: o.z + Math.sin(o.yaw) * 0.6 };
    this.sim.ground.push(at, 0.3, o.y, 0.5);
    s.packs.push({ id: s.nextId++, by: o.id, x: at.x, y: o.y, z: at.z, t: PACK.secs, kit: { ...o.kit }, ammo, bag: o.bag, item: o.item, armor: o.armor });
  }
  /** The nearest pack that somebody can reach. Anybody's will do. */
  packNear(p: Person): Pack | null {
    let best: Pack | null = null, least: number = PACK.r;
    if (p.car < 0) for (const q of this.sim.s.packs) { const d = hyp(q.x - p.x, q.z - p.z); if (d < least && Math.abs(q.y - p.y) < 1.2) { least = d; best = q; } }
    return best;
  }
  /** Takes a pack in place of all that one had. With its things one is what they were, until one comes back. */
  pick(p: Person): void {
    const { s } = this.sim, q = this.packNear(p);
    if (!q || p.tow >= 0) return;
    s.packs.splice(s.packs.indexOf(q), 1);
    // There is always something in the gun, or nobody would want it.
    const main = q.ammo[q.kit.main]!;
    main.mag = GUNS[q.kit.main].mag;
    Object.assign(p, { kit: q.kit, gear: q.kit.gear, ammo: q.ammo, bag: q.bag, item: q.item, armor: Math.max(p.armor, q.armor), hand: q.kit.main, cd: Math.max(p.cd, 0.5), reload: 0, load: 0, burst: 0, heat: 0, work: 0, build: 0, zoom: false, glass: false, eyed: -1, eyeT: 0, held: true, right: true, busy: true } satisfies Partial<Person>);
    this.sim.events.push({ t: 'pick', id: p.id });
  }

  private drop(p: Person): boolean {
    const { s, ground: g } = this.sim, dx = Math.sin(p.yaw), dz = -Math.cos(p.yaw);
    if (!p.ground) return false;
    const d = Math.max(0.2, Math.min(0.9, g.cast(p.x, p.y + 0.5, p.z, dx, 0, dz, 1.2) - 0.35)), x = p.x + dx * d, z = p.z + dz * d;
    // Of one person there is only one. The new one takes the place of the old.
    s.boxes = s.boxes.filter((b) => b.by !== p.id);
    s.boxes.push({ id: s.nextId++, by: p.id, team: p.team, x, y: g.floor(x, z, 0.2, p.y + 0.3), z, left: ITEM.box.holds });
    this.sim.events.push({ t: 'box', id: p.id });
    return true;
  }

  // ---- covers ---------------------------------------------------------------------------------------

  /** Where a cover would stand that somebody builds, across the way they look, or null if there is no room. */
  place(p: Person): Rect | null {
    const { ground: g, s } = this.sim, dx = Math.sin(p.yaw), dz = -Math.cos(p.yaw), across = Math.abs(dz) > Math.abs(dx), n = ITEM.cover.wide, half = (n - 1) / 2;
    const cx = Math.floor(p.x + (across ? 0 : Math.sign(dx) * 1.3)), cz = Math.floor(p.z + (across ? Math.sign(dz) * 1.3 : 0)), r: Rect = across ? { x: cx - half, z: cz, w: n, d: 1 } : { x: cx, z: cz - half, w: 1, d: n };
    if (Math.abs(p.y - g.ground(p.x, p.z)) > 0.3 || !g.roomFor(r)) return null;
    const on = (x: number, z: number, m: number): boolean => x > r.x - m && z > r.z - m && x < r.x + r.w + m && z < r.z + r.d + m;
    if (s.people.some((o) => o.hp > 0 && o.car < 0 && on(o.x, o.z, o === p ? 0 : 0.2)) || s.cars.some((c) => c.hp > 0 && on(c.x, c.z, CAR[c.kind].long / 2))) return null;
    return r;
  }
  private raise(p: Person, i: Input): void {
    const { s, ground: g } = this.sim, r = i.item && p.ground && p.item > 0 && (p.build > 0 || !p.run) ? this.place(p) : null;
    if (!r) { if (i.item && !p.build && s.tick % 30 === 0) this.sim.events.push({ t: 'cannot', id: p.id }); p.build = 0; return; }
    p.build += DT;
    if (s.tick % 24 === 0) this.sim.events.push({ t: 'mend', id: p.id });
    if (p.build < ITEM.cover.secs) return;
    p.build = 0;
    p.item--;
    const own = s.covers.filter((c) => c.by === p.id);
    if (own.length >= ITEM.cover.most) g.tear(own[0].piece);
    s.covers.push({ by: p.id, piece: g.build(r) });
    this.sim.events.push({ t: 'built', id: p.id });
  }
  /** The damaged cover next to an engineer. */
  torn(p: Person): Cover | null {
    const g = this.sim.ground;
    return this.sim.s.covers.find((c) => { const q = g.pieces[c.piece]; return this.sim.s.people[c.by].team === p.team && g.left(c.piece) < 1 && hyp(Math.max(0, Math.abs(q.x + q.w / 2 - p.x) - q.w / 2), Math.max(0, Math.abs(q.z + q.d / 2 - p.z) - q.d / 2)) < JOB.engineer.r && Math.abs(p.y - g.base[q.z * W + q.x]) < 1.6; }) ?? null;
  }

  // ---- getting new things ------------------------------------------------------------------------------

  /** What somebody lacks most, what it takes, and how to give it. */
  private lacks(p: Person, purse: number, box: boolean): { cost: number; give: () => void } | null {
    const main = p.ammo[p.kit.main]!, small = p.ammo[p.kit.pistol]!, tube = p.ammo.rocket, what = ITEMS[p.kit.job], one = COST.magazine, most = spareOf(p.kit.main);
    if (main.spare < most && purse >= one) return { cost: one, give: () => { main.spare = Math.min(most, main.spare + GUNS[p.kit.main].mag); } };
    if (small.mag < GUNS[p.kit.pistol].mag * 0.6 && p.hand !== p.kit.pistol && purse >= one) return { cost: one, give: () => { small.mag = GUNS[p.kit.pistol].mag; } };
    if (tube && tube.spare < spareOf('rocket') && purse >= COST.rocket) return { cost: COST.rocket, give: () => { tube.spare++; } };
    // Nobody fills a box from a box.
    if (p.item < ITEM[what].n && purse >= COST[what] && !(box && what === 'box')) return { cost: COST[what], give: () => { p.item++; } };
    if (p.bag < CARRY && purse >= COST.toss) return { cost: COST.toss, give: () => { p.bag++; } };
    return null;
  }
  /** The box that somebody can take something from. */
  boxNear(p: Person): Box | null { return this.sim.s.boxes.find((b) => b.team === p.team && hyp(b.x - p.x, b.z - p.z) < ITEM.box.r && Math.abs(b.y - p.y) < 2.5) ?? null; }
  /** Hands out one thing after the other to whoever is where there are any. */
  supply(p: Person): void {
    const { s } = this.sim;
    if (p.cool > 0) p.cool = Math.max(0, p.cool - DT);
    if (p.rush > 0) p.rush = Math.max(0, p.rush - DT);
    p.stock += DT;
    if (p.stock < RULES.supply) return;
    const give = (from: { left: number; by?: number } | null, box = !!from): boolean => {
      const need = this.lacks(p, from ? from.left : Infinity, box);
      if (!need) return false;
      need.give();
      if (from) from.left -= need.cost;
      p.stock = 0;
      this.sim.events.push({ t: 'got', id: p.id });
      if (from && from.by !== undefined && from.by !== p.id) this.sim.give(from.by, 'supply', 1, p.id);
      return true;
    };
    if (inside(HOME[p.team], p.x, p.z)) { give(null); return; }
    if ((s.tick + p.id) % 6) return;
    const b = this.boxNear(p);
    if (b && give(b)) return;
    const c = this.sim.cars.station(p.team), store = c && c.load > 0 && Math.abs(c.y - p.y) < 3 && this.sim.cars.gap(c, p.x, p.z) < HAUL.r ? { left: c.load } : null;
    if (c && store && give(store, false)) c.load = store.left;
  }

  // ---- once for each step ---------------------------------------------------------------------------------

  step(): void {
    const { s, ground: g } = this.sim;
    for (const q of s.packs) q.t -= DT;
    if (s.packs.length && s.packs[0].t <= 0) s.packs = s.packs.filter((q) => q.t > 0);
    if (s.tick % 20 === 0) {
      for (const q of s.packs) q.y = Math.max(g.ground(q.x, q.z), g.floor(q.x, q.z, 0.2, q.y + 0.1));
      s.boxes = s.boxes.filter((b) => b.left > 0);
      // Boxes in a house that fell lie on the ground.
      for (const b of s.boxes) b.y = Math.max(g.ground(b.x, b.z), g.floor(b.x, b.z, 0.2, b.y + 0.1));
      s.covers = s.covers.filter((c) => !g.pieces[c.piece].gone);
    }
    for (const p of s.people) { if (p.marked > 0) p.marked = p.hp > 0 ? Math.max(0, p.marked - DT) : 0; if (p.hp > 0 && (s.tick + p.id) % 3 === 0) this.look(p); }
    for (const c of s.cars) if (c.marked > 0) c.marked = c.hp > 0 ? Math.max(0, c.marked - DT) : 0;
  }
  /** Whoever a sniper looks at for a moment becomes known to the whole team. */
  private look(p: Person): void {
    const { sim } = this, { s, ground: g } = sim, scope = !p.glass && p.zoom && !!GUNS[p.hand].blind;
    if (p.kit.job !== 'sniper' || p.car >= 0 || (!p.glass && !scope)) { p.eyed = -1; p.eyeT = 0; return; }
    const y = sim.eye(p), dx = Math.sin(p.yaw) * Math.cos(p.pitch), dy = Math.sin(p.pitch), dz = -Math.cos(p.yaw) * Math.cos(p.pitch), { far } = ITEM.glass;
    let best = -1, least = Infinity;
    const at = (id: number, x: number, h: number, z: number, wide: number): void => {
      const ox = x - p.x, oy = h - y, oz = z - p.z, along = ox * dx + oy * dy + oz * dz;
      if (along < 1 || along > far) return;
      const off = hyp3(ox - dx * along, oy - dy * along, oz - dz * along) - wide - along * 0.012;
      if (off < 0 && off < least && !sim.smoked(p.x, p.z, x, z, y, h) && g.clear(p.x, y, p.z, x, h + 0.3, z)) { least = off; best = id; }
    };
    for (const o of s.people) if (o.team !== p.team && o.hp > 0 && sim.cars.bare(o)) at(o.id, o.x, o.y + 0.65, o.z, 0.5);
    for (const c of s.cars) if (c.team !== p.team && c.hp > 0) at(-2 - c.id, c.x, c.y + CAR[c.kind].tall / 2, c.z, CAR[c.kind].wide / 2 + 0.4);
    if (best !== p.eyed) { p.eyed = best; p.eyeT = 0; }
    if (best === -1) return;
    if ((p.eyeT += DT * 3) < (p.glass ? ITEM.glass.secs : ITEM.glass.scope)) return;
    const what = best >= 0 ? s.people[best] : s.cars[-2 - best], fresh = what.marked <= 0;
    what.marked = ITEM.glass.shows;
    if (best >= 0) s.people[best].spotter = p.id;
    p.eyeT = 0;
    if (fresh) sim.events.push({ t: 'marked', id: best >= 0 ? best : -2 - best, by: p.id, car: best < 0 });
  }
}
