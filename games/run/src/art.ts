// Everything but the animals is drawn from the shapes in here. They are made into pictures once,
// at the size they are needed, because drawing vectors anew for every frame is slow on a phone.
import { image } from '../../../shared/content/image';

export const INK = '#141b4d';
const rr = (x: number, y: number, w: number, h: number, r: number, f: string, sw = 5) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}"${sw ? ` stroke="${INK}" stroke-width="${sw}"` : ''}/>`;
const face = (x: number, y: number, k: number, mad = 1) => `<g transform="translate(${x},${y}) scale(${k})"><path d="M-22,-14 L-6,-8 M22,-14 L6,-8" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><circle cx="-13" r="5" fill="${INK}"/><circle cx="13" r="5" fill="${INK}"/><path d="${mad ? 'M-10,16 H10' : 'M-10,20 Q0,8 10,20'}" stroke="${INK}" stroke-width="5" fill="none" stroke-linecap="round"/></g>`;
const popup = (c: string, mad = 1) => `${rr(-54, -116, 108, 96, 9, '#fff')}<path d="M-51,-90 v-16 q0,-7 7,-7 h88 q7,0 7,7 v16z" fill="${c}"/><path d="M32,-107 l11,11 m0,-11 l-11,11" stroke="#fff" stroke-width="4"/>${face(6, -58, 0.95, mad)}`;
const arrow = '<path d="M-7,3 a8,8 0 1 1 8,5" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/>';

/** [shapes, left, top, width, height] around the point it is placed by. */
type Art = [string, number, number, number, number];
export const POPUPS = ['#16937f', '#2f6fd8', '#e0457b', '#8a5cf0'];
const ART: Record<string, Art> = {
  popup0: [popup(POPUPS[0]), -60, -122, 120, 108], popup1: [popup(POPUPS[1]), -60, -122, 120, 108], popup2: [popup(POPUPS[2]), -60, -122, 120, 108], popup3: [popup(POPUPS[3]), -60, -122, 120, 108],
  wall: [popup('#6d5cf0', 0), -60, -122, 120, 108],
  // Everything points right.
  blaster: [`${rr(-14, -10, 50, 19, 5, '#ff8a3d', 4)}${rr(30, -7, 16, 13, 3, '#8a93a6', 4)}${rr(-8, 7, 13, 17, 3, '#5b678f', 4)}`, -20, -16, 72, 46],
  shield: [`${rr(-17, -54, 34, 108, 8, '#ffb48a')}${rr(-10, -6, 20, 17, 3, INK, 0)}<path d="M-6,-6 v-6 a6,6 0 0 1 12,0 v6" stroke="${INK}" stroke-width="4" fill="none"/>`, -22, -60, 44, 120],
  timer: [`${rr(-45, -92, 90, 72, 16, '#ff5a6a')}${rr(-34, -82, 68, 25, 5, INK, 0)}${face(2, -40, 0.6)}`, -50, -98, 100, 84],
  bell: [`<path d="M-46,-10 q10,-10 10,-40 q0,-34 36,-34 q36,0 36,34 q0,30 10,40z" fill="#ff9f45" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><circle cy="-3" r="9" fill="#c96a1c" stroke="${INK}" stroke-width="4"/>${face(3, -40, 0.75)}<circle cx="-30" cy="-74" r="14" fill="#e0325a" stroke="${INK}" stroke-width="4"/>`, -52, -94, 104, 104],
  wing: [`<path d="M0,0 q-34,-26 -46,-14 q-6,24 22,30 q14,2 24,-16z" fill="#fff" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`, -56, -30, 62, 54],
  scrap: [`<path d="M-28,-60 h38 l16,16 v36 h-54z" fill="#fff" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M10,-60 v16 h16" fill="#c9d2e6" stroke="${INK}" stroke-width="4"/>${face(0, -30, 0.55)}`, -34, -66, 68, 64],
  badge: [`<circle r="15" fill="#e0325a" stroke="#fff" stroke-width="4"/><path d="M-3,-5 L2,-8 V7" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`, -20, -20, 40, 40],
  ball: ['<circle r="12" fill="#e0325a" stroke="#fff" stroke-width="4"/>', -16, -16, 32, 32],
  plane: [`<path d="M-38,2 L38,0 L-30,24 L-22,8z M38,0 L-22,8 L-30,-16z" fill="#fff" stroke="#e0325a" stroke-width="5" stroke-linejoin="round"/>`, -44, -24, 88, 54],
  ink: ['<path d="M0,-24 q18,20 18,30 a18,18 0 0 1 -36,0 q0,-10 18,-30z" fill="#e0325a" stroke="#fff" stroke-width="4"/>', -24, -30, 48, 58],
  wave: ['<path d="M-34,20 q4,-40 30,-46 q-10,14 2,20 q14,-12 26,-4 q-14,4 -10,30z" fill="#e0325a" stroke="#fff" stroke-width="5" stroke-linejoin="round"/>', -40, -34, 80, 60],
  bullet: [`<rect x="-20" y="-4.5" width="40" height="9" rx="4.5" fill="#3df5ff" stroke="${INK}" stroke-width="2.5"/>`, -23, -8, 46, 16],
  pellet: [`<circle r="6" fill="#3df5ff" stroke="${INK}" stroke-width="2.5"/>`, -9, -9, 18, 18],
  rocket: [`<path d="M-20,-8 h26 q16,2 18,8 q-2,6 -18,8 h-26z" fill="#fff" stroke="${INK}" stroke-width="4"/><path d="M-20,-14 v28 l-9,3 v-34z" fill="#3df5ff" stroke="${INK}" stroke-width="3"/>`, -34, -20, 64, 40],
  bomb: [`<circle r="15" fill="#2fd6a0" stroke="${INK}" stroke-width="4"/>${arrow}`, -20, -20, 40, 40],
  // Guns, held at the left end of what is drawn.
  pistol: [`${rr(8, -8, 46, 16, 4, '#c9d2e6', 4)}${rr(12, 5, 13, 18, 4, '#3f7be0', 4)}<path d="M16,0 h26" stroke="#3df5ff" stroke-width="4"/>`, 0, -14, 62, 42],
  rapid: [`${rr(-6, -11, 52, 22, 5, '#c9d2e6', 4)}${rr(42, -6, 24, 12, 3, '#8a93a6', 4)}${rr(8, 9, 13, 18, 4, '#3f7be0', 4)}<path d="M2,-3 h34" stroke="#3df5ff" stroke-width="5"/><circle cx="29" cy="14" r="10" fill="#23233a" stroke="${INK}" stroke-width="3"/>`, -12, -18, 86, 50],
  spread: [`${rr(-6, -10, 44, 20, 5, '#c9d2e6', 4)}<path d="M36,-7 L64,-16 V16 L36,7z" fill="#ff8a3d" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>${rr(6, 8, 13, 18, 4, '#3f7be0', 4)}<path d="M2,-2 h26" stroke="#3df5ff" stroke-width="5"/>`, -12, -22, 82, 52],
  beam: [`${rr(-8, -12, 42, 24, 8, '#efe9ff', 4)}<circle cx="13" r="7" fill="#3df5ff" stroke="${INK}" stroke-width="3"/>${rr(32, -11, 36, 7, 3, '#8a6df0', 3)}${rr(32, 4, 36, 7, 3, '#8a6df0', 3)}${rr(4, 10, 12, 16, 4, '#3f7be0', 4)}`, -14, -18, 88, 50],
  rocketgun: [`${rr(-26, -14, 84, 28, 7, '#5fbf9f', 4)}${rr(52, -18, 14, 36, 4, '#2f8a6d', 4)}${rr(8, 12, 13, 16, 4, '#3f7be0', 4)}<path d="M-14,-4 h40" stroke="#fff" stroke-width="5" opacity=".7"/>`, -32, -24, 104, 58],
  cup: [`<path d="M-34,-82 h68 l-8,82 h-52z" fill="#ffffff" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><path d="M-32,-62 h64 l-4,36 h-56z" fill="#ff7a5c"/><path d="M34,-66 q28,2 20,28 q-6,14 -25,14" stroke="${INK}" stroke-width="7" fill="none"/><ellipse cy="-82" rx="34" ry="8" fill="#6b3d26" stroke="${INK}" stroke-width="5"/>`, -42, -96, 106, 102],
  box: [`${rr(-42, -78, 84, 76, 6, '#d8a26c', 6)}<path d="M-42,-52 h84 M0,-78 v26" stroke="${INK}" stroke-width="5"/><path d="M-20,-28 h40 m-12,-11 l12,11 -12,11" stroke="#7d4f28" stroke-width="6" fill="none"/>`, -48, -84, 96, 88],
  folderBack: [`<path d="M-66,-112 h46 l12,16 h74 v96 h-132z" fill="#e0a93a" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>`, -72, -118, 144, 124],
  folderFront: [`<path d="M-66,-42 h132 v42 h-132z" fill="#ffcf5c" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>${rr(-17, -38, 34, 28, 5, '#5b678f', 4)}<path d="M-10,-38 v-9 a10,10 0 0 1 20,0 v9" stroke="${INK}" stroke-width="5" fill="none"/>`, -72, -66, 144, 72],
  heart: ['<path d="M0,16 C-30,-6 -18,-28 0,-14 C18,-28 30,-6 0,16z" fill="#ff4d6d" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>', -26, -28, 52, 50],
  heartOff: ['<path d="M0,16 C-30,-6 -18,-28 0,-14 C18,-28 30,-6 0,16z" fill="#39427d" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>', -26, -28, 52, 50],
  // The mouse car: a wheel for a turret, a cable for a tail.
  car: [`<path d="M-118,-46 q-50,-10 -56,20 q-6,26 -40,20" stroke="${INK}" stroke-width="16" fill="none" stroke-linecap="round"/><path d="M-118,-46 q-50,-10 -56,20 q-6,26 -40,20" stroke="#7d88b3" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M-126,-26 q-6,-88 80,-94 h62 q104,6 114,94z" fill="#eef2ff" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><path d="M28,-118 q-10,48 8,88" stroke="#aab3c5" stroke-width="5" fill="none"/><path d="M-110,-46 h224" stroke="#3df5ff" stroke-width="8"/>`, -226, -128, 364, 128],
  turret: [`<circle r="29" fill="#3b4358" stroke="${INK}" stroke-width="6"/><path d="M-13,-17 v34 M0,-21 v42 M13,-17 v34" stroke="#8a93a6" stroke-width="5"/>`, -34, -34, 68, 68],
  barrel: [`${rr(14, -14, 80, 28, 8, '#8a93a6')}${rr(88, -19, 18, 38, 6, '#5b678f')}`, 8, -24, 104, 48],
  wheel: [`<circle r="21" fill="#23233a" stroke="${INK}" stroke-width="5"/><path d="M-9,0 h18 M0,-9 v18" stroke="#8a93a6" stroke-width="5"/>`, -26, -26, 52, 52],
  note0: [note('#ff9fc4'), 0, -4, 130, 26], note1: [note('#8fe0c8'), 0, -4, 130, 26], note2: [note('#9fc4ff'), 0, -4, 130, 26],
  cable: [`${rr(3, 0, 164, 26, 13, '#7d88b3', 6)}${rr(10, 5, 28, 16, 4, '#c9d2e6', 4)}${rr(132, 5, 28, 16, 4, '#c9d2e6', 4)}<path d="M46,13 h76" stroke="#aab3d8" stroke-width="6" stroke-dasharray="10 7"/>`, 0, -4, 170, 34],
  printer: [`<g stroke-linejoin="round"><path d="M-190,-470 h380 l-30,-130 h-320z" fill="#fff" stroke="${INK}" stroke-width="7"/><path d="M-120,-570 h210 M-128,-540 h228 M-136,-510 h160" stroke="#aab3c5" stroke-width="9"/>${rr(-280, -480, 560, 320, 34, '#dfe5f2', 8)}${rr(-280, -480, 560, 84, 30, '#5b678f', 8)}${rr(-240, -374, 226, 80, 12, '#17351f')}</g>`, -290, -610, 580, 460],
  eyes: [`<circle cx="-56" r="38" fill="#fff" stroke="${INK}" stroke-width="6"/><circle cx="56" r="38" fill="#fff" stroke="${INK}" stroke-width="6"/>`, -100, -44, 200, 88],
  leg: [`<path d="M0,-180 v150" stroke="${INK}" stroke-width="44"/><path d="M0,-180 v150" stroke="#7d88b3" stroke-width="28"/>${rr(-50, -44, 100, 44, 12, '#5b678f')}`, -56, -184, 112, 188],
  mouthOpen: [`<path d="M-150,-46 h300 v78 q0,16 -16,16 h-268 q-16,0 -16,-16z" fill="${INK}"/><path d="M-138,-46 l23,32 23,-32 23,32 23,-32 23,32 23,-32 23,32 23,-32 23,32 23,-32 23,32 23,-32z" fill="#fff"/><path d="M-90,48 q20,-34 60,-12 q30,-30 62,4 q24,-16 40,8z" fill="#fff" stroke="#c9d2e6" stroke-width="4"/>`, -156, -52, 312, 106],
  mouthShut: [`${rr(-150, -14, 300, 26, 13, INK, 0)}<path d="M-120,-1 h240" stroke="#5b678f" stroke-width="6" stroke-dasharray="16 10"/>`, -156, -20, 312, 40],
  burst: [`<path d="M0,-46 L11,-16 40,-28 22,-3 48,14 16,15 14,46 -4,20 -30,38 -20,10 -48,2 -20,-10 -32,-36 -9,-19z" fill="#fff" stroke="${INK}" stroke-width="4"/><circle r="17" fill="#ff9f45"/>`, -54, -54, 108, 108],
  flash: ['<path d="M0,-12 L34,-20 24,-6 48,0 24,6 34,20 0,12z" fill="#e8ffff" stroke="#3df5ff" stroke-width="4" stroke-linejoin="round"/>', -4, -26, 58, 52],
};
function note(c: string): string { return `${rr(3, 0, 124, 18, 4, c, 5)}<path d="M96,2 h28 l-10,14 h-18z" fill="#fff" opacity=".45"/>`; }

const layers: Record<'far' | 'near', string> = {
  // A desk at dusk: a screen, books and pens, far off and out of focus.
  far: `<g fill="#35567a" opacity=".75"><path d="M60,900 V260 q0,-20 20,-20 h80 q20,0 20,20 V900z"/><path d="M190,900 V390 h100 V900z"/><path d="M1420,900 V330 h120 V900z"/><path d="M1310,900 V440 h100 V900z"/></g><rect x="390" y="110" width="820" height="470" rx="22" fill="#2b4568"/><rect x="414" y="134" width="772" height="412" rx="8" fill="#7cc3d6"/><g fill="#fff" opacity=".3"><rect x="450" y="170" width="280" height="170" rx="10"/><rect x="760" y="170" width="390" height="28" rx="10"/><rect x="760" y="220" width="320" height="18" rx="9"/><rect x="760" y="254" width="360" height="18" rx="9"/><rect x="450" y="370" width="700" height="140" rx="10"/></g><path d="M740,580 h120 l30,150 h-180z" fill="#2b4568"/><g fill="#44698c"><rect x="0" y="640" width="1600" height="260"/></g>`,
  near: `<path d="M0,720 q200,-60 400,10 t400,-10 t400,10 t400,-10 V900 H0z" fill="#3a6072"/><path d="M0,752 q200,-110 400,-10 t400,10 t400,-30 t400,30" stroke="#29475c" stroke-width="16" fill="none"/><g fill="#29475c"><path d="M250,740 v-150 q0,-14 14,-14 h70 q14,0 14,14 v150z"/><path d="M272,576 l-14,-120 18,-6 16,126z M306,576 l10,-150 18,2 -6,148z"/><rect x="980" y="640" width="250" height="34" rx="6"/><rect x="1000" y="604" width="220" height="36" rx="6"/><rect x="970" y="674" width="270" height="60" rx="6"/></g>`,
};

interface Made { c: HTMLCanvasElement; x: number; y: number; w: number; h: number }
const loaded = new Map<string, HTMLImageElement>();
const made = new Map<string, Made>();
let scale = 1;

const picture = (svg: string, x: number, y: number, w: number, h: number): Promise<HTMLImageElement> =>
  image('data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${x} ${y} ${w} ${h}">${svg}</svg>`));
export async function loadArt(): Promise<void> {
  await Promise.all([
    ...Object.entries(ART).map(async ([id, a]) => { loaded.set(id, await picture(...a)); }),
    ...Object.entries(layers).map(async ([id, svg]) => { loaded.set(id, await picture(svg, 0, 0, 1600, 900)); }),
  ]);
}
/** Makes the pictures anew for `k` screen pixels to one of the world's. */
export function sizeArt(k: number): void {
  const want = Math.min(2.2, Math.max(0.6, k));
  if (Math.abs(want / scale - 1) < 0.08 && made.size) return;
  scale = want;
  made.clear();
}
function get(id: string): Made {
  let m = made.get(id);
  if (m) return m;
  const layer = id === 'far' || id === 'near';
  const [x, y, w, h] = layer ? [0, 0, 1600, 900] : (ART[id].slice(1) as [number, number, number, number]);
  // The background is soft anyway.
  const k = layer ? Math.min(1, scale) : scale;
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * k);
  c.height = Math.ceil(h * k);
  c.getContext('2d')!.drawImage(loaded.get(id)!, 0, 0, c.width, c.height);
  m = { c, x, y, w, h };
  made.set(id, m);
  return m;
}
/** Draws `id` with its point at 0, 0 of wherever `g` stands. */
export function put(g: CanvasRenderingContext2D, id: string): void { const m = get(id); g.drawImage(m.c, m.x, m.y, m.w, m.h); }
export function putAt(g: CanvasRenderingContext2D, id: string, x: number, y: number, turn = 0, kx = 1, ky = Math.abs(kx)): void {
  g.save();
  g.translate(x, y);
  if (turn) g.rotate(turn);
  if (kx !== 1 || ky !== 1) g.scale(kx, ky);
  put(g, id);
  g.restore();
}
/** Above these both are empty, and that much of the screen need not be gone over. */
const EMPTY = { far: 100, near: 400 };
/** A strip of the background, 1600 wide and repeated. */
export function strip(g: CanvasRenderingContext2D, id: 'far' | 'near', from: number, w: number, y: number): void {
  const m = get(id), { width, height } = m.c, top = Math.floor((EMPTY[id] * height) / 900), from0 = y + (top * 900) / height;
  for (let x = -(((from % 1600) + 1600) % 1600); x < w; x += 1600) g.drawImage(m.c, 0, top, width, height - top, x, from0, 1601, 900 - (top * 900) / height);
}

/** A key of the keyboard, drawn once for each letter. */
export function key(g: CanvasRenderingContext2D, text: string, sinks: boolean, x: number, y: number, w: number): void {
  const id = `key-${text}-${sinks}-${w}`;
  let m = made.get(id);
  if (!m) {
    const c = document.createElement('canvas');
    c.width = Math.ceil(w * scale);
    c.height = Math.ceil(300 * scale);
    const q = c.getContext('2d')!;
    q.scale(scale, scale);
    const box = (a: number, b: number, cw: number, h: number, r: number, f: string, line = 5) => { q.beginPath(); q.roundRect(a, b, cw, h, r); q.fillStyle = f; q.fill(); if (line) { q.lineWidth = line; q.strokeStyle = INK; q.stroke(); } };
    box(2.5, 8, w - 5, 330, 16, sinks ? '#7fb3a9' : '#c9b999');
    box(9, 2.5, w - 18, 122, 14, sinks ? '#bfe3dc' : '#f3ead9');
    q.fillStyle = sinks ? '#3f7469' : '#6b6250';
    q.font = '800 42px system-ui, sans-serif';
    q.fillText(text, 30, 58);
    if (sinks) { q.lineWidth = 6; q.strokeStyle = '#3f7469'; q.beginPath(); q.moveTo(w - 56, 34); q.lineTo(w - 42, 48); q.lineTo(w - 28, 34); q.moveTo(w - 56, 54); q.lineTo(w - 42, 68); q.lineTo(w - 28, 54); q.stroke(); }
    m = { c, x: 0, y: 0, w, h: 300 };
    made.set(id, m);
  }
  g.drawImage(m.c, x, y, w, 300);
  g.fillStyle = sinks ? '#7fb3a9' : '#c9b999';
  g.fillRect(x + 5, y + 299, w - 10, 700);
}
export function ruler(g: CanvasRenderingContext2D, x: number, y: number, w: number): void {
  g.beginPath();
  g.roundRect(x, y, w, 32, 7);
  g.fillStyle = '#e9c69a';
  g.fill();
  g.lineWidth = 5;
  g.strokeStyle = INK;
  g.stroke();
  g.lineWidth = 3;
  g.beginPath();
  for (let i = 1; i * 26 < w - 14; i++) { g.moveTo(x + i * 26, y + 2); g.lineTo(x + i * 26, y + (i % 5 ? 11 : 19)); }
  g.stroke();
}
