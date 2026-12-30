# 补丁日（回合制英雄策略，小样）

一张地图，弹窗城对系统城，你和一个电脑对手。英雄带兵探图、占矿、捡东西，城里每天建一样，每七天是“补丁日”，长一批新兵。遇上敌人进六角格战场，自己指挥每一队。占下对方的城就赢；没有城又没有英雄（或没有城超过七天）就输。代码在 `games/patch/src/`，只用引擎和 `shared/content/` 的图。

- `bun build.mjs --patch` 只生成 `dist/patch/`（`index.html` 和 `patch.js`），直接打开就能玩。
- 规则不碰网页：`data.ts` 是全部数值，`world.ts` 生成地图（地形固定，守兵和宝物按种子变；两边必须对称，路也是），`rules.ts` 是天数、城、英雄、行走，`hex.ts` 和 `battle.ts` 是战场，`ai.ts` 是电脑。所有操作都走 `Game.order()` 和 `Battle.act()`，人和电脑一样。`GameState` 能整个存成 JSON，自动存档就是它。
- `Party.town` 是城所在的格子，不是哪一方：一方占了两座城时，按“哪一方”会找错城。
- 电脑看得见整张地图，不受迷雾限制。三档难度只改它的收入：70%、100%、135%。
- 画面：`mapview.ts` 大地图，`arena.ts` 战场（竖屏时整个转成上下对阵），`art.ts` 画法，`main.ts` 页面和操作，`words.ts` 五种语言（每条按中、英、法、德、葡用 `|` 隔开）。
- 手机：点一下看路线或结果，再点一下执行，拖动看图，两指缩放。键盘和手柄的键位写在屏幕提示里，`main.ts` 的 `keydown` 和 `command()` 是全部对应。
- 调平衡：`bunx esbuild games/patch/tools/balance.ts --bundle --format=esm --outfile=/tmp/balance.mjs && bun /tmp/balance.mjs 32 1`，电脑打电脑，后两个数是局数和难度。改数值后要看两座城、八个英雄的胜率。先走的一方明显占便宜（128 局赢 90 局），玩家总是先走。
- 测试：`bun games/patch/test.mjs`，加 `rules`、`looks`、`touch`、`mouse`、`keys` 或 `pad` 只跑一部分，可以同时跑。后四个各用一种操作真的走、建、打、过天，再攻下城。`window.patch.rate` 让动画走快。
- 没做：英雄职业、部队单独走、另外两座城、随机地形、联机、官网入口。真手机、Safari、真手柄没测过，译文没请母语者看过。
