// The pieces, drawn for this game: the old shapes, each with something from the browser on it. 64 by 64, standing on their feet.
import { BISHOP, KING, KNIGHT, PAWN, QUEEN, ROOK } from './rules';

/** Fill, shade, line and the mark on it, for white and for black. */
const INKS = [['#fff6e2', '#e3cfa6', '#3a2a4d', '#e0483e'], ['#4b4478', '#332d58', '#14102b', '#ffc93c']];
const FOOT = 'M12 60v-4.500a4.500 4.500 0 0 1 4.500-4.500h31a4.500 4.500 0 0 1 4.500 4.500V60z';
/** The outline; what lies in the shade, on the right; lines on top; and the mark. */
const SHAPES: Record<number, { body: string[]; shade: string; lines?: string; mark?: string; thin?: string }> = {
  [PAWN]: {
    body: ['M21 51c5-5 7-10 7.500-17h7c.5 7 2.500 12 7.500 17z', 'M22.500 34.500a2.500 2.500 0 0 1 0-5h19a2.500 2.500 0 0 1 0 5z', 'M32 10a10 10 0 0 1 6.500 17.600c-1 .9-1.500 1.900-1.500 1.900H27s-.5-1-1.500-1.900A10 10 0 0 1 32 10z'],
    shade: 'M35 10.500a10 10 0 0 1 3.500 17.100L37 29.500h4.500a2.500 2.500 0 0 1 0 5h-6c.5 7 2.500 12 7.500 17h-8c-3-6-3.500-12-3.500-17l1-5c5-5 6-13 2.500-19z',
  },
  [ROOK]: {
    body: ['M19 51l2.500-23h21L45 51z', 'M15.500 11h7.500v5h5.500v-5h7v5H41v-5h7.500v12.500l-4.500 5h-24l-4.500-5z'],
    shade: 'M42 11h6.500v12.500l-4.500 5h-1.500L45 51h-8l-1-22.500 5-5z',
    lines: 'M16 22.500h32', mark: 'M25.200 37.500h13.600v9H25.200z', thin: 'M25.200 40.500h13.600',
  },
  [KNIGHT]: {
    body: ['M19 51c-1-9 4-13 8.500-17.500 1-1 1.500-2 1.500-3.500-3 1-5 1.500-7 3.500-1.500 1.500-3 3.500-5.500 3-3-.5-5.500-4-4-7 1.500-2.500 3.500-5 5-8.500 1.500-4 4-7 8-8.500L25 6c3.500.5 6 2.500 7.500 5C43 12 49 22 48.500 34c-.3 7-2 12-3.500 17z'],
    shade: 'M34 11.300C43.500 13 49 22 48.500 34c-.3 7-2 12-3.500 17h-9c3-7 5.500-13 5-22-.4-7-2.500-13-7-17.700z',
    lines: 'M34.500 17c4.500 3 7 9 7 16M16.500 30.500l1.500.5', mark: 'M23.500 19.200h3.600v3.600h-3.600z',
  },
  [BISHOP]: {
    body: ['M22 51c3.500-3 5-6.500 5.500-11h9c.5 4.500 2 8 5.500 11z', 'M22 41.500a2.500 2.500 0 0 1 0-5h20a2.500 2.500 0 0 1 0 5z', 'M32 11.500c7 5 11 10 11 16 0 4-2 7-4.500 9h-13c-2.500-2-4.500-5-4.500-9 0-6 4-11 11-16z', 'M32 4.500a3.800 3.800 0 1 1 0 7.600 3.800 3.800 0 0 1 0-7.600z'],
    shade: 'M34 13c6 4.500 9 9.500 9 14.500 0 4-2 7-4.500 9H42a2.500 2.500 0 0 1 0 5h-5.500c.5 4 2 7 5.500 9.500h-7c-2-5-2.500-10-2.500-14.500 6-4 7-14 1.500-23.500z',
    mark: 'M27.500 17.500v15.200l3.700-3.500 2.300 5 2.700-1.200-2.300-5h5z',
  },
  [QUEEN]: {
    body: ['M18.500 51c1-3.500 1-6 .5-9h26c-.5 3-.5 5.500.5 9z', 'M17.500 42.500 11 20.500l9.500 9L22 14l7.500 13L32 11l2.500 16L42 14l1.500 15.500 9.500-9-6.500 22z', ...[[11, 18], [22, 11.500], [32, 8.500], [42, 11.500], [53, 18]].map(([x, y]) => `M${x} ${y - 3.400}a3.400 3.400 0 1 1 0 6.800 3.400 3.400 0 0 1 0-6.800z`)],
    shade: 'M42 15l1.500 14.500 9.500-9-6.500 22h-1.500c-.5 3-.5 5.500.5 9h-9c1-6 2-12 1.500-20z',
    lines: 'M19 46.500h26', mark: 'm32 28.500 1.900 3.900 4.300.6-3.100 3 .7 4.300-3.800-2-3.800 2 .7-4.300-3.100-3 4.300-.6z',
  },
  [KING]: {
    body: ['M19 51c1-3.500 1-6 .5-9h25c-.5 3-.5 5.500.5 9z', 'M19.500 42.500C14 37 10 32.500 10 27a9 9 0 0 1 9-9c5.500 0 9.500 2.500 13 7 3.500-4.500 7.500-7 13-7a9 9 0 0 1 9 9c0 5.500-4 10-9.500 15.500z', 'M27.500 22.500c0-3 2-6 4.500-8 2.500 2 4.500 5 4.500 8L32 28z', 'M29.700 3.500h4.600v3.700H38v4.600h-3.700v4h-4.600v-4H26V7.200h3.700z'],
    shade: 'M46 18a9 9 0 0 1 8 9c0 5.500-4 10-9.500 15.500-.5 3-.5 5 .5 8.500h-9c.5-3 .5-6 .5-8.500C44 36 48.500 27 46 18z',
    lines: 'M19.500 46.500h25', thin: 'M28.300 31.500a5.500 5.500 0 1 0 7.400 0M32 28.800v5.700',
  },
};
/** The picture of a piece as SVG. Black's are below zero. */
export function draw(p: number): string {
  const s = SHAPES[Math.abs(p)], [fill, shade, line, mark] = INKS[p > 0 ? 0 : 1], all = [FOOT, ...s.body];
  const glow = p > 0 ? '#ffffff' : '#8f86cf';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><g stroke-linejoin="round" stroke-linecap="round">`
    // Black's have a thin light rim, or they would be lost on dark squares and next to a name.
    + (p < 0 ? `<path d="${all.join('')}" fill="none" stroke="#c3bdf5" stroke-width="8"/>` : '')
    + `<path d="${all.join('')}" fill="none" stroke="${line}" stroke-width="5.500"/><path d="${all.join('')}" fill="${fill}"/>`
    + `<path d="${s.shade}M40 51h7.500a4.500 4.500 0 0 1 4.500 4.500V60H40z" fill="${shade}"/>`
    + `<path d="${s.body.map((_, i) => all[i]).join('')}${all[all.length - 1]}" fill="none" stroke="${line}" stroke-width="1.800"/>`
    + (s.lines ? `<path d="${s.lines}" fill="none" stroke="${line}" stroke-width="2"/>` : '')
    + (s.mark ? `<path d="${s.mark}" fill="${mark}" stroke="${line}" stroke-width="1.600"/>` : '')
    + (s.thin ? `<path d="${s.thin}" fill="none" stroke="${s.mark ? line : mark}" stroke-width="${s.mark ? 1.6 : 2.800}"/>` : '')
    + `<path d="M17 56h9" stroke="${glow}" stroke-width="2.200"/></g></svg>`;
}
