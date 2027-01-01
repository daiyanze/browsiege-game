// What the balls run into: cushions with their jaws, and six holes.
import { RUBBER, TABLES, type Kind, type TableData } from './data';
import { hyp } from '../../../shared/content/hyp';

export interface Wall { ax: number; ay: number; bx: number; by: number; /** Points at the cloth. */ nx: number; ny: number; long: number; /** In a pocket. */ jaw: boolean }
/** A round edge, or a sharp one of radius 0. */
export interface Knob { x: number; y: number; r: number }
export interface Hole { x: number; y: number; r: number }
/** The outline of one cushion from jaw to jaw, for drawing it. */
export type Line = [x: number, y: number][];
export interface Table extends TableData { walls: Wall[]; knobs: Knob[]; holes: Hole[]; lines: Line[] }

/** One end of a cushion that lies along y = 0 with the cloth below, and ends in a pocket towards +x. Seen from the pocket's own point. */
function jaw(j: TableData['corner'], isSide: boolean): { knob: Knob; from: [number, number]; to: [number, number]; arc: Line } {
  const c = isSide ? j.gap / 2 + j.round : (j.gap + 2 * j.round) / Math.SQRT2 - j.round;
  const s = Math.sin(j.turn), k = Math.cos(j.turn);
  // The middle of the round edge lies behind the front of the cushion.
  const at = (a: number): [number, number] => [-c + j.round * Math.sin(a), j.round - j.round * Math.cos(a)];
  const from = at(j.turn), far = Math.max(0.004, (RUBBER - from[1]) / s);
  const arc: Line = [];
  for (let i = 0; i <= 8; i++) arc.push(at((j.turn * i) / 8));
  return { knob: { x: -c, y: j.round, r: j.round }, from, to: [from[0] + k * far, from[1] + s * far], arc: j.round ? arc : [at(0)] };
}

function build(d: TableData): Table {
  const t: Table = { ...d, walls: [], knobs: [], holes: [], lines: [] };
  const W = d.w / 2, H = d.h / 2, corner = jaw(d.corner, false), side = jaw(d.side, true);
  const wall = (a: [number, number], b: [number, number], inside: [number, number], jaw = true) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], long = hyp(dx, dy);
    let nx = -dy / long, ny = dx / long;
    // The front is where the rubber is not.
    if (nx * (inside[0] - a[0]) + ny * (inside[1] - a[1]) > 0) { nx = -nx; ny = -ny; }
    t.walls.push({ ax: a[0], ay: a[1], bx: b[0], by: b[1], nx, ny, long, jaw });
  };
  /** Puts one cushion there: `at` takes the place on the cushion and how far behind its front. */
  const cushion = (at: (s: number, out: number) => [number, number], lo: number, loJaw: typeof corner, hi: number, hiJaw: typeof corner) => {
    const a = ([x, y]: [number, number]) => at(lo - x, y), b = ([x, y]: [number, number]) => at(hi + x, y);
    const inside = at((lo + hi) / 2, RUBBER);
    wall(a(loJaw.arc[0]), b(hiJaw.arc[0]), inside, false);
    wall(a(loJaw.from), a(loJaw.to), inside);
    wall(b(hiJaw.from), b(hiJaw.to), inside);
    for (const [f, j] of [[a, loJaw], [b, hiJaw]] as const) { const [x, y] = f([j.knob.x, j.knob.y]); t.knobs.push({ x, y, r: j.knob.r }); }
    t.lines.push([a(loJaw.to), ...loJaw.arc.map(a).reverse(), ...hiJaw.arc.map(b), b(hiJaw.to)]);
  };
  for (const s of [-1, 1]) {
    cushion((x, out) => [x, s * (H + out)], -W, corner, 0, side);
    cushion((x, out) => [x, s * (H + out)], 0, side, W, corner);
    cushion((y, out) => [s * (W + out), y], -H, corner, H, corner);
  }
  const c = d.corner, m = d.side;
  for (const x of [-1, 0, 1]) for (const y of [-1, 1]) t.holes.push(x ? { x: x * (W + c.back), y: y * (H + c.back), r: c.hole } : { x: 0, y: y * (H + m.back), r: m.hole });
  return t;
}
const made = new Map<Kind, Table>();
export function table(kind: Kind): Table { let t = made.get(kind); if (!t) made.set(kind, (t = build(TABLES[kind]))); return t; }
