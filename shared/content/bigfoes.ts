// Pictures of the one-of-a-kind foes, one for each wave, and of the elites and bosses at every
// fifth. One unit is one CSS pixel, as in the tide's art.ts. `look` is what changes about a foe: a number to
// show, how many parts are left, or which light is on.
import { NEW_SPECIAL, type NewSpecial, type Portrait } from './foes';

const INK = '#0b0f1a';
const WHITE = '#ffffff';
const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';
type Ctx = CanvasRenderingContext2D;
type Rect = (x: number, y: number, w: number, h: number, color: string) => void;

export type { Portrait };
/** One of a kind: each wave of the popup tide has one of two. Those that begin with `app` belong to one of the big ones. */
export type SpecialFoe =
  | 'tourGuide' | 'fakeClose' | 'unreadDot' | 'grabCart' | 'liveRoom' | 'slideLock' | 'blueScreen'
  | 'hungWindow' | 'textTrain' | 'stuckBar' | 'miniPlayer' | 'stopLight' | 'tabHoard' | 'flyText'
  | 'nightMode' | 'copyPaste' | 'offLine' | 'memLeak' | 'fakeScan' | 'endlessFeed' | 'spamStorm'
  | 'setupWizard' | 'popKing' | 'appShot' | 'appFast' | 'appWall' | NewSpecial;

function txt(c: Ctx, s: string, x: number, y: number, px: number, color: string): void {
  c.font = `900 ${px}px ui-monospace,Menlo,${FONT}`;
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
export function disc(r: Rect, cx: number, cy: number, rad: number, p: number, color: string): void {
  for (let y = -rad; y < rad; y += p) {
    const w = Math.floor(Math.sqrt(rad * rad - (y + p / 2) ** 2) / p) * p;
    r(cx - w, cy + y, w * 2, p, color);
  }
}
function legs(r: Rect, m: number, d: number, y: number, step: number): void {
  r(m - d - 4, y, 8, step === 1 ? 7 : 10, INK);
  r(m + d - 4, y, 8, step === 2 ? 7 : 10, INK);
}
function angry(r: Rect, m: number, y: number, color = INK, pupil = ''): void {
  r(m - 14, y + 4, 8, 8, color);
  r(m + 6, y + 4, 8, 8, color);
  r(m - 16, y - 1, 6, 3, color);
  r(m - 11, y + 1, 6, 3, color);
  r(m + 10, y - 1, 6, 3, color);
  r(m + 5, y + 1, 6, 3, color);
  if (!pupil) return;
  r(m - 12, y + 6, 3, 3, pupil);
  r(m + 8, y + 6, 3, 3, pupil);
}
function teeth(r: Rect, m: number, y: number, w: number): void {
  r(m - w / 2, y, w, 9, INK);
  for (let i = 2; i < w - 3; i += 6) r(m - w / 2 + i, y, 4, 4, WHITE);
}
function app(r: Rect, x: number, y: number, s: number, color: string): void {
  r(x + 2, y - 2, s - 4, s + 4, INK);
  r(x - 2, y + 2, s + 4, s - 4, INK);
  r(x + 2, y, s - 4, s, color);
  r(x, y + 2, s, s - 4, color);
  r(x + 3, y + 1, s - 6, 3, WHITE);
  angry(r, x + s / 2, y + 10, INK);
}

export const PORTRAITS: Record<SpecialFoe, Portrait> = {
  ...NEW_SPECIAL,
  tourGuide: {
    w: 92,
    h: 84,
    draw(c, r, step, look, words) {
      const m = 46;
      legs(r, m, 14, 74, step);
      r(38, 0, 16, 6, INK);
      r(34, 5, 24, 6, INK);
      r(40, 3, 12, 6, '#5b5bf0');
      r(36, 8, 20, 6, '#5b5bf0');
      box(r, 0, 12, 92, 62, '#5b5bf0');
      r(36, 10, 20, 5, '#5b5bf0');
      r(2, 14, 88, 3, '#8f8fff');
      r(m - 12, 26, 7, 8, WHITE);
      r(m + 5, 26, 7, 8, WHITE);
      r(m - 9, 29, 4, 5, INK);
      r(m + 8, 29, 4, 5, INK);
      r(m - 8, 39, 16, 3, WHITE);
      r(m - 10, 37, 3, 3, WHITE);
      r(m + 7, 37, 3, 3, WHITE);
      for (let i = 0; i < 3; i++) r(12 + i * 9, 58, 6, 6, i < look ? WHITE : '#3434b0');
      box(r, 50, 52, 34, 17, WHITE);
      txt(c, `${look}/3`, 67, 61, 11, '#3434b0');
    },
  },
  fakeClose: {
    w: 84,
    h: 86,
    draw(c, r, step, look, words) {
      const m = 42;
      legs(r, m, 18, 76, step);
      disc(r, m, 38, 38, 2, INK);
      disc(r, m, 38, 35, 2, '#ff4d4d');
      disc(r, m, 38, 28, 2, '#e5343c');
      for (let i = -9; i < 10; i += 1) {
        r(m + i * 2 - 3, 38 + i * 2 - 3, 6, 6, WHITE);
        r(m - i * 2 - 3, 38 + i * 2 - 3, 6, 6, WHITE);
      }
      r(m - 25, 30, 12, 12, INK);
      r(m + 13, 30, 12, 12, INK);
      r(m - 22, 33, 5, 5, WHITE);
      r(m + 17, 33, 5, 5, WHITE);
      r(m - 27, 25, 14, 4, INK);
      r(m + 13, 25, 14, 4, INK);
    },
  },
  unreadDot: {
    w: 92,
    h: 88,
    draw(c, r, step, look, words) {
      const m = 46;
      legs(r, m, 16, 78, step);
      r(10, 6, 72, 68, INK);
      r(4, 14, 84, 52, INK);
      r(0, 22, 92, 36, INK);
      r(12, 8, 68, 64, '#ff3b55');
      r(6, 16, 80, 48, '#ff3b55');
      r(2, 24, 88, 32, '#ff3b55');
      r(12, 8, 68, 4, '#ff8b9b');
      angry(r, m, 20, WHITE);
      txt(c, look > 99 ? '99+' : String(look), m, 54, 24, WHITE);
    },
  },
  grabCart: {
    w: 104,
    h: 88,
    draw(c, r, step, look, words) {
      r(0, 10, 18, 5, INK);
      r(14, 10, 6, 50, INK);
      r(18, 22, 84, 6, INK);
      r(20, 28, 78, 34, INK);
      r(22, 28, 74, 30, '#7fd6c8');
      for (let i = 0; i < 7; i++) r(28 + i * 10, 28, 2, 30, INK);
      r(22, 40, 74, 2, INK);
      for (const [x, y] of [
        [26, 12],
        [40, 6],
        [54, 11],
        [68, 5],
        [82, 12],
        [34, 14],
        [62, 15],
      ]) {
        box(r, x, y, 11, 14, '#ffd23f');
      }
      r(18, 22, 84, 8, INK);
      r(20, 24, 80, 4, '#3aa595');
      r(24, 62, 68, 5, INK);
      r(30, 67, 4, 6, INK);
      r(80, 67, 4, 6, INK);
      disc(r, 34, 78, 9, 3, INK);
      disc(r, 82, 78, 9, 3, INK);
      r(32, 76, 4, 4, WHITE);
      r(80, 76, 4, 4, WHITE);
      r(40, 30, 38, 18, INK);
      r(45, 34, 9, 9, WHITE);
      r(64, 34, 9, 9, WHITE);
      r(50, 36, 4, 5, INK);
      r(69, 36, 4, 5, INK);
    },
  },
  liveRoom: {
    w: 84,
    h: 112,
    draw(c, r, step, look, words) {
      const m = 42;
      legs(r, m, 16, 102, step);
      r(4, 0, 76, 104, INK);
      r(6, 2, 72, 100, '#2b2140');
      r(10, 10, 64, 84, '#ff7ab8');
      r(10, 10, 64, 30, '#ff9bcb');
      r(14, 14, 26, 11, '#ff2f55');
      txt(c, 'LIVE', 27, 20, 9, WHITE);
      r(m - 20, 34, 40, 36, INK);
      r(m - 17, 37, 34, 30, '#ffe0cc');
      r(m - 20, 30, 40, 12, '#7c3f8f');
      r(m - 20, 34, 6, 30, '#7c3f8f');
      r(m + 14, 34, 6, 30, '#7c3f8f');
      r(m - 10, 46, 6, 8, INK);
      r(m + 4, 46, 6, 8, INK);
      r(m - 6, 58, 12, 5, '#c8264a');
      r(m - 26, 70, 52, 24, '#5b3aa0');
      for (const [x, y] of [
        [64, 48],
        [68, 30],
        [62, 74],
      ]) {
        r(x, y, 4, 4, WHITE);
        r(x + 5, y, 4, 4, WHITE);
        r(x, y + 3, 9, 3, WHITE);
        r(x + 2, y + 6, 5, 2, WHITE);
      }
      r(34, 98, 16, 2, '#7a86a0');
    },
  },
  slideLock: {
    w: 112,
    h: 80,
    draw(c, r, step, look, words) {
      legs(r, 56, 34, 70, step);
      box(r, 0, 0, 112, 72, '#eaf4ff');
      r(4, 4, 104, 44, '#6aa7d8');
      r(4, 34, 104, 14, '#5dbb6a');
      r(16, 22, 22, 18, '#4b9a58');
      const pc = (x: number, y: number, k: string) => {
        r(x - 2, y - 2, 30, 30, INK);
        r(x + 8, y - 8, 12, 8, INK);
        r(x + 26, y + 8, 8, 12, INK);
        r(x, y, 26, 26, k);
        r(x + 10, y - 6, 8, 8, k);
        r(x + 24, y + 10, 8, 8, k);
      };
      pc(74, 14, '#22344d');
      pc(18, 14, '#ff9a3d');
      r(22, 20, 6, 7, INK);
      r(34, 20, 6, 7, INK);
      r(21, 16, 8, 3, INK);
      r(33, 16, 8, 3, INK);
      r(25, 31, 12, 4, INK);
      box(r, 6, 53, 100, 13, '#c4d4e8');
      box(r, 20, 50, 20, 19, '#3f7be0');
      r(26, 57, 7, 2, WHITE);
      r(30, 55, 2, 6, WHITE);
    },
  },
  blueScreen: {
    w: 108,
    h: 92,
    draw(c, r, step, look, words) {
      const m = 54;
      r(38, 76, 32, 8, INK);
      r(26, 83, 56, 7, INK);
      box(r, 0, 0, 108, 78, '#1b2238', 2);
      r(5, 5, 98, 66, '#1f6fe0');
      txt(c, ':(', 34, 30, 34, WHITE);
      for (const [y, w] of [
        [50, 76],
        [56, 60],
        [62, 44],
      ])
        r(12, y, w, 3, '#a9ccff');
      box(r, 78, 14, 18, 18, WHITE, 0);
      for (const [x, y] of [
        [80, 16],
        [86, 16],
        [90, 20],
        [80, 22],
        [84, 26],
        [91, 27],
        [87, 22],
        [80, 28],
      ])
        r(x, y, 3, 3, INK);
    },
  },
  hungWindow: {
    w: 116,
    h: 96,
    draw(c, r, step, look, words) {
      for (let i = 4; i >= 0; i--) {
        const x = i * 10,
          y = i * 7;
        const k = i ? ['', '#cfdcf7', '#b3c6ef', '#97b0e4', '#7d9bd8'][i] : '#eef2ff';
        r(x, y + 0, 74, 56, INK);
        r(x + 2, y + 2, 70, 52, k);
        r(x + 2, y + 2, 70, 11, i ? '#6d8fd0' : '#3f7be0');
        r(x + 62, y + 4, 8, 7, '#ff4d4d');
      }
      angry(r, 37, 24, INK);
      teeth(r, 37, 42, 26);
      r(56, 84, 8, 10, INK);
      r(92, 84, 8, 10, INK);
    },
  },
  textTrain: {
    w: 36,
    h: 46,
    draw(c, r, step, look, words) {
      // One car. Car 0 is the head, the others carry a letter each.
      const K = ['#ff5c8a', '#7c62d8', '#37a8ff', '#17b890'];
      box(r, 0, 0, 34, 38, K[look % 4]);
      r(2, 2, 30, 3, WHITE);
      r(4, 38, 6, step === 1 ? 4 : 7, INK);
      r(22, 38, 6, step === 2 ? 4 : 7, INK);
      if (look) return txt(c, words[(look - 1) % words.length], 17, 21, 20, WHITE);
      r(6, 12, 8, 8, WHITE);
      r(20, 12, 8, 8, WHITE);
      r(9, 15, 4, 5, INK);
      r(22, 15, 4, 5, INK);
      r(4, 8, 10, 3, INK);
      r(20, 8, 10, 3, INK);
      teeth(r, 17, 26, 22);
    },
  },
  stuckBar: {
    w: 112,
    h: 84,
    draw(c, r, step, look, words) {
      const m = 56;
      legs(r, m, 26, 74, step);
      box(r, 0, 0, 112, 76, '#dfe6f5');
      r(2, 2, 108, 12, '#5b6478');
      r(98, 4, 9, 8, '#ff4d4d');
      angry(r, m, 22, INK);
      r(m - 8, 38, 16, 4, INK);
      box(r, 8, 48, 96, 20, '#aab3c5');
      r(10, 50, 88, 16, '#ff7a2f');
      r(10, 50, 88, 4, '#ffb07a');
      txt(c, look ? '100%' : '99%', m, 59, 14, INK);
    },
  },
  miniPlayer: {
    w: 110,
    h: 88,
    draw(c, r, step, look, words) {
      const m = 50;
      box(r, 0, 8, 92, 64, '#101522');
      r(5, 13, 82, 46, '#4a3f8f');
      r(5, 42, 82, 17, '#352c6b');
      angry(r, 45, 20, WHITE, '#ff3b55');
      r(33, 40, 24, 6, '#ff3b55');
      r(5, 62, 82, 4, '#5b6478');
      r(5, 62, 34, 4, '#ff3b55');
      box(r, 64, 48, 46, 34, '#101522');
      r(68, 52, 38, 22, '#37a8ff');
      r(82, 57, 4, 12, WHITE);
      r(86, 59, 4, 8, WHITE);
      r(90, 61, 4, 4, WHITE);
      r(14, 72, 12, 5, '#ff9a3d');
      r(17, 77, 6, 5, '#ff4d4d');
      r(42, 72, 12, 5, '#ff9a3d');
      r(45, 77, 6, 5, '#ff4d4d');
    },
  },
  stopLight: {
    w: 64,
    h: 124,
    draw(c, r, step, look, words) {
      const m = 32;
      legs(r, m, 12, 114, step);
      r(m - 6, 88, 12, 28, INK);
      r(m - 4, 88, 8, 26, '#5b6478');
      box(r, 6, 0, 52, 92, '#2f3344');
      r(8, 2, 48, 3, '#5b6478');
      for (const [i, k] of [
        [0, look === 2 ? '#ff3b3b' : '#5a2222'],
        [1, look === 1 ? '#ffb53a' : '#5a4a22'],
        [2, look === 0 ? '#3ddc84' : '#1f4a33'],
      ] as const) {
        disc(r, m, 17 + i * 28, 13, 2, INK);
        disc(r, m, 17 + i * 28, 11, 2, k);
      }
      r(m - 8, 11, 5, 7, WHITE);
      r(m + 3, 11, 5, 7, WHITE);
      r(m - 6, 14, 3, 4, INK);
      r(m + 5, 14, 3, 4, INK);
      r(m - 10, 7, 8, 3, INK);
      r(m + 2, 7, 8, 3, INK);
      r(0, 8, 6, 14, INK);
      r(58, 8, 6, 14, INK);
    },
  },
  tabHoard: {
    w: 128,
    h: 88,
    draw(c, r, step, look, words) {
      const m = 64;
      legs(r, m, 32, 78, step);
      const K = ['#ff5c8a', '#ff9a3d', '#17b890', '#37a8ff', '#7c62d8', '#e0457b', '#3f7be0'];
      K.forEach((k, i) => {
        if (i >= look) return;
        const x = (2 + i * 17.5) | 0;
        r(x, i % 2 ? 4 : 0, 20, 24, INK);
        r(x + 2, (i % 2 ? 4 : 0) + 2, 16, 22, k);
        r(x + 5, (i % 2 ? 4 : 0) + 7, 5, 5, WHITE);
      });
      box(r, 0, 18, 128, 62, '#f2f4fa');
      r(2, 20, 124, 12, '#c9d2e6');
      r(8, 23, 70, 6, WHITE);
      angry(r, m, 40, INK);
      teeth(r, m, 60, 40);
    },
  },
  nightMode: {
    w: 92,
    h: 98,
    draw(c, r, step, look, words) {
      const m = 46;
      disc(r, m, 44, 44, 2, INK);
      disc(r, m, 44, 41, 2, '#2a2f6b');
      disc(r, m + 16, 34, 27, 2, '#141735');
      for (const [x, y] of [
        [62, 22],
        [72, 38],
        [56, 40],
      ]) {
        r(x, y + 2, 6, 2, WHITE);
        r(x + 2, y, 2, 6, WHITE);
      }
      r(22, 42, 12, 5, '#d9deff');
      r(42, 42, 12, 5, '#d9deff');
      r(26, 43, 5, 4, INK);
      r(46, 43, 5, 4, INK);
      r(28, 60, 22, 4, '#d9deff');
      r(26, 57, 4, 4, '#d9deff');
      r(48, 57, 4, 4, '#d9deff');
      r(20, 86, 12, 12, INK);
      r(40, 88, 12, 8, INK);
      r(60, 86, 12, 12, INK);
      r(22, 84, 8, 10, '#2a2f6b');
      r(42, 84, 8, 8, '#2a2f6b');
      r(62, 84, 8, 10, '#2a2f6b');
    },
  },
  copyPaste: {
    w: 112,
    h: 86,
    draw(c, r, step, look, words) {
      const key = (x: number, y: number, s: string, k: string, d: string) => {
        r(x, y, 50, 58, INK);
        r(x + 2, y + 2, 46, 54, d);
        r(x + 5, y + 3, 40, 40, k);
        {
          r(x + 12, y + 10, 7, 8, INK);
          r(x + 31, y + 10, 7, 8, INK);
          r(x + 10, y + 6, 10, 3, INK);
          r(x + 30, y + 6, 10, 3, INK);
        }
        txt(c, s, x + 25, y + 31, 22, INK);
      };
      legs(r, 25, 11, 74, step);
      legs(r, 87, 11, 74, step);
      key(0, 18, 'C', '#8ff0d0', '#3aa595');
      key(62, 18, 'V', '#ffb0d0', '#c8507f');
      r(46, 42, 20, 8, INK);
      r(48, 44, 16, 4, '#7a86a0');
      box(r, 40, 0, 32, 24, WHITE);
      r(50, -2, 12, 6, '#7a86a0');
      r(45, 8, 22, 2, '#7a86a0');
      r(45, 13, 22, 2, '#7a86a0');
      r(45, 18, 14, 2, '#7a86a0');
    },
  },
  offLine: {
    w: 104,
    h: 100,
    draw(c, r, step, look, words) {
      const m = 52;
      legs(r, m, 26, 90, step);
      const arc = (rad: number, k: string) => {
        for (let a = -2.45; a < -0.69; a += 0.05) r(Math.round((m + Math.cos(a) * rad) / 3) * 3 - 4, Math.round((56 + Math.sin(a) * rad) / 3) * 3 - 4, 9, 9, k);
      };
      arc(48, INK);
      arc(33, INK);
      const arc2 = (rad: number, k: string) => {
        for (let a = -2.4; a < -0.74; a += 0.05) r(Math.round((m + Math.cos(a) * rad) / 3) * 3 - 2, Math.round((56 + Math.sin(a) * rad) / 3) * 3 - 2, 5, 5, k);
      };
      arc2(48, '#aab3c5');
      arc2(33, '#7a86a0');
      box(r, 8, 50, 88, 42, '#3a4260');
      r(10, 52, 84, 4, '#5b6580');
      angry(r, m, 60, '#ff5a4d');
      r(m - 12, 80, 24, 4, '#ff5a4d');
      r(16, 84, 5, 4, '#ff5a4d');
      r(24, 84, 5, 4, '#5b6580');
      for (let i = -12; i < 13; i++) {
        r(m + i * 2.6 - 4, 30 + i * 1.9 - 4, 8, 8, INK);
      }
      for (let i = -12; i < 13; i++) {
        r(m + i * 2.6 - 2, 30 + i * 1.9 - 2, 4, 4, '#ff3b55');
      }
    },
  },
  memLeak: {
    w: 116,
    h: 86,
    draw(c, r, step, look, words) {
      const m = 58;
      r(18, 14, 80, 60, INK);
      r(8, 36, 100, 46, INK);
      r(0, 62, 116, 22, INK);
      r(20, 16, 76, 58, '#8a4fd8');
      r(10, 38, 96, 42, '#8a4fd8');
      r(2, 64, 112, 18, '#8a4fd8');
      r(20, 16, 76, 6, '#b98af0');
      r(12, 40, 5, 18, '#b98af0');
      box(r, 30, 0, 56, 26, '#17624a');
      for (let i = 0; i < 6; i++) r(34 + i * 8, 22, 5, 8, '#e0b060');
      for (let i = 0; i < 3; i++) r(36 + i * 16, 6, 12, 11, INK);
      angry(r, m, 40, INK, WHITE);
      r(m - 16, 60, 32, 10, INK);
      r(m - 12, 60, 6, 4, WHITE);
      r(m + 6, 60, 6, 4, WHITE);
      r(24, 66, 8, 14, '#b98af0');
      r(88, 56, 6, 20, '#b98af0');
    },
  },
  fakeScan: {
    w: 96,
    h: 104,
    draw(c, r, step, look, words) {
      const m = 48;
      legs(r, m, 16, 94, step);
      const sh = (o: number, k: string) => {
        r(4 + o, 4 + o, 88 - 2 * o, 52 - o, k);
        r(8 + o, 54, 80 - 2 * o, 12, k);
        r(14 + o, 64, 68 - 2 * o, 10, k);
        r(22 + o, 72, 52 - 2 * o, 10, k);
        r(32 + o, 80, 32 - 2 * o, 12 - o, k);
      };
      sh(0, INK);
      sh(3, '#2f9e5b');
      sh(8, '#4fd07f');
      r(m - 26, 20, 20, 16, INK);
      r(m + 6, 20, 20, 16, INK);
      r(m - 22, 24, 10, 8, '#ff3b55');
      r(m + 12, 24, 10, 8, '#ff3b55');
      r(m - 19, 26, 4, 4, WHITE);
      r(m + 15, 26, 4, 4, WHITE);
      r(m - 20, 46, 40, 16, INK);
      for (let i = 0; i < 6; i++) {
        r(m - 18 + i * 6, 46, 4, 5, WHITE);
        r(m - 16 + i * 6, 57, 4, 5, WHITE);
      }
      r(m - 34, 8, 12, 4, '#b7f5cc');
    },
  },

  endlessFeed: {
    w: 128,
    h: 176,
    draw(c, r, step, look, words) {
      const m = 64;
      legs(r, m, 26, 166, step);
      r(6, 0, 116, 168, INK);
      r(0, 8, 128, 152, INK);
      r(8, 2, 112, 164, '#2b3350');
      r(2, 10, 124, 148, '#2b3350');
      r(10, 12, 108, 140, '#eef2ff');
      r(44, 4, 40, 5, INK);
      const post = (y: number, h: number, k: string, a: string) => {
        r(16, y, 96, h, WHITE);
        r(16, y + h - 2, 96, 2, '#c9d2e6');
        disc(r, 25, y + 9, 6, 2, a);
        r(35, y + 5, 40, 3, '#5b6478');
        r(35, y + 11, 26, 2, '#aab3c5');
        if (h > 30) r(20, y + 18, 88, h - 24, k);
      };
      post(14, 34, '#ff9a3d', '#7c62d8');
      r(16, 52, 96, 54, INK);
      r(18, 54, 92, 50, '#ff5c8a');
      angry(r, m, 62, INK, WHITE);
      r(m - 14, 60, 6, 3, INK);
      teeth(r, m, 82, 48);
      r(m - 20, 92, 40, 8, '#8a1030');
      for (let i = 0; i < 6; i++) r(m - 18 + i * 6, 96, 4, 4, WHITE);
      post(110, 36, '#37a8ff', '#17b890');
      r(18, 146, 92, 6, WHITE);
      for (let i = 0; i < 3; i++) {
        const y = 22 + i * 42;
        r(116, y, 3, 10, '#7a86a0');
      }
      r(-14, 60, 16, 8, INK);
      r(-14, 60, 8, 30, INK);
      r(-12, 62, 4, 26, '#2b3350');
      r(126, 60, 16, 8, INK);
      r(134, 60, 8, 30, INK);
      r(136, 62, 4, 26, '#2b3350');
      r(-18, 88, 16, 12, INK);
      r(130, 88, 16, 12, INK);
      r(-15, 90, 10, 7, '#ffe0cc');
      r(133, 90, 10, 7, '#ffe0cc');
    },
  },
  // Chat bubbles crowd around a comment box.
  flyText: {
    w: 124,
    h: 100,
    draw(c, r, step, _look, words) {
      const m = 62;
      legs(r, m, 22, 90, step);
      box(r, 12, 10, 100, 82, '#f4f6fc');
      r(14, 12, 96, 12, '#e0457b');
      for (const x of [92, 98, 104]) r(x, 16, 3, 3, WHITE);
      angry(r, m, 36, INK, '#ff3b55');
      teeth(r, m, 56, 34);
      box(r, 22, 74, 80, 12, '#dbe1ef');
      const at = [[0, 18, '#7c62d8'], [78, 24, '#17b890'], [70, 68, '#3f7be0'], [-4, 62, '#e0405a']] as const;
      for (const [i, [x, y, color]] of at.entries()) {
        const s = words[i % words.length].slice(0, 7);
        c.font = `900 11px ${FONT}`;
        const w = Math.ceil(c.measureText(s).width) + 12;
        box(r, x, y, w, 19, color);
        r(x + 6, y + 19, 7, 5, INK);
        r(x + 8, y + 16, 3, 5, color);
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillStyle = WHITE;
        c.fillText(s, x + 6, y + 10);
      }
    },
  },
  // The setup wizard: an install window with a pointed hat, a beard and a wand.
  setupWizard: {
    w: 176,
    h: 206,
    draw(c, r, step) {
      const m = 88;
      r(m - 30, step === 1 ? 192 : 196, 22, 10, INK);
      r(m + 8, step === 2 ? 192 : 196, 22, 10, INK);
      // The hat.
      for (let y = 0; y < 66; y += 3) {
        const w = 8 + Math.floor((y * 0.98) / 3) * 3;
        const x = m - w / 2 + (66 - y) * 0.16;
        r(x - 3, y, w + 6, 3, INK);
        if (y) r(x, y, w, 3, y > 52 ? '#ffb54a' : '#5b3fc4');
      }
      for (const [x, y] of [[98, 24], [80, 36], [104, 42]]) {
        r(x, y + 3, 9, 3, '#ffe9a8');
        r(x + 3, y, 3, 9, '#ffe9a8');
      }
      r(m - 64, 63, 128, 12, INK);
      r(m - 61, 66, 122, 6, '#7a5ce6');
      // The window.
      box(r, 24, 72, 128, 122, '#e8ecf8', 3);
      r(27, 75, 122, 13, '#2c57b8');
      r(138, 78, 8, 7, '#ff4d4d');
      r(m - 34, 94, 24, 18, INK);
      r(m + 10, 94, 24, 18, INK);
      r(m - 27, 99, 9, 9, '#7dfcff');
      r(m + 17, 99, 9, 9, '#7dfcff');
      r(m - 38, 88, 26, 7, WHITE);
      r(m + 12, 88, 26, 7, WHITE);
      r(m - 5, 104, 10, 12, '#f0b48a');
      // Moustache and beard.
      r(m - 30, 116, 60, 10, INK);
      r(m - 27, 114, 54, 9, WHITE);
      for (let y = 0; y < 54; y += 3) {
        const w = 60 - Math.floor((y * 0.9) / 3) * 3;
        r(m - w / 2 - 3, 126 + y, w + 6, 3, INK);
        r(m - w / 2, 126 + y, w, 3, y % 12 < 3 ? '#cfd6ea' : WHITE);
      }
      r(m - 12, 126, 24, 7, INK);
      // "Next" is the only button.
      box(r, 104, 170, 40, 17, '#3f7be0');
      for (let i = 0; i < 5; i++) r(120 + i * 2, 173 + i, 3, 11 - i * 2, WHITE);
      // The wand.
      r(4, 96, 8, 92, INK);
      r(6, 98, 4, 88, '#a8672c');
      r(-4, 82, 24, 18, INK);
      r(-1, 85, 18, 12, '#5df2c0');
      r(2, 87, 5, 5, WHITE);
      r(0, 132, 26, 14, INK);
      r(3, 135, 20, 8, '#5b3fc4');
    },
  },
  // Junk mail: an envelope with wings that is far too full.
  spamStorm: {
    w: 170,
    h: 160,
    draw(c, r, step) {
      const m = 85;
      legs(r, m, 32, 150, step);
      // Letters stick out at the top.
      for (const [x, y, w, color] of [[38, 14, 34, '#ffd9e2'], [100, 10, 34, '#d6e6ff'], [66, 0, 40, WHITE]] as const) {
        box(r, x, y, w, 60, color);
        for (let i = 0; i < 3; i++) r(x + 6, y + 8 + i * 6, w - 12 - i * 4, 2, '#8a93a6');
      }
      for (const s of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          const w = 30 - i * 5;
          const x = s < 0 ? 22 - w : 148;
          r(x, 52 + i * 12, w, 13, INK);
          r(x + 2, 54 + i * 12, w - 4, 9, '#dbe1ef');
        }
      }
      box(r, 20, 44, 130, 106, '#f4f6fc', 3);
      // The flap with an airmail edge.
      for (let i = 0; i < 22; i++) r(23 + i * 2.8, 47 + i * 1.6, 124 - i * 5.6, 2, '#dbe1ef');
      for (let i = 0; i < 23; i++) {
        r(22 + i * 2.8, 46 + i * 1.6, 4, 3, INK);
        r(144 - i * 2.8, 46 + i * 1.6, 4, 3, INK);
      }
      for (let i = 0; i < 9; i++) r(24 + i * 14, 141, 8, 6, i % 2 ? '#3f7be0' : '#ff3b55');
      disc(r, m, 74, 16, 2, INK);
      disc(r, m, 74, 13, 2, '#ff3b55');
      txt(c, '@', m, 74, 20, WHITE);
      for (const x of [m - 38, m + 20]) {
        r(x, 94, 18, 14, INK);
        r(x + 5, 98, 7, 7, '#ff3b55');
      }
      for (let i = 0; i < 4; i++) {
        r(m - 42 + i * 6, 86 + i * 2, 8, 5, INK);
        r(m + 34 - i * 6, 86 + i * 2, 8, 5, INK);
      }
      r(m - 30, 114, 60, 20, INK);
      r(m - 26, 122, 52, 9, '#8a1030');
      for (let i = 0; i < 7; i++) {
        r(m - 27 + i * 8, 114, 5, 6, WHITE);
        r(m - 23 + i * 7, 130, 4, 4, WHITE);
      }
    },
  },
  popKing: {
    w: 260,
    h: 200,
    draw(c, r, step, look, words) {
      const m = 130;
      const win = (x: number, y: number, w: number, h: number, b: string, k: string) => {
        r(x, y, w, h, INK);
        r(x + 2, y + 2, w - 4, h - 4, k);
        r(x + 2, y + 2, w - 4, 9, b);
        r(x + w - 11, y + 4, 7, 5, '#ff4d4d');
      };
      win(6, 96, 76, 60, '#17b890', '#e2fff5');
      win(178, 96, 76, 60, '#e0457b', '#ffd9e6');
      win(0, 140, 64, 46, '#5b6478', '#f7f8fb');
      win(196, 140, 64, 46, '#7c62d8', '#e9e2ff');
      win(30, 62, 64, 50, '#d43c2c', '#ffd9d2');
      win(166, 62, 64, 50, '#a8672c', '#f0c98a');
      for (const [x, y] of [
        [36, 124],
        [208, 124],
        [26, 162],
        [222, 162],
        [56, 84],
        [192, 84],
      ]) {
        r(x, y, 5, 6, INK);
        r(x + 11, y, 5, 6, INK);
      }
      win(54, 50, 152, 128, '#3f7be0', '#eef2ff');
      r(56, 52, 148, 14, '#2c57b8');
      r(188, 55, 12, 8, '#ff4d4d');
      // crown of close buttons
      r(84, 22, 92, 30, INK);
      for (const x of [84, 122, 160]) {
        r(x - 6, 8, 26, 22, INK);
      }
      r(87, 28, 86, 20, '#c58cff');
      for (const x of [84, 122, 160]) {
        r(x - 3, 11, 20, 18, '#c58cff');
        r(x - 3, 11, 20, 3, '#ead6ff');
      }
      for (const x of [87, 125, 163]) {
        box(r, x - 2, 34, 14, 12, '#ff4d4d');
        for (let i = 0; i < 4; i++) {
          r(x + 1 + i * 2, 36 + i * 2, 2, 2, WHITE);
          r(x + 7 - i * 2, 36 + i * 2, 2, 2, WHITE);
        }
      }
      r(97, 44, 24, 4, '#9a5fe0');
      r(139, 44, 24, 4, '#9a5fe0');
      r(m - 48, 84, 28, 22, INK);
      r(m + 20, 84, 28, 22, INK);
      r(m - 40, 90, 12, 11, '#ff3b3b');
      r(m + 28, 90, 12, 11, '#ff3b3b');
      r(m - 37, 92, 4, 4, WHITE);
      r(m + 31, 92, 4, 4, WHITE);
      for (let i = 0; i < 5; i++) {
        r(m - 54 + i * 7, 74 + i * 2, 9, 6, INK);
        r(m + 45 - i * 7, 74 + i * 2, 9, 6, INK);
      }
      r(m - 50, 116, 100, 40, INK);
      r(m - 44, 128, 88, 18, '#8a1030');
      for (let i = 0; i < 9; i++) {
        r(m - 46 + i * 11, 116, 7, i % 2 ? 7 : 11, WHITE);
        r(m - 41 + i * 10, 146, 7, i % 2 ? 10 : 6, WHITE);
      }
      r(80, 178, 24, 18, INK);
      r(156, 178, 24, 18, INK);
      r(72, 190, 34, 8, INK);
      r(154, 190, 34, 8, INK);
      r(222, 20, 8, 120, INK);
      r(224, 22, 4, 116, '#7a86a0');
      for (let i = 0; i < 9; i++) {
        r(209 + i * 4, 4 + i * 4, 7, 7, INK);
        r(241 - i * 4, 4 + i * 4, 7, 7, INK);
      }
      for (let i = 0; i < 9; i++) {
        r(211 + i * 4, 6 + i * 4, 3, 3, '#ff4d4d');
        r(243 - i * 4, 6 + i * 4, 3, 3, '#ff4d4d');
      }
    },
  },

  appShot: {
    w: 46,
    h: 52,
    draw(c, r, step) {
      app(r, 2, 2, 42, '#37a8ff');
      legs(r, 23, 10, 44, step);
      disc(r, 23, 35, 5, 2, INK);
      r(21, 33, 4, 4, '#ff3b55');
    },
  },
  appFast: {
    w: 46,
    h: 52,
    draw(c, r, step) {
      app(r, 2, 2, 42, '#17b890');
      legs(r, 23, 10, 44, step);
      r(22, 29, 4, 12, WHITE);
      r(20, 31, 8, 2, WHITE);
      r(18, 33, 12, 2, WHITE);
    },
  },
  appWall: {
    w: 46,
    h: 52,
    draw(c, r, step) {
      app(r, 2, 2, 42, '#7c62d8');
      legs(r, 23, 10, 44, step);
      r(14, 29, 18, 7, INK);
      r(16, 36, 14, 4, INK);
      r(20, 40, 6, 3, INK);
      r(16, 30, 14, 5, '#dbe6ff');
      r(18, 35, 10, 4, '#dbe6ff');
    },
  },
};
