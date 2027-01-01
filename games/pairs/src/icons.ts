// The pictures on the tabs, drawn here: things that everybody knows from the web, each with a shape and a colour of its own.
// None may look like the sign of a company, a product or an app: before one is added, think of who uses that shape in that colour.
// In a box of 24 by 24. A part is a colour and a path; with a width it is a line. Later parts lie on top.
type Part = [color: string, path: string, width?: number];
const dot = (x: number, y: number, r: number): string => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
const box = (x: number, y: number, w: number, h: number, r: number): string => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`;
const star = (cx: number, cy: number, n: number, out: number, inn: number): string => `${Array.from({ length: n * 2 }, (_, i) => { const r = i % 2 ? inn : out, a = (i * Math.PI) / n - Math.PI / 2; return `${i ? 'L' : 'M'}${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`; }).join('')}z`;
const BLACK = '#2b2340', PAPER = '#ffffff';
/** Lines right on the tab, which are light on a dark one, and holes one sees the tab through. */
const INK = 'ink', HOLE = 'hole';

/** By number: a round keeps the numbers, so new ones go to the end. */
const ICONS: Part[][] = [
  /* cookie */ [['#a8622c', dot(12, 12, 10)], ['#d99a52', dot(12, 11.3, 9.2)], ['#5b2e12', dot(8.5, 8, 1.7) + dot(15, 7.6, 1.4) + dot(16.4, 13, 1.8) + dot(10.6, 13.6, 1.6) + dot(7, 14, 1.1) + dot(13.6, 17.2, 1.3)]],
  /* heart */ [['#e5304f', 'M12 21.5C5 16.2 2 12.6 2 8.6 2 5.4 4.4 3 7.4 3c1.9 0 3.6 1 4.6 2.7C13 4 14.7 3 16.6 3 19.6 3 22 5.4 22 8.6c0 4-3 7.6-10 12.9z'], ['#ff8fa3', 'M5 8.5c0-1.7 1.2-2.9 2.7-2.9', 1.8]],
  /* bell */ [['#f2a516', 'M12 2.5c4 0 6.6 3 6.6 7v5l2.4 3.7H3l2.4-3.7v-5c0-4 2.6-7 6.6-7z'], ['#b86e00', 'M3 18.2h18v1.6H3zM9.2 19.8h5.6a2.8 2.8 0 0 1-5.6 0z'], ['#ffe08a', 'M8.3 13V9.7c0-2 .9-3.3 2.3-3.9', 1.6]],
  /* mail */ [['#f0d3a0', box(1.5, 4.5, 21, 15, 2)], ['#b07f3c', 'M2.5 6L12 13.5 21.5 6', 1.7], ['#b07f3c', box(1.5, 4.5, 21, 15, 2), 1.5], ['#c22f3d', dot(12, 13.6, 3.2)], ['#f08a94', dot(12, 13.6, 1.3)]],
  /* folder */ [['#7443bd', 'M2 6a2 2 0 0 1 2-2h5.5l2.2 2.6H20a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z'], [PAPER, 'M5 8.5h13.5v5H5z'], ['#a678ea', 'M2 11.5h20V18a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z']],
  /* bin */ [['#5f7486', 'M4.5 7.5h15L18 20.3A2 2 0 0 1 16 22H8a2 2 0 0 1-2-1.7z'], ['#8fa5b8', 'M2.8 4.5h18.4v3H2.8zM9 2h6v2.5H9z'], [PAPER, 'M9.3 10.5v8M14.7 10.5v8', 1.7]],
  /* magnifier */ [['#b0692c', 'M15 15l6 6', 4.2], ['#bfe8ff', dot(9.8, 9.8, 7)], [INK, dot(9.8, 9.8, 7), 2.2], [PAPER, 'M6.2 9.5a3.7 3.7 0 0 1 3.3-3.4', 1.8]],
  /* star */ [['#ffb300', star(12, 12.8, 5, 11, 4.9)], ['#ffe27a', star(12, 12.8, 5, 6, 2.7)]],
  /* camera */ [['#5d6f9e', 'M8 4h8l1.5 3H20a2.5 2.5 0 0 1 2.5 2.5V17.5A2.5 2.5 0 0 1 20 20H4a2.5 2.5 0 0 1-2.5-2.5V9.5A2.5 2.5 0 0 1 4 7h2.5z'], [PAPER, dot(12, 13.2, 5)], ['#23a3c7', dot(12, 13.2, 3.5)], ['#ffd447', box(3.6, 9, 3, 2, 0.6)]],
  /* headphones */ [['#9437d6', 'M4.5 15v-3a7.5 7.5 0 0 1 15 0v3', 2.6], ['#c27bf5', box(1.8, 13, 5.4, 8.5, 2) + box(16.8, 13, 5.4, 8.5, 2)]],
  /* rain */ [['#8397b8', 'M6.5 15a4.5 4.5 0 0 1-.7-8.9A6.2 6.2 0 0 1 17.8 5.8 4.7 4.7 0 0 1 17.5 15z'], ['#2f9be8', 'M7.5 18l-1 3.5M12.5 18l-1 3.5M17.5 18l-1 3.5', 2]],
  /* cart */ [['#12a37c', 'M5.6 6.5h16.9l-2.3 9H7.5z'], [INK, 'M1.5 3.5h2.8l3 12.3h12.4', 2], [INK, dot(9, 20, 2) + dot(18, 20, 2)], [PAPER, 'M10.5 8.5l.7 5M14 8.5v5M17.6 8.5l-.7 5', 1.4]],
  /* key */ [['#e0a100', 'M10.5 10.3h11.8v4.4h-2.3v2.9h-3.4v-2.9h-6.1z'], ['#e0a100', dot(7, 12.5, 5.6)], [HOLE, dot(6, 12.5, 2)]],
  /* gear */ [['#818ba8', star(12, 12, 8, 11.2, 7.8)], ['#818ba8', dot(12, 12, 8.4)], [HOLE, dot(12, 12, 3.6)]],
  /* router */ [[INK, 'M5.5 14V4.5M18.5 14V4.5', 2.2], ['#1d7de0', box(1.8, 13, 20.4, 8, 2)], ['#7fe08a', dot(6, 17, 1.3)], ['#ffd447', dot(10, 17, 1.3)], [PAPER, 'M14 17h5', 1.7], ['#1d7de0', 'M9.3 9.5a3.8 3.8 0 0 1 5.4 0', 1.9]],
  /* battery */ [[INK, box(1.5, 6.5, 18.5, 11, 2.5), 1.9], [INK, 'M21 10h1.9v4H21z'], ['#3bb54a', box(3.7, 8.7, 10.5, 6.6, 1)]],
  /* clock */ [['#ee5a24', dot(12, 12, 10.3)], [PAPER, dot(12, 12, 7.9)], [BLACK, 'M12 7v5.3l3.7 2.2', 2]],
  /* talk */ [['#0fa095', 'M4 2.5h16A2.5 2.5 0 0 1 22.5 5v9a2.5 2.5 0 0 1-2.5 2.5h-1.5V22l-6-5.5H4A2.5 2.5 0 0 1 1.5 14V5A2.5 2.5 0 0 1 4 2.5z'], [PAPER, 'M6 7.3h12M6 11.6h7.5', 2]],
  /* film */ [[INK, box(2, 10.5, 20, 11, 1.8)], ['#ffc21a', 'M1.8 7.2L20.9 2l1 3.6L2.8 10.8z'], [BLACK, 'M5.8 6.1l3.3 3 2.9-.8-3.3-3zM12 4.4l3.3 3 2.9-.8-3.3-3z'], [HOLE, 'M5.5 14.5h13M5.5 18h7', 1.7]],
  /* book */ [['#b5532a', box(3.5, 1.8, 17, 20.4, 2)], [PAPER, 'M6 17.5h14.5v2.7H6z'], ['#e08a58', 'M6.8 4.5v10.5', 1.7], ['#ffd447', 'M12 1.8h4.5v9.7l-2.25-2.2L12 11.5z']],
  /* download */ [['#0f9bb3', 'M9 2h6v8h5l-8 8-8-8h5z'], [INK, 'M3 17.5v3.7h18v-3.7', 2.2]],
  /* globe */ [['#2f8fe0', dot(12, 12, 10)], ['#5ecb5a', 'M4 7.5c2.5-1.2 5.5-.5 6.5 1.5s-2 2.5-1.5 4.5-1.5 4-2.5 4S2.5 13 2.2 10.8zM14 3c3 .6 5.5 2.5 6.9 5.3-1.4 1.4-3.4.4-4.7-.8S13.5 5 14 3zM14.5 13c2-1.2 5-.6 7 .6-.7 3.3-2.8 5.9-5.7 7.2-1.4-1.7-2.6-6.3-1.3-7.8z']],
  /* lock */ [['#8a93a6', 'M7 11V7.3a5 5 0 0 1 10 0V11', 2.7], ['#1b9488', box(3.8, 10, 16.4, 12, 2.5)], ['#ffd447', dot(12, 14.9, 1.9)], ['#ffd447', 'M11.2 15.5h1.6v3.7h-1.6z']],
  /* pointer */ [[INK, 'M4.5 1.5l15.5 13.3-6.8.7 3.8 7-3.5 1.7-3.6-7.1-5.4 4.5z'], [HOLE, 'M6.5 5.7l9 7.8-5.3.5 3.9 7.5-.7.3-3.8-7.7-3.1 2.6z']],
  /* bulb */ [['#ffd21f', 'M12 1.5a7.5 7.5 0 0 1 4.6 13.4c-.8.7-1.1 1.5-1.1 2.6h-7c0-1.1-.3-1.9-1.1-2.6A7.5 7.5 0 0 1 12 1.5z'], ['#6b7388', 'M8.5 18.7h7v1.7h-7zM9.7 21h4.6v1.5H9.7z'], ['#b07a00', 'M9.5 10.5l2.5 2 2.5-2M12 12.5v5', 1.3]],
  /* shield */ [['#2a9455', 'M12 1.5l9 3v7c0 5.3-3.6 9-9 11-5.4-2-9-5.7-9-11v-7z'], ['#d9f2a8', 'M12 4.2L5.4 6.4V12H12zM12 12h6.6c-.3 3.7-2.7 6.3-6.6 7.9z']],
  /* gift */ [['#ff5fa2', 'M3 11h18v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'], ['#d92f7a', 'M1.8 6.8h20.4v4.4H1.8z'], ['#ffe27a', 'M10.3 6.8h3.4V22h-3.4z'], ['#ffc21a', 'M12 6.5C8 6.8 6 5.5 6.3 3.7S10.5 1.5 12 6.5c1.5-5 5.4-4.6 5.7-2.8S16 6.8 12 6.5z', 1.9]],
  /* ladybird */ [[INK, 'M4.5 8.5L2 6.5M3.8 14H1.2M5 18.5l-2.3 2M19.5 8.5L22 6.5M20.2 14h2.6M19 18.5l2.3 2', 1.7], [INK, dot(12, 6.3, 4.2)], ['#e5304f', dot(12, 13.8, 8.1)], [BLACK, 'M12 5.7v16.2', 1.4], [BLACK, dot(8.2, 11, 1.6) + dot(15.8, 11, 1.6) + dot(7.8, 16.3, 1.5) + dot(16.2, 16.3, 1.5)]],
  /* flag */ [['#b0692c', 'M4.5 2v20.5', 2.5], ['#ff7a1a', 'M5.5 3c4-1.8 6.5 1.5 10 .8 1.9-.4 3.5-1 5-1.8v11c-1.5.8-3.1 1.4-5 1.8-3.5.7-6-2.6-10-.8z']],
  /* home */ [['#f4e3c8', 'M4.5 11L12 4.5l7.5 6.5V21.5h-15z'], ['#c8372d', 'M12 1.5L23 11l-1.9 2.2L12 5.4 2.9 13.2 1 11z'], ['#8a4a1f', 'M9.7 14h4.6v7.5H9.7z']],
  /* moon */ [['#f2b41d', 'M12.5 3A9.8 9.8 0 1 0 21.5 15.5 8.3 8.3 0 0 1 12.5 3z'], ['#7c83ee', 'M16.5 2.5h5l-5 5.7h5', 2]],
  /* juice */ [['#ff9226', 'M5.8 9h12.4l-1.3 12H7.1z'], ['#8fa9c4', 'M4.8 5.5l1.7 16h11l1.7-16', 1.8], ['#e5304f', 'M11 17.5L14.5 2.5H18', 1.9], ['#ffe27a', dot(8.5, 12.5, 1.3) + dot(14.8, 16, 1.3)]],
  /* umbrella */ [[INK, 'M12 12.5v7a2.3 2.3 0 0 0 4.6 0', 1.9], ['#2bb3c9', 'M1.5 13a10.5 10.5 0 0 1 21 0z'], ['#ffe27a', 'M8 13c0-5 1.7-9.8 4-10.5 2.3.7 4 5.5 4 10.5z']],
  /* anchor */ [['#5387d8', 'M12 7.5V21M7 10.8h10M3.3 13.8c.7 4.3 4.2 7.2 8.7 7.2s8-2.9 8.7-7.2', 2.6], ['#5387d8', dot(12, 4.6, 2.5), 2.2]],
  /* rocket */ [['#ffb300', 'M9 17h6l-3 6z'], ['#e5304f', 'M7.5 10.5L3 15.5V20l5.5-3zM16.5 10.5l4.5 5V20l-5.5-3z'], ['#8fb0d8', 'M12 1.2c4 3 5.2 7.5 5.2 11L15.7 17.5H8.3L6.8 12.2c0-3.5 1.2-8 5.2-11z'], [PAPER, dot(12, 9.5, 2.6)], ['#2f6fb5', dot(12, 9.5, 1.5)]],
  /* pencil */ [['#f2a516', 'M4.5 15.5l11-11 4 4-11 11z'], ['#ffd980', 'M6.2 16.6L16.8 6', 1.5], ['#f0cfa0', 'M4.5 15.5l4 4-6.5 2.5z'], ['#6b5a7d', 'M3.1 19.2l1.7 1.7L2 22z'], ['#ff7f9f', 'M15.5 4.5l1.8-1.8a1.8 1.8 0 0 1 2.5 0l1.5 1.5a1.8 1.8 0 0 1 0 2.5l-1.8 1.8z']],
  /* balloon */ [['#a8622c', box(9.3, 18.8, 5.4, 4, 1)], ['#e0559a', 'M12 1.2a8.3 8.3 0 0 1 8.3 8.3c0 3.5-3.3 5.8-5.3 8H9c-2-2.2-5.3-4.5-5.3-8A8.3 8.3 0 0 1 12 1.2z'], ['#bff0d2', 'M12 1.2c2.3 1.5 3.3 4.8 3.3 8.3s-.9 5.8-1.9 8h-2.8c-1-2.2-1.9-4.5-1.9-8s1-6.8 3.3-8.3z']],
  /* fish */ [['#2aa0d8', 'M1.2 12c3-5.5 10.3-7.5 15.3-2L22.5 5.5v13L16.5 14c-5 5.5-12.3 3.5-15.3-2z'], ['#a9e4f7', 'M10.5 9.5c1.5 1.5 1.5 3.5 0 5M14 10c1 1.3 1 2.7 0 4', 1.6], [PAPER, dot(6.3, 11, 1.7)], [BLACK, dot(6.1, 11, 0.9)]],
  /* cactus */ [['#3a9b4a', 'M12 4.3V17', 5.4], ['#3a9b4a', 'M12 13.3H7.5a2.3 2.3 0 0 1-2.3-2.3V8.5M12 11h4.5a2.3 2.3 0 0 0 2.3-2.3V6.5', 3.2], ['#a5dc8a', 'M12 4.8v10', 1.3], ['#c8622d', 'M6 16.5h12l-1.5 6h-9z']],
  /* dice */ [['#4338a8', box(2.5, 2.5, 19, 19, 4)], ['#6f63e6', box(2.5, 2.5, 19, 17.5, 4)], [PAPER, dot(7.5, 7, 1.8) + dot(16.5, 7, 1.8) + dot(12, 11.2, 1.8) + dot(7.5, 15.4, 1.8) + dot(16.5, 15.4, 1.8)]],
];
/** What the tabs look like by day and by night. */
export const FACES = { light: { face: '#fffaf0', edge: '#b7aedb', line: '#8f86bd', ink: BLACK }, dark: { face: '#2f335e', edge: '#1b1d3c', line: '#5a60a0', ink: '#e6e3ff' } };
/** Draws one with its middle at 0, 0, for a tab with such a face. */
export function drawIcon(g: CanvasRenderingContext2D, k: number, size: number, on: { face: string; ink: string } = FACES.light): void {
  g.save();
  g.scale(size / 24, size / 24);
  g.translate(-12, -12);
  g.lineCap = g.lineJoin = 'round';
  for (const [what, path, width] of ICONS[k % ICONS.length]) {
    const color = what === INK ? on.ink : what === HOLE ? on.face : what;
    const p = new Path2D(path);
    if (width) { g.lineWidth = width; g.strokeStyle = color; g.stroke(p); } else { g.fillStyle = color; g.fill(p); }
  }
  g.restore();
}
export const COUNT = ICONS.length;
