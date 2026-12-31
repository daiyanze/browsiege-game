// A small picture of a whole map for whoever chooses one: the way from its foot on the left to its end on the right.
import { LOOKS } from './art';
import { COLS, OPEN, VOID, type GameMap } from './map';

/** `veiled` hides the end, where that is different in every round. All pictures have the same scale. */
export function drawMap(map: GameMap, veiled = false): HTMLCanvasElement {
  const { plan, rows } = map, grid = map.grid(), c = document.createElement('canvas'), g = c.getContext('2d')!;
  // Only what there is of it, without the solid rock above and below.
  const top = Math.max(0, plan.stages[map.last].zone.r - 5), foot = Math.min(rows, plan.start.r + 11);
  [c.width, c.height] = [foot - top, COLS];
  c.style.setProperty('--long', String(foot - top));
  c.style.aspectRatio = `${foot - top}/${COLS}`;
  // A dark rim first, or the footer would vanish into the card.
  for (const rim of [1, 0]) for (let r = top; r < foot; r++) for (let x = 0; x < COLS; x++) {
    const v = grid[r * COLS + x], k = LOOKS[map.look(r)];
    if (v !== OPEN && v !== VOID && !map.inner[r * COLS + x]) continue;
    if (rim) { g.fillStyle = '#2b1a30'; g.fillRect(foot - 2 - r, x - 1, 3, 3); continue; }
    g.fillStyle = v === OPEN ? k.ground : v === VOID ? '#22112f' : k.rim;
    g.fillRect(foot - 1 - r, x, 1, 1);
  }
  const seen = veiled ? plan.stages.findIndex((s) => s.say === 'redirect') : map.last;
  if (veiled) {
    const x = foot - plan.stages[seen].zone.r + 3;
    g.clearRect(x, 0, c.width, COLS);
    g.fillStyle = '#8f6c92'; g.beginPath(); g.roundRect(x + 2, 3, c.width - x - 3, COLS - 6, 4); g.fill();
    g.fillStyle = '#fff6e2'; g.font = '900 19px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let n = 1; n < 4; n++) g.fillText('?', x + ((c.width - x) * n) / 4, COLS / 2 + 1);
  }
  plan.stages.forEach((s, n) => {
    if (n > seen) return;
    g.fillStyle = '#2b1a30'; g.beginPath(); g.arc(foot - s.zone.r - s.zone.h / 2, s.zone.c + s.zone.w / 2, 5, 0, 7); g.fill();
    g.fillStyle = n === map.last ? '#ff5a3c' : '#ffd447'; g.beginPath(); g.arc(foot - s.zone.r - s.zone.h / 2, s.zone.c + s.zone.w / 2, 3.5, 0, 7); g.fill();
  });
  return c;
}
