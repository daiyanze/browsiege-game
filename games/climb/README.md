# 回到顶部（24 人往上爬竞速）

从网页最底下跳上去、爬上去，比谁最先到顶，名字暂定。2 到 24 人，除玩家外都是电脑；能选 10、20、30、50 层，四档电脑难度，以及“第一个人到顶后其他人还剩 10 秒”开或关。36 个角色只换样子。五种语言都写在 `words.ts`，外文名 Back to Top 只写在那里的 `NAME`；键盘、手柄和手机触屏都能玩。

- `bun build.mjs --climb` 只生成 `dist/climb/`（`index.html` 和 `climb.js`），直接打开就能玩。
- `games/climb/src/data.ts` 是全部数值和手工做的楼层 `PLANS`；`tower.ts` 按种子把楼层拼成塔，并算出从每块平台能去哪里；`sim.ts` 是规则；`bots.ts` 是电脑；`render.ts`、`sound.ts`、`words.ts`、`main.ts` 是画面、声音、文字、页面和操作。
- 规则和“打下线”一样分开写：所有人只通过 `Input` 行动，每步 1/60 秒，随机只来自种子，同一个种子得到同一局。
- 加楼层：在 `PLANS` 加一条，`h` 为 300 的平台是下一层的落脚处，绳子的上端必须正好在一块平台上。加完跑 `bun games/climb/test.mjs floors`，它把每一层和其他每一层两两叠起来（含左右镜像、最窄的高层），确认不用往下走就能上去。
- 第 11 层起才有会动的平台和“展开”弹簧，第 16 层起才有掉落的弹窗。每 5 层一整层实地。
- 一次离地最多跳两次，落地或抓住绳子才恢复。两跳最高约 265，够不到 300 高的一整层。
- 电脑和玩家跑跳完全一样，难度只改 `skill`：反应快慢、跳歪的次数、认不认得近路。调难度看 `LEVELS`，再跑 `bun games/climb/tools/balance.mjs [局数] [层数] [难度 0-3] [替身水平 0-1] [人数]`，全由电脑跑，不代表真人。改完更新 `main.ts` 的 `PACE`，设置界面用它估计时间。
- 官网卡片的录像：`bun games/climb/tools/film.mjs <文件夹>`，八秒，每种语言一份。官网用 `<html data-hall>` 写“返回列表”去的地址。
- 时间限制打开时，真人全到顶后也要等完 10 秒，从大厅打开（App 里都是）和朋友一起玩都一样；关掉时真人到齐就结束。手柄提前看结果用上键位（north），不用跳跃键，否则到顶后还在按跳会把倒数跳掉。
- 菜单是试用：只有这一款不用 `shared/content/menu.ts`，改用 npm 包 `dicranum` 的 `dicranum/game`（标签写法，`src/menu.tsx`），样子和键位照旧。颜色在 `src/menu.css`，由 `pageOf` 连同包里的样式一起打进页面（`data-bundle`）。菜单的页面开着才在网页里，所以 `#pause`、`#done` 这些不能一开始就找好留着用：音乐因此用 `music.scene`，不用 `music.page`。按键先给菜单（`main.ts` 里在 `inputs` 之前的监听），菜单用掉的返回键和打开操作页的键不再给引擎，不然会各退一次；Mod 的列表自己听键盘，开着时菜单不听。
- 测试：`bun games/climb/test.mjs`，加 `rules`、`floors` 或 `page` 只跑一部分。菜单另有 `bun games/climb/menu.test.mjs`，查的和 `test/menus.mjs`、`settings.mjs`、`guide.mjs`、`choice.mjs` 查别的游戏的一样；`SHOTS=<文件夹>` 留截图。真手机、Safari 和真手柄没测过。

## Mod

标题页点“Mod”，可以玩样例，也可以打开自己的 `.js` 或 `.json` 文件。怎么写、怎么接见根目录 README 的“每款游戏都能加 Mod”。

- 样例在 `games/climb/mods/`：`gusts.js`（阵风：每 8 秒来一阵上升风，领先的人吹得少一点），`springs.json`（弹簧楼：四种新楼层，几乎每层都有弹簧，第一名到顶后还有 20 秒）。
- 能改的数值：限时、走跳、弹簧和碎块、弹窗、楼层。每一项的范围写在 `src/mods.ts` 的 `KIND`，超出范围的文件会被退回，并说明哪里不对。
- 能写的规则：用 `Climb.mod({ … })` 交出去，函数放在 `on` 里，有 `start`、`second`、`done`、`stomp`、`hit`。每个函数第一个参数是 `game`，能读什么、能做什么写在同一个文件的 `RULES`。
- 测试：`bun build.mjs --climb && bun test/mods.mjs climb`。
