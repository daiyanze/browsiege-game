// What the runner does with the counts: adding up the lots, and saying what is normal.

/** Counts are added, `{ max }` and `{ min }` keep the greatest and the least. */
export function merge(a, b) {
  if (a === undefined) return structuredClone(b);
  if (typeof b === 'number') return a + b;
  const out = { ...a };
  for (const k in b) out[k] = k === 'max' && k in a ? Math.max(a[k], b[k]) : k === 'min' && k in a ? Math.min(a[k], b[k]) : merge(a[k], b[k]);
  return out;
}
/** Where the true share lies, going by `won` of `n` (Wilson). z = 2 is right 95 times in 100. */
export function range(won, n, z = 2) {
  if (!n) return [0, 1];
  const p = won / n, d = 1 + (z * z) / n, mid = (p + (z * z) / (2 * n)) / d, half = (z / d) * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return [Math.max(0, mid - half), Math.min(1, mid + half)];
}
const pct = (v) => Math.round(v * 100) + '%';
/** ok, unsure (outside, but it may be luck), off (outside for certain), bad (it is broken). */
const place = (p, [a, b], [lo, hi]) => (p >= lo && p <= hi ? 'ok' : a > hi || b < lo ? 'off' : 'unsure');
const within = ([lo, hi]) => (lo <= 0 ? `不超过 ${pct(hi)}` : hi >= 1 ? `至少 ${pct(lo)}` : `${pct(lo)} 到 ${pct(hi)}`);

/** Whether the first wins more often than the second. The other way round it is only wrong if it is no luck. */
function falls([a, n], [b, m]) {
  const p = a / n, q = b / m, r = (a + b) / (n + m), give = 2 * Math.sqrt(r * (1 - r) * (1 / n + 1 / m));
  return p > q || (p === q && (p === 0 || p === 1)) ? 'ok' : q - p > give ? 'off' : 'unsure';
}

export function court() {
  const facts = [], checks = [], charts = [];
  const add = (state, name, got, want, note = '') => checks.push({ state, name, got, want, note });
  const c = {
    facts, checks, charts,
    fact: (name, value) => facts.push([name, value]),
    /** Something that must never happen. */
    sound: (name, n, note) => add(n ? 'bad' : 'ok', name, String(n), '0', note),
    rate(name, won, n, want, note) {
      if (!n) return add('unsure', name, '没有数据', within(want), note);
      const r = range(won, n);
      add(place(won / n, r, want), name, `${pct(won / n)}（${n} 次，误差范围 ${pct(r[0])} 到 ${pct(r[1])}）`, within(want), note);
    },
    /** A measure without a known error: only in or out. */
    between: (name, v, [lo, hi], show = String, note) => add(v >= lo && v <= hi ? 'ok' : 'off', name, show(v), `${show(lo)} 到 ${show(hi)}`, note),
    atLeast: (name, v, least, unit = '', note) => add(v >= least ? 'ok' : 'off', name, `${v} ${unit}`, `至少 ${least} ${unit}`, note),
    /** The first must be more than the second. */
    order: (name, a, b, show = pct, note) => add(a > b ? 'ok' : a === b ? 'unsure' : 'off', name, `${show(a)} 对 ${show(b)}`, '有明显先后', note),
    easier: (name, a, b, note) => add(falls(a, b), name, `${pct(a[0] / a[1])} 对 ${pct(b[0] / b[1])}`, '前面的高', note),
    better: (name, v, give, unit) => add(v > give ? 'ok' : v > 0 ? 'unsure' : 'off', name, `${v.toFixed(3)}，误差 ±${give.toFixed(3)}`, '大于 0', unit),
    /** Easy, normal, hard: each within its bounds, and falling. */
    levels(list, want = [[0.6, 1], [0.3, 0.75], [0.02, 0.5]], note) {
      const names = ['轻松', '普通', '困难'];
      list.forEach(([won, n], i) => c.rate(`${names[i]}难度的胜率`, won, n, want[i], note));
      const steps = [falls(list[0], list[1]), falls(list[1], list[2])];
      add(steps.includes('off') ? 'off' : steps.includes('unsure') ? 'unsure' : 'ok', '三档难度一档比一档难', list.map(([won, n]) => pct(won / n)).join('，'), '依次变低');
    },
    /** One row for each of many. With so many one is out by luck now and then, so they get more room. */
    bars(title, rows, want) {
      const all = rows.map((r) => { const span = r.exact ? [r.won / r.n, r.won / r.n] : range(r.won, r.n, 3); return { ...r, p: r.won / r.n, span, state: place(r.won / r.n, span, want) }; }).sort((a, b) => b.p - a.p);
      charts.push({ title, want, rows: all });
      const out = all.filter((r) => r.state === 'off'), least = Math.min(...all.map((r) => r.n));
      add(out.length ? 'off' : all.some((r) => r.state === 'unsure') ? 'unsure' : 'ok', title, out.length ? out.map((r) => `${r.name} ${pct(r.p)}`).join('，') : `最高 ${all[0].name} ${pct(all[0].p)}，最低 ${all.at(-1).name} ${pct(all.at(-1).p)}`, within(want), `每个至少 ${least} 次`);
    },
  };
  return c;
}
