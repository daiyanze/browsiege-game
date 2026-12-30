// Generates local test pages: a realistic article and a very heavy page.
import { mkdirSync, writeFileSync } from 'node:fs';
mkdirSync('games/city/test/fixtures', { recursive: true });

const img = (w, h, hue, label) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="hsl(${hue},55%,62%)"/><circle cx="${w * 0.3}" cy="${h * 0.4}" r="${Math.min(w, h) * 0.2}" fill="hsl(${hue + 40},70%,80%)"/><text x="50%" y="88%" text-anchor="middle" font-family="sans-serif" font-size="14" fill="#fff">${label}</text></svg>`)}`;

const lorem = 'The city never really sleeps, it only reloads. Every block here was once a paragraph, and every paragraph a promise that someone would scroll this far. Traffic flows down the gutters between columns, and the old moderators still patrol the comment districts at night.';
const zh = '这座城市从不真正入睡，它只是在刷新。这里的每一栋楼都曾是一段文字，每一条街都是排版留下的空隙。流量沿着栏与栏之间的沟渠流淌，老版主们依旧在深夜巡逻评论区。';

let sections = '';
const names = ['起源', 'History', '地理与街区', 'Economy', '交通', 'Culture', '著名事件', 'See also'];
names.forEach((n, i) => {
  sections += `<h2 id="s${i}">${n}</h2>`;
  if (i % 2 === 0) sections += `<figure class="thumb ${i % 4 ? 'left' : 'right'}"><a href="media/photo${i}.html"><img src="${img(260, 180, i * 45, 'Photo ' + i)}" width="260" height="180" alt="街景照片 ${i}"></a><figcaption>图 ${i}：一条典型的街道</figcaption></figure>`;
  for (let k = 0; k < 4; k++) sections += `<p>${k % 2 ? zh : lorem} <a href="wiki/topic-${i}-${k}.html">Related topic ${i}.${k}</a> ${lorem} <a href="#s${(i + 3) % names.length}">跳到「${names[(i + 3) % names.length]}」</a>。${zh}</p>`;
  if (i === 2) sections += `<div class="ad-slot" style="width:728px;height:90px;background:#ffe9a8;margin:16px auto;display:flex;align-items:center;justify-content:center">限时优惠！点击领取 999 金币</div>`;
  if (i === 4) sections += `<div class="gallery">${[0, 1, 2, 3, 4, 5].map((g) => `<img src="${img(150, 110, g * 60, 'G' + g)}" width="150" height="110" alt="画廊 ${g}">`).join('')}</div>`;
  if (i === 5) sections += `<iframe title="Advertisement" width="300" height="250" style="border:0;float:right;margin:8px" srcdoc="<body style='margin:0;background:#fbd'>AD</body>"></iframe>`;
});

const article = `<!doctype html><html lang="zh"><head><meta charset="utf-8"><title>像素城 - 维基百科风格测试页</title>
<style>
body{margin:0;font:16px/1.7 Georgia,'Songti SC',serif;color:#202122;background:#fff}
header{position:sticky;top:0;background:#f8f9fa;border-bottom:1px solid #a2a9b1;padding:8px 24px;display:flex;gap:16px;align-items:center;z-index:5}
header input{padding:6px 10px;width:260px} header button{padding:6px 12px}
.wrap{display:grid;grid-template-columns:200px 1fr;max-width:1200px;margin:0 auto}
nav{padding:24px 12px;font:14px sans-serif} nav a{display:block;padding:3px 0;color:#36c}
main{padding:24px 32px;min-width:0} h1{font-weight:400;border-bottom:1px solid #a2a9b1} h2{font-weight:400;border-bottom:1px solid #a2a9b1;margin-top:32px}
a{color:#36c} .thumb{margin:6px 0 12px 20px;border:1px solid #c8ccd1;padding:4px;background:#f8f9fa;font:13px sans-serif}
.thumb.right{float:right}.thumb.left{float:left;margin:6px 20px 12px 0} figcaption{padding:4px}
.gallery{display:flex;gap:10px;flex-wrap:wrap;margin:12px 0}
.infobox{float:right;width:270px;border:1px solid #a2a9b1;background:#f8f9fa;margin:0 0 16px 24px;font:13px sans-serif;padding:8px}
form.fb{border:1px solid #c8ccd1;padding:16px;margin:24px 0;clear:both} form.fb input,form.fb textarea{display:block;margin:6px 0 12px;padding:8px;width:320px}
footer{clear:both;border-top:1px solid #a2a9b1;padding:24px;font:13px sans-serif;display:flex;gap:18px;flex-wrap:wrap}
</style></head><body>
<header><strong>WikiTown</strong><form onsubmit="window.__submitted=true;return false"><input name="q" placeholder="搜索像素城"><button type="submit" onclick="window.__clicked=(window.__clicked||0)+1">搜索</button></form><a href="login.html">登录</a></header>
<div class="wrap"><nav>${names.map((n, i) => `<a href="#s${i}">${n}</a>`).join('')}<a href="https://example.org/other">外部站点</a><a href="random.html">随机页面</a></nav>
<main><h1>像素城（Pixel City）</h1>
<div class="infobox"><img src="${img(254, 170, 200, 'Skyline')}" width="254" height="170" alt="像素城天际线"><p>人口：约 4,096 个节点</p><p>建立：DOMContentLoaded</p><button onclick="window.__clicked=(window.__clicked||0)+1">关注</button> <button onclick="window.__clicked=(window.__clicked||0)+1">分享</button></div>
<p><b>像素城</b>是一座建立在文档流之上的城市。${zh} ${lorem}</p>${sections}
<form class="fb" onsubmit="window.__submitted=true;return false"><h3>留言</h3><label>邮箱<input type="email" name="email" placeholder="you@example.com"></label><label>内容<textarea name="msg" rows="3" placeholder="说点什么"></textarea></label><button type="submit">提交</button></form>
</main></div>
<footer>${Array.from({ length: 14 }, (_, i) => `<a href="footer/link${i}.html">页脚链接 ${i}</a>`).join('')}</footer>
</body></html>`;
writeFileSync('games/city/test/fixtures/article.html', article);
writeFileSync('games/city/test/fixtures/random.html', article.replace('像素城（Pixel City）', '随机页面').replace('<title>像素城', '<title>随机'));

// Heavy page: roughly 25,000 elements, 900 images, big tables and long lists.
let heavy = `<!doctype html><html><head><meta charset="utf-8"><title>Heavy page</title><style>body{font:14px/1.5 sans-serif;margin:0;padding:16px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:14px}.card{border:1px solid #ddd;padding:6px}.card img{width:100%;height:90px;display:block}
table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:2px 6px}</style></head><body><h1>Heavy marketplace</h1>`;
for (let s = 0; s < 6; s++) {
  heavy += `<h2>Aisle ${s}</h2><div class="grid">`;
  for (let i = 0; i < 150; i++) heavy += `<div class="card"><a href="item/${s}-${i}.html"><img src="${img(130, 90, (i * 13 + s * 50) % 360, s + '-' + i)}" alt="item ${i}"></a><div><span class="name">Item <b>${i}</b></span> <span class="price">$${i}.99</span></div><button>Add</button></div>`;
  heavy += `</div><table><tbody>`;
  for (let r = 0; r < 220; r++) heavy += `<tr><td>${r}</td><td><a href="row/${s}-${r}.html">Row ${r} link</a></td><td><span>alpha</span> <span>beta</span> <em>gamma</em></td><td>${lorem.slice(0, 60)}</td></tr>`;
  heavy += `</tbody></table>`;
}
heavy += `</body></html>`;
writeFileSync('games/city/test/fixtures/heavy.html', heavy);
// Small page for the slanted view: one case per rule about walls.
const tilt = `<!doctype html><html><head><meta charset="utf-8"><title>Tilt</title><style>
body{margin:0;font:16px/1.5 sans-serif;background:#fff;height:2600px;position:relative}
header{position:sticky;top:0;height:56px;background:#223;color:#fff;z-index:5}
.a{position:absolute}img{display:block}#card{width:260px;height:180px;background:#f4f4f8;border:1px solid #ccd}
#plain{border:0;background:none;padding:0}</style></head><body><header>Sticky header</header>
<img class="a" id="pic" style="left:100px;top:200px" width="300" height="200" src="${img(300, 200, 20, 'pic')}">
<img class="a" id="tight" style="left:480px;top:200px" width="200" height="140" src="${img(200, 140, 120, 'tight')}"><div class="a" style="left:480px;top:350px;width:200px">Caption right below the picture</div>
<img class="a" id="above" style="left:760px;top:200px" width="160" height="120" src="${img(160, 120, 200, 'above')}"><img class="a" style="left:760px;top:334px" width="160" height="120" src="${img(160, 120, 240, 'below')}">
<div class="a" id="card" style="left:560px;top:520px">A card with some text</div>
<button class="a" id="btn" style="left:900px;top:560px;width:120px;height:40px">Button</button><button class="a" id="plain" style="left:900px;top:660px">Plain</button>
<img class="a" id="hero" style="left:100px;top:900px" width="700" height="300" src="${img(700, 300, 300, 'hero')}"><h1 class="a" style="left:160px;top:1000px;margin:0">Title on a picture</h1>
<img class="a" id="framed" style="left:860px;top:900px" width="240" height="200" src="${img(240, 200, 80, 'framed')}"><div class="a" style="left:860px;top:900px;width:238px;height:198px;border:1px solid #99a"><span></span></div>
<img class="a" id="low" style="left:320px;top:1500px" width="500" height="220" src="${img(500, 220, 60, 'low')}">
</body></html>`;
writeFileSync('games/city/test/fixtures/tilt.html', tilt);
console.log('fixtures written');
