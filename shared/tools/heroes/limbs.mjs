// Seven animals on four legs, in the places of the five bugs, the snail and the snake that were here before: squirrel for the
// bee, otter for the spider, dragon for the butterfly, red panda for the mantis, skunk for the scorpion, armadillo for the
// snail and lemur for the snake. See shapes.mjs for the rules.
import { E, G, K, MIR, P, PINK, R, RED, S, W, bob, eye, eyes, feet, fuzz, size, sway, teeth } from './lib.mjs';
import { hand, mouth, smouth, steps } from './fourth.mjs';

const side = { dx: 9, slant: -0.42 };
/** One part for ring.mjs, which takes the side views apart. */
const part = (...s) => `<g>${s.join('')}</g>`;

// ---- squirrel: the kind that glides, with an oak leaf for a hat ---------------------------------------------------------------
/** An acorn. */
export const nut = (x, y0, r, k = 1) => G(`translate(${x},${y0}) rotate(${r}) scale(${k})`, P('M-34,-4 Q-34,54 0,68 Q34,54 34,-4Z', '#e0a04a') + P('M-44,0 Q-44,-42 0,-44 Q44,-42 44,0Z', '#6b3a1a') + R(-6, -62, 12, 24, 4, '#6b3a1a'));
const squirrel = (() => {
  // So that the football match can leave it at home.
  const acorn = nut;
  const c = '#c9733a', d = '#8a4520', l = '#fff0d8', t = '#5dbb3f', t2 = '#2f7a24', y = '#1fa3a0', y2 = '#0d6b70';
  const tail = (p, x = 0) => G(`translate(${x},0) rotate(${sway(p, 5)},340,520)`, P('M318,540 Q470,560 484,430 Q490,350 440,300 Q400,250 430,190 Q450,160 490,176 Q470,90 390,110 Q310,140 330,240 Q350,320 356,380 Q360,450 306,480Z', d) + P('M352,516 Q446,520 456,430 Q456,370 410,316 Q366,250 396,178 Q404,154 428,142 Q372,136 356,190 Q350,250 386,330 Q412,420 352,486Z', c));
  // The skin it glides on hangs between wrist and ankle.
  const skin = (p) => MIR(P(p.act ? 'M180,410 Q100,360 22,296 Q20,420 74,478 Q130,530 190,530Z' : 'M180,400 Q120,410 84,440 Q80,500 120,530 Q160,540 190,530Z', d) + P(p.act ? 'M180,424 Q110,390 52,350 Q56,430 100,470 Q140,506 190,508Z' : 'M180,420 Q130,430 108,452 Q110,490 136,508 Q160,516 190,508Z', l));
  const leaf = (x, y0, a) => G(`translate(${x},${y0}) rotate(${a})`, P('M0,14 Q-44,18 -52,-8 Q-88,-12 -74,-42 Q-100,-66 -62,-80 Q-62,-116 -26,-104 Q0,-140 26,-104 Q62,-116 62,-80 Q100,-66 74,-42 Q88,-12 52,-8 Q44,18 0,14Z', t) + S('M0,30 V-88 M0,-20 L-40,-44 M0,-20 L40,-44 M0,-56 L-28,-76 M0,-56 L28,-76', t2, 11));
  const ear = P('M118,176 Q84,70 104,30 Q176,70 204,140Z', c) + P('M134,150 Q116,90 122,72 Q158,100 176,134Z', PINK);
  return {
    front: (p) => size(0.86, tail(p) + feet(d, p) + bob(p, skin(p) + fuzz(250, 464, 84, 80, 16, 12, c) + E(250, 486, 54, 56, l) + P('M172,386 Q250,426 328,386 L320,420 Q250,446 180,420Z', y) + P(`M300,410 L${366 + sway(p, 10)},440 L344,474 L296,436Z`, y2) + MIR(ear) + fuzz(250, 272, 146, 116, 24, 11, c) + E(250, 330, 92, 54, l) + leaf(250, 176, -8) + eyes(180, 320, 258, 47, { skin: c, iris: '#5b2f16', lid: 0.24, slant: 0.4 }) + P('M230,302 H270 L250,324Z', K) + (p.act ? E(250, 360, 46, 32, RED) : S('M210,346 Q250,366 290,346', K, 11)) + R(229, 346, 20, 30, 4, W) + R(251, 346, 20, 30, 4, W)) + (p.act ? MIR(hand(28, 288, d)) + acorn(250, 486, 8) : acorn(250, 470, 6) + hand(200, 474, d) + hand(300, 474, d))),
    side: (p) => size(0.86, part(G('translate(500,0) scale(-1,1)', tail(p, 10))) + steps(d, p) + bob(p, part((p.act ? P('M300,410 Q200,360 96,300 Q84,430 130,490 Q190,530 260,520Z', d) + P('M290,430 Q200,390 122,350 Q120,430 152,468 Q200,500 260,500Z', l) : ''), fuzz(240, 464, 82, 80, 16, 12, c), E(286, 486, 38, 54, l), P('M176,390 Q260,424 330,384 L326,420 Q256,448 184,424Z', y), P(`M196,404 L${120 - sway(p, 10)},424 L${128 - sway(p, 10)},464 L206,436Z`, y2)) + part(P('M140,180 Q112,80 138,36 Q204,76 226,150Z', c), P('M156,150 Q140,98 148,80 Q182,106 196,140Z', PINK), fuzz(254, 272, 138, 114, 24, 11, c), E(356, 330, 64, 44, l), leaf(262, 176, -14), eye(326, 254, 47, 1, { skin: c, iris: '#5b2f16', lid: 0.24, ...side }), E(412, 312, 18, 14, K), (p.act ? E(372, 362, 38, 28, RED) : S('M330,350 Q370,364 402,346', K, 11)), R(372, 348, 26, 28, 4, W))) + (p.act ? acorn(440, 420, -50) + hand(394, 400, d) : acorn(346, 462, -10) + hand(306, 484, d))),
    back: (p) => size(0.86, feet(d, p, null) + bob(p, skin(p) + fuzz(250, 464, 84, 80, 16, 12, c) + MIR(P('M118,176 Q84,70 104,30 Q176,70 204,140Z', c)) + fuzz(250, 272, 146, 116, 24, 11, c) + leaf(250, 176, 8) + P('M172,386 Q250,426 328,386 L320,420 Q250,446 180,420Z', y)) + (p.act ? MIR(hand(28, 288, d)) : MIR(hand(112, 470, d))) + tail(p, -150)),
  };
})();

// ---- otter: casts a net ------------------------------------------------------------------------------------------------
/** The net, spread out around 0,0. */
export const mesh = (k = 1, c = '#8ff0ff') => G(`scale(${k})`, S('M-60,-88 V88 M0,-100 V100 M60,-88 V88 M-88,-60 H88 M-100,0 H100 M-88,60 H88', '#3fb8d8', 10) + `<circle cx="0" cy="0" r="100" fill="none" stroke="${c}" stroke-width="16"/>` + [0, 1, 2, 3, 4, 5].map((i) => E(Math.cos(i * 1.047) * 100, Math.sin(i * 1.047) * 100, 19, 19, '#ff8a2f')).join(''));
/** A scoop: a pole with the net on a hoop. */
export const scoop = (x, y, r) => G(`translate(${x},${y}) rotate(${r})`, R(-9, -150, 18, 250, 7, '#c98f3a') + G('translate(0,-216)', E(0, 0, 76, 70, '#ff8a2f') + E(0, 0, 58, 52, '#d9f8ff') + S('M-28,-44 V44 M4,-50 V50 M34,-40 V40 M-54,-18 H54 M-54,16 H54', '#3fb8d8', 10)));
const otter = (() => {
  const c = '#7b5140', d = '#4f3126', l = '#f4dfc2', b = '#2f7be0';
  const tail = (p, x = 0) => P(`M${300 + x},500 Q${420 + x},500 ${462 + x + sway(p, 14)},400 Q${486 + x + sway(p, 14)},380 ${490 + x + sway(p, 14)},420 Q${480 + x},550 ${300 + x},552Z`, d);
  const skull = P('M102,262 Q96,126 250,122 Q404,126 398,262 Q396,388 250,392 Q104,388 102,262Z', c);
  const cap = P('M112,206 Q140,96 250,94 Q360,96 388,206 Q250,160 112,206Z', b) + S('M116,202 Q250,154 384,202', W, 15) + E(250, 96, 22, 20, W);
  const hairs = MIR(S('M172,330 L112,318 M172,346 L112,352', d, 8));
  return {
    front: (p) => size(0.88, tail(p) + feet(d, p) + bob(p, (p.act ? '' : scoop(402, 350, 12)) + P('M158,400 Q166,330 250,330 Q334,330 342,400 Q362,540 250,548 Q138,540 158,400Z', c) + P('M196,400 H304 Q312,520 250,528 Q188,520 196,400Z', l) + MIR(E(110, 192, 34, 32, d) + E(114, 196, 17, 16, PINK)) + skull + cap + P('M250,256 Q150,250 138,322 Q144,386 250,388 Q356,386 362,322 Q350,250 250,256Z', l) + hairs + eyes(176, 324, 248, 44, { skin: c, iris: '#39a8ff', lid: 0.26, slant: 0.4 }) + P('M210,288 Q250,270 290,288 Q284,322 250,324 Q216,322 210,288Z', K) + mouth(p, 350, 42)) + (p.act ? G('translate(250,40)', G('scale(1.5,.62)', mesh())) + S('M170,430 Q70,360 90,120 M330,430 Q430,360 410,120', c, 34) + hand(92, 110, d) + hand(408, 110, d) : hand(130, 474, d) + S('M330,430 Q390,440 396,410', c, 34) + hand(396, 400, d))),
    side: (p) => size(0.88, part(G('translate(500,0) scale(-1,1)', tail(p))) + steps(d, p) + bob(p, part(P('M150,400 Q160,330 240,330 Q320,330 330,400 Q350,540 240,548 Q130,540 150,400Z', c), P('M262,392 Q330,400 332,460 Q326,526 262,540 Q290,460 262,392Z', l)) + part(skull, E(154, 204, 36, 34, d), E(160, 208, 18, 17, PINK), cap, P('M330,262 Q272,266 262,326 Q268,388 350,388 Q440,384 448,322 Q440,270 384,266Z', l), S('M340,336 L284,326 M340,352 L284,358', d, 8), eye(330, 244, 44, 1, { skin: c, iris: '#39a8ff', lid: 0.26, ...side }), E(428, 296, 27, 21, K), smouth(p, 344, 424, 352))) + part(p.act ? G('translate(440,190)', G('scale(.9,1.2)', mesh())) : scoop(376, 400, 14)) + (p.act ? S('M260,440 Q350,430 400,290', c, 34) + hand(402, 280, d) : S('M260,440 Q330,470 366,440', c, 34) + hand(370, 434, d))),
    back: (p) => size(0.88, feet(d, p, null) + bob(p, (p.act ? '' : scoop(98, 350, -12)) + P('M158,400 Q166,330 250,330 Q334,330 342,400 Q362,540 250,548 Q138,540 158,400Z', c) + MIR(E(110, 192, 34, 32, d)) + skull + P('M106,236 Q120,96 250,94 Q380,96 394,236 Q250,286 106,236Z', b) + S('M108,236 Q250,286 392,236', W, 15) + E(250, 100, 22, 20, W)) + (p.act ? G('translate(250,40)', G('scale(1.5,.62)', mesh())) + S('M170,430 Q70,360 90,120 M330,430 Q430,360 410,120', c, 34) + hand(92, 110, d) + hand(408, 110, d) : hand(370, 474, d) + S('M170,430 Q110,440 104,410', c, 34) + hand(104, 400, d)) + P(`M214,440 Q200,520 ${236 + sway(p, 24)},556 Q${262 + sway(p, 24)},560 ${274 + sway(p, 24)},540 Q296,500 286,440Z`, d)),
  };
})();

// ---- dragon: 0.1, 0.9 and 2.0 --------------------------------------------------------------------------------------------
const dr = { c: '#2f93b8', d: '#15496b', l: '#eaf6d0', b: '#ffd23f', o: '#ff9a3d', g: '#28c3a2', r: '#ff5a7a', i: '#ffb01f', e: '#fff3dc', e2: '#d9cfc2', h: '#f6ead2', h2: '#b9a98c', s: '#15496b' };
const horns = MIR(P('M150,150 Q96,120 92,40 Q150,60 206,122Z', dr.h) + S('M112,92 l34,-10', dr.h2, 10));
const dhead = P('M110,246 Q106,122 250,118 Q394,122 390,246 Q400,290 376,330 Q350,386 250,390 Q150,386 124,330 Q100,290 110,246Z', dr.c) + P('M134,330 Q170,286 250,286 Q330,286 366,330 Q344,384 250,386 Q156,384 134,330Z', dr.l) + MIR(E(222, 308, 9, 8, dr.d));
const dhead2 = P('M112,246 Q108,122 244,118 Q370,122 384,230 Q446,262 456,312 Q456,368 380,378 Q300,392 220,384 Q118,360 112,246Z', dr.c) + P('M276,330 Q330,280 430,284 Q458,300 454,330 Q440,372 370,380 Q300,386 276,330Z', dr.l) + E(430, 300, 9, 8, dr.d);
const spikes = (x, y, r) => G(`translate(${x},${y}) rotate(${r})`, P('M-26,20 L0,-40 L26,20Z', dr.s));
const panes = (p, f) => { const k = p.step === 1 ? 0.84 : p.step === 2 ? 1.04 : p.act ? 1.12 : 0.96;
  const pane = (x, y, w, h, r, col, t) => G(`translate(250,0) scale(${k},1) translate(${x - 250},${y}) rotate(${r})`, R(-w / 2, -h / 2, w, h, 26, dr.d) + R(-w / 2 + 12, -h / 2 + 12, w - 24, h - 24, 16, col) + R(-w / 2 + 12, -h / 2 + 12, w - 24, 26, 10, W) + (f ? t : ''));
  return pane(62, 250, 176, 200, -16, dr.o, S('M-50,2 L-26,-14 V56', W, 18)) + pane(438, 250, 176, 200, 16, dr.r, S('M4,2 Q14,-22 34,-12 Q52,6 4,52 H48', W, 18)) + pane(104, 410, 110, 110, 20, dr.b, '') + pane(396, 410, 110, 110, -20, dr.g, ''); };
const dtail = (p, x = 0) => P(`M${300 + x},490 Q${420 + x},520 ${450 + x + sway(p, 14)},450 L${420 + x + sway(p, 14)},446 L${474 + x + sway(p, 14)},380 L${510 + x + sway(p, 14)},456 L${484 + x + sway(p, 14)},456 Q${460 + x},566 ${300 + x},552Z`, dr.c);
const dbody = E(250, 464, 92, 86, dr.c) + P('M206,410 H294 Q316,520 250,540 Q184,520 206,410Z', dr.l) + S('M208,446 H292 M204,482 H296 M216,516 H284', '#a9cfae', 9);
const dragon = {
  front: (p) => size(0.86, panes(p, true) + dtail(p) + feet(dr.d, p) + bob(p, dbody + horns + spikes(250, 110, 0) + dhead + eyes(180, 320, 232, 46, { skin: dr.c, iris: dr.i, slant: 0.46 }) + mouth(p, 346, 54) + (p.act ? '' : teeth(200, 228, 346, 20, 1) + teeth(272, 300, 346, 20, 1))) + MIR(hand(p.act ? 110 : 150, p.act ? 420 : 476, dr.d))),
  side: (p) => size(0.86, G(`translate(150,270) rotate(${p.step === 1 ? -34 : p.step === 2 ? 6 : p.act ? -30 : -14})`, R(-130, -130, 186, 200, 26, dr.d) + R(-118, -118, 162, 176, 16, dr.r) + R(-118, -118, 162, 26, 10, W) + S('M-84,-40 Q-74,-64 -54,-54 Q-36,-36 -84,10 H-40', W, 18)) + G('translate(500,0) scale(-1,1)', dtail(p)) + steps(dr.d, p) + bob(p, E(240, 464, 90, 86, dr.c) + P('M270,404 Q332,420 328,474 Q318,530 266,540 Q296,470 270,404Z', dr.l) + P('M170,160 Q110,110 120,30 Q180,60 230,128Z', dr.h) + P('M250,130 Q220,70 250,10 Q300,60 306,130Z', dr.h) + spikes(150, 170, -50) + spikes(120, 260, -84) + dhead2 + eye(322, 226, 46, 1, { skin: dr.c, iris: dr.i, ...side }) + smouth(p, 320, 430, 340, dr.d)) + (p.act ? P('M440,340 Q520,300 560,350 Q520,352 540,390 Q470,404 440,372Z', dr.o) + P('M446,350 Q490,334 514,360 Q480,376 446,368Z', dr.b) : '') + hand(p.act ? 350 : 284, p.act ? 440 : 480, dr.d)),
  back: (p) => size(0.86, feet(dr.d, p, null) + bob(p, E(250, 464, 92, 86, dr.c) + horns + dhead.slice(0, dhead.indexOf('/>') + 2) + [140, 210, 280].map((y) => spikes(250, y, 0)).join('')) + panes(p, false) + [380, 440].map((y) => spikes(250, y, 0)).join('') + G('translate(-110,0)', dtail(p))),
};
// How it starts: an egg on feet, then with half of the shell still on its head. Not heroes of their own.
const spots = (s) => s.map(([x, y, r, k]) => E(x, y, r, r * 0.9, k)).join('');
const eggOf = (p, face) => G(`rotate(${sway(p, 5)},250,540)`, P('M250,140 Q350,150 378,320 Q396,530 250,536 Q104,530 122,320 Q150,150 250,140Z', dr.e2) + P('M250,140 Q350,150 372,310 Q380,500 262,508 Q134,500 128,310 Q150,150 250,140Z', dr.e) + spots([[176, 244, 13, dr.h2], [318, 214, 15, dr.h2], [250, 190, 10, dr.h2], [330, 262, 9, dr.h2]]) + (face || spots([[230, 330, 15, dr.h2], [300, 370, 11, dr.h2], [170, 370, 11, dr.h2]])) + R(166, 450, 168, 30, 8, dr.d) + R(174, 457, p.act ? 152 : 56 + p.step * 34, 16, 4, dr.b));
const crack = (x0, x1) => { const n = 6, w = (x1 - x0) / n; return `M${x0},300 ` + Array.from({ length: n }, (_, i) => `L${x0 + w * (i + 0.5)},${i % 2 ? 324 : 272} L${x0 + w * (i + 1)},300`).join(' ') + ` L${x1},396 ` + Array.from({ length: n }, (_, i) => `L${x1 - w * (i + 0.5)},${i % 2 ? 372 : 422} L${x1 - w * (i + 1)},396`).join(' ') + 'Z'; };
const egg = {
  front: (p) => size(0.9, feet(dr.c, p, dr.b, 200, 300) + bob(p, eggOf(p, P(crack(140, 360), dr.d) + eyes(200, 300, 348, 40, { skin: dr.c, iris: dr.i, lid: p.act ? 0.1 : 0.24, slant: 0.3 })))),
  side: (p) => size(0.9, steps(dr.c, p, dr.b) + bob(p, eggOf(p, P(crack(232, 372), dr.d) + eye(312, 348, 40, 1, { skin: dr.c, iris: dr.i, lid: p.act ? 0.1 : 0.24, dx: 9, slant: -0.3 })))),
  back: (p) => size(0.9, feet(dr.c, p, null, 200, 300) + bob(p, eggOf(p))),
};
const jag = (x0, x1, y, h, n, f) => { const w = (x1 - x0) / n; return Array.from({ length: n }, (_, i) => `L${x0 + w * (i + 0.5)},${y + h} L${x0 + w * (i + 1)},${y}`).join(' '); };
const helmet = P(`M108,210 Q120,60 250,56 Q380,60 392,210 ${jag(392, 108, 210, 36, 6)}Z`, dr.e) + spots([[180, 130, 14, dr.h2], [300, 110, 15, dr.h2], [340, 172, 10, dr.h2], [236, 170, 10, dr.h2]]);
/** How far it has loaded, across its belly. */
const load = (p, x = 250) => E(x, 452, 62, 74, dr.l) + R(x - 66, 440, 132, 30, 8, dr.d) + R(x - 58, 447, p.act ? 116 : 62 + p.step * 24, 16, 4, dr.b);
const hatchling = {
  front: (p) => size(0.9, dtail(p) + feet(dr.d, p) + bob(p, E(250, 456, 96, 90, dr.c) + dhead + eyes(182, 318, 262, 44, { skin: dr.c, iris: dr.i, lid: p.act ? 0.1 : 0.3, slant: 0.3 }) + mouth(p, 350, 46) + helmet) + load(p) + MIR(hand(124, 430, dr.d))),
  side: (p) => size(0.9, G('translate(500,0) scale(-1,1)', dtail(p)) + steps(dr.d, p) + bob(p, E(244, 456, 94, 90, dr.c) + dhead2 + eye(326, 258, 44, 1, { skin: dr.c, iris: dr.i, lid: p.act ? 0.1 : 0.3, ...side }) + smouth(p, 330, 430, 346, dr.d) + helmet) + load(p, 272) + hand(220, 470, dr.d)),
  back: (p) => size(0.9, feet(dr.d, p, null) + bob(p, E(250, 456, 96, 90, dr.c) + dhead.slice(0, dhead.indexOf('/>') + 2) + P('M108,250 Q120,60 250,56 Q380,60 392,250 L340,290 L300,256 L250,300 L200,256 L160,290Z', dr.e) + spots([[180, 150, 15, dr.h2], [310, 130, 14, dr.h2], [250, 210, 11, dr.h2]])) + G('translate(-110,0)', dtail(p))),
};

// ---- red panda: both paws up, and the page is framed ----------------------------------------------------------------------
const redpanda = (() => {
  const c = '#d9502c', d = '#4a2420', l = '#fff6e6', o = '#ff9a5a', r = '#37c98a';
  const corners = S('M-10,30 V-40 H60 M510,30 V-40 H440 M-10,480 V550 H60 M510,480 V550 H440', W, 26);
  const tail = (p, x = 0) => G(`translate(${x},0) rotate(${sway(p, 6)},340,520)`, S('M320,514 Q440,530 458,430 Q466,350 430,290', c, 76) + S('M380,486 L398,550 M424,452 L484,480 M426,384 L494,380', o, 24) + E(430, 284, 36, 36, d));
  const ear = P('M96,216 Q50,90 96,66 Q176,80 208,150Z', l) + P('M116,184 Q84,110 106,96 Q156,112 178,150Z', d);
  const mask = MIR(P('M150,196 Q176,164 214,180 Q206,210 160,214Z', l) + P('M92,300 Q120,270 160,304 Q176,350 150,374 Q104,356 92,300Z', l)) + E(250, 334, 70, 50, l);
  /** An L of two claws, as you frame a picture with your fingers. */
  const frame = (x, y, a) => G(`translate(${x},${y}) rotate(${a})`, S('M0,0 V-84 M0,0 H70', l, 22)) + E(x, y, 34, 32, d);
  return {
    front: (p) => size(0.86, (p.act ? corners : '') + tail(p) + feet(d, p) + bob(p, fuzz(250, 460, 92, 84, 16, 13, c) + E(250, 486, 62, 58, d) + MIR(ear) + fuzz(250, 268, 152, 118, 24, 12, c) + mask + MIR(S('M168,300 Q150,340 166,366', d, 18)) + eyes(182, 318, 254, 45, { skin: c, iris: r, lid: 0.26, slant: 0.4 }) + P('M222,304 Q250,290 278,304 Q272,330 250,332 Q228,330 222,304Z', K) + mouth(p, 352, 34)) + MIR(S(p.act ? 'M170,430 Q70,400 70,250' : 'M170,440 Q84,430 74,340', d, 36)) + frame(p.act ? 70 : 74, p.act ? 240 : 330, 0) + frame(p.act ? 430 : 426, p.act ? 240 : 330, -90)),
    side: (p) => size(0.86, (p.act ? corners : '') + part(G('translate(500,0) scale(-1,1)', tail(p, 10))) + steps(d, p) + bob(p, part(fuzz(240, 460, 90, 84, 16, 13, c), E(288, 486, 42, 56, d)) + part(P('M130,216 Q92,84 136,58 Q206,80 236,160Z', l), P('M150,184 Q122,106 146,90 Q190,108 206,154Z', d), P('M262,150 Q280,70 330,64 Q362,110 346,190Z', c), fuzz(252, 268, 144, 116, 24, 12, c), P('M300,192 Q330,166 364,186 Q350,212 306,210Z', l), P('M200,300 Q236,276 268,312 Q276,360 244,376 Q206,350 200,300Z', l), E(374, 332, 60, 44, l), S('M284,300 Q264,340 284,372', d, 18), eye(330, 252, 45, 1, { skin: c, iris: r, lid: 0.26, ...side }), E(422, 308, 23, 18, K), smouth(p, 336, 414, 352))) + S(p.act ? 'M260,440 Q380,450 420,300' : 'M260,440 Q360,460 390,390', d, 36) + frame(p.act ? 424 : 394, p.act ? 290 : 380, 0)),
    back: (p) => size(0.86, (p.act ? corners : '') + feet(d, p, null) + bob(p, fuzz(250, 460, 92, 84, 16, 13, c) + MIR(P('M96,216 Q50,90 96,66 Q176,80 208,150Z', l)) + fuzz(250, 268, 152, 118, 24, 12, c) + S('M220,210 v34 M250,196 v44 M280,210 v34', o, 17)) + MIR(S(p.act ? 'M170,430 Q70,400 70,250' : 'M170,440 Q84,430 74,340', d, 36)) + frame(p.act ? 70 : 74, p.act ? 240 : 330, 0) + frame(p.act ? 430 : 426, p.act ? 240 : 330, -90) + tail(p, -130)),
  };
})();

// ---- skunk: do not plug it in -------------------------------------------------------------------------------------------------
const skunk = (() => {
  const c = '#3d3558', d = '#26203a', g = '#8dff5a', pk = '#ff8fb0';
  const stick = (x, y, a) => G(`translate(${x},${y}) rotate(${a})`, R(-34, -44, 68, 92, 12, '#5b6478') + R(-24, 48, 48, 44, 4, '#dfe4f0') + R(-14, 58, 11, 16, 2, K) + R(4, 58, 11, 16, 2, K) + E(0, 0, 20, 20, g));
  const puff = (x, y, k) => G(`translate(${x},${y}) scale(${k})`, E(-34, 6, 34, 30, g) + E(6, -16, 42, 38, g) + E(44, 8, 30, 27, g) + E(4, -20, 20, 17, '#d9ffc4'));
  // As big as the rest of it, over its head while it sprays.
  const tail = (p, x = 0) => G(`translate(${x},0) rotate(${p.act ? -16 : sway(p, 4)},340,500)`, P('M300,540 Q440,560 486,440 Q520,330 480,220 Q440,90 330,60 Q250,50 236,100 Q330,110 370,210 Q400,330 300,470Z', c) + P('M350,508 Q440,480 452,380 Q456,250 400,160 Q360,100 290,84 Q370,130 404,230 Q426,370 350,508Z', W)) + stick(x + (p.act ? 196 : 262 + sway(p, 6)), p.act ? 74 : 92, p.act ? 70 : 84);
  const stripe = P('M250,112 Q216,160 224,262 H276 Q284,160 250,112Z', W);
  const ear = E(126, 190, 40, 38, c) + E(130, 194, 21, 20, pk);
  return {
    front: (p) => size(0.86, tail(p) + feet(d, p, null) + bob(p, (p.act ? puff(70, 130, 1.2) + puff(440, 60, 0.9) : '') + fuzz(250, 464, 90, 82, 16, 13, c) + E(250, 488, 54, 54, W) + MIR(ear) + fuzz(250, 276, 146, 118, 24, 12, c) + stripe + MIR(P('M120,320 Q150,290 190,320 Q184,366 150,372 Q124,350 120,320Z', W)) + E(250, 340, 64, 44, W) + eyes(180, 320, 262, 46, { skin: c, iris: g, slant: 0.48 }) + P('M222,310 Q250,296 278,310 Q272,336 250,338 Q228,336 222,310Z', pk) + mouth(p, 356, 38)) + MIR(hand(p.act ? 110 : 142, p.act ? 420 : 478, d))),
    side: (p) => size(0.86, part(G('translate(500,0) scale(-1,1)', tail(p, 30))) + (p.act ? puff(60, 90, 1.1) + puff(40, 200, 0.8) : '') + steps(d, p, null) + bob(p, part(fuzz(240, 464, 88, 82, 16, 13, c), E(288, 490, 36, 50, W)) + part(E(164, 190, 42, 40, d), E(170, 194, 22, 21, pk), fuzz(252, 276, 140, 116, 24, 12, c), P('M140,230 Q200,120 320,160 Q350,176 356,200 Q260,176 176,260Z', W), P('M236,330 Q268,300 300,330 Q296,374 262,380 Q236,360 236,330Z', W), E(372, 342, 60, 40, W), eye(330, 262, 46, 1, { skin: c, iris: g, ...side }), E(422, 318, 22, 18, pk), smouth(p, 334, 412, 354))) + hand(p.act ? 330 : 276, p.act ? 450 : 486, d)),
    back: (p) => size(0.86, feet(d, p, null) + bob(p, fuzz(250, 464, 90, 82, 16, 13, c) + MIR(E(126, 190, 40, 38, c)) + fuzz(250, 276, 146, 118, 24, 12, c) + P('M250,160 Q216,200 220,390 H280 Q284,200 250,160Z', W)) + G('translate(-70,30)', tail(p)) + (p.act ? puff(80, 60, 1.2) + puff(430, 110, 1) : '') + MIR(hand(128, 470, d))),
  };
})();

// ---- armadillo: an @ for armour, and a bottle of glue that drips --------------------------------------------------------------
/** What it leaves behind, seen from the side. */
const glue = (x0, x1) => P(`M${x0},562 Q${(x0 + x1) / 2},520 ${x1},562Z`, '#c8f56a');
/** The armour with the @ on it, around 0,0. */
export const shell = (k = 1) => G(`scale(${k})`, E(0, 0, 186, 180, '#2340ad') + E(-6, -8, 168, 160, '#3358dd') + `<ellipse cx="-8" cy="4" rx="54" ry="56" fill="none" stroke="${W}" stroke-width="30"/>` + S('M48,-54 V32 Q52,66 86,60 Q118,44 114,-14 Q104,-122 -4,-124 Q-124,-118 -130,4 Q-122,120 -4,126 Q46,126 80,106', W, 30));
export const bottle = (x, y, r, k = 1) => G(`translate(${x},${y}) rotate(${r}) scale(${k})`, P('M-16,-58 L0,-112 L16,-58Z', '#ff8a2f') + R(-24, -66, 48, 24, 6, '#ff8a2f') + R(-42, -46, 84, 112, 16, W) + R(-42, -16, 84, 52, 2, '#7fc62a') + E(0, 10, 15, 15, '#e6ffb0'));
const armadillo = (() => {
  const c = '#efb98c', d = '#a8653f', l = '#ffe6cb', s = '#3358dd', s2 = '#2340ad', s3 = '#7f9cff';
  const top = { skin: c, iris: '#ffa51f', lid: 0.24 };
  const ear = P('M150,190 Q84,150 88,40 Q100,10 128,24 Q190,70 204,150Z', d) + P('M152,160 Q112,120 114,56 Q156,92 176,138Z', PINK);
  const cap = P('M112,246 Q108,118 250,112 Q392,118 388,246 Q320,196 250,214 Q180,196 112,246Z', s2) + P('M128,216 Q140,132 250,126 Q360,132 372,216 Q310,178 250,196 Q190,178 128,216Z', s) + S('M178,142 Q186,164 180,182 M250,130 V190 M322,142 Q314,164 320,182', s3, 11);
  const bands = S('M92,280 Q60,370 104,450 M408,280 Q440,370 396,450', s3, 15);
  return {
    front: (p) => size(0.86, glue(50, 450) + bob(p, E(250, 356, 206, 186, s2) + E(250, 348, 186, 166, s) + bands) + feet(d, p) + bob(p, E(250, 470, 88, 76, c) + S('M196,452 H304 M190,484 H310 M204,514 H296', l, 15) + MIR(ear) + P('M112,240 Q112,130 250,126 Q388,130 388,240 Q384,310 322,344 Q310,400 250,402 Q190,400 178,344 Q116,310 112,240Z', c) + cap + P('M196,300 Q250,272 304,300 Q322,398 250,400 Q178,398 196,300Z', l) + eyes(172, 328, 266, 45, { ...top, slant: 0.42 }) + P('M214,326 Q250,306 286,326 Q282,352 250,354 Q218,352 214,326Z', PINK) + (p.act ? E(250, 384, 38, 30, RED) : S('M220,376 Q250,390 280,376', K, 11))) + hand(150, 470, d) + bottle(p.act ? 384 : 366, p.act ? 420 : 462, p.act ? 130 : 12, 0.9) + hand(p.act ? 360 : 346, p.act ? 440 : 486, d)),
    side: (p) => size(0.86, glue(-10, 460) + part(P(`M120,470 Q40,480 ${-20 + sway(p, 10)},540 Q60,560 150,530Z`, d) + S('M84,486 L96,540 M44,504 L52,548', c, 12)) + steps(d, p) + bob(p, part(E(232, 450, 96, 92, c) + P('M262,400 Q338,420 326,500 Q306,540 250,540 Q296,470 262,400Z', l)) + part(G('translate(176,350) rotate(-10)', shell(0.92))) + part(P('M190,170 Q140,90 176,10 Q206,0 226,24 Q262,90 256,160Z', d), P('M206,140 Q176,86 194,44 Q224,90 234,136Z', PINK), P('M196,250 Q190,128 310,126 Q408,128 420,232 Q500,262 512,308 Q510,350 440,352 Q370,372 300,360 Q200,350 196,250Z', c), P('M190,262 Q176,116 306,112 Q390,112 414,206 Q340,170 290,196 Q230,210 190,262Z', s2), P('M206,216 Q212,128 306,126 Q370,126 392,180 Q330,154 282,178 Q236,190 206,216Z', s), S('M248,140 Q262,160 256,182 M312,128 Q324,146 320,162', s3, 11), P('M330,318 Q420,290 508,300 Q512,346 440,350 Q370,366 330,318Z', l), eye(352, 246, 45, 1, { ...top, ...side }), E(494, 284, 24, 20, PINK), (p.act ? P('M400,334 L500,322 Q490,386 440,388 Q404,384 400,334Z', RED) : S('M404,338 Q446,348 486,330', K, 11)))) + bottle(p.act ? 400 : 356, p.act ? 440 : 466, p.act ? 110 : 20, 0.86) + hand(p.act ? 360 : 330, p.act ? 452 : 490, d)),
    back: (p) => size(0.86, glue(50, 450) + feet(d, p, null) + bob(p, MIR(P('M150,190 Q84,150 88,40 Q100,10 128,24 Q190,70 204,150Z', d)) + P('M112,256 Q112,120 250,116 Q388,120 388,256Z', s2) + P('M128,236 Q140,134 250,130 Q360,134 372,236Z', s) + S('M178,146 V200 M250,134 V190 M322,146 V200', s3, 11) + MIR(hand(70, 440, d)) + G('translate(250,358)', shell(1.02))) + P(`M222,520 Q${236 + sway(p, 16)},560 ${250 + sway(p, 24)},590 Q${270 + sway(p, 16)},560 280,520Z`, d)),
  };
})();

// ---- lemur: its tail is built of squares and grows, as in the game on the old phones ----------------------------------------------
/** One square of the tail. */
export const block = (x, y, i, k = 84, r = 0) => G(`translate(${x},${y}) rotate(${r})`, R(-k / 2 - 7, -k / 2 - 7, k + 14, k + 14, 12, '#a8500c') + R(-k / 2, -k / 2, k, k, 6, i % 2 ? '#f08a1f' : '#ffcf2f'));
const lemur = (() => {
  const c = '#ffcf2f', b = '#f08a1f', d = '#a8500c', l = '#fff6e0', g = '#5cbf3a';
  const look = { skin: b, iris: g, lid: 0.18, slant: 0.44 };
  const tail = (p, x = 0) => [[330, 516], [412, 500], [452, 424], [446, 338], [462, 254], [448, 172], [380, 126]].map(([u, v], i) => block(u + x + sway(p, 2 + i * 2), v - (p.step && i % 3 === p.step ? 8 : 0), i, 74 - i * 2)).join('');
  const ear = P('M140,196 Q70,160 84,82 Q96,90 104,80 Q112,90 128,78 Q190,110 206,160Z', b) + P('M146,168 Q108,142 112,108 Q152,126 174,152Z', l);
  return {
    front: (p) => size(0.86, tail(p) + feet(d, p) + bob(p, fuzz(240, 462, 84, 82, 16, 12, c) + E(240, 490, 52, 54, l) + G('translate(-10,0)', MIR(ear) + fuzz(250, 266, 140, 114, 24, 11, c) + P('M250,210 Q190,150 138,222 Q104,300 160,346 Q200,384 250,384 Q300,384 340,346 Q396,300 362,222 Q310,150 250,210Z', l) + MIR(E(184, 262, 60, 58, d)) + eyes(186, 314, 262, 46, { ...look, skin: d }) + P('M206,330 Q250,290 294,330 Q288,380 250,382 Q212,380 206,330Z', d) + E(250, 326, 26, 18, K) + (p.act ? E(250, 362, 44, 30, RED) + teeth(212, 288, 342, 24, 3) : P('M222,356 h20 l-10,24Z M258,356 h20 l-10,24Z', W)))) + hand(p.act ? 90 : 150, p.act ? 380 : 470, d) + hand(p.act ? 390 : 322, p.act ? 380 : 476, d)),
    side: (p) => size(0.86, part(G('translate(500,0) scale(-1,1)', tail(p, 20))) + steps(d, p) + bob(p, part(fuzz(244, 462, 82, 82, 16, 12, c), E(290, 488, 36, 52, l)) + part(P('M150,196 Q92,140 124,62 Q136,74 146,64 Q156,76 172,66 Q226,110 236,166Z', b), P('M166,160 Q136,124 148,94 Q186,120 202,152Z', l), fuzz(252, 266, 134, 112, 24, 11, c), P('M300,202 Q380,160 398,240 Q470,290 462,330 Q440,372 350,372 Q262,360 250,290 Q258,220 300,202Z', l), E(326, 258, 60, 58, d), P('M370,300 Q420,280 464,312 Q470,350 420,364 Q360,366 346,336Z', d), eye(332, 256, 46, 1, { ...look, skin: d, ...side }), E(454, 308, 20, 18, K), (p.act ? P('M352,340 L456,334 Q450,400 400,402 Q356,394 352,340Z', RED) + teeth(360, 452, 336, 26, 3) : P('M388,348 h20 l-10,24Z M424,344 h20 l-10,24Z', W)))) + hand(p.act ? 400 : 306, p.act ? 410 : 480, d)),
    back: (p) => size(0.86, feet(d, p, null) + bob(p, fuzz(250, 462, 84, 82, 16, 12, c) + MIR(P('M140,196 Q70,160 84,82 Q96,90 104,80 Q112,90 128,78 Q190,110 206,160Z', b)) + fuzz(250, 266, 140, 114, 24, 11, c) + S('M250,190 V300', b, 24)) + MIR(hand(150, 470, d)) + G('translate(500,0) scale(-1,1)', tail(p, -50))),
  };
})();

export const LIMBS = { squirrel, otter, dragon, egg, hatchling, redpanda, skunk, armadillo, lemur };
