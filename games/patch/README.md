# 加载更多（回合制英雄策略，小样）

一张地图，弹窗城对系统城，你和一个电脑对手。英雄带兵探图、占矿、捡东西，城里每天建一样，每七天是“补丁日”，长一批新兵。遇上敌人进六角格战场，自己指挥每一队。占下对方的城就赢；没有城又没有英雄（或没有城超过七天）就输。代码在 `games/patch/src/`，只用引擎和 `shared/content/` 的图。

- `bun build.mjs --patch` 只生成 `dist/patch/`（`index.html` 和 `patch.js`），直接打开就能玩。
- 规则不碰网页：`data.ts` 是全部数值，`world.ts` 生成地图（地形固定，守兵和宝物按种子变；两边必须对称，路也是），`rules.ts` 是天数、城、英雄、行走，`hex.ts` 和 `battle.ts` 是战场，`ai.ts` 是电脑。所有操作都走 `Game.order()` 和 `Battle.act()`，人和电脑一样。`GameState` 能整个存成 JSON，自动存档就是它。
- `Party.town` 是城所在的格子，不是哪一方：一方占了两座城时，按“哪一方”会找错城。
- 电脑看得见整张地图，不受迷雾限制。三档难度只改它的收入：70%、100%、180%。
- 画面：`mapview.ts` 大地图，`arena.ts` 战场（竖屏时整个转成上下对阵），`art.ts` 画法，`main.ts` 页面和操作，`words.ts` 五种语言（每条按中、英、法、德、葡用 `|` 隔开）。
- 手机：点一下看路线或结果，再点一下执行，拖动看图，两指缩放。键盘和手柄的键位写在屏幕提示里，`main.ts` 的 `keydown` 和 `command()` 是全部对应。
- 调平衡：`bun run auto patch`，或单独跑 `bun games/patch/tools/balance.mjs [局数] [难度 0-2] [turns|still]`，电脑打电脑，`turns` 是两边轮流先走，`still` 是玩家只过天。改数值前后各跑一次。先走的一方占一点便宜，网页里玩家总是先走。
- 字节币：`coins.ts`，按打掉的兵值多少钱给，赢了另加奖励。`Player.beat` 记着打掉的总数，每次存档时付新增的。脚本里真人一局的时长是估的。打完一局记进记分牌，认输不记。
- 测试：`bun games/patch/test.mjs`，加 `rules`、`looks`、`touch`、`mouse`、`keys` 或 `pad` 只跑一部分，可以同时跑。后四个各用一种操作真的走、建、打、过天，再攻下城。`window.patch.rate` 让动画走快。
- 没做：英雄职业、部队单独走、另外两座城、随机地形、官网入口。真手机、Safari、真手柄没测过，译文没请母语者看过。

## Mod

标题页点“Mod”，可以玩样例，也可以打开自己的 `.js` 或 `.json` 文件。怎么写、怎么接见根目录 README 的“每款游戏都能加 Mod”。

- 样例在 `games/patch/mods/`：`boom.json`（繁荣补丁：开局资源多，收入翻倍，每天走得更远，兵长得更快），`mail.js`（每日邮件：每天双方各收到一样资源；补丁日各得 5 个验证码兵）。
- 能改的数值：英雄多少钱、最多几个、一天走几步、视野、兵种、英雄、技能、建筑和收入。每一项的范围写在 `src/mods.ts` 的 `KIND`，超出范围的文件会被退回，并说明哪里不对。
- 能写的规则：用 `PatchDay.mod({ … })` 交出去，函数放在 `on` 里，有 `start`、`day`、`patch`、`take`、`fight`、`beaten`、`level`、`town`。每个函数第一个参数是 `game`，能读什么、能做什么写在同一个文件的 `RULES`。
- 测试：`bun build.mjs --patch && bun test/mods.mjs patch`。
