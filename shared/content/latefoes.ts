// Pictures of the foes that come in after wave 10. One unit is one CSS pixel, as in the tide's art.ts.


const INK = '#0b0f1a';
const WHITE = '#ffffff';
type Rect = (x: number, y: number, w: number, h: number, color: string) => void;

export interface Face {
  w: number;
  h: number;
  /** `step` is 0 standing, 1 and 2 walking; the spinner has eight. `act` is its other look. */
  draw(r: Rect, step: number, act: boolean): void;
}

/** A circle made of steps of p pixels. */
function disc(r: Rect, cx: number, cy: number, rad: number, p: number, color: string): void {
  for (let y = -rad; y < rad; y += p) {
    const w = Math.floor(Math.sqrt(rad * rad - (y + p / 2) ** 2) / p) * p;
    r(cx - w, cy + y, w * 2, p, color);
  }
}

function eyes(r: Rect, m: number, y: number, color = INK): void {
  r(m - 8, y + 3, 5, 6, color);
  r(m + 4, y + 3, 5, 6, color);
  r(m - 10, y, 7, 2, color);
  r(m + 4, y, 7, 2, color);
}

function legs(r: Rect, m: number, d: number, y: number, step: number): void {
  r(m - d - 3, y, 6, step === 1 ? 6 : 9, INK);
  r(m + d - 3, y, 6, step === 2 ? 6 : 9, INK);
}

const SPOKES = ['#4d3f8a', '#6350b0', '#7c62d8', '#977cf5', '#b19cff', '#cbbcff', '#e4dcff', WHITE];

export type OldLate = 'autoUpdate' | 'pageLoad' | 'helpChat' | 'chatLine' | 'payWall' | 'privateTab';
export const FACES: Record<OldLate, Face> = {
  autoUpdate: {
    w: 58, h: 74,
    draw(r, step, act) {
      const m = 29;
      legs(r, m, 13, 64, step);
      disc(r, m, 14, 14, 2, INK);
      disc(r, m, 14, 12, 2, act ? '#5df2c0' : '#17b890');
      r(m - 2, 4, 4, 16, WHITE);
      r(m - 4, 6, 8, 2, WHITE);
      r(m - 6, 8, 12, 2, WHITE);
      r(m - 8, 10, 16, 2, WHITE);
      r(m - 3, 26, 6, 6, INK);
      r(0, 30, 58, 36, INK);
      r(2, 32, 54, 32, '#e2fff5');
      r(2, 32, 54, 8, '#0f8f70');
      r(48, 34, 5, 4, '#ff4d4d');
      eyes(r, m, 42);
      // The bar is filled by foes-late.ts.
      r(7, 55, 44, 7, INK);
      r(9, 57, 40, 3, '#8fb8aa');
    },
  },
  pageLoad: {
    w: 58, h: 62,
    draw(r, step, act) {
      const m = 29;
      const y = 27;
      legs(r, m, 11, 52, act ? 0 : 1 + ((step >> 1) & 1));
      disc(r, m, y, 27, 3, INK);
      disc(r, m, y, 24, 3, '#2c2450');
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * 6.283 - 1.57;
        r(Math.round(m + Math.cos(a) * 19.5 - 4), Math.round(y + Math.sin(a) * 19.5 - 4), 8, 8, SPOKES[(i - step + 16) & 7]);
      }
      disc(r, m, y, 12, 3, '#efeaff');
      if (act) {
        r(m - 8, y - 3, 6, 3, INK);
        r(m + 2, y - 3, 6, 3, INK);
        r(m - 6, y + 3, 12, 4, INK);
        r(m - 4, y + 3, 2, 2, WHITE);
        r(m + 2, y + 3, 2, 2, WHITE);
      } else {
        r(m - 7, y - 3, 4, 6, INK);
        r(m + 3, y - 3, 4, 6, INK);
        r(m - 9, y - 6, 6, 2, INK);
        r(m + 3, y - 6, 6, 2, INK);
      }
    },
  },
  helpChat: {
    w: 64, h: 56,
    draw(r, _step, act) {
      const m = 32;
      r(6, 6, 52, 38, INK);
      r(2, 10, 60, 30, INK);
      r(12, 44, 14, 4, INK);
      r(12, 48, 9, 4, INK);
      r(12, 52, 4, 3, INK);
      r(8, 8, 48, 34, '#37a8ff');
      r(4, 12, 56, 26, '#37a8ff');
      r(14, 42, 9, 4, '#37a8ff');
      r(14, 46, 4, 4, '#37a8ff');
      r(8, 2, 48, 5, INK);
      r(12, 0, 40, 3, INK);
      r(12, 3, 40, 2, '#7a86a0');
      r(8, 8, 48, 3, '#8fd0ff');
      for (const x of [0, 55]) {
        r(x, 13, 9, 17, INK);
        r(x + 2, 15, 5, 13, '#7a86a0');
      }
      eyes(r, m, 14, WHITE);
      if (act) {
        r(m - 7, 29, 14, 8, INK);
        r(m - 5, 31, 10, 4, WHITE);
      } else for (let i = -1; i < 2; i++) r(m - 2 + i * 8, 31, 4, 4, WHITE);
      r(58, 30, 2, 6, INK);
      r(48, 36, 12, 3, INK);
      r(44, 35, 6, 5, INK);
    },
  },
  // The words are written by art.ts.
  chatLine: {
    w: 42, h: 27,
    draw(r) {
      r(0, 0, 42, 22, INK);
      r(30, 22, 8, 5, INK);
      r(2, 2, 38, 18, '#e0405a');
      r(2, 2, 38, 2, '#ff8f9e');
      r(32, 20, 4, 3, '#e0405a');
    },
  },
  payWall: {
    w: 62, h: 88,
    draw(r, step, act) {
      const m = 31;
      legs(r, m, 16, 78, step);
      r(0, 8, 62, 72, INK);
      for (const x of [0, 24, 48]) r(x, 2, 14, 8, INK);
      if (act) {
        // The back: bare boards that hold the wall up.
        r(2, 10, 58, 68, '#c58a55');
        for (const x of [2, 26, 50]) r(x, 4, 10, 8, '#d9a26c');
        for (let x = 13; x < 60; x += 12) r(x, 10, 2, 68, '#8f5c33');
        r(2, 22, 58, 7, '#8f5c33');
        r(2, 60, 58, 7, '#8f5c33');
        for (let i = 0; i < 9; i++) r(8 + i * 5, 55 - i * 3, 7, 6, '#e8bd8b');
        return;
      }
      r(2, 10, 58, 68, '#4b5f86');
      for (const x of [2, 26, 50]) r(x, 4, 10, 8, '#6f86b4');
      for (let y = 0; y < 6; y++) {
        r(2, 20 + y * 10, 58, 2, '#33425f');
        for (let x = y % 2 ? 12 : 26; x < 60; x += 28) r(x, 12 + y * 10, 2, 8, '#33425f');
      }
      r(2, 10, 58, 2, '#8ea5d2');
      r(8, 20, 46, 20, INK);
      r(10, 22, 42, 16, '#dbe6ff');
      eyes(r, m, 24);
      r(m - 9, 45, 18, 12, INK);
      r(m - 6, 48, 12, 10, '#4b5f86');
      r(m - 14, 54, 28, 20, INK);
      r(m - 12, 56, 24, 16, '#ff9a3d');
      r(m - 12, 56, 24, 3, '#ffc78f');
      r(m - 2, 60, 4, 4, INK);
      r(m - 1, 64, 2, 5, INK);
    },
  },
  privateTab: {
    w: 60, h: 66,
    draw(r, step, act) {
      const m = 30;
      const sway = step === 1 ? 0 : 2;
      r(6, 20, 48, 38, INK);
      for (let i = 0; i < 4; i++) r(6 + i * 12 + sway, 58, 8, i % 2 ? 4 : 7, INK);
      r(8, 20, 44, 36, '#6a6f86');
      for (let i = 0; i < 4; i++) r(8 + i * 12 + sway, 56, 4, i % 2 ? 4 : 6, '#6a6f86');
      r(8, 20, 44, 5, '#4b5064');
      r(14, 0, 32, 16, INK);
      r(16, 2, 28, 12, '#2f3344');
      r(16, 11, 28, 4, '#9b7bff');
      r(20, 2, 8, 2, '#4b5064');
      r(0, 15, 60, 7, INK);
      r(2, 17, 56, 3, '#2f3344');
      r(26, 30, 8, 3, INK);
      for (const x of [12, 32]) {
        r(x, 28, 16, 13, INK);
        r(x + 3, 31, 10, 7, act ? '#ff4d6d' : '#cfd6ee');
        r(x + 3, 31, 3, 3, WHITE);
      }
      if (act) {
        r(m - 10, 46, 20, 8, INK);
        for (let i = 0; i < 4; i++) r(m - 8 + i * 5, 46, 3, 4, WHITE);
      } else r(m - 6, 47, 12, 3, INK);
    },
  },
};
