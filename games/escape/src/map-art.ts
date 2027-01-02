// A small picture of a whole map for whoever chooses one: the way from its foot on the left to its end on the right.
import { LOOKS } from './art';
import { COLS, OPEN, SLIT, STEP, VOID, type GameMap } from './map';

/** `veiled` hides the end, where that is different in every round. All pictures have the same scale; one in chapters has a line for each. */
export function drawMap(map: GameMap, veiled = false): HTMLCanvasElement {
  const { plan, rows } = map, { stages } = plan, starts = [0, ...stages.flatMap((q, n) => (q.rest ? [n + 1] : []))];
  // Only what there is of it, without the solid rock above and below.
  const lines = starts.map((from, n) => {
    const last = (starts[n + 1] ?? stages.length) - 1, before = stages[from - 1];
    if (map.stand) { const { zone } = stages[0]; return { from, last, top: zone.r - 2, foot: zone.r + zone.h + 2 }; }
    return { from, last, top: Math.max(0, stages[last].zone.r - (last === map.last ? 5 : 1)), foot: before ? before.zone.r : Math.min(rows, plan.start.r + 11) };
  });
  const c = document.createElement('canvas'), g = c.getContext('2d')!;
  [c.width, c.height] = [Math.max(...lines.map((q) => q.foot - q.top)), COLS * lines.length];
  c.style.setProperty('--long', String(c.width));
  c.style.aspectRatio = `${c.width}/${c.height}`;
  if (lines.length > 1) c.className = 'chapters';
  lines.forEach((q, n) => { g.save(); g.translate(0, n * COLS); line(g, map, q, veiled); g.restore(); });
  return c;
}
function line(g: CanvasRenderingContext2D, map: GameMap, { from, last, top, foot }: { from: number; last: number; top: number; foot: number }, veiled: boolean): void {
  const { plan } = map, grid = map.grid(), wide = foot - top;
  // A dark rim first, or the footer would vanish into the card.
  for (const rim of [1, 0]) for (let r = top; r < foot; r++) for (let x = 0; x < COLS; x++) {
    const v = grid[r * COLS + x], k = LOOKS[map.look(r)];
    if (v !== OPEN && v !== VOID && !map.inner[r * COLS + x]) continue;
    if (rim) { g.fillStyle = '#2b1a30'; g.fillRect(foot - 2 - r, x - 1, 3, 3); continue; }
    // Where height is what counts it shows.
    const high = map.stand ? map.tops[r * COLS + x] / STEP : 0;
    g.fillStyle = high ? ['', '#d99a54', '#ffcf7a', '#fff0c4'][high] : v === OPEN ? k.ground : v === VOID ? '#22112f' : v === SLIT ? '#aeb9d2' : k.rim;
    g.fillRect(foot - 1 - r, x, 1, 1);
  }
  const seen = veiled ? plan.stages.findIndex((s) => s.say === 'redirect') : last;
  if (veiled) {
    const x = foot - plan.stages[seen].zone.r + 3;
    g.clearRect(x, 0, wide, COLS);
    g.fillStyle = '#8f6c92'; g.beginPath(); g.roundRect(x + 2, 3, wide - x - 3, COLS - 6, 4); g.fill();
    g.fillStyle = '#fff6e2'; g.font = '900 19px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let n = 1; n < 4; n++) g.fillText('?', x + ((wide - x) * n) / 4, COLS / 2 + 1);
  }
  if (map.stand) {
    // No place to go to. Doors to bar are what one looks for.
    g.fillStyle = '#58b7ff';
    for (const q of plan.stages[0].bars!) g.fillRect(foot - q.r - q.h, q.c, q.h, q.w);
    return;
  }
  plan.stages.forEach((s, n) => {
    if (n < from || n > seen) return;
    g.fillStyle = '#2b1a30'; g.beginPath(); g.arc(foot - s.zone.r - s.zone.h / 2, s.zone.c + s.zone.w / 2, 5, 0, 7); g.fill();
    g.fillStyle = n === map.last ? '#ff5a3c' : '#ffd447'; g.beginPath(); g.arc(foot - s.zone.r - s.zone.h / 2, s.zone.c + s.zone.w / 2, 3.5, 0, 7); g.fill();
  });
}
