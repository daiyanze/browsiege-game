# 谁是队友（四人扑克）

玩法是延边红十：拿到两张红色 10 的人是一队，牌打出来之前谁也不知道。你对三个电脑，三档难度，五种语言。官网用 `<html data-hall>` 写“返回列表”去的地址。规则和出处见方案文档。

- `bun build.mjs --partners` 只生成 `dist/partners/`（`index.html` 和 `partners.js`），直接打开就能玩。
- `games/partners/src/rules.ts` 是规则，`bots.ts` 是电脑，`words.ts` 是五种语言的文字和规则页，`main.ts` 是牌桌、操作和节奏。牌用网页元素画，J、Q、K 是我们的动物。随机数、声音、存档和主循环用 `shared/engine/`。
- 牌桌照“全选”做，两款共用 `shared/content/table.ts`（桌子、木框、椅子、坐姿、手臂、“牌桌样式”页，文字在 `table-words.ts`）和 `shared/content/hands.ts`（每种动物的手），改它们两款都会变，两款的测试都要跑。
- 座位和手牌和“最大化”共用：`shared/content/seats.ts` 画坐着的动物、手里的牌背和出牌动作（座位数、朝向和动作由游戏传入，三人桌用 `THREE_SEATS`），`hand.ts` 是我的手牌（点、滑动、方向键、手柄选牌，竖屏分两排），`cards.css` 是牌桌页面的样式，`page.html` 用 `data-from` 引入，构建时填进去。改它们要跑两款的测试。这一桌：你在下面，左、右、对面各坐一只动物，手里的牌背张数就是剩下的张数；出牌伸一只手，炮、轰、双红十、叉、勾两只手一起，不要就敲一下桌子。位置只由 `games/partners/page.html` 的 CSS 定，左右两位的左右位置按桌边算。竖屏时桌子要够窄，两边才坐得下。
- 还没定死的规则在 `HOUSE`：龙和双龙最少多长、每人几分，`shuffles` 是洗几次牌再挑最平常的一副（1 是完全随机，约一半的手牌有三张一样的；现在是 5，约三分之一）。
- 叉和勾是单张之后的两个阶段 `fork`、`hook`，只问拿着同样牌的那一个人。
- 双黑十管住双红十之后，这一轮马上结束，谁都不能再管，由出双黑十的人接着出（他出完了就轮到下一个有牌的人）。
- 每个座位只能拿到 `view()` 给的内容，电脑也一样，所以不会偷看。以后联机也只发这个，不能把整个状态 `s` 发给别人。
- 本来能亮、能揪、能叉却没做的人，不能让别人看出来：`isPublic()` 为假的不显示，也不占时间。
- 难的电脑按看到的牌随机猜 16 种发法，把每种打到底再选；普通只看自己的牌要几轮出完。
- 调平衡：`bun games/partners/tools/balance.mjs [局数] [水平] [水平]`，每副牌换座位打两次。
- 官网卡片的录像：`bun games/partners/tools/film.mjs <文件夹> [语言]`，先要 `--partners` 构建。
- 测试：`bun games/partners/test.mjs`，加 `rules` 或 `page` 只跑一部分。

## Mod

标题页点“Mod”，可以玩样例，也可以打开自己的 `.js` 或 `.json` 文件。怎么写、怎么接见根目录 README 的“每款游戏都能加 Mod”。

- 样例在 `games/partners/mods/`：`alms.js`（拉一把：每有一人出完，手牌最多的人扔掉最小的两张；出炸弹的人捡回一张），`wild.json`（随缘发牌：只洗一次牌，炸弹更多；两对就能连对，每个没出完牌的人算两分）。
- 能改的数值：手里还有牌的人算几分、顺子和连对最少几张、洗几次牌。每一项的范围写在 `src/mods.ts` 的 `KIND`，超出范围的文件会被退回，并说明哪里不对。
- 能写的规则：用 `Partners.mod({ … })` 交出去，函数放在 `on` 里，有 `start`、`shown`、`raised`、`play`、`fork`、`hook`、`pass`、`lead`、`out`、`over`。每个函数第一个参数是 `game`，能读什么、能做什么写在同一个文件的 `RULES`。
- 测试：`bun build.mjs --partners && bun test/mods.mjs partners`。
