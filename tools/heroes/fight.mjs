// The blows of the side-scroller "Close All": every hero has its own, so each is drawn for itself.
// These pictures are larger than the others, because a kick or a rod reaches far. `draw.mjs --fight` draws them.
// Each hero is put together from a body, a head and limbs that end where a pose says:
//   b, h     how far the body and the head bend forward, in degrees
//   at       where the whole of it is moved to; whole: turns all of it around its middle
//   nf, ff   near and far foot: x, y, turned by
//   nh, fh   near and far hand: x, y, and how much the elbow bends
//   low      how much of its height is left when it crouches; shift: moves it once it has been turned
import { readFileSync } from 'node:fs';
import { E, G, K, P, PINK, R, RED, S, W, eye, fuzz } from './lib.mjs';
import { badgerBody, badgerKey, turnLetters } from './moves.mjs';

/** The pictures: `W` by `H` pixels, with the feet at pixel FX, FY. */
export const FIGHT = { W: 104, H: 88, FX: 44, FY: 82 };
export const svg = (s) => `<svg xmlns="http://www.w3.org/2000/svg" width="1040" height="880" viewBox="-190 -250 1040 880">${s}</svg>`;

const rad = Math.PI / 180;
const about = ([x, y], deg, [cx, cy]) => { const [c, s] = [Math.cos(deg * rad), Math.sin(deg * rad)]; return [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]; };
export const limb = ([x0, y0], [x1, y1], bend, c, w) => { const d = Math.hypot(x1 - x0, y1 - y0) || 1; return S(`M${x0},${y0} Q${(x0 + x1) / 2 - ((y1 - y0) / d) * bend},${(y0 + y1) / 2 + ((x1 - x0) / d) * bend} ${x1},${y1}`, c, w); };

/** `r` says how the parts of one hero look and where they hang together. */
function put(r, p) {
  const [dx, dy] = p.at ?? [0, 0];
  const move = (q) => [q[0] + dx, q[1] + dy];
  const on = (q) => move(about(q, p.b ?? 0, r.hip));
  const body = (s) => G(`translate(${dx},${dy}) rotate(${p.b ?? 0},${r.hip})`, s);
  const foot = (q, far) => limb(on(far ? [r.hip[0] + 34, r.hip[1]] : r.hip), q, p.knee ?? -24, far ? r.dark : r.leg, r.thick) + G(`translate(${q[0]},${q[1]}) rotate(${q[2] ?? 0})`, r.foot(far));
  const arm = (q, far) => (q ? limb(on(far ? r.farShoulder : r.shoulder), q, q[2] ?? 26, far ? r.dark : r.arm, r.wrist) : '');
  const ff = p.ff ?? [r.feet[1] + dx * 0.4, 540];
  const nf = p.nf ?? [r.feet[0] + dx * 0.4, 540];
  const s = (p.back ?? '') + arm(p.fh, true) + (p.fh ? G(`translate(${p.fh[0]},${p.fh[1]}) rotate(${p.fh[3] ?? 0})`, r.hand(true)) : '') +
    (p.behind ? p.behind() : '') + body(r.tail(p)) + foot(ff, true) + foot(nf, false) + body(r.torso(p) + G(`rotate(${p.h ?? 0},${r.neck})`, r.head(p))) +
    (p.hold ? p.hold() : '') + arm(p.nh, false) + (p.nh ? G(`translate(${p.nh[0]},${p.nh[1]}) rotate(${p.nh[3] ?? 0})`, r.hand(false)) : '') + (p.front ? p.front() : '');
  const all = p.whole ? G(`translate(${p.shift ?? '0,0'}) rotate(${p.whole},${r.middle})`, s) : s;
  // `low` presses it down: somebody who crouches.
  return G(`translate(250,560) scale(${r.size * (p.low ? 1.06 : 1)},${r.size * (p.low ?? 1)}) translate(-250,-560)`, p.flip ? G('translate(480,0) scale(-1,1)', all) : all);
}

// ---- honey badger: a key on a stick, teeth and claws ------------------------------------------------------
const PAW = '#403c4c';
const badger = {
  size: 1, hip: [220, 530], neck: [215, 440], shoulder: [262, 472], farShoulder: [286, 470], middle: [230, 440], feet: [196, 262], thick: 40, wrist: 34, leg: K, dark: '#17151c', arm: PAW,
  foot: (far) => E(8, 4, 40, 20, far ? '#17151c' : K) + R(20, 6, 10, 12, 3, W) + R(36, 6, 9, 12, 3, W),
  hand: () => R(-19, -16, 38, 32, 10, PAW),
  tail: (p) => (p.ball ? '' : G(`rotate(${p.wag ?? 0},150,540)`, badgerBody('tail'))),
  torso: () => badgerBody('torso'),
  // Teeth, when it bites.
  head: (p) => badgerBody('head') + (p.jaw ? P(`M300,396 L${398 + p.jaw * 0.2},${392 - p.jaw * 0.2} L396,${432 + p.jaw} L300,440Z`, RED) + P(`M316,392 h84 l-12,24 l-16,-18 l-16,20 l-16,-20 l-14,18Z`, W) + P(`M312,${440 + p.jaw * 0.7} h80 l-12,-24 l-16,18 l-16,-20 l-16,20 l-14,-16Z`, W) : ''),
};
/** Both paws on the stick at x, y, the key turned by `r` from pointing up. */
const swung = (x, y, r, k = 1.15) => ({ hold: () => badgerKey(x, y, r, k), nh: [x, y, 20], fh: [x + Math.sin(r * rad) * 30, y - Math.cos(r * rad) * 30, 16] });
const B = {
  poke0: { b: -10, at: [-20, 0], ...swung(190, 480, 76, 1.05), nf: [170, 540], ff: [282, 540] },
  poke1: { b: 16, at: [50, 0], ...swung(400, 440, 90, 1.2), nf: [150, 540], ff: [350, 540] },
  scoop0: { b: 24, at: [30, 10], h: 6, ...swung(330, 500, 128), nf: [170, 540], ff: [330, 540] },
  scoop1: { b: -14, at: [40, -10], h: -14, ...swung(360, 400, 24, 1.25), nf: [210, 540], ff: [330, 540] },
  bite0: { b: -16, at: [-30, 10], h: -18, jaw: 60, nh: [330, 420, -20], fh: [350, 470, 20], nf: [150, 540], ff: [270, 540], back: G('translate(-10,60)', badgerKey(150, 430, -70)) },
  bite1: { b: 44, at: [130, 0], h: -40, jaw: 26, nh: [500, 500, 20], fh: [520, 440, -10], nf: [130, 540, 30], ff: [240, 540, 10], back: badgerKey(200, 440, -98) },
  spin1: { b: 6, at: [20, 0], ...swung(370, 460, 92, 1.3), nf: [190, 540], ff: [310, 540] },
  spin2: { b: 6, at: [20, 0], flip: true, ...swung(370, 460, 84, 1.3), nf: [200, 540], ff: [290, 540] },
  over0: { b: -26, at: [10, -40], h: -10, ...swung(240, 330, -38, 1.35), nf: [190, 520, 20], ff: [290, 510, 10] },
  over1: { b: 38, at: [60, 6], h: -10, ...swung(400, 480, 104, 1.45), nf: [140, 540], ff: [330, 540] },
  golf0: { b: 14, at: [-10, 10], h: 4, flip: false, ...swung(210, 510, -112, 1.2), nf: [160, 540], ff: [310, 540] },
  golf1: { b: -24, at: [40, -50], h: -20, ...swung(330, 330, 4, 1.4), nf: [210, 530, 30], ff: [320, 500, 10] },
  air1: { b: 26, at: [20, -50], h: -6, ...swung(370, 450, 118, 1.2), nf: [170, 500, 40], ff: [250, 520, 30] },
  air2: { b: -20, at: [20, -50], h: -16, ...swung(350, 370, 30, 1.2), nf: [230, 510, 10], ff: [330, 490, -10] },
  ball: { b: 60, at: [30, -70], h: 30, ball: true, ...swung(330, 480, 120, 1.05), nf: [270, 480, -40], ff: [310, 460, -40] },
  dive: { b: 60, at: [0, -120], h: -6, ...swung(360, 450, 156, 1.35), nf: [120, 360, 80], ff: [170, 330, 70] },
  sweep0: { b: -20, at: [-30, 6], h: 4, ...swung(170, 450, -84, 1.6), nf: [140, 540], ff: [280, 540] },
  sweep1: { b: 26, at: [60, 6], ...swung(410, 460, 96, 1.7), nf: [140, 540], ff: [370, 540] },
  drill: { b: -8, at: [10, -40], h: -16, ...swung(290, 330, 2, 1.3), nf: [220, 530, 50], ff: [260, 520, 50] },
  // Gathering strength, and letting it out.
  charge: { b: 12, at: [6, 24], h: 12, ...swung(300, 520, 62, 1.15), nf: [160, 540], ff: [320, 540] },
  power: { b: -22, at: [10, -16], h: -22, jaw: 34, wag: 20, nh: [350, 300, -30], fh: [120, 360, 40], front: () => badgerKey(350, 300, 26, 1.3), nf: [170, 540, -6], ff: [310, 540, 6] },
  dig: { b: 104, at: [40, -20], h: -14, wag: -30, nh: [330, 560, 20], fh: [380, 550, 10], nf: [170, 460, 60], ff: [210, 420, 60] },
};

// ---- kangaroo: fists, long feet and a tail it can stand on --------------------------------------------------
const kc = '#c9603a', kd = '#8f3b1e', kl = '#f6cfa5', RG = '#e5283b';
const kangaroo = {
  size: 0.82, hip: [240, 480], neck: [240, 310], shoulder: [240, 366], farShoulder: [282, 360], middle: [250, 330], feet: [220, 300], thick: 56, wrist: 42, leg: kd, dark: '#6e2c15', arm: kc,
  foot: (far) => P('M-34,14 q-4,-36 40,-36 q74,0 84,30 q2,10 -10,10 h-104 q-10,0 -10,-4Z', far ? '#6e2c15' : kd),
  hand: (far) => R(-46, -26, 34, 52, 8, W) + E(8, 0, 54, 48, far ? '#c01d30' : RG) + E(-6, 28, 24, 16, RED),
  tail: (p) => S(p.tail ?? 'M210,490 Q100,470 60,520 Q36,546 -20,540', kc, 46),
  torso: () => P('M214,290 Q130,380 140,470 Q152,530 246,530 Q340,526 346,460 Q344,380 296,300Z', kc) + P('M276,320 Q340,400 336,470 L280,480 Q276,400 256,330Z', kl) + G('translate(312,424)', E(-20, -44, 11, 30, kc) + E(20, -44, 11, 30, kc) + E(0, 0, 42, 34, kc) + E(0, 14, 22, 14, kl) + R(-24, -12, 14, 16, 2, '#17151c') + R(10, -12, 14, 16, 2, '#17151c')) + P('M250,446 Q300,466 346,446 Q350,526 268,524 Q238,500 250,446Z', kd) + S('M254,450 Q300,470 342,450', kl, 9),
  head: (p) => G(`rotate(${p.ears ?? 0},230,130)`, P('M226,130 Q220,-10 252,-46 Q306,0 292,130Z', kd) + P('M150,150 Q110,0 146,-46 Q222,-10 238,120Z', kc) + P('M168,110 Q140,16 154,-12 Q198,16 212,104Z', PINK)) +
    P('M136,190 Q140,86 250,84 Q330,88 350,170 Q410,190 432,232 Q438,282 380,290 Q320,320 240,316 Q136,296 136,190Z', kc) + P('M430,226 Q380,206 336,240 Q312,290 330,304 Q360,300 380,290 Q438,282 430,226Z', kl) + E(424, 222, 26, 20, K) + eye(294, 172, 42, 1, { skin: kc, iris: '#ffb01f', dx: 8, slant: -0.6, lid: 0.36 }) + S('M352,278 Q390,276 410,262', K, 9),
};
const BEHIND = 'M210,490 Q110,500 40,430 Q0,380 -40,390';
const PROP = 'M200,480 Q110,500 70,580';
const KA = {
  guard: { b: -8, at: [-20, 0], h: 6, nh: [330, 330, 50], fh: [370, 300, 40], ears: -4 },
  jab: { b: 10, at: [30, 0], ears: -14, nh: [330, 380, 50], fh: [610, 330, 0], ff: [350, 540] },
  cross: { b: 20, at: [60, 0], h: -6, ears: -20, nh: [670, 350, 0], fh: [390, 350, 50], nf: [180, 540, 14], ff: [380, 540] },
  hook: { b: 24, at: [60, 30], h: -14, ears: -20, nh: [560, 440, 60, -20], fh: [400, 370, 40], nf: [180, 540, 14], ff: [390, 540] },
  knee: { b: -12, at: [60, -30], h: 6, ears: -24, nh: [220, 330, 50], fh: [400, 230, 40], nf: [470, 520, 60], ff: [270, 540], knee: -150 },
  tail0: { b: 30, at: [20, 30], h: -20, flip: true, nh: [360, 440, 40], fh: [400, 400, 40], ears: -10, tail: 'M210,490 Q90,500 20,470 Q-40,450 -90,470' },
  tail1: { b: 34, at: [10, 40], h: -24, flip: true, nh: [350, 460, 40], fh: [400, 420, 40], ears: -30, tail: 'M210,490 Q60,540 -60,520 Q-160,500 -230,510' },
  coil: { b: -26, at: [-40, 20], h: 16, nh: [280, 360, 50], fh: [330, 340, 50], nf: [330, 470, -30], ff: [370, 440, -30], knee: -60, tail: PROP, ears: 6 },
  kick2: { b: -58, at: [-10, -10], h: 40, nh: [150, 400, -40], fh: [260, 260, 20], nf: [610, 400, -64], ff: [600, 340, -64], knee: 0, tail: 'M200,480 Q120,520 100,600', ears: -36 },
  upper0: { b: 26, at: [10, 60], h: -20, nh: [340, 520, 40], fh: [380, 400, 40], ears: 0 },
  upper1: { b: -18, at: [40, -60], h: -20, nh: [450, 60, -40, -80], fh: [350, 420, 40], nf: [210, 540, 60], ff: [300, 480, 20], tail: 'M210,490 Q130,560 60,600', ears: 14 },
  akick1: { b: -24, at: [10, -80], h: 16, nh: [250, 330, 40], fh: [330, 300, 40], nf: [600, 350, -50], ff: [260, 500, 20], knee: -10, tail: BEHIND, ears: -20 },
  akick2: { b: -14, at: [20, -80], h: 12, nh: [240, 340, 40], fh: [380, 260, 40], nf: [230, 500, 40], ff: [610, 440, -80], knee: 0, tail: BEHIND, ears: -24 },
  axe0: { b: -34, at: [10, -100], h: 20, nh: [230, 330, 40], fh: [300, 290, 40], nf: [510, 130, -90], ff: [250, 480, 30], knee: 0, tail: PROP },
  axe1: { b: 20, at: [20, -100], h: -10, nh: [180, 280, -30], fh: [430, 260, 20], nf: [550, 530, 40], ff: [180, 440, 40], knee: 0, tail: BEHIND, ears: 20 },
  stomp: { b: -4, at: [0, -130], h: 14, nh: [170, 230, -40], fh: [410, 220, 40], nf: [260, 540, 8], ff: [330, 540, 8], knee: 0, tail: 'M210,490 Q120,430 90,320', ears: 26 },
  charge: { b: 14, at: [0, 50], h: 14, ears: 16, nh: [300, 450, 60], fh: [360, 430, 50], nf: [190, 540], ff: [330, 540], tail: 'M210,490 Q90,520 30,480 Q-20,440 -40,380' },
  power: { b: -18, at: [0, -20], h: -22, ears: 10, nh: [70, 340, 50, -40], fh: [430, 180, -50, -70], nf: [180, 540, -4], ff: [330, 540, 4], tail: BEHIND },
  fly: { b: -66, at: [40, -60], h: 44, nh: [180, 320, -40], fh: [330, 280, 40], nf: [650, 420, -76], ff: [420, 480, -30], knee: -10, tail: BEHIND, ears: -40 },
  mega: { b: 32, at: [100, 10], h: -20, ears: -30, nh: [620, 360, 0], fh: [330, 440, 40], nf: [150, 540, 20], ff: [430, 540], front: () => G('translate(690,360) scale(1.7)', R(-52, -30, 28, 60, 8, W) + E(0, 0, 54, 50, RG) + E(-8, 30, 26, 17, RED)) },
};

// ---- gorilla: weight, arms like trees and the enter key ------------------------------------------------------
const gc = '#4f557c', gd = '#33375a', gf = '#a7adc4', KG = '#b0a89e';
const enter = (x, y, r, k = 1) => G(`translate(${x},${y}) rotate(${r}) scale(${k})`, P('M-160,-70 q0,-20 20,-20 h280 q20,0 20,20 v160 q0,20 -20,20 h-120 q-20,0 -20,-20 v-60 h-140 q-20,0 -20,-20Z', KG) + P('M-148,-84 H148 V80 H12 V8 H-148Z', W) + S('M96,-46 V34 H44 M70,8 L42,34 L70,60', RED, 18) + S('M-116,-38 H-20', '#2f5fe0', 18));
const gorilla = {
  size: 0.84, hip: [240, 490], neck: [262, 340], shoulder: [220, 370], farShoulder: [310, 370], middle: [250, 360], feet: [196, 316], thick: 84, wrist: 78, leg: gd, dark: '#2a2e4c', arm: gc,
  foot: (far) => R(-46, -26, 100, 46, 22, far ? '#2a2e4c' : gd),
  hand: (far) => R(-52, -44, 104, 88, 34, far ? '#2a2e4c' : gd) + (far ? '' : S('M12,-24 h26 M14,0 h28 M12,24 h26', gf, 9)),
  tail: () => '',
  torso: (p) => fuzz(226, 420, 146, 116, 20, 12, gc) + (p.chest ? E(300, 420, 74, 80, gf) + S('M250,392 Q300,420 352,392', '#7d84a2', 12) : ''),
  head: (p) => fuzz(276, 254, 126, 114, 20, 10, gc) + P('M300,196 Q388,176 396,234 Q392,262 392,280 Q430,330 372,356 Q300,366 272,336 Q262,280 300,196Z', gf) + eye(342, 236, 38, 1, { skin: gf, iris: '#ff7a3d', dx: 8, slant: -0.6, lid: 0.36 }) + S('M290,206 L386,222', gd, 22) +
    (p.roar ? R(312, 290, 104, 74, 24, '#4b1020') + R(324, 298, 80, 18, 6, W) + R(328, 338, 72, 16, 6, W) : R(320, 298, 88, 42, 16, '#4b1020') + R(330, 306, 68, 26, 6, W) + S('M362,306 V332', '#4b1020', 9)) +
    G('translate(210,146) rotate(-20)', P('M0,0 Q-64,-54 -70,-8 Q-70,44 0,0Z M0,0 Q64,-54 70,-8 Q70,44 0,0Z', '#ff6fa5') + E(0, -2, 18, 18, '#e0407f')),
};
const GO = {
  back0: { b: -14, at: [-20, 0], h: 10, nh: [80, 300, 60], fh: [430, 440, 40] },
  back1: { b: 18, at: [60, 0], h: -10, nh: [640, 360, -40], fh: [220, 470, 40], nf: [170, 540], ff: [390, 540] },
  butt0: { b: -30, at: [-40, 0], h: -14, nh: [90, 430, 40], fh: [230, 460, 30], nf: [170, 540], ff: [300, 540] },
  butt1: { b: 48, at: [120, 20], h: -16, nh: [90, 340, -40], fh: [160, 260, -30], nf: [150, 540], ff: [370, 540] },
  over0: { b: -20, at: [0, -50], h: -10, roar: true, nh: [250, 40, -40], fh: [340, 50, 40], nf: [200, 540, 10], ff: [310, 520] },
  over1: { b: 38, at: [60, 26], h: -26, nh: [620, 500, -50, 90], fh: [660, 440, -40], nf: [150, 540], ff: [350, 540] },
  bump0: { b: -8, at: [-60, 10], h: 12, nh: [30, 380, 50], fh: [160, 470, 40], nf: [100, 540], ff: [240, 540] },
  bump1: { b: -30, at: [150, -20], h: 10, chest: true, roar: true, nh: [100, 270, -40], fh: [230, 240, -40], nf: [190, 540, 20], ff: [430, 510, -20] },
  scoop0: { b: 40, at: [40, 40], h: -26, nh: [420, 530, 30], fh: [500, 510, 30], nf: [160, 540], ff: [330, 540] },
  scoop1: { b: -26, at: [30, -40], h: -14, roar: true, nh: [500, 40, 60], fh: [560, 130, 50], nf: [200, 540, 10], ff: [330, 520] },
  air1: { b: 26, at: [20, -90], h: -10, nh: [580, 440, -50], fh: [180, 260, -40], nf: [150, 480, 40], ff: [250, 520, 20] },
  air2: { b: 40, at: [20, -90], h: -20, roar: true, nh: [540, 540, -20, 90], fh: [590, 500, -20], nf: [110, 450, 50], ff: [190, 500, 40] },
  flop: { b: 86, at: [40, -120], h: -76, roar: true, chest: true, nh: [560, 250, 30], fh: [500, 520, 30], nf: [20, 370, 70], ff: [40, 440, 70] },
  grab: { b: 24, at: [60, 0], h: -20, nh: [620, 420, 40], fh: [630, 310, -40], nf: [160, 540], ff: [370, 540] },
  lift: { b: -14, at: [10, -10], h: -20, roar: true, nh: [220, 50, -30], fh: [370, 40, 30], nf: [180, 540], ff: [330, 540] },
  throw0: { b: -24, at: [-20, 0], h: -6, nh: [150, 90, -40], fh: [330, 70, 40], front: () => enter(220, -20, -30, 0.9) },
  throw1: { b: 34, at: [80, 0], h: -16, roar: true, nh: [640, 330, -20], fh: [170, 420, 40], nf: [140, 540], ff: [400, 540] },
  pound1: { b: 40, at: [30, 40], h: -30, nh: [590, 520, -40, 90], fh: [400, 110, 40], nf: [150, 540], ff: [310, 540] },
  pound2: { b: 40, at: [30, 40], h: -30, roar: true, nh: [250, 110, -50], fh: [640, 510, -30, 90], nf: [150, 540], ff: [310, 540] },
  roar: { b: -16, at: [0, -10], h: -20, roar: true, chest: true, nh: [370, 420, 110], fh: [470, 340, 60], nf: [170, 540], ff: [340, 540] },
  charge: { b: 20, at: [10, 50], h: -4, nh: [330, 510, 60], fh: [430, 480, 50], nf: [160, 540], ff: [350, 540] },
  power: { b: -20, at: [0, -16], h: -24, roar: true, chest: true, nh: [10, 330, 60], fh: [490, 160, -60], nf: [170, 540], ff: [340, 540] },
  tackle: { b: 56, at: [90, 10], h: -34, nh: [390, 470, 60], fh: [220, 300, -40], nf: [90, 530, 40], ff: [340, 540] },
};

// ---- fox: a fishing rod like a whip, a tail like a fan, quick feet --------------------------------------------
const fc = '#f2622a', fd = '#c23f12', WOOD = '#8a5a2b';
const fox = {
  size: 0.86, hip: [240, 500], neck: [240, 390], shoulder: [250, 430], farShoulder: [290, 430], middle: [260, 380], feet: [214, 280], thick: 44, wrist: 36, leg: fc, dark: fd, arm: fd,
  foot: (far) => E(10, 4, 46, 22, far ? '#17151c' : K),
  hand: () => E(0, 0, 27, 25, K),
  tail: (p) => G(`translate(${p.brush?.[0] ?? 0},${p.brush?.[1] ?? 0}) rotate(${p.brush?.[2] ?? 0},200,510) translate(500,0) scale(-1,1)`, P('M300,526 Q470,560 494,420 Q510,300 420,240 Q430,330 380,380 Q330,420 300,526Z', fc) + P('M494,420 Q510,300 420,240 Q426,300 408,340 L440,344 L446,380 L478,384 L484,430Z', W)),
  torso: () => E(240, 462, 84, 82, fc) + P('M262,392 Q326,410 322,480 Q306,536 276,530 L284,490 L256,480Z', W),
  head: () => P('M236,150 Q250,40 286,26 Q330,80 326,170Z', fd) + P('M258,80 Q268,36 286,26 Q308,50 318,88Z', K) +
    P('M120,250 Q110,120 236,116 Q330,120 356,220 Q420,250 484,304 Q486,330 450,332 Q360,340 316,376 Q230,410 160,366 Q122,330 120,250Z', fc) + P('M480,304 Q410,276 330,290 Q236,286 214,370 Q270,398 316,376 Q360,340 450,332 Q486,330 480,304Z', W) +
    P('M128,210 Q110,60 146,26 Q220,66 240,150Z', fc) + P('M126,100 Q124,46 146,26 Q186,48 206,86Z', K) + P('M156,176 Q144,110 154,92 Q190,118 206,150Z', PINK) + eye(306, 226, 40, 1, { skin: fc, iris: '#3fd6a0', dx: 8, lid: 0.4, slant: -0.5 }) + E(480, 302, 24, 20, K) + S('M352,346 Q400,352 440,334', K, 9),
};
/** The rod in the near paw at x, y, turned by `r` from pointing up, bent by `bend`. */
const rod = (x, y, r, bend = 0, long = 330) => ({ nh: [x, y, 24], hold: () => G(`translate(${x},${y}) rotate(${r})`, S(`M0,70 L0,0 Q0,${-long * 0.6} ${bend},${-long}`, WOOD, 18) + S(`M0,66 L0,-20`, '#5b3a1a', 24) + E(16, 30, 18, 18, '#c3cad8') + E(bend, -long, 11, 11, '#ffffff')) });
const FO = {
  flick0: { b: -10, at: [-20, 0], h: 4, ...rod(200, 380, -56, -40), fh: [340, 460, 20], brush: [0, 0, 10] },
  flick1: { b: 16, at: [40, 0], h: -8, ...rod(430, 420, 88, 30, 370), fh: [200, 440, 30], nf: [170, 540], ff: [360, 540], brush: [0, 0, -14] },
  lash0: { b: 26, at: [30, 20], h: -10, ...rod(400, 500, 118, -30), fh: [250, 520, 20], nf: [180, 540], ff: [340, 540] },
  lash1: { b: -12, at: [40, -20], h: -10, ...rod(430, 320, 40, 70, 370), fh: [220, 440, 30], nf: [230, 540, 10], ff: [330, 530], brush: [0, 0, 20] },
  tail0: { b: 24, at: [10, 10], h: -16, flip: true, fh: [370, 470, 20], ...rod(330, 500, 60, 0, 230), brush: [0, 0, 20] },
  tail1: { b: 32, at: [-30, 10], h: -20, flip: true, fh: [350, 480, 20], ...rod(320, 500, 70, 0, 230), brush: [-4, 0, -66], nf: [260, 540], ff: [330, 540] },
  slide: { b: -58, at: [30, 50], h: 52, fh: [120, 430, 30], ...rod(170, 370, -80, 30, 250), nf: [560, 540, 0], ff: [430, 500, 30], knee: -20, brush: [-20, -30, -26] },
  crack0: { b: -30, at: [-10, -30], h: 4, ...rod(180, 300, -84, -110, 350), fh: [310, 330, 30], nf: [200, 540, 10], ff: [330, 520, -10], brush: [0, 0, 30] },
  crack1: { b: 40, at: [90, 10], h: -26, ...rod(500, 430, 104, 90, 380), fh: [230, 330, -30], nf: [150, 540, 10], ff: [430, 540], brush: [0, 0, -30] },
  reel0: { b: 30, at: [30, 20], h: -18, ...rod(420, 490, 100, 60, 350), fh: [370, 520, 20], nf: [180, 540], ff: [350, 540] },
  reel1: { b: -36, at: [-10, -30], h: 4, ...rod(330, 250, 16, 120, 380), fh: [360, 300, 30], nf: [240, 540, 20], ff: [360, 530, -10], brush: [0, 0, 34] },
  prop1: { b: 4, at: [10, -80], h: -6, ...rod(370, 420, 90, 0, 360), fh: [240, 480, 20], nf: [200, 500, 40], ff: [280, 490, 30], brush: [0, 0, -20] },
  prop2: { b: 4, at: [10, -80], h: -6, ...rod(370, 420, 14, 0, 360), fh: [240, 480, 20], nf: [210, 500, 40], ff: [290, 490, 30], brush: [0, 0, -10] },
  atail: { b: 34, at: [-20, -80], h: -20, flip: true, fh: [370, 400, 20], ...rod(320, 430, 60, 0, 220), brush: [-4, -10, -78], nf: [280, 470, 30], ff: [330, 440, 20] },
  flip: { b: -60, at: [10, -80], h: 30, fh: [180, 380, 20], ...rod(160, 330, -70, 0, 220), nf: [520, 220, -96], ff: [420, 430, -20], knee: -10, brush: [-10, -10, -40] },
  dive: { b: -40, at: [0, -120], h: 50, fh: [220, 260, -20], ...rod(150, 270, -40, 0, 260), nf: [520, 530, 20], ff: [330, 480, 40], knee: -10, brush: [0, 0, 50] },
  charge: { b: 16, at: [0, 36], h: 6, ...rod(330, 470, 74, -40, 300), fh: [360, 500, 20], nf: [180, 540], ff: [320, 540], brush: [0, 0, 26] },
  power: { b: -20, at: [0, -16], h: -20, ...rod(390, 280, 24, 90, 360), fh: [130, 330, -30], nf: [190, 540, -4], ff: [320, 540, 4], brush: [0, 0, -30] },
  hop: { b: 22, at: [-20, -40], h: -20, fh: [410, 440, 20], ...rod(230, 330, -40, -30, 260), nf: [330, 510, -20], ff: [380, 480, -20], brush: [0, 0, 24] },
  cast0: { b: -34, at: [-30, 0], h: 10, ...rod(130, 330, -76, -90, 340), fh: [330, 420, 30], nf: [160, 540], ff: [320, 540], brush: [0, 0, 24] },
  cast1: { b: 28, at: [70, 0], h: -16, ...rod(480, 360, 62, 70, 360), fh: [440, 400, 30], nf: [140, 540, 10], ff: [400, 540], brush: [0, 0, -24] },
};

// ---- rabbit: a wheel that reloads, ears that fly, big feet ------------------------------------------------------
const rc = '#f4f1fa', rd = '#bdb4d6', rp = '#ff9fb6', g1 = '#0b8f6b', g2 = '#2fd6a0';
const wheel = (x, y, r, k = 1) => G(`translate(${x},${y}) rotate(${r}) scale(${k})`, S('M-52,16 A54,54 0 0 1 40,-36 M52,-16 A54,54 0 0 1 -40,36', g1, 44) + P('M20,-78 L86,-34 L24,8Z M-20,78 L-86,34 L-24,-8Z', g1) + S('M-52,16 A54,54 0 0 1 40,-36 M52,-16 A54,54 0 0 1 -40,36', g2, 20));
const rabbit = {
  size: 0.82, hip: [230, 500], neck: [250, 396], shoulder: [270, 440], farShoulder: [306, 440], middle: [250, 390], feet: [206, 290], thick: 50, wrist: 36, leg: rc, dark: rd, arm: rd,
  foot: (far) => P('M-40,14 q-6,-36 34,-36 q78,2 92,28 q2,10 -10,10 h-106 q-10,0 -10,-2Z', far ? '#a59bc4' : rd),
  hand: (far) => E(0, 0, 32, 30, far ? '#a59bc4' : rd),
  tail: () => E(132, 506, 38, 36, W),
  torso: () => fuzz(236, 466, 88, 82, 16, 12, rc) + E(288, 482, 34, 46, '#ffd6e0'),
  head: (p) => G(`rotate(${p.ears ?? 0},220,200)`, P('M234,200 Q244,40 306,-14 Q342,-34 354,0 Q330,60 300,206Z', rc) + P('M346,-10 Q422,4 422,92 Q410,124 374,98 Q346,60 320,50Z', rd) + P('M258,180 Q270,70 314,24 Q314,90 284,182Z', rp) + P('M138,210 Q82,60 116,-30 Q142,-76 176,-30 Q214,60 206,200Z', rc) + P('M160,180 Q120,60 140,-6 Q156,-26 168,2 Q192,70 184,180Z', rp)) +
    fuzz(252, 286, 136, 112, 24, 12, rc) + E(372, 330, 50, 40, rc) + eye(322, 270, 44, 1, { skin: rc, iris: '#ff4d6d', dx: 8, slant: -0.4 }) + E(414, 312, 20, 16, '#ff6f8f') + (p.open ? E(376, 366, 36, 34, RED) : S('M350,352 H404', RED, 13)) + R(364, 346, 20, 34, 5, W) + R(386, 346, 20, 34, 5, W) + E(280, 336, 24, 14, PINK),
};
/** The wheel in the near paw. */
const held = (x, y, r = 0, k = 1.05) => ({ nh: [x, y, 24], front: () => wheel(x + 40, y - 20, r, k) });
const RA = {
  ring0: { b: -10, at: [-20, 0], h: 4, ...held(210, 440, 20), fh: [350, 460, 20] },
  ring1: { b: 14, at: [40, 0], h: -10, open: true, ears: -16, ...held(520, 420, 100, 1.2), fh: [260, 460, 30], nf: [170, 540], ff: [350, 540] },
  kick0: { b: -14, at: [-30, 10], h: 8, ears: 8, nh: [200, 440, 30], fh: [330, 420, 40], nf: [330, 470, -30], ff: [240, 540], knee: -60 },
  kick1: { b: -44, at: [0, -10], h: 34, open: true, ears: -34, nh: [120, 430, -30], fh: [280, 330, 30], nf: [610, 330, -62], ff: [230, 540], knee: 0 },
  akick: { b: -16, at: [10, -90], h: 10, ears: -24, nh: [180, 380, 30], fh: [360, 330, 40], nf: [530, 460, -20], ff: [270, 490, 30], knee: -10 },
  adrop: { b: -50, at: [0, -110], h: 40, open: true, ears: -40, nh: [140, 280, -30], fh: [290, 260, 30], nf: [560, 510, -10], ff: [520, 450, -14], knee: 0 },
  cast0: { b: -26, at: [-40, 0], h: 8, ears: 10, ...held(110, 380, -40, 1.1), fh: [350, 430, 30], nf: [150, 540], ff: [300, 540] },
  cast1: { b: 26, at: [70, 0], h: -18, open: true, ears: -30, nh: [560, 380, 20], fh: [230, 380, -30], nf: [150, 540, 10], ff: [390, 540] },
  flip: { b: -64, at: [10, -80], h: 40, open: true, ears: -30, nh: [130, 360, -30], fh: [250, 280, 30], nf: [480, 180, -100], ff: [440, 360, -50], knee: 0 },
  ball: { b: 60, at: [20, -60], h: 26, ears: -60, nh: [350, 460, 30], fh: [380, 420, 30], nf: [310, 480, -40], ff: [350, 460, -40] },
  stomp: { b: -4, at: [0, -140], h: 12, ears: 16, nh: [130, 270, -40], fh: [420, 270, 40], nf: [230, 540, 6], ff: [310, 540, 6], knee: 0 },
  spin0: { b: 0, at: [0, -30], h: -14, open: true, ears: -6, nh: [250, 60, -20], fh: [330, 60, 20], front: () => wheel(290, 0, 30, 1.6), nf: [200, 540], ff: [300, 540] },
  spin1: { b: 6, at: [10, -30], h: -14, open: true, ears: 6, nh: [250, 60, -20], fh: [330, 60, 20], front: () => wheel(290, 0, 120, 2), nf: [200, 540], ff: [310, 540] },
};

// ---- penguin: slides on its belly and throws the close button -----------------------------------------------------
const pc = '#27407f', pd = '#182a5a', po = '#ff8a1f';
const cross = (x, y, r = 0, k = 1) => G(`translate(${x},${y}) rotate(${r}) scale(${k})`, R(-54, -52, 108, 108, 22, RED) + R(-54, -58, 108, 100, 22, '#ff3b4e') + S('M-22,-28 L22,14 M22,-28 L-22,14', W, 18));
const penguin = {
  size: 0.84, hip: [240, 520], neck: [250, 330], shoulder: [220, 380], farShoulder: [330, 376], middle: [250, 340], feet: [226, 296], thick: 40, wrist: 58, leg: po, dark: '#d96c0c', arm: pd,
  foot: (far) => P('M-44,12 q0,-34 48,-34 q56,0 60,34 l-22,8 l-16,-8 l-16,8 l-16,-8 l-16,8Z', far ? '#d96c0c' : po),
  hand: (far) => G('rotate(0)', E(0, 0, 38, 32, far ? '#22386e' : pd)),
  tail: () => P('M130,470 L70,528 L160,524Z', pd),
  torso: (p) => G('translate(-10,0)', P('M222,96 q-24,-44 10,-62 q2,22 16,32 q8,-28 32,-32 q-12,26 -4,62Z', pc)) + P('M240,86 Q372,90 376,240 Q400,330 380,450 Q356,544 240,544 Q132,540 120,430 Q106,340 118,250 Q120,90 240,86Z', pc) + P('M300,170 Q372,170 376,250 Q400,330 380,450 Q360,534 280,532 Q330,440 300,350 Q250,320 256,240 Q262,176 300,170Z', W) +
    eye(318, 244, 42, 1, { skin: pd, iris: '#46b4ff', dx: 8, lid: 0.24, slant: -0.4 }) + (p.open ? P('M352,262 Q440,240 486,268 Q440,306 350,312Z', po) + P('M352,322 Q420,322 460,356 Q410,376 350,352Z', '#e8740f') + P('M352,300 L420,300 L400,334 L352,332Z', RED) : P('M352,274 Q440,276 476,318 Q440,350 350,344Z', po) + S('M366,316 H450', RED, 11)) +
    P('M330,384 L376,392 L366,496 L336,470Z', '#e8344e') + S('M244,250 Q232,120 262,84', K, 17) + R(208, 220, 62, 84, 18, K) + S('M240,304 Q290,376 346,366', K, 11) + E(352, 366, 17, 13, '#46d6a0'),
  head: () => '',
};
const PE = {
  slap0: { b: -10, at: [-20, 0], nh: [90, 330, -20], fh: [420, 420, 20] },
  slap1: { b: 12, at: [40, 0], open: true, nh: [560, 350, 10], fh: [230, 430, 30], nf: [180, 540], ff: [350, 540] },
  peck0: { b: -26, at: [-40, 0], nh: [80, 420, -20], fh: [180, 470, 20], nf: [180, 540], ff: [280, 540] },
  peck1: { b: 44, at: [90, 20], open: true, nh: [90, 300, -30], fh: [150, 240, -20], nf: [170, 540, 10], ff: [370, 540] },
  aslap: { b: 20, at: [0, -80], open: true, nh: [500, 440, -20], fh: [170, 220, -20], nf: [150, 510, 40], ff: [220, 530, 40] },
  flop: { b: 78, at: [20, -90], open: true, nh: [230, 200, -20], fh: [420, 270, 20], nf: [60, 390, 80], ff: [70, 450, 80] },
  slide: { b: 84, at: [80, -30], open: true, nh: [140, 330, -10], fh: [240, 400, 10], nf: [40, 440, 84], ff: [50, 490, 84] },
  slide2: { b: 86, at: [80, -26], open: true, nh: [170, 300, -10], fh: [200, 360, 10], nf: [30, 410, 84], ff: [60, 500, 84] },
  rise0: { b: 20, at: [0, 40], nh: [320, 540, 20], fh: [420, 500, 20], nf: [190, 540], ff: [310, 540] },
  rise1: { b: -18, at: [30, -70], open: true, nh: [430, 60, -30], fh: [470, 170, 20], nf: [210, 540, 40], ff: [290, 530, 30] },
  rise2: { b: -10, at: [30, -70], open: true, flip: true, nh: [430, 80, -30], fh: [470, 190, 20], nf: [210, 540, 40], ff: [290, 530, 30] },
  cast0: { b: -22, at: [-30, 0], nh: [90, 230, -30], front: () => cross(80, 180, -20), fh: [420, 400, 20], nf: [180, 540], ff: [290, 540] },
  cast1: { b: 22, at: [60, 0], open: true, nh: [550, 370, 10], fh: [170, 330, -20], nf: [160, 540, 10], ff: [370, 540] },
  hug: { b: 14, at: [40, 0], open: true, nh: [500, 420, 40], fh: [510, 330, 20], nf: [180, 540], ff: [340, 540] },
};

/** What everybody needs in a duel: low down, behind the arms, hit, flying, flat and glad. `n` and `f` are where the hands go. */
export const common = (hold = () => ({}), arms = true, flat = 50) => {
  const A = (nh, fh) => (arms ? { nh, fh } : {});
  return {
    crouch: { low: 0.7, b: 8, ...A([330, 450, 30], [370, 430, 30]), ...hold(300, 440, 20) },
    block: { b: -12, at: [-24, 0], h: 14, ears: 20, ...A([370, 330, 60], [400, 380, 60]), ...hold(360, 400, 8) },
    low: { low: 0.7, b: -8, at: [-16, 0], h: 12, ears: 24, ...A([370, 330, 60], [400, 380, 60]), ...hold(360, 400, 8) },
    hurt: { b: -24, at: [-40, 0], h: -26, ears: -34, open: true, roar: true, ...A([130, 420, -40], [330, 330, -40]), ...hold(150, 440, -60), nf: [190, 540], ff: [330, 536, -14] },
    gut: { b: 34, at: [-50, 10], h: 24, ears: 40, open: true, roar: true, ...A([340, 480, 50], [380, 460, 50]), ...hold(330, 500, 70), nf: [150, 540], ff: [270, 540] },
    thrown: { b: 10, h: -20, whole: -62, ears: -40, open: true, roar: true, ...A([380, 260, -40], [440, 330, -30]), ...hold(380, 380, 60), nf: [320, 520, 10], ff: [400, 480, -10] },
    flat: { b: 0, h: 0, whole: -90, shift: `10,${flat}`, ears: -30, ...A([200, 330, -30], [370, 330, 30]), nf: [220, 530, 20], ff: [290, 530, 10] },
    jump: { b: 6, at: [0, -50], h: -6, ears: -20, ...A([350, 400, 40], [390, 380, 40]), ...hold(320, 390, 30), nf: [210, 500, 34], ff: [310, 470, -6], knee: -50 },
    win: { b: -10, at: [0, -20], h: -14, ears: 10, open: true, roar: true, ...A([170, 130, -40], [430, 120, 40]), ...hold(300, 260, 6), nf: [200, 540], ff: [310, 540] },
  };
};
/** Standing and two steps, for those who otherwise carry something else or stand too straight for a duel. */
export const steps = (still, near, far) => ({ stand0: { ...still, nf: [near, 540], ff: [far, 540] }, stand1: { ...still, at: [0, -8], b: (still.b ?? 0) + 3, nf: [far, 540], ff: [near + 20, 522, 14] }, stand2: { ...still, at: [0, -8], b: (still.b ?? 0) - 2, nf: [near - 20, 522, 16], ff: [far + 20, 540] } });
/** The badger never lets go of its key, the fox never of its rod. */
Object.assign(B, common((x, y, r) => swung(x, y, r, 1.1), false, 46), steps({ b: -4, ...swung(250, 470, -34, 1.1) }, 190, 280), {
  jab: { low: 0.74, b: 20, at: [40, 0], ...swung(390, 480, 92, 1.1), nf: [160, 540], ff: [330, 540] },
  sweep: { low: 0.7, b: 34, at: [60, 0], ...swung(410, 530, 98, 1.5), nf: [140, 540], ff: [350, 540] },
});
Object.assign(KA, common(undefined, true, 40), steps({ b: 0, h: 2, nh: [350, 390, 50], fh: [420, 350, 40] }, 215, 310), {
  jab2: { low: 0.7, b: 16, at: [30, 0], ears: -14, nh: [560, 400, 0], fh: [380, 360, 50], ff: [340, 540] },
  sweep: { low: 0.66, b: -34, at: [-10, 0], h: 26, ears: -20, nh: [130, 480, -20], fh: [260, 330, 30], nf: [640, 540, -6], ff: [300, 540], knee: 0, tail: PROP },
});
Object.assign(GO, common(undefined, true, 76), steps({ b: 6, h: -8, nh: [330, 470, 50], fh: [440, 430, 40] }, 190, 330), {
  jab: { low: 0.74, b: 22, at: [40, 0], h: -14, nh: [570, 440, 0], fh: [380, 500, 30], nf: [160, 540], ff: [350, 540] },
  sweep: { low: 0.7, b: 40, at: [60, 10], h: -26, roar: true, nh: [660, 530, -30, 90], fh: [400, 530, 20], nf: [150, 540], ff: [350, 540] },
});
Object.assign(FO, common((x, y, r) => rod(x, y, r, 0, 230), false, 30), steps({ b: 2, ...rod(330, 450, 40, 20, 260), fh: [360, 480, 20] }, 210, 290), {
  jab: { low: 0.74, b: 14, at: [30, 0], h: -6, ...rod(420, 440, 90, 0, 280), fh: [220, 470, 30], nf: [180, 540], ff: [340, 540] },
  sweep: { low: 0.7, b: 28, at: [50, 0], h: -14, ...rod(450, 510, 100, 20, 380), fh: [240, 500, 20], nf: [150, 540], ff: [370, 540], brush: [0, 0, -20] },
});
Object.assign(RA, common(undefined, true, 40), {
  jab: { low: 0.74, b: 16, at: [30, 0], h: -8, ears: -20, nh: [510, 440, 0], fh: [330, 470, 30], ff: [330, 540] },
  hug1: { b: 16, at: [40, 0], h: -8, open: true, ears: -14, nh: [520, 410, 20], fh: [500, 340, 20], nf: [170, 540], ff: [350, 540] },
  sweep: { low: 0.66, b: -30, at: [-10, 0], h: 24, ears: -30, nh: [120, 500, -20], fh: [280, 400, 30], nf: [600, 540, -4], ff: [270, 540], knee: 0 },
});
Object.assign(PE, common(undefined, true, 104), {
  jab: { low: 0.76, b: 10, at: [30, 0], open: true, nh: [540, 440, 0], fh: [330, 460, 20], ff: [330, 540] },
  stand0: { nh: [150, 460, -14], fh: [370, 440, 10] }, stand1: { at: [0, -8], b: 3, nh: [140, 450, -14], fh: [380, 430, 10], nf: [270, 540] , ff: [250, 526, 14] }, stand2: { at: [0, -8], b: -3, nh: [160, 450, -14], fh: [370, 430, 10], nf: [200, 526, 14], ff: [320, 540] },
});
Object.assign(RA, {
  stand0: { nh: [320, 450, 24], fh: [360, 430, 24] }, stand1: { at: [0, -10], b: 6, ears: -8, nh: [350, 440, 24], fh: [330, 440, 24], nf: [280, 540], ff: [230, 520, 16] }, stand2: { at: [0, -10], b: 2, ears: 4, nh: [300, 450, 24], fh: [380, 430, 24], nf: [170, 520, 20], ff: [330, 540] },
});

export const FIGHTERS = { badger: B, kangaroo: KA, gorilla: GO, fox: FO, rabbit: RA, penguin: PE };
const RIGS = { badger, kangaroo, gorilla, fox, rabbit, penguin };

export function fights() {
  const jobs = [];
  // POSE=crouch,block draws only these.
  const only = process.env.POSE?.split(',');
  const add = (id, name, drawn) => { const s = svg(drawn); jobs.push({ id, name: `fight-${name}`, svg: s, marks: [], colors: [...new Set(s.match(/#[0-9a-f]{6}\b/g))] }); };
  for (const [id, poses] of Object.entries(FIGHTERS)) for (const [name, p] of Object.entries(poses)) {
    if (only && !only.includes(name)) continue;
    add(id, name, turnLetters(!!p.flip, () => put(RIGS[id], p)));
    // The letters on the badger's key can be read from both sides, so it needs both.
    if (id === 'badger') add(id, `${name}-left`, G('translate(500,0) scale(-1,1)', turnLetters(!p.flip, () => put(RIGS[id], p))));
  }
  return jobs;
}
