// The carpet of the hall. The hall lays it on its floor, and every card game under its pages, so that they are one house.
// A card game calls `layCarpet()` once, before it draws anything. What is behind its table and its pages then lets the carpet through.

/** The ground, the pattern, and the thread of gold. */
export type Yarn = readonly [ground: string, pattern: string, gold: string];
/** By where it lies: the wings to both sides, and the terrace with the card tables. */
export const YARNS = {
  west: ['#2c2450', '#4b3f78', '#d9a955'],
  east: ['#6e1a2c', '#93374a', '#e2b05a'],
  terrace: ['#17463f', '#2f6a5e', '#dcb05e'],
  puzzle: ['#173b63', '#2f5f8f', '#dcb05e'],
  sport: ['#70400f', '#93602a', '#f0c46a'],
} as const satisfies Record<string, Yarn>;
/** The pattern repeats after this many units, both ways. */
export const REPEAT = 3;

/** Medallions in a net, from this corner on. */
export function carpet(g: CanvasRenderingContext2D, x: number, z: number, w: number, d: number, [ground, pattern, gold]: Yarn): void {
  const S = REPEAT;
  g.save(); g.beginPath(); g.rect(x, z, w, d); g.clip();
  g.fillStyle = ground; g.fillRect(x, z, w, d);
  for (let r = 0; r * S < d + S; r++) for (let c = 0; c * S < w + S; c++) for (const o of [0, S / 2]) {
    const cx = x + c * S + o, cz = z + r * S + o;
    const leaf = (n: number, far: number, wide: number, color: string) => { g.fillStyle = color; for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2; g.beginPath(); g.ellipse(cx + Math.cos(t) * far, cz + Math.sin(t) * far, far * 0.62, wide, t, 0, 7); g.fill(); } };
    if (o) { leaf(4, 0.3, 0.1, pattern); g.fillStyle = gold; g.beginPath(); g.arc(cx, cz, 0.1, 0, 7); g.fill(); continue; }
    g.strokeStyle = pattern; g.lineWidth = 0.07; g.beginPath(); g.moveTo(cx, cz - S / 2);
    g.quadraticCurveTo(cx + 0.35, cz - 0.35, cx + S / 2, cz); g.quadraticCurveTo(cx + 0.35, cz + 0.35, cx, cz + S / 2);
    g.quadraticCurveTo(cx - 0.35, cz + 0.35, cx - S / 2, cz); g.quadraticCurveTo(cx - 0.35, cz - 0.35, cx, cz - S / 2); g.stroke();
    leaf(8, 0.5, 0.15, pattern); leaf(8, 0.26, 0.08, gold); g.fillStyle = ground; g.beginPath(); g.arc(cx, cz, 0.12, 0, 7); g.fill();
  }
  g.restore();
}

/**
 * Lays it under the page of a card game. The veils over it are thin around the table and thicker where there is text to read.
 * A page over the table brings its own piece, so that it lets the carpet through and not the cards.
 */
export function layCarpet(yarn: Yarn = YARNS.terrace): void {
  const c = document.createElement('canvas'), px = 128;
  c.width = c.height = REPEAT * px;
  const g = c.getContext('2d')!;
  g.scale(px, px); carpet(g, 0, 0, REPEAT, REPEAT, yarn);
  const style = document.createElement('style');
  style.id = 'carpet';
  style.textContent = `
:root{--carpet:url(${c.toDataURL()}) 50% 50%/clamp(120px,24vmin,200px)}
html{background:${yarn[0]} var(--carpet)}
body{background:none}
#game{background:#141b4d33}
#bar,#line,#acts:not(#line *,#foot *){background:#141b4dd9}
@media(orientation:landscape) and (max-height:500px){#line #acts{background:#141b4dd9}}
.page{background:linear-gradient(#141b4db3,#141b4db3),${yarn[0]} var(--carpet)!important}
.page .band{background:#141b4d!important}
`;
  document.head.append(style);
  // Buttons that stay at the bottom while the text goes by under them.
  for (const row of document.querySelectorAll('.page .row')) if (getComputedStyle(row).position === 'sticky') row.classList.add('band');
}
