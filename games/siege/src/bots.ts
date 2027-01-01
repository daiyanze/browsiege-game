// Players that think a little. The title shows one at work, the balance tool runs them all.
import { ANIMALS, KINDS, type Cell, type Kind } from './data';
import { DIRS, cells, type Pet, type Sim } from './sim';
import { hyp } from '../../../shared/content/hyp';

export interface Style {
  /** Drags the blocks about before the first wave, to make the road long. */
  drags: boolean;
  /** What a cell of road more is worth, next to a cell of road within reach. */
  maze: number;
  /** What it buys, over and over. */
  wants: Kind[];
  /** Animals before the first upgrade, and animals for each upgrade after. */
  first: number;
}
export const STYLES: Record<string, Style> = {
  both: { drags: true, maze: 1, wants: ['badger', 'kangaroo', 'flamingo', 'fox', 'armadillo', 'badger', 'puffer', 'flamingo'], first: 5 },
  maze: { drags: true, maze: 1.5, wants: ['badger', 'flamingo', 'badger', 'armadillo', 'puffer', 'flamingo'], first: 5 },
  pits: { drags: true, maze: 0.5, wants: ['kangaroo', 'badger', 'fox', 'flamingo', 'kangaroo', 'armadillo', 'fox', 'puffer'], first: 6 },
  /** Leaves the blocks alone and never thinks of the road. */
  road: { drags: false, maze: 0, wants: ['badger', 'flamingo', 'puffer', 'badger', 'armadillo', 'kangaroo'], first: 5 },
};
/** A sound team in which this kind has the first place. */
export const withKind = (kind: Kind): Style => ({ drags: true, maze: 1.5, wants: [kind, 'flamingo', 'badger', kind, 'armadillo', 'flamingo', kind, 'puffer'], first: 5 });
export const only = (kind: Kind): Style => ({ drags: true, maze: 1, wants: [kind], first: 5 });

export class Bot {
  private bought = 0;
  private dragged = false;
  constructor(private style: Style) {}

  private drag(sim: Sim): void {
    this.dragged = true;
    if (!this.style.drags) return;
    const long = (d = sim.dist) => { const n = sim.paths(d).map((r) => r.length); return Math.min(...n) * 2 + n.reduce((a, b) => a + b, 0); };
    for (let round = 0; round < 2; round++) for (const b of sim.s.blocks) {
      let best: Cell = [b.x, b.y];
      let top = long();
      for (let x = 2; x <= sim.map.cols - 2 - b.w; x++) for (let y = 0; y <= sim.map.rows - b.h; y++) {
        const d = sim.fits(cells(x, y, b.w, b.h), b.id);
        if (typeof d === 'string') continue;
        const n = long(d);
        if (n > top) { top = n; best = [x, y]; }
      }
      sim.move(b, ...best);
    }
  }
  /** How much road an animal has within reach from here. */
  private reach(sim: Sim, kind: Kind, x: number, y: number, lv: number, roads: Cell[][]): number {
    const r = ANIMALS[kind].range[lv];
    if (kind === 'capybara') return sim.s.pets.filter((p) => p.kind !== kind && hyp(p.x - x, p.y - y) <= r && !sim.s.pets.some((q) => q !== p && q.kind === kind && hyp(p.x - q.x, p.y - q.y) <= r)).length * 4 - 6;
    if (kind === 'goat' || kind === 'crab' || kind === 'shark') {
      const road = new Set(roads.flat().map(String));
      const rows = DIRS.map(([dx, dy]) => {
        let k = 0;
        let pit = 0;
        while (k < r && sim.inside(x + dx * (k + 1), y + dy * (k + 1)) && road.has(`${x + dx * (k + 1)},${y + dy * (k + 1)}`)) k++;
        if (k && sim.isPit(x + dx * (k + 1), y + dy * (k + 1))) pit = 7;
        return k * 1.5 + (kind === 'goat' ? pit : 0);
      });
      return kind === 'crab' ? Math.max(rows[0] + rows[3], rows[1] + rows[2]) * 1.3 : Math.max(...rows);
    }
    let n = 0;
    for (const [u, v] of roads.flat()) {
      if (kind === 'kangaroo') {
        const i = DIRS.findIndex(([dx, dy]) => x + dx === u && y + dy === v);
        if (i >= 0) n = Math.max(n, 2 + (sim.isPit(u + DIRS[i][0], v + DIRS[i][1]) ? 9 : 0));
      } else if (kind === 'fox') {
        const d = Math.abs(u - x) + Math.abs(v - y);
        if ((u !== x && v !== y) || d < 2 || d > r) continue;
        const [dx, dy] = [Math.sign(u - x), Math.sign(v - y)];
        n += 0.3;
        for (let k = 1; k < d; k++) if (sim.isPit(x + dx * k, y + dy * k)) { n += 5; break; }
      } else if (hyp(u - x, v - y) <= r + 0.25) n++;
    }
    // Slime and hammers do more where others work too.
    return n;
  }
  private spot(sim: Sim, kind: Kind): Cell | null {
    const { map } = sim;
    const now = sim.paths();
    const long = now.reduce((n, r) => n + r.length, 0);
    let best: Cell | null = null;
    let top = 0.5;
    for (let x = 1; x < map.cols - 1; x++) for (let y = 0; y < map.rows; y++) {
      // Far from any road it can do nothing.
      if (!now.some((r) => r.some(([u, v]) => Math.abs(u - x) + Math.abs(v - y) <= 3))) continue;
      const d = sim.fits([[x, y]]);
      if (typeof d === 'string') continue;
      const roads = sim.paths(d);
      const gain = roads.reduce((n, r) => n + r.length, 0) - long;
      const mates = sim.s.pets.filter((p) => hyp(p.x - x, p.y - y) < 3).length;
      const score = this.reach(sim, kind, x, y, 0, roads) + gain * this.style.maze + Math.min(3, mates) * 0.3;
      if (score > top) { top = score; best = [x, y]; }
    }
    return best;
  }
  /** Does what it can afford. True when there is nothing left to do for now. */
  act(sim: Sim): boolean {
    if (!this.dragged) this.drag(sim);
    const { s } = sim;
    const raise = this.bought >= this.style.first && this.bought % 3 !== 0;
    if (raise || this.bought > 30) {
      const roads = sim.paths();
      const worth = (p: Pet) => (p.lv > 1 ? -1 : (this.reach(sim, p.kind, p.x, p.y, p.lv, roads) + p.kills * 0.2) / (1 + p.lv));
      const p = s.pets.slice().sort((a, b) => worth(b) - worth(a))[0];
      if (p && p.lv < 2) {
        if (!sim.raise(p)) return true;
        this.bought++;
        return false;
      }
    }
    const kind = this.style.wants[s.pets.length % this.style.wants.length];
    if (s.money < ANIMALS[kind].cost || s.pets.length > 40) return true;
    const at = this.spot(sim, kind);
    if (at) sim.place(kind, ...at);
    else if (sim.locked) return true;
    else { const next = this.spot(sim, 'badger'); if (!next || !sim.place('badger', ...next)) return true; }
    this.bought++;
    return false;
  }
}

/** Buys anything and puts it anywhere, or next to the road. */
export function scatter(sim: Sim, random: () => number, byRoad: boolean): void {
  for (let i = 0; i < 14 && sim.s.money >= 45; i++) {
    const { pets } = sim.s;
    if (pets.length && random() < 0.35) { sim.raise(pets[Math.floor(random() * pets.length)]); continue; }
    const kind = KINDS[Math.floor(random() * KINDS.length)];
    let [x, y] = [Math.floor(random() * sim.map.cols), Math.floor(random() * sim.map.rows)];
    if (byRoad) {
      const road = sim.paths().flat();
      const [u, v] = road[Math.floor(random() * road.length)];
      [x, y] = [u + Math.floor(random() * 3) - 1, v + Math.floor(random() * 3) - 1];
    }
    sim.place(kind, x, y);
  }
}
