# 关闭重复标签页（连连看）

找出两个一样的图标，用最多拐两个弯的线连起来，它们就关掉。限时，24 关，三档难度，每关最多三颗星。名字暂定，只写在 `src/words.ts` 的 `NAME`。

还没放进大厅和 App（`app/games.json`、`lobby/games.json`、`bays.json`），等 Grant 试玩后再定。

- `bun build.mjs --pairs` 只生成 `dist/pairs/`，直接打开就能玩。
- 连线可以走棋盘外面一圈。两个一样但连不上时会说明原因，不扣时间。没有能连的时候自动免费重排，重排后一定有能连的。
- 每关的变化写在 `src/data.ts` 的 `LEVELS`：消掉后其余的往哪边走（`move`，共九种方向，`turn` 是每消一对换一个），多少个还在加载（`cover`，消掉旁边的才显示），几个被图钉钉住（`pins`，不会动，后面的也过不去），缺哪些格（`mask`）。关卡说明在计时开始之前显示，点第一下就消失。
- 时间按对数算：`TIME`。连着消（间隔不超过 4 秒）从第三对起每对加 1 秒：`ROW`。
- 关卡横着写（长边最多 12 格，短边最多 8 格）。手机竖着拿时整张棋盘沿对角线翻过来画，规则不变，所以联机时横屏和竖屏的人做的是同一盘；“往下落”会显示成“往右靠”，由 `view.ts` 的 `seen` 换算。
- 图标 32 种，都在 `src/icons.ts` 里用路径画，没有图片文件。以后要加只能加在最后，再改 `ICONS`。
- `sim.ts` 是规则（每步 1/60 秒，随机只来自种子，状态 `s` 是纯数据），`bot.ts` 是代打，`view.ts` 画画面，`main.ts` 是页面。画面没有东西在动时不重画。
- 操作：手指或鼠标点；方向键或 W A S D 移动、回车或空格选中、Backspace 放开、H 提示、R 重排；手柄左摇杆或十字键移动、下键选中、右键放开、左键提示、上键重排。
- 存档 `pairs`：选的关、难度、每关最多几颗星。过了一关才开下一关；和朋友一起玩时每关都能选。
- 联机是 `race`：同一关、同一盘，先关完的赢，都没关完就比谁关得多。
- 调平衡：`bun games/pairs/tools/balance.mjs [每关局数] [average|good|slow|easy|hard|still]`。代打找一对要多久是估的，不是量真人得来的，真人试过后可能要改 `TIME`。
- 测试：`bun games/pairs/test.mjs`，加 `rules`、`keys`、`touch`、`pad` 或 `words` 只跑一部分。

## Mod

标题页点“Mod”，可以玩样例，也可以打开自己的 `.js` 或 `.json` 文件。怎么写、怎么接见根目录 README 的“每款游戏都能加 Mod”。

- 样例在 `games/pairs/mods/`：`twins.json`（满屏都一样：图案更少，时间也少一半），`restless.js`（自动刷新：每 20 秒整页重排一次，连着消 5 对多得一次提示）。
- 能改的数值：每对的时间、图案多少、连消、得分、提示和重排的次数、24 关各自的变化。范围写在 `src/mods.ts` 的 `KIND`。
- 能写的规则：用 `Pairs.mod({ … })` 交出去，函数放在 `on` 里，有 `start`、`second`、`pair`、`opened`、`shuffled`、`hint`、`late`。能读什么、能做什么写在同一个文件的 `RULES`。
- 测试：`bun build.mjs --pairs && bun test/mods.mjs pairs`。
