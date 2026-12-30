// The report of tools/auto/run.mjs as one page without anything from outside.
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const MARK = { ok: ['✓', '正常'], unsure: ['?', '看不准'], off: ['!', '偏了'], bad: ['✕', '坏了'] };
const pct = (v) => Math.round(v * 100) + '%';
const tag = (s) => `<span class="tag ${s}"><b>${MARK[s][0]}</b>${MARK[s][1]}</span>`;

function chart({ title, want, rows }) {
  const top = Math.min(1, Math.ceil(Math.max(want[1], ...rows.map((r) => r.span[1])) * 10) / 10), at = (v) => (v / top) * 100;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((k) => k * top);
  return `<figure><figcaption>${esc(title)}</figcaption><div class="plot">
<div class="row axis"><span></span><div class="lane">${ticks.map((v) => `<i style="left:${at(v)}%">${pct(v)}</i>`).join('')}</div><span></span></div>
${rows.map((r) => `<div class="row ${r.state}" tabindex="0" title="${esc(`${r.name}：${r.won}/${r.n}，${pct(r.p)}${r.exact ? '' : `，误差范围 ${pct(r.span[0])} 到 ${pct(r.span[1])}`}`)}"><span class="who">${esc(r.name)}</span><div class="lane"><u style="left:${at(want[0])}%;width:${at(want[1]) - at(want[0])}%"></u><s style="left:${at(r.span[0])}%;width:${at(r.span[1]) - at(r.span[0])}%"></s><b style="left:${at(r.p)}%"></b></div><span class="num">${pct(r.p)}${r.state === 'off' ? ' 偏了' : ''}</span></div>`).join('\n')}
</div><p class="key">点是结果，横线是误差范围，灰底是算正常的范围</p></figure>`;
}

export function page({ games, long, secs, at }) {
  const count = (g, s) => g.checks.filter((c) => c.state === s).length;
  const worst = (g) => ['bad', 'off', 'unsure', 'ok'].find((s) => count(g, s));
  return `<!doctype html><html lang="zh"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>电脑自动对打报告</title><style>
:root{--page:#f6f6f4;--card:#fff;--ink:#191919;--soft:#666;--line:#e4e4e1;--band:#ececea;--dot:#257de0;--good:#0aac23;--warn:#fbb315;--bad:#dc3c3d;color-scheme:light}
@media(prefers-color-scheme:dark){:root{--page:#101010;--card:#191919;--ink:#efefef;--soft:#9c9c9c;--line:#303030;--band:#2c2c2c;--dot:#338ced;color-scheme:dark}}
*{box-sizing:border-box}body{margin:0;background:var(--page);color:var(--ink);font:15px/1.6 system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif}
main{max-width:960px;margin:0 auto;padding:32px 16px 64px}h1{font-size:26px;margin:0 0 4px}h2{font-size:19px;margin:0}p{margin:0 0 8px}.soft,.key{color:var(--soft);font-size:13px}
section,.all{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:18px;margin-top:16px}section>header{display:flex;gap:10px;align-items:center;margin-bottom:12px;flex-wrap:wrap}
table{width:100%;border-collapse:collapse}td,th{text-align:left;vertical-align:top;padding:6px 10px 6px 0;border-top:1px solid var(--line);overflow-wrap:anywhere}th{font-weight:500;color:var(--soft);font-size:13px;border:0}td.tagged{white-space:nowrap;width:84px}td.num,.num{font-variant-numeric:tabular-nums}
.tag{display:inline-flex;gap:5px;align-items:center;white-space:nowrap;font-size:13px}.tag b{width:17px;height:17px;border-radius:50%;display:grid;place-items:center;font-size:11px;color:#fff;background:var(--good)}.tag.unsure b{background:var(--soft)}.tag.off b{background:var(--warn);color:#0b0b0b}.tag.bad b{background:var(--bad)}
pre{white-space:pre-wrap;margin:0;font-size:12px}a{color:inherit}dl{display:grid;grid-template-columns:minmax(120px,240px) 1fr;gap:4px 14px;margin:14px 0 0;font-size:14px}dt{color:var(--soft)}dd{margin:0}
figure{margin:22px 0 0}figcaption{font-weight:600;margin-bottom:6px}.row{display:grid;grid-template-columns:92px 1fr 74px;gap:10px;align-items:center;height:22px;font-size:13px;border-radius:4px}.row:not(.axis):hover,.row:focus-visible{background:var(--page);outline:0}.who{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lane{position:relative;height:100%}.lane *{position:absolute}.lane u{top:0;bottom:0;background:var(--band)}.lane s{top:50%;height:2px;margin-top:-1px;background:var(--dot);opacity:.55}.lane b{top:50%;width:10px;height:10px;margin:-5px 0 0 -5px;border-radius:50%;background:var(--dot);box-shadow:0 0 0 2px var(--card)}.row.off .lane b{background:var(--bad);border-radius:2px}.row.off .lane s{background:var(--bad)}.row.off .num{font-weight:600}
.axis{color:var(--soft);font-size:12px}.axis i{font-style:normal;transform:translateX(-50%)}.axis i:first-child{transform:none}.axis i:last-child{transform:translateX(-100%)}
@media(max-width:560px){td.want{display:none}th.want{display:none}.row{grid-template-columns:66px 1fr 66px}dl{grid-template-columns:1fr;gap:0}dd{margin-bottom:6px}}
</style></head><body><main>
<h1>电脑自动对打报告</h1><p class="soft">${esc(at.toLocaleString('zh-CN'))}，${long ? '仔细跑' : '快速跑'}，用了 ${Math.floor(secs / 60)} 分 ${secs % 60} 秒。全由电脑玩，不代表真人；“偏了”是值得看一眼，不一定是错。</p>
<div class="all"><table><tr><th></th><th>游戏</th><th>正常</th><th>看不准</th><th>偏了</th><th>坏了</th></tr>${games.map((g) => `<tr><td class="tagged">${tag(worst(g))}</td><td><a href="#${g.id}">${esc(g.name)}</a></td>${['ok', 'unsure', 'off', 'bad'].map((s) => `<td class="num">${count(g, s) || ''}</td>`).join('')}</tr>`).join('')}</table></div>
${games.map((g) => `<section id="${g.id}"><header><h2>${esc(g.name)}</h2>${tag(worst(g))}<span class="soft">npm run auto -- ${g.id}</span></header>
<table><tr><th></th><th>检查</th><th>结果</th><th class="want">算正常</th></tr>${['bad', 'off', 'unsure', 'ok'].flatMap((s) => g.checks.filter((c) => c.state === s)).map((c) => `<tr><td class="tagged">${tag(c.state)}</td><td>${esc(c.name)}${c.note ? `<div class="soft">${esc(c.note)}</div>` : ''}</td><td class="num">${c.got.includes('\n') ? `<pre>${esc(c.got)}</pre>` : esc(c.got)}</td><td class="want">${esc(c.want)}</td></tr>`).join('')}</table>
${g.facts.length ? `<dl>${g.facts.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` : ''}${g.charts.map(chart).join('')}</section>`).join('\n')}
</main></body></html>
`;
}
