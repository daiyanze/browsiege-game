// Vector drawings of the heroes that can be picked in the popup tide. draw.mjs turns them
// into pixel frames. Everyone stands on y = 560 around x = 250; ten units are one pixel.
//
// Each hero has `front`, `side` (facing right) and `back`. They take a pose:
//   step   0 standing, 1 and 2 with one foot in the air
//   act    true while the hero uses its own attack
const W = '#fffaf2', K = '#25232d', PINK = '#ff8f8a', RED = '#b3172f';
let uid = 0;
const P = (d, f, x = '') => `<path d="${d}" fill="${f}" ${x}/>`;
const S = (d, c, w) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const E = (x, y, rx, ry, f) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}"/>`;
const R = (x, y, w, h, r, f) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}"/>`;
const G = (t, s) => `<g transform="${t}">${s}</g>`;
const MIR = (s) => s + G('translate(500,0) scale(-1,1)', s);

function eye(x, y, r, side, { iris, skin, lid = 0.3, slant = 0.45, dx = -side * 4 }) {
  const id = 'e' + ++uid;
  const t = y - r * 1.1 + lid * r * 2.1;
  const k = slant * r;
  const inner = x - side * r * 1.3;
  const outer = x + side * r * 1.3;
  return `<clipPath id="${id}"><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 1.06}"/></clipPath><g clip-path="url(#${id})">` +
    E(x, y, r + 1, r * 1.1, W) + E(x + dx, y + 3, r * 0.8, r * 0.88, iris) + E(x + dx * 1.3, y + 5, r * 0.45, r * 0.55, '#17151c') +
    P(`M${inner},${y - r * 1.7} L${outer},${y - r * 1.7} L${outer},${t - k} L${inner},${t + k}Z`, skin) + '</g>';
}
const eyes = (l, r, y, rad, o) => eye(l, y, rad, -1, o) + eye(r, y, rad, 1, o);
const foot = (x, c, up, claw = W) => G(`translate(${x},${up ? 522 : 540})`, E(0, 0, 44, 22, c) + (claw ? R(-28, 6, 12, 14, 3, claw) + R(-6, 8, 12, 14, 3, claw) + R(16, 6, 12, 14, 3, claw) : ''));
const feet = (c, p, claw, l = 192, r = 308) => foot(l, c, p.step === 1, claw) + foot(r, c, p.step === 2, claw);
const teeth = (x0, x1, y, h, n) => Array.from({ length: n }, (_, i) => {
  const w = (x1 - x0) / n;
  return P(`M${x0 + i * w},${y} h${w} L${x0 + (i + 0.5) * w},${y + h}Z`, W);
}).join('');
/** The upper body rises a little with every step. */
const bob = (p, s) => G(`translate(0,${p.step ? -10 : 0})`, s);
/** Makes the whole figure smaller without lifting it off the ground. */
const size = (k, s) => G(`translate(250,560) scale(${k}) translate(-250,-560)`, s);

// ---- crocodile: big mouth, toothbrush with a progress bar on it ---------------------------
const croc = (() => {
  const c = '#35b04a', d = '#1f7f36', l = '#d8f0a0', Y = '#ffd23f';
  const brush = (x, y, r) => G(`translate(${x},${y}) rotate(${r})`, R(-20, -170, 40, 210, 14, W) + R(-11, -160, 22, 120, 6, '#c3cad8') + R(-11, -86, 22, 90, 6, '#2f8bff') + R(20, -166, 26, 76, 4, '#6fd3ff'));
  const tail = (p) => { const k = p.step === 1 ? 14 : p.step === 2 ? -10 : 0; return P(`M190,540 Q60,556 20,${470 + k} Q4,${420 + k} -14,${400 + k} Q56,390 88,440 Q130,484 220,452Z`, d) + P(`M8,${412 + k} l8,-38 l28,34Z M52,${426 + k} l16,-40 l22,48Z M96,458 l20,-38 l20,50Z`, Y); };
  return {
    front(p) {
      const o = p.act ? 34 : 0;
      return size(0.86, tail(p) + feet(d, p) + bob(p, E(250, 468, 104, 86, c) + E(250, 490, 66, 60, l) + S('M206,474 H294 M206,506 H294', '#b0d56d', 8) +
        P(`M92,330 H408 Q424,${440 + o} 250,${444 + o} Q76,${440 + o} 92,330Z`, d) + P(`M106,${230 - o} H394 V350 Q392,${414 + o} 250,${418 + o} Q108,${414 + o} 106,350Z`, RED) + E(250, 384 + o, 84, 28, PINK) +
        G(`translate(0,${412 + o}) scale(1,-1)`, teeth(126, 374, 0, 34, 6)) +
        G(`translate(0,${-o})`, P('M80,236 Q70,120 160,130 H340 Q430,120 420,236 Q424,276 390,276 H110 Q76,276 80,236Z', c) + teeth(100, 400, 262, 46, 7) +
          MIR(E(148, 118, 66, 62, c)) + eyes(150, 350, 116, 47, { skin: c, iris: Y }) + R(208, 184, 22, 22, 6, d) + R(270, 184, 22, 22, 6, d)) +
        S('M166,452 Q124,466 116,490', d, 38) + S('M334,452 Q392,456 410,430', d, 38) + brush(430, 400, 10) + E(424, 420, 28, 25, d)));
    },
    side(p) {
      const o = p.act ? 30 : 0;
      const far = p.step === 1, near = p.step === 2;
      return size(0.86, tail(p) + foot(282, '#17662a', far) + foot(216, d, near) + bob(p, E(238, 462, 92, 92, c) + P('M270,392 Q340,430 322,500 Q306,550 262,546 Q300,470 270,392Z', l) +
        P('M150,384 l-34,4 l26,28Z M144,432 l-36,8 l30,24Z', Y) +
        // lower jaw, mouth, upper jaw
        G(`rotate(${o * 0.5},190,340)`, P('M150,300 L470,352 Q494,372 466,392 Q300,440 190,404 Q130,380 150,300Z', d) + P('M200,290 L460,352 L456,366 L210,366Z', RED) + G('translate(0,356) scale(1,-1)', teeth(290, 456, 0, 32, 4))) +
        G(`rotate(${-o * 0.7},170,300)`, P('M200,250 L452,270 L450,300 L210,350Z', RED) + P('M120,260 Q112,130 210,128 Q290,132 314,190 Q420,186 474,216 Q500,240 480,272 L230,292 Q130,350 120,260Z', c) + teeth(268, 476, 268, 42, 5) +
          E(216, 120, 62, 58, c) + eye(228, 118, 46, 1, { skin: c, iris: Y, dx: 8 }) + R(438, 208, 22, 18, 6, d) + P('M134,196 l-34,-14 l14,44Z M124,250 l-36,-6 l22,40Z', Y)) +
        S('M250,440 Q310,470 350,444', d, 38) + brush(372, 424, 22) + E(364, 440, 27, 24, d)));
    },
    back(p) {
      const k = p.step === 1 ? 26 : p.step === 2 ? -26 : 0;
      return size(0.86, feet(d, p, null) + bob(p, S('M334,452 Q392,456 410,430', d, 38) + brush(430, 400, 10) + E(424, 420, 28, 25, d) + S('M166,452 Q124,466 116,490', d, 38) + E(250, 460, 104, 90, c) +
        G(`translate(0,${p.act ? -20 : 0})`, P('M84,250 Q74,120 160,130 H340 Q426,120 416,250 Q420,420 250,420 Q80,420 84,250Z', c) + MIR(E(148, 114, 64, 60, c) + E(148, 100, 34, 26, d)) + P('M222,150 h56 l-28,-54Z M218,226 h64 l-32,-58Z M218,304 h64 l-32,-58Z M218,382 h64 l-32,-58Z', Y))) +
        P(`M196,440 Q190,520 ${220 + k},552 Q${250 + k},566 ${280 + k},552 Q310,520 304,440Z`, d) + P(`M222,450 h56 l-28,-50Z M${224 + k * 0.5},516 h52 l-26,-46Z`, Y));
    },
  };
})();

// ---- fox: fishing rod with a phishing mail on the hook --------------------------------------
const fox = (() => {
  const c = '#f2622a', d = '#c23f12', T = '#3fd6a0', B = '#8a5a2b';
  const mail = (x, y) => R(x - 34, y - 24, 68, 48, 6, W) + S(`M${x - 28},${y - 16} L${x},${y + 4} L${x + 28},${y - 16}`, '#e5484d', 9);
  // The rod stands upright; while the line is out, the mail is gone from it.
  const rod = (x, y, lean, out, dir = 1) => {
    const tx = x + lean, ty = y - 330;
    return S(`M${x - lean * 0.25},${y + 80} L${x},${y} Q${x + lean * 0.2},${y - 200} ${tx},${ty}`, B, 17) + E(x + 14 * dir, y + 34, 18, 18, '#c3cad8') + (out ? '' : S(`M${tx},${ty} Q${tx + 50 * dir},${ty + 10} ${tx + 66 * dir},${ty + 70}`, '#c3cad8', 8) + mail(tx + 66 * dir, ty + 92));
  };
  const tail = (p) => G(`rotate(${p.step === 1 ? -7 : p.step === 2 ? 7 : 0},320,520)`, P('M300,526 Q470,560 494,420 Q510,300 420,240 Q430,330 380,380 Q330,420 300,526Z', c) + P('M494,420 Q510,300 420,240 Q426,300 408,340 L440,344 L446,380 L478,384 L484,430Z', W));
  return {
    front: (p) => size(0.86, tail(p) + feet(K, p, null) + bob(p, E(250, 462, 92, 88, c) + P('M184,410 Q250,390 316,410 L296,474 L276,456 L250,522 L224,456 L204,474Z', W) +
      MIR(P('M96,220 Q62,60 92,30 Q180,62 228,146Z', c) + P('M90,104 Q76,54 92,30 Q140,50 168,86Z', K) + P('M124,176 Q106,118 114,102 Q154,120 184,152Z', PINK)) +
      P('M250,120 Q380,124 402,220 Q416,276 460,300 Q400,330 370,336 Q330,396 250,404 Q170,396 130,336 Q100,330 40,300 Q84,276 98,220 Q120,124 250,120Z', c) +
      P('M250,316 Q232,250 176,256 Q112,262 40,300 Q100,330 130,336 Q170,396 250,404 Q330,396 370,336 Q400,330 460,300 Q388,262 324,256 Q268,250 250,316Z', W) +
      eyes(172, 328, 246, 43, { skin: c, iris: T, lid: 0.36 }) + E(250, 326, 24, 18, K) + S('M206,356 Q248,380 304,350', K, 9) +
      (p.act ? rod(52, 330, -30, true) + S('M190,436 Q110,430 66,350', c, 36) + E(56, 336, 28, 26, K) : rod(78, 416, -20, false, -1) + S('M190,436 Q130,450 96,420', c, 36) + E(82, 416, 29, 26, K)) +
      S('M312,440 Q344,470 318,494', d, 34) + E(308, 496, 25, 22, K))),
    side: (p) => size(0.86, G('translate(500,0) scale(-1,1) translate(20,0)', tail(p)) + foot(278, '#17151c', p.step === 1, null) + foot(214, K, p.step === 2, null) + bob(p, (p.act ? G('rotate(38,340,430)', rod(350, 430, 20, true)) : rod(372, 434, 34, false)) + E(240, 462, 84, 88, c) + P('M262,392 Q326,410 322,480 Q306,536 276,530 L284,490 L256,480Z', W) +
      P('M236,150 Q250,40 286,26 Q330,80 326,170Z', d) + P('M258,80 Q268,36 286,26 Q308,50 318,88Z', K) +
      P('M120,250 Q110,120 236,116 Q330,120 356,220 Q420,250 484,304 Q486,330 450,332 Q360,340 316,376 Q230,410 160,366 Q122,330 120,250Z', c) +
      P('M480,304 Q410,276 330,290 Q236,286 214,370 Q270,398 316,376 Q360,340 450,332 Q486,330 480,304Z', W) +
      P('M128,210 Q110,60 146,26 Q220,66 240,150Z', c) + P('M126,100 Q124,46 146,26 Q186,48 206,86Z', K) + P('M156,176 Q144,110 154,92 Q190,118 206,150Z', PINK) +
      eye(306, 226, 40, 1, { skin: c, iris: T, dx: 8, lid: 0.36, slant: -0.4 }) + E(480, 302, 24, 20, K) + S('M352,346 Q400,352 440,334', K, 9) +
      S('M246,430 Q300,466 356,440', d, 36) + E(366, 436, 28, 25, K))),
    back: (p) => size(0.86, feet(K, p, null) + bob(p, rod(p.act ? 440 : 420, p.act ? 340 : 416, p.act ? 30 : 18, p.act) + S(p.act ? 'M310,436 Q390,430 430,350' : 'M310,436 Q370,450 404,420', c, 36) + E(p.act ? 438 : 418, p.act ? 340 : 416, 28, 26, K) + S('M190,440 Q150,470 160,496', c, 34) + E(162, 498, 25, 22, K) +
      E(250, 462, 92, 88, c) + MIR(P('M96,220 Q62,60 92,30 Q180,62 228,146Z', c) + P('M84,120 Q74,54 92,30 Q150,52 184,96Z', K)) +
      P('M250,120 Q380,124 402,220 Q416,276 460,300 Q400,330 370,336 Q330,396 250,404 Q170,396 130,336 Q100,330 40,300 Q84,276 98,220 Q120,124 250,120Z', c) + P('M40,300 Q74,282 90,258 L112,300 L140,296 L130,336 Q100,330 40,300Z M460,300 Q426,282 410,258 L388,300 L360,296 L370,336 Q400,330 460,300Z', W)) +
      G(`rotate(${p.step === 1 ? 8 : p.step === 2 ? -8 : 0},250,540)`, P('M250,552 Q150,540 160,430 Q172,340 270,280 Q262,340 312,390 Q350,450 326,506 Q300,550 250,552Z', d) + P('M250,544 Q166,530 172,434 Q184,360 262,304 Q258,350 300,398 Q334,450 314,500 Q294,540 250,544Z', c) + P('M186,384 Q210,320 270,280 Q264,330 296,370 L272,362 L256,392 L228,366 L210,398Z', W))),
  };
})();

// ---- kangaroo: boxing gloves marked C and V, a copy of itself in the pouch ------------------
const kangaroo = (() => {
  const c = '#c9603a', d = '#8f3b1e', l = '#f6cfa5', RG = '#e5283b';
  const glove = (x, y, r = 0) => G(`translate(${x},${y}) rotate(${r})`, R(-34, 32, 68, 34, 8, W) + E(0, 0, 60, 54, RG) + E(-42, 18, 20, 22, RED));
  const ears = (inner) => MIR(P('M172,140 Q112,-10 152,-50 Q222,-20 234,120Z', c) + (inner ? P('M188,104 Q148,8 162,-14 Q200,10 212,98Z', PINK) : P('M160,40 Q140,-30 152,-50 Q186,-34 206,10Z', d)));
  const head = 'M130,190 Q134,86 250,82 Q366,86 370,190 Q372,250 320,286 Q290,316 250,316 Q210,316 180,286 Q128,250 130,190Z';
  const joey = (x, y) => E(x - 20, y - 44, 11, 30, c) + E(x + 20, y - 44, 11, 30, c) + E(x, y, 42, 34, c) + E(x, y + 14, 22, 14, l) + R(x - 24, y - 12, 14, 16, 2, '#17151c') + R(x + 10, y - 12, 14, 16, 2, '#17151c');
  const long = (x, up) => P(`M${x - 62},${up ? 536 : 556} q-4,-46 60,-46 q64,0 66,46 q0,8 -10,8 h-104 q-12,0 -12,-8Z`, d);
  return {
    front: (p) => size(0.82, S(`M320,490 Q420,484 446,524 Q470,546 ${p.step === 1 ? 500 : 520},${p.step ? 524 : 540}`, c, 44) + long(174, p.step === 1) + long(326, p.step === 2) + bob(p,
      P('M186,296 Q120,400 134,470 Q150,540 250,540 Q350,540 366,470 Q380,400 314,296Z', c) + P('M208,310 Q168,400 176,460 H324 Q332,400 292,310Z', l) + ears(true) + P(head, c) + E(250, 262, 72, 52, l) + E(250, 236, 28, 20, K) + eyes(186, 314, 178, 43, { skin: c, iris: '#ffb01f' }) + S('M218,284 Q250,298 282,284', K, 9) +
      joey(250, 424) + P('M164,446 Q250,470 336,446 Q348,536 250,538 Q152,536 164,446Z', d) + S('M170,450 Q250,476 330,450', l, 9) +
      (p.act ? S('M178,350 Q110,380 90,340', c, 42) + S('M322,350 Q330,400 330,400', c, 42) + glove(66, 300, -12) + G('translate(330,420) scale(1.5)', E(0, 0, 60, 54, RG) + E(-42, 14, 18, 22, RED)) : S('M178,350 Q90,392 74,330', c, 42) + S('M322,350 Q412,392 428,320', c, 42) + glove(62, 276, -12) + glove(438, 256, 14)))),
    side: (p) => size(0.82, S(`M210,500 Q100,470 60,520 Q36,546 ${p.step === 1 ? 0 : -20},${p.step ? 520 : 540}`, c, 46) + long(286, p.step === 1).replaceAll(d, '#6e2c15') + long(236, p.step === 2) + bob(p,
      (p.act ? S('M270,360 Q330,372 372,340', d, 40) + glove(330, 372, 60) : S('M270,360 Q350,390 392,340', d, 40) + glove(404, 316, 10)) +
      P('M214,290 Q130,380 140,470 Q152,540 246,540 Q340,536 346,460 Q344,380 296,300Z', c) + P('M276,320 Q340,400 336,470 L280,480 Q276,400 256,330Z', l) + joey(312, 424) + P('M250,446 Q300,466 346,446 Q350,536 268,534 Q238,500 250,446Z', d) + S('M254,450 Q300,470 342,450', l, 9) +
      P('M226,130 Q220,-10 252,-46 Q306,0 292,130Z', d) + P('M150,150 Q110,0 146,-46 Q222,-10 238,120Z', c) + P('M168,110 Q140,16 154,-12 Q198,16 212,104Z', PINK) +
      P('M136,190 Q140,86 250,84 Q330,88 350,170 Q410,190 432,232 Q438,282 380,290 Q320,320 240,316 Q136,296 136,190Z', c) + P('M430,226 Q380,206 336,240 Q312,290 330,304 Q360,300 380,290 Q438,282 430,226Z', l) + E(424, 222, 26, 20, K) + eye(294, 172, 42, 1, { skin: c, iris: '#ffb01f', dx: 8, slant: -0.4 }) + S('M352,278 Q390,276 410,262', K, 9) +
      (p.act ? S('M236,372 Q340,370 420,366', c, 42) + G('translate(472,364) scale(1.2)', R(-74, -30, 32, 60, 8, W) + E(0, 0, 54, 50, RG) + E(-10, 32, 24, 18, RED)) : S('M236,372 Q270,430 316,392', c, 42) + glove(336, 372, 10)))),
    back: (p) => size(0.82, long(174, p.step === 1) + long(326, p.step === 2) + bob(p,
      (p.act ? S('M322,350 Q412,360 428,250', c, 42) + glove(434, 170, 8) + S('M178,350 Q120,392 100,360', c, 42) + glove(78, 326, -12) : S('M178,350 Q90,392 74,330', c, 42) + S('M322,350 Q412,392 428,320', c, 42) + glove(62, 276, -12) + glove(438, 276, 12)) +
      P('M186,296 Q120,400 134,470 Q150,540 250,540 Q350,540 366,470 Q380,400 314,296Z', c) + ears(false) + P(head, c) + S('M190,300 Q250,330 310,300', d, 10) + R(222, 340, 56, 100, 20, d)) + S(`M250,440 Q${250 + (p.step === 1 ? 34 : p.step === 2 ? -34 : 0)},520 ${250 + (p.step === 1 ? 54 : p.step === 2 ? -54 : 0)},540`, d, 52)),
  };
})();

/** Letters that are put on pixel by pixel after the drawing, at the middle of a shape in it. */
kangaroo.marks = (p) => [['C', p.act ? 66 : 62, p.act ? 300 : 276], ['V', p.act ? 330 : 438, p.act ? 420 : 256]].map(([ch, x, y]) => [ch, 250 + (x - 250) * 0.82, 560 + (y - 560) * 0.82 - (p.step ? 8 : 0)]);

export const HEROES = { croc, fox, kangaroo };
