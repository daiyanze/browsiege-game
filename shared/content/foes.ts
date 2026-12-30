// Pictures of the second thirty-seven foes: the small ones, and the one-of-a-kind ones with what
// they bring along. One unit is one CSS pixel, as in the tide's art.ts. `look` is what changes about a foe.
// The popup tide and Full Stack both fight them.

const INK = '#0b0f1a';
const WHITE = '#ffffff';
const RED = '#ff3b55';
type Ctx = CanvasRenderingContext2D;
type Rect = (x: number, y: number, w: number, h: number, color: string) => void;

export interface Portrait {
  w: number;
  h: number;
  draw(c: Ctx, r: Rect, step: number, look: number, words: string[]): void;
}
export type NewSmall = 'mailAsk' | 'rateUs' | 'allowBox' | 'deadLink' | 'noImage' | 'picBit' | 'floatBall' | 'toolTip' | 'dropMenu' | 'loudAd' | 'fakeMouse' | 'fillText' | 'lowPower';
/** The second batch of one-of-a-kind foes, and what four of them bring along. */
export type NewSpecial =
  | 'dateBook' | 'mapPin' | 'weakPass' | 'trashCan' | 'rainApp' | 'survey' | 'brokeDisk' | 'jamPrint' | 'voiceBot' | 'zoomLens'
  | 'zipPack' | 'groupCall' | 'mixLang' | 'topThree' | 'adWall' | 'hotServer' | 'badCert' | 'sendAway' | 'undoArrow'
  | 'lootBox' | 'lostRoute' | 'botNet' | 'trapSub' | 'dataHall' | 'lockGang' | 'appQuit' | 'appNode' | 'appKey' | 'appBit';

function txt(c: Ctx, s: string, x: number, y: number, px: number, color: string): void {
  c.font = `900 ${px}px ui-monospace,Menlo,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",monospace`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = color;
  c.fillText(s, x, y);
}
/** A filled box with a dark frame. */
function box(r: Rect, x: number, y: number, w: number, h: number, color: string, b = 2): void {
  r(x, y, w, h, INK);
  r(x + b, y + b, w - 2 * b, h - 2 * b, color);
}
/** A circle made of steps of p pixels. */
function disc(r: Rect, cx: number, cy: number, rad: number, p: number, color: string): void {
  for (let y = -rad; y < rad; y += p) {
    const w = Math.floor(Math.sqrt(rad * rad - (y + p / 2) ** 2) / p) * p;
    r(cx - w, cy + y, w * 2, p, color);
  }
}
function ball(r: Rect, x: number, y: number, rad: number, color: string, p = 2): void {
  disc(r, x, y, rad + 2, p, INK);
  disc(r, x, y, rad, p, color);
}
function legs(r: Rect, m: number, d: number, y: number, step: number): void {
  r(m - d - 4, y, 8, step === 1 ? 7 : 10, INK);
  r(m + d - 4, y, 8, step === 2 ? 7 : 10, INK);
}
function angry(r: Rect, m: number, y: number, color = INK, dot = ''): void {
  for (const x of [-14, 6]) r(m + x, y + 4, 8, 8, color);
  for (const [x, dy] of [[-16, -1], [-11, 1], [10, -1], [5, 1]]) r(m + x, y + dy, 6, 3, color);
  if (dot) for (const x of [-12, 8]) r(m + x, y + 6, 3, 3, dot);
}
function small(r: Rect, m: number, y: number, color = INK): void {
  r(m - 9, y, 5, 6, color);
  r(m + 4, y, 5, 6, color);
  r(m - 11, y - 3, 6, 2, color);
  r(m + 5, y - 3, 6, 2, color);
}
function teeth(r: Rect, m: number, y: number, w: number): void {
  r(m - w / 2, y, w, 9, INK);
  for (let i = 2; i < w - 3; i += 6) r(m - w / 2 + i, y, 4, 4, WHITE);
}
function win(r: Rect, x: number, y: number, w: number, h: number, bar: string, body: string): void {
  box(r, x, y, w, h, body);
  r(x + 2, y + 2, w - 4, 9, bar);
  r(x + w - 11, y + 4, 6, 5, '#ff5a5a');
}
function line(r: Rect, x0: number, y0: number, x1: number, y1: number, t: number, color: string): void {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 0; i <= n; i++) r(Math.round(x0 + ((x1 - x0) * i) / n - t / 2), Math.round(y0 + ((y1 - y0) * i) / n - t / 2), t, t, color);
}
function star(r: Rect, x: number, y: number, color: string, s: number): void {
  for (const [dx, dy, w, h] of [[-1, -6, 2, 12], [-3, -3, 6, 7], [-7, -2, 14, 3], [-5, 4, 3, 3], [2, 4, 3, 3]]) r(x + dx * s, y + dy * s, w * s, h * s, color);
}

export const NEW_SMALL: Record<NewSmall, Portrait> = {
  mailAsk: {
    w: 60, h: 56,
    draw(c, r, step) {
      legs(r, 30, 12, 46, step);
      win(r, 0, 8, 60, 40, '#7a5cf0', '#f4f0ff');
      box(r, 6, 34, 34, 10, WHITE);
      r(9, 38, 14, 2, '#b8b3cf');
      box(r, 40, 34, 14, 10, RED);
      small(r, 30, 24);
      r(22, 0, 16, 12, INK);
      r(24, 2, 12, 8, '#ffe14d');
      txt(c, '@', 30, 6, 8, INK);
    },
  },
  rateUs: {
    w: 76, h: 50,
    draw(c, r, step, look) {
      legs(r, 38, 14, 40, step);
      win(r, 0, 0, 76, 42, '#e8a100', '#fff8dc');
      small(r, 38, 18);
      for (let i = 0; i < 5; i++) star(r, 12 + i * 13, 33, i < look ? '#ffb800' : '#d8cfa8', 0.8);
    },
  },
  allowBox: {
    w: 70, h: 58,
    draw(c, r, step) {
      legs(r, 35, 14, 48, step);
      win(r, 0, 10, 70, 40, '#3f7be0', '#eef2ff');
      small(r, 35, 26);
      box(r, 5, 37, 28, 10, '#28c36a');
      box(r, 37, 37, 28, 10, '#c9cfdf');
      r(29, 0, 12, 4, INK);
      r(26, 3, 18, 9, INK);
      r(28, 4, 14, 6, '#ffcf3a');
      r(33, 12, 5, 3, INK);
    },
  },
  /** One of the two. The other is its mirror image. */
  deadLink: {
    w: 46, h: 44,
    draw(c, r, step, look) {
      const x = 0;
      box(r, x, 6, 36, 28, '#4a7dff');
      r(x + 7, 13, 22, 14, INK);
      r(x + 9, 15, 18, 10, '#dfe9ff');
      r(x + 11, 17, 4, 5, INK);
      r(x + 20, 17, 4, 5, INK);
      r(38, 18, 6, 5, INK);
      if (look) r(40, 13, 3, 3, RED), r(41, 25, 3, 3, RED);
      legs(r, x + 18, 8, 34, step);
    },
  },
  picBit: {
    w: 26, h: 26,
    draw(c, r, step) {
      box(r, 0, 0, 26, 26, WHITE);
      r(4, 4, 18, 18, step % 2 ? '#7ac07a' : '#8fc3ea');
      r(7, 9, 4, 5, INK);
      r(15, 9, 4, 5, INK);
      r(18, 0, 8, 3, INK);
      r(23, 0, 3, 8, INK);
    },
  },
  noImage: {
    w: 60, h: 58,
    draw(c, r, step) {
      legs(r, 30, 12, 48, step);
      box(r, 0, 0, 60, 50, WHITE);
      r(4, 4, 52, 42, '#dfe6f2');
      r(4, 32, 52, 14, '#7ac07a');
      r(12, 26, 14, 10, '#4b9a58');
      r(16, 22, 6, 6, '#4b9a58');
      ball(r, 44, 14, 5, '#ffcf3a', 1);
      small(r, 30, 20);
      for (let i = 0; i < 13; i++) {
        const x = 30 + (i % 4 < 2 ? i % 4 : 4 - i % 4) * 3 - 3;
        r(x, 2 + i * 4, 4, 4, INK);
      }
      r(42, 0, 18, 14, '#ffbfd8');
      for (let i = 0; i < 14; i += 2) r(42 + i, i, 3, 3, INK);
    },
  },
  floatBall: {
    w: 46, h: 50,
    draw(c, r) {
      ball(r, 23, 23, 20, '#28c3a2');
      disc(r, 23, 23, 13, 2, '#8ff0d8');
      small(r, 23, 20);
      r(18, 29, 10, 3, INK);
      r(4, 46, 38, 3, '#0002');
      r(30, 8, 6, 4, WHITE);
    },
  },
  toolTip: {
    w: 66, h: 42,
    draw(c, r) {
      box(r, 0, 0, 66, 28, '#2b3042');
      small(r, 33, 9, '#ffe14d');
      r(24, 18, 18, 3, '#ffe14d');
      for (let i = 0; i < 7; i++) {
        r(26 + i, 28 + i * 2, 14 - 2 * i, 2, INK);
      }
      for (let i = 0; i < 5; i++) r(28 + i, 26 + i * 2, 10 - 2 * i, 2, '#2b3042');
    },
  },
  /** `look` is how many of its lines are out. The rest hangs below its feet, see foes-new.ts. */
  dropMenu: {
    w: 62, h: 46,
    draw(c, r, step) {
      legs(r, 31, 12, 36, step);
      box(r, 0, 0, 62, 24, '#eef2ff');
      small(r, 24, 9);
      r(47, 9, 9, 3, INK);
      r(49, 12, 5, 3, INK);
      r(51, 14, 2, 2, INK);
      box(r, 4, 22, 54, 14, WHITE);
      r(10, 27, 30, 4, '#aab3cf');
    },
  },
  loudAd: {
    w: 46, h: 54,
    draw(c, r, step) {
      legs(r, 22, 9, 44, step);
      box(r, 4, 12, 22, 24, '#ff9a3d');
      for (let i = 0; i < 8; i++) r(24 + i * 2, 12 - i * 1.5, 3, 24 + i * 3, INK);
      for (let i = 0; i < 7; i++) r(25 + i * 2, 14 - i * 1.5, 3, 20 + i * 3, '#ffcf3a');
      r(9, 20, 4, 6, INK);
      r(17, 20, 4, 6, INK);
      r(8, 17, 6, 2, INK);
      r(16, 17, 6, 2, INK);
    },
  },
  fakeMouse: {
    w: 46, h: 64,
    draw(c, r) {
      const n = [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28];
      n.forEach((w, i) => {
        r(6, 4 + i * 3, w + 4, 4, INK);
      });
      n.slice(0, -1).forEach((w, i) => r(8, 7 + i * 3, w, 3, WHITE));
      r(16, 42, 14, 18, INK);
      r(19, 42, 8, 15, WHITE);
      r(10, 27, 5, 6, RED);
      r(20, 27, 5, 6, RED);
      r(9, 24, 6, 2, INK);
      r(20, 24, 6, 2, INK);
    },
  },
  fillText: {
    w: 22, h: 32,
    draw(c, r, step, look) {
      box(r, 0, 0, 22, 24, '#f7f3e8');
      txt(c, 'Lorem'[look % 5], 11, 15, 14, ['#7a5cf0', '#ff5a7a', '#28a37a', '#e8a100', '#3f7be0'][look % 5]);
      r(5, 4, 3, 3, INK);
      r(14, 4, 3, 3, INK);
      r(4, 24, 4, step === 1 ? 4 : 7, INK);
      r(14, 24, 4, step === 2 ? 4 : 7, INK);
    },
  },
  lowPower: {
    w: 62, h: 48,
    draw(c, r, step) {
      legs(r, 28, 12, 38, step);
      box(r, 0, 6, 54, 34, '#e9ecf4');
      r(54, 15, 6, 16, INK);
      r(4, 10, 12, 26, RED);
      small(r, 33, 18);
      r(26, 28, 14, 3, INK);
      r(42, 0, 4, 8, '#ffe14d');
      r(38, 7, 10, 3, '#ffe14d');
      r(40, 9, 4, 7, '#ffe14d');
    },
  },
};

export const NEW_SPECIAL: Record<NewSpecial, Portrait> = {
  weakPass: {
    w: 104, h: 80,
    draw(c, r, step, look) {
      const m = 52;
      legs(r, m, 20, 70, step);
      r(32, 0, 40, 6, INK);
      r(30, 4, 8, 20, INK);
      r(66, 4, 8, 20, INK);
      r(34, 3, 36, 4, '#aab3cf');
      box(r, 0, 18, 104, 54, '#ffcf3a');
      r(2, 20, 100, 4, '#ffe99a');
      angry(r, m, 28);
      box(r, 8, 46, 88, 20, WHITE);
      for (let i = 0; i < look; i++) {
        const x = 22 + i * 20;
        r(x - 1, 50, 3, 12, INK);
        r(x - 5, 53, 11, 3, INK);
        r(x - 4, 57, 3, 3, INK);
        r(x + 2, 57, 3, 3, INK);
      }
    },
  },
  survey: {
    w: 88, h: 104,
    draw(c, r, step) {
      const m = 44;
      legs(r, m, 16, 94, step);
      box(r, 0, 8, 88, 88, '#b9804a');
      box(r, 8, 14, 72, 76, WHITE);
      box(r, 28, 0, 32, 16, '#aab3cf');
      angry(r, m, 22);
      teeth(r, m, 38, 28);
      [['A', '#28c36a'], ['B', '#ff9a3d'], ['C', '#ff3b55']].forEach(([t, k], i) => {
        ball(r, 20, 55 + i * 13, 4, i ? WHITE : k, 1);
        txt(c, t, 32, 56 + i * 13, 10, k);
        r(40, 53 + i * 13, 32, 4, '#cfd5e4');
      });
    },
  },
  adWall: {
    w: 104, h: 92,
    draw(c, r, step, look) {
      const m = 52;
      legs(r, m, 20, 82, step);
      const ws = [36, 52, 64, 72, 76, 80, 80, 80, 80, 80, 76, 72, 64, 52, 36];
      ws.forEach((w, i) => r(m - w / 2 - 2, i * 5.5 - 2 + 4, w + 4, 7, INK));
      ws.forEach((w, i) => r(m - w / 2 + 1, i * 5.5 + 4, w - 2, 6, '#ff4d4d'));
      ws.forEach((w, i) => i > 1 && i < 13 && r(m - w / 2 + 7, i * 5.5 + 4, w - 14, 6, WHITE));
      angry(r, m, 22, INK, RED);
      txt(c, 'AD', m, 50, 20, '#ff4d4d');
      if (look) for (let i = 0; i < 44; i++) r(m - 24 + i, 26 + i, 6, 6, '#ff4d4d');
      teeth(r, m, 62, 34);
      r(2, 34, 10, 20, INK);
      r(4, 36, 8, 16, '#ffd9c9');
      r(92, 34, 10, 20, INK);
      r(92, 36, 8, 16, '#ffd9c9');
    },
  },
  mapPin: {
    w: 78, h: 104,
    draw(c, r) {
      r(19, 96, 40, 6, '#0b0f1a33');
      for (let i = 0; i < 20; i++) r(39 - 20 + i - 2, 54 + i * 2, 40 - 2 * i + 4, 3, INK);
      ball(r, 39, 36, 32, '#ff4d4d');
      for (let i = 0; i < 19; i++) r(39 - 20 + i, 54 + i * 2, 40 - 2 * i, 3, '#ff4d4d');
      disc(r, 39, 36, 20, 2, WHITE);
      angry(r, 39, 26);
      teeth(r, 39, 43, 20);
      r(16, 14, 8, 6, '#ff9b9b');
    },
  },
  rainApp: {
    w: 104, h: 88,
    draw(c, r) {
      [[28, 34, 20], [54, 24, 24], [80, 36, 18]].forEach(([x, y, R]) => disc(r, x, y, R + 2, 2, INK));
      r(8, 34, 92, 24, INK);
      [[28, 34, 20], [54, 24, 24], [80, 36, 18]].forEach(([x, y, R]) => disc(r, x, y, R, 2, '#8fa0c4'));
      r(10, 36, 88, 20, '#8fa0c4');
      disc(r, 48, 18, 10, 2, '#b4c2de');
      angry(r, 54, 24, INK, '#6fd3ff');
      teeth(r, 54, 42, 30);
      for (const [x, y] of [[16, 64], [34, 72], [78, 70], [92, 62]]) {
        r(x, y, 4, 10, INK);
        r(x + 1, y, 3, 9, '#3fb4f2');
      }
      r(56, 58, 8, 8, '#ffe14d');
      r(50, 66, 12, 4, '#ffe14d');
      r(52, 70, 6, 12, '#ffe14d');
    },
  },
  dateBook: {
    w: 88, h: 94,
    draw(c, r, step, look) {
      const m = 44;
      legs(r, m, 16, 84, step);
      box(r, 6, 12, 82, 74, '#cfd5e4');
      box(r, 2, 8, 82, 74, '#e4e8f2');
      box(r, 0, 6, 84, 72, WHITE);
      r(2, 8, 80, 18, RED);
      for (const x of [18, 40, 62]) {
        r(x, 0, 6, 14, INK);
        r(x + 2, 2, 2, 10, '#aab3cf');
      }
      small(r, 42, 17, WHITE);
      txt(c, String(look || 31), 42, 48, 34, INK);
      r(60, 64, 22, 14, INK);
      for (let i = 0; i < 12; i += 2) r(62 + i, 76 - i, 20 - i, 2, '#ffe14d');
      teeth(r, 42, 67, 24);
    },
  },
  trashCan: {
    w: 80, h: 98,
    draw(c, r, step) {
      const m = 40;
      legs(r, m, 14, 88, step);
      for (let i = 0; i < 14; i++) r(8 + i * 0.6, 24 + i * 4.7, 64 - i * 1.2, 6, INK);
      for (let i = 0; i < 13; i++) r(11 + i * 0.6, 26 + i * 4.7, 58 - i * 1.2, 6, '#3fb4f2');
      for (const x of [20, 38, 56]) r(x, 58, 4, 26, '#2388c9');
      r(2, 14, 76, 12, INK);
      r(4, 16, 72, 8, '#8fd4fa');
      r(28, 6, 24, 10, INK);
      r(31, 9, 18, 7, '#8fd4fa');
      angry(r, m, 32, INK, '#8dff5a');
      teeth(r, m, 48, 32);
      box(r, 56, 0, 16, 16, '#ffe14d');
      r(60, 5, 3, 3, INK);
      r(65, 5, 3, 3, INK);
    },
  },
  zipPack: {
    w: 100, h: 92,
    draw(c, r, step) {
      const m = 50;
      legs(r, m, 22, 82, step);
      r(4, 0, 38, 12, INK);
      r(6, 2, 34, 10, '#e8a100');
      box(r, 0, 8, 100, 76, '#ffcf3a');
      r(2, 10, 96, 5, '#ffe99a');
      r(44, 8, 12, 76, INK);
      for (let i = 0; i < 12; i++) r(i % 2 ? 50 : 45, 11 + i * 6, 5, 4, '#dfe4f0');
      box(r, 40, 50, 20, 22, '#aab3cf');
      r(47, 58, 6, 8, INK);
      r(20, 26, 12, 12, INK);
      r(68, 26, 12, 12, INK);
      r(24, 30, 4, 4, RED);
      r(72, 30, 4, 4, RED);
      r(16, 20, 16, 4, INK);
      r(68, 20, 16, 4, INK);
      teeth(r, 20, 54, 24);
      teeth(r, 80, 54, 24);
    },
  },
  jamPrint: {
    w: 108, h: 96,
    draw(c, r, step) {
      const m = 54;
      legs(r, m, 30, 86, step);
      box(r, 24, 0, 60, 30, WHITE);
      for (let i = 0; i < 3; i++) r(32, 8 + i * 6, [40, 30, 36][i], 2, '#b8bfd0');
      box(r, 0, 24, 108, 44, '#7a86a0');
      r(2, 26, 104, 6, '#aab3cf');
      r(90, 38, 8, 5, RED);
      r(78, 38, 8, 5, '#ffcf3a');
      angry(r, 48, 34, INK, RED);
      r(16, 52, 76, 8, INK);
      for (let i = 0; i < 4; i++) r(22 + i % 2 * 3, 60 + i * 8, 66, 9, INK);
      for (let i = 0; i < 4; i++) r(24 + i % 2 * 3, 58 + i * 8, 62, 8, WHITE);
      r(32, 66, 40, 3, '#ff5a7a');
      r(35, 74, 30, 3, '#3f7be0');
    },
  },
  voiceBot: {
    w: 84, h: 98,
    draw(c, r, step) {
      const m = 42;
      legs(r, m, 16, 88, step);
      r(6, 8, 72, 82, INK);
      r(2, 14, 80, 70, INK);
      r(8, 10, 68, 78, '#3a3f5c');
      r(4, 16, 76, 66, '#3a3f5c');
      disc(r, m, 22, 20, 2, '#565d85');
      disc(r, m, 22, 15, 2, INK);
      ([['#6fd3ff', -14], ['#9b6cf0', -5], ['#ff5a7a', 4], ['#ffe14d', 13]] as [string, number][]).forEach(([k, x], i) => r(m + x - 2, 22 - [4, 8, 6, 3][i], 5, [8, 16, 12, 6][i], k));
      angry(r, m, 46, WHITE, RED);
      r(20, 64, 6, 8, '#6fd3ff');
      r(28, 60, 6, 16, '#6fd3ff');
      r(36, 56, 6, 24, '#6fd3ff');
      r(44, 62, 6, 12, '#6fd3ff');
      r(52, 58, 6, 20, '#6fd3ff');
      r(60, 64, 6, 8, '#6fd3ff');
    },
  },
  mixLang: {
    w: 108, h: 84,
    draw(c, r, step) {
      legs(r, 40, 16, 72, step);
      box(r, 34, 0, 74, 48, '#28c3a2');
      r(86, 46, 14, 10, INK);
      r(86, 44, 11, 9, '#28c3a2');
      txt(c, 'Ω', 84, 22, 28, WHITE);
      box(r, 0, 18, 72, 54, '#4a7dff');
      r(2, 20, 68, 4, '#8fb0ff');
      small(r, 24, 36, WHITE);
      r(16, 50, 18, 4, WHITE);
      txt(c, 'A', 54, 44, 28, WHITE);
      r(74, 60, 24, 4, INK);
      r(92, 56, 4, 12, INK);
      r(96, 59, 4, 6, INK);
    },
  },
  brokeDisk: {
    w: 104, h: 100,
    draw(c, r) {
      const k = ['#4a7dff', '#ff5a7a', '#ffcf3a', '#28c3a2'];
      [[0, 6, 0], [34, 0, 1], [70, 8, 2], [4, 42, 3], [36, 34, 9], [74, 42, 0], [0, 74, 2], [38, 72, 1], [72, 74, 3]].forEach(([x, y, q]) => {
        box(r, x, y, 30, q === 9 ? 32 : 26, q === 9 ? WHITE : k[q]);
        if (q !== 9) r(x + 3, y + 3, 24, 3, '#ffffff88');
      });
      small(r, 51, 46);
      teeth(r, 51, 54, 20);
      r(46, 30, 4, 4, INK);
      r(31, 52, 5, 3, INK);
      r(67, 52, 6, 3, INK);
      r(50, 67, 4, 5, INK);
    },
  },
  zoomLens: {
    w: 92, h: 98,
    draw(c, r) {
      line(r, 60, 62, 82, 88, 14, INK);
      line(r, 60, 62, 81, 87, 8, '#e5484d');
      ball(r, 40, 40, 38, '#5b6478');
      disc(r, 40, 40, 32, 2, INK);
      disc(r, 40, 40, 30, 2, '#c9f1ff');
      r(20, 18, 14, 5, WHITE);
      r(16, 24, 6, 10, WHITE);
      r(22, 34, 14, 14, INK);
      r(46, 34, 14, 14, INK);
      r(27, 38, 5, 5, RED);
      r(50, 38, 5, 5, RED);
      r(18, 26, 18, 4, INK);
      r(46, 26, 18, 4, INK);
      teeth(r, 41, 54, 30);
      r(33, 86, 8, 8, INK);
    },
  },
  topThree: {
    w: 112, h: 92,
    draw(c, r, step) {
      legs(r, 56, 34, 82, step);
      box(r, 0, 52, 38, 32, '#c9d2e6');
      box(r, 36, 34, 40, 50, '#ffcf3a');
      box(r, 74, 60, 38, 24, '#e09a5a');
      txt(c, '2', 19, 70, 18, INK);
      txt(c, '1', 56, 68, 24, INK);
      txt(c, '3', 93, 73, 16, INK);
      angry(r, 56, 38, INK, RED);
      box(r, 8, 30, 22, 22, '#eef2ff');
      small(r, 19, 40);
      box(r, 82, 38, 22, 22, '#eef2ff');
      small(r, 93, 48);
      r(42, 12, 28, 14, INK);
      r(42, 6, 6, 8, INK);
      r(53, 4, 6, 8, INK);
      r(64, 6, 6, 8, INK);
      r(44, 14, 24, 10, '#ffe14d');
      r(44, 9, 2, 6, '#ffe14d');
      r(55, 7, 2, 8, '#ffe14d');
      r(66, 9, 2, 6, '#ffe14d');
      r(50, 18, 3, 3, RED);
      r(59, 18, 3, 3, '#3f7be0');
      r(46, 26, 20, 8, INK);
    },
  },
  groupCall: {
    w: 112, h: 88,
    draw(c, r, step, look) {
      legs(r, 56, 24, 78, step);
      box(r, 0, 0, 112, 80, '#20242f');
      ([['#7a5cf0', 4, 4], ['#28a37a', 58, 4], ['#e8a100', 4, 36], ['#ff5a7a', 58, 36]] as [string, number, number][]).forEach(([k, x, y], i) => {
        if (i >= look % 10) {
          r(x, y, 50, 30, '#33394a');
          for (let j = 0; j < 24; j++) r(x + 13 + j, y + 3 + j, 3, 3, '#5b6478');
          return;
        }
        r(x, y, 50, 30, k);
        r(x + 15, y + 8, 20, 22, INK);
        r(x + 17, y + 10, 16, 20, ['#ffd9ae', '#c98a4b', '#eef2ff', '#8fd4fa'][i]);
        r(x + 20, y + 15, 3, 4, INK);
        r(x + 27, y + 15, 3, 4, INK);
        r(x + 21, y + 22, 8, 3, i % 2 ? RED : INK);
      });
      r(40, 69, 8, 7, RED);
      r(52, 69, 8, 7, '#5b6478');
      r(64, 69, 8, 7, '#5b6478');
      // A green frame around whoever is talking.
      const on = Math.floor(look / 10);
      const x = on % 2 ? 57 : 3;
      const y = on > 1 ? 35 : 3;
      r(x, y, 52, 2, '#5df27a');
      r(x, y + 30, 52, 2, '#5df27a');
      r(x, y, 2, 32, '#5df27a');
      r(x + 50, y, 2, 32, '#5df27a');
    },
  },
  badCert: {
    w: 84, h: 96,
    draw(c, r, step) {
      const m = 42;
      legs(r, m, 18, 86, step);
      r(20, 0, 44, 8, INK);
      r(16, 6, 12, 34, INK);
      r(56, 6, 12, 16, INK);
      r(20, 4, 40, 4, '#aab3cf');
      r(20, 8, 4, 30, '#aab3cf');
      r(60, 8, 4, 10, '#aab3cf');
      box(r, 0, 34, 84, 54, '#e5484d');
      r(2, 36, 80, 4, '#ff9b9b');
      angry(r, m, 44, WHITE, INK);
      r(38, 62, 8, 12, INK);
      r(36, 60, 12, 7, INK);
      line(r, 14, 82, 70, 40, 3, INK);
      r(6, 72, 14, 10, INK);
      r(8, 74, 10, 6, '#ffe14d');
    },
  },
  hotServer: {
    w: 86, h: 112,
    draw(c, r, step) {
      const m = 43;
      for (const [x, h] of [[16, 16], [30, 26], [46, 20], [60, 28]]) {
        r(x - 2, 28 - h, 14, h, INK);
        r(x, 30 - h, 10, h, '#ff7a1f');
        r(x + 3, 36 - h, 5, h, '#ffe14d');
      }
      legs(r, m, 18, 102, step);
      box(r, 0, 24, 86, 80, '#4b5267');
      for (let i = 0; i < 3; i++) {
        box(r, 6, 30 + i * 24, 74, 20, '#2b3042');
        r(64, 36 + i * 24, 5, 5, i === 0 ? RED : '#5df27a');
        r(71, 36 + i * 24, 5, 5, '#ffcf3a');
      }
      angry(r, 34, 32, '#ff7a1f', INK);
      teeth(r, 34, 60, 38);
      for (let i = 0; i < 5; i++) r(14 + i * 9, 84, 5, 8, '#5b6478');
    },
  },
  sendAway: {
    w: 112, h: 92,
    draw(c, r, step) {
      for (const [x, k, l] of ([[24, '#ff9a3d', '#ffd9ae'], [88, '#3f9bff', '#c9e4ff']] as [number, string, string][])) {
        for (let i = -20; i < 20; i += 2) {
          const w = Math.floor(Math.sqrt(400 - i * i) / 20 * 18 / 2) * 2;
          r(x - w - 4, 40 + i * 1.8, w * 2 + 8, 5, INK);
        }
        for (let i = -18; i < 18; i += 2) {
          const w = Math.floor(Math.sqrt(324 - i * i) / 18 * 16 / 2) * 2;
          r(x - w - 1, 40 + i * 1.8, w * 2 + 2, 5, k);
        }
        for (let i = -12; i < 12; i += 2) {
          const w = Math.floor(Math.sqrt(144 - i * i) / 12 * 10 / 2) * 2;
          r(x - w, 40 + i * 1.8, w * 2, 5, l);
        }
        small(r, x, 36);
        r(x - 5, 46, 10, 3, INK);
        legs(r, x, 8, 78, step);
      }
      r(44, 36, 22, 6, INK);
      r(60, 30, 5, 18, INK);
      r(65, 34, 4, 10, INK);
      r(46, 38, 18, 2, '#5df2c0');
    },
  },
  undoArrow: {
    w: 96, h: 88,
    draw(c, r) {
      for (let a = -2.5; a < 1.6; a += 0.04) r(50 + Math.round(Math.cos(a) * 30 / 2) * 2 - 10, 46 + Math.round(Math.sin(a) * 28 / 2) * 2 - 10, 20, 20, INK);
      for (let a = -2.45; a < 1.55; a += 0.04) r(50 + Math.round(Math.cos(a) * 30 / 2) * 2 - 7, 46 + Math.round(Math.sin(a) * 28 / 2) * 2 - 7, 14, 14, '#9b6cf0');
      for (let i = 0; i < 20; i++) r(4 + i, 30 - i - 2, 4, i * 2 + 4, INK);
      for (let i = 0; i < 16; i++) r(9 + i, 30 - i, 3, i * 2, '#9b6cf0');
      r(56, 14, 8, 8, INK);
      r(70, 20, 8, 8, INK);
      r(59, 17, 3, 3, WHITE);
      r(73, 23, 3, 3, WHITE);
      txt(c, '5s', 48, 50, 15, INK);
      r(44, 82, 8, 6, INK);
      r(66, 76, 8, 8, INK);
    },
  },
  lootBox: {
    w: 128, h: 112,
    draw(c, r, step, look) {
      const m = 64;
      for (const [x, y, k] of ([[20, 4, '#ff5a7a'], [44, 0, '#ffe14d'], [80, 2, '#6fd3ff'], [104, 8, '#5df27a']] as [number, number, string][])) {
        box(r, x, y, 14, 14, k);
        r(x + 3, y + 5, 3, 3, INK);
        r(x + 8, y + 5, 3, 3, INK);
      }
      legs(r, m, 34, 102, step);
      r(0, 24, 128, 20, INK);
      r(3, 27, 122, 14, '#b07cff');
      r(10, 42, 108, 14, INK);
      for (let i = 0; i < 13; i++) r(14 + i * 8, 42, 5, 9, WHITE);
      box(r, 6, 54, 116, 50, '#7a3fc0', 3);
      r(56, 24, 16, 20, '#ffcf3a');
      r(56, 56, 16, 46, '#ffcf3a');
      for (let i = 0; i < 13; i++) r(14 + i * 8, 54, 5, 8, WHITE);
      r(28, 70, 14, 14, INK);
      r(86, 70, 14, 14, INK);
      r(33, 74, 5, 5, '#ffe14d');
      r(90, 74, 5, 5, '#ffe14d');
      r(24, 64, 20, 4, INK);
      r(84, 64, 20, 4, INK);
      txt(c, ['?', '!', '×', 'B', '*', '-'][look], 64, 80, 22, INK);
    },
  },
  lostRoute: {
    w: 128, h: 118,
    draw(c, r, step) {
      const m = 64;
      legs(r, m, 30, 108, step);
      box(r, 0, 14, 128, 96, '#2b3042', 3);
      r(7, 21, 114, 82, '#dff0d8');
      r(7, 46, 114, 10, WHITE);
      r(38, 21, 10, 82, WHITE);
      r(86, 21, 10, 82, WHITE);
      r(7, 80, 114, 10, WHITE);
      r(54, 60, 26, 16, '#8fd4fa');
      line(r, 42, 100, 42, 51, 6, '#3f7be0');
      line(r, 42, 51, 91, 51, 6, '#3f7be0');
      line(r, 91, 51, 91, 30, 6, '#3f7be0');
      angry(r, m, 62, INK, RED);
      teeth(r, m, 80, 40);
      for (let i = 0; i < 9; i++) r(91 - 9 + i - 2, 12 + i * 2, 22 - 2 * i, 3, INK);
      ball(r, 91, 9, 9, RED, 1);
      disc(r, 91, 9, 4, 1, WHITE);
      r(98, 88, 22, 12, INK);
      r(100, 90, 18, 8, '#ffcf3a');
      r(102, 98, 5, 5, INK);
      r(112, 98, 5, 5, INK);
    },
  },
  botNet: {
    w: 132, h: 120,
    draw(c, r, step) {
      legs(r, 66, 18, 110, step);
      box(r, 34, 34, 64, 58, '#4b5267', 3);
      box(r, 40, 42, 52, 24, INK);
      angry(r, 66, 46, '#8dff5a');
      teeth(r, 66, 74, 40);
      box(r, 44, 92, 44, 18, '#4b5267');
      r(63, 20, 6, 14, INK);
      ball(r, 66, 20, 5, RED, 1);
    },
  },
  trapSub: {
    w: 156, h: 120,
    draw(c, r, step, look, words) {
      const m = 78;
      legs(r, m, 40, 110, step);
      box(r, 0, 6, 156, 106, '#fff0f5', 3);
      r(3, 9, 150, 14, '#d43c7a');
      r(138, 12, 10, 8, INK);
      angry(r, m, 34, INK, RED);
      r(m - 34, 30, 16, 5, INK);
      r(m + 18, 30, 16, 5, INK);
      teeth(r, m, 54, 56);
      teeth(r, m, 60, 56);
      box(r, 16, 74, 124, 18, '#28c36a', 3);
      txt(c, words[0] || '', m, 83, 12, WHITE);
      for (const x of [-8, 150]) {
        r(x, 44, 14, 30, INK);
        r(x + 3, 47, 8, 24, '#ffb3c9');
      }
    },
  },
  dataHall: {
    w: 164, h: 128,
    draw(c, r, step, look) {
      ([[0, '#3f7be0'], [56, '#7a5cf0'], [112, '#28a37a']] as [number, string][]).forEach(([x, k], i) => {
        const y = i === 1 ? 0 : 14;
        if (i >= look) {
          // Only its lower end is left.
          box(r, x, 92, 52, 28, '#23283a', 3);
          for (let j = 0; j < 6; j++) r(x + 4 + j * 8, 86 + (j % 3) * 3, 6, 10, INK);
          r(x + 12, 104, 8, 4, '#ff7a1f');
          r(x + 32, 100, 6, 6, '#ff7a1f');
          r(x + 8, 120, 10, 8, INK);
          r(x + 34, 120, 10, 8, INK);
          return;
        }
        box(r, x, y, 52, 120 - y, '#2b3042', 3);
        r(x + 5, y + 5, 42, 6, k);
        for (let j = 0; j < 5; j++) {
          r(x + 6, y + 42 + j * 13, 40, 9, '#454d66');
          r(x + 9, y + 45 + j * 13, 4, 3, j % 2 ? '#5df27a' : '#ffcf3a');
          r(x + 16, y + 45 + j * 13, 4, 3, '#6fd3ff');
        }
        r(x + 10, y + 18, 12, 12, k);
        r(x + 30, y + 18, 12, 12, k);
        r(x + 15, y + 22, 5, 5, WHITE);
        r(x + 33, y + 22, 5, 5, WHITE);
        r(x + 8, y + 14, 14, 3, INK);
        r(x + 30, y + 14, 14, 3, INK);
        r(x + 8, 120, 10, 8, INK);
        r(x + 34, 120, 10, 8, INK);
      });
      r(50, 70, 8, 6, INK);
      r(50, 72, 8, 2, '#5df2c0');
      r(106, 70, 8, 6, INK);
      r(106, 72, 8, 2, '#5df2c0');
      if (look > 1) teeth(r, 82, 34, 30);
    },
  },
  lockGang: {
    w: 172, h: 140,
    draw(c, r, step, look) {
      const m = 86;
      r(44, 0, 84, 12, INK);
      r(38, 8, 18, 48, INK);
      r(116, 8, 18, 48, INK);
      r(48, 4, 76, 6, '#aab3cf');
      r(43, 10, 8, 44, '#aab3cf');
      r(121, 10, 8, 44, '#aab3cf');
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
        const x = m + s * (62 + i * 8), y = 70 + i * 13;
        box(r, x - 8, y - 6, 16, 13, '#8f97ad');
        r(x - 3, y - 2, 6, 5, INK);
      }
      box(r, 24, 44, 124, 84, '#b3172f', 4);
      r(28, 48, 116, 6, '#ff5a6e');
      disc(r, m, 84, 30, 2, WHITE);
      r(m - 20, 100, 40, 20, WHITE);
      r(m - 20, 74, 16, 16, INK);
      r(m + 4, 74, 16, 16, INK);
      r(m - 14, 79, 7, 7, RED);
      r(m + 7, 79, 7, 7, RED);
      r(m - 22, 68, 18, 5, INK);
      r(m + 4, 68, 18, 5, INK);
      r(m - 3, 94, 6, 7, INK);
      for (let i = 0; i < 5; i++) r(m - 17 + i * 8, 106, 2, 14, INK);
      r(m - 20, 106, 40, 2, INK);
      legs(r, m, 32, 128, step);
      box(r, 56, 118, 60, 17, INK);
      txt(c, '00:' + String(look).padStart(2, '0'), m, 127, 14, '#ff5a5a');
    },
  },
  // ---- what some of them bring along
  appQuit: {
    w: 84, h: 38,
    draw(c, r, step, look, words) {
      legs(r, 42, 16, 28, step);
      box(r, 0, 0, 84, 30, '#e9e2e6');
      small(r, 42, 8);
      txt(c, words[1] || '', 42, 21, 10, '#5b4a54');
    },
  },
  appNode: {
    w: 34, h: 46,
    draw(c, r, step) {
      r(16, 0, 3, 8, INK);
      r(15, 0, 5, 4, RED);
      legs(r, 17, 7, 36, step);
      box(r, 0, 7, 34, 30, '#7a86a0');
      r(4, 14, 26, 12, INK);
      r(8, 17, 5, 5, '#8dff5a');
      r(20, 17, 5, 5, '#8dff5a');
    },
  },
  appKey: {
    w: 52, h: 38,
    draw(c, r, step) {
      legs(r, 22, 9, 28, step);
      ball(r, 14, 15, 11, '#6fd3ff');
      r(24, 10, 26, 11, INK);
      r(24, 12, 24, 7, '#6fd3ff');
      r(36, 19, 5, 7, INK);
      r(44, 19, 5, 7, INK);
      r(9, 11, 4, 6, INK);
      r(17, 11, 4, 6, INK);
    },
  },
  appBit: {
    w: 30, h: 36,
    draw(c, r, step, look) {
      legs(r, 15, 7, 26, step);
      box(r, 0, 0, 30, 28, ['#4a7dff', '#ff5a7a', '#ffcf3a', '#28c3a2'][look % 4]);
      r(3, 3, 24, 3, '#ffffff88');
      small(r, 15, 12);
    },
  },
};
