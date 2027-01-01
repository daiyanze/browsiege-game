# 分屏（中国象棋）

外文名 Split Screen，两个名字都是暂定的。棋盘是两个隔河相对的浏览器窗口。可以对电脑（三档难度）、两人同屏，或和同一个局域网里的朋友下。五种语言。还没放进大厅和 App。

- `bun build.mjs --xiangqi` 生成 `dist/xiangqi/`（`index.html` 和 `xiangqi.js`），直接打开就能玩。
- 页面、操作、悔棋、提和、联机、存档都在 `shared/board/`，和国际象棋、五子棋是同一份，改了三款都要测。这里只有象棋自己的：`src/rules.ts` 规则，`search.ts` 电脑，`look.ts` 画法，`notes.ts` 记谱，`words.ts` 五种语言的文字和规则页，`coins.ts` 字节币。
- 棋盘铺满整个窗口，格子按窗口拉长，名牌和按钮浮在上面。在“设置”里打开“动物的手”（默认关）后，走棋那一方的手会伸进来拿起棋子再放下。两样都是 `shared/board/` 的可选项。
- 每种棋子有自己的造型（`look.ts` 的 `DRESS`）：将帅戴王冠，脸是双方选的动物；士戴官帽，象有耳朵和鼻子，马有鬃毛，车有城垛和轮子，炮有炮筒和引线，兵卒戴盔拿矛。
- 棋子有“汉字”和“图案”两套，图案下面也有小字。中文默认汉字，其他语言默认图案。
- 记谱中文是“炮二平五”，其他语言是 `C2=5`（K 将帅、A 士、B 象、N 马、R 车、C 炮、P 兵）。

## 规则上的取舍

- 没被将军但一步也走不了（困毙），算输。
- 同样的局面出现三次就停：一方每步都在将军，判这一方输；其他情况都算和棋。**长捉也算和棋**，没有照比赛规则判负，因为各家规则不同，也很难用一句话讲清。
- 双方各走 60 步没有吃子算和棋，数值在 `HOUSE.slow`。双方都没有马、车、炮、兵时立刻和棋。
- 20 步以后，电脑觉得自己不占优才同意和棋。悔棋电脑都同意，联机时要对方点头。

## 电脑

`think` 按看过的局面数停，不看时钟，所以同样的局面、同样的种子，走法总是一样。三档在 `SKILLS`：看多少局面、最多看几步、每步加多少随机。困难在一台普通机器上大约半秒。它在 Worker 里想；装了 Mod 时没有 Worker，就在页面上想，并且少想一些。

调平衡：`bun games/xiangqi/tools/balance.mjs [局数] [一方水平] [另一方水平]`，水平 0 到 2，-1 是总走第一步能走的。也在 `bun run auto xiangqi` 里。

## 测试

- `bun games/xiangqi/test.mjs`，加 `rules`、`bots`、`page`、`keys`、`pad`、`touch` 或 `words` 只跑一部分，几份能同时跑；`words` 后面加语言只跑一种。
- `bun test/online.mjs xiangqi` 和 `bun test/two.mjs xiangqi`（加 `--touch`、`--pad`）测联机。
- 真手机、Safari、真手柄和两台真机器联机都没测过。

## Mod

标题页点“Mod”，可以玩样例，也可以打开自己的 `.js` 或 `.json` 文件。怎么写、怎么接见根目录 README 的“每款游戏都能加 Mod”。

- 样例在 `games/xiangqi/mods/`：`cannons.json`（大炮日：两匹马换成炮，兵卒可以后退），`recruit.js`（小兵升职：兵卒走到对方底线就变成车）。
- 能改的数值：开局怎么摆（`setup`，十行，每行九个字母，小写是黑方，点是空格，双方各一个将帅且在九宫里，摆得不对就用原来的）、象能不能过河、兵卒能不能后退、多少步没吃子算和棋。范围写在 `src/mods.ts` 的 `KIND`。
- 能写的规则：用 `Xiangqi.mod({ … })` 交出去，函数放在 `on` 里，有 `start(game)`、`move(game, side, from, to, code)`、`take(game, side, to, code)`、`over(game, winner)`。`game` 能读 `turn`、`count`、`at(格)`，能用 `put(格, 子)` 摆子或拿走子（不能动将帅），能 `say(文字)`。
- 测试：`bun build.mjs --xiangqi && bun test/mods.mjs xiangqi`。
