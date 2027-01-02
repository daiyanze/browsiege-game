# 两人棋类的公用部分

国际象棋、中国象棋、五子棋共用。标题、对局、暂停、结束、悔棋、提和、认输、两人同屏、联机、存档、字节币、记分牌、Mod 都在这里，每款只写规则、棋力、画法和文字。

一款游戏要有：

| 文件 | 写什么 |
| --- | --- |
| `src/game.ts` | 导出 `game: BoardGame`（见 `game.ts`）：规则和电脑怎么想。不碰页面，它会另外打包进 Worker。写 `expert: true` 就多一档“高手”，`think` 收到的 `level` 是 3 |
| `src/look.ts` | 导出 `look: Look`（见 `view.ts`）：棋盘和棋子怎么画，标记用什么颜色 |
| `src/words.ts` | 五种语言的 `BoardWords`（见 `words.ts`） |
| `src/online.ts` | `export const online = together(game)` |
| `src/mods.ts`、`src/mod.ts` | 开放什么给 Mod。规则一类用 `on: boardHooks()` |
| `src/main.ts` | 先 `import { mod } from './mod'`，再 `saving`，最后 `boardPage({ ... })` |
| `page.html` | 只有标题、`data-from="shared/board/board.css"` 和 `data-from="shared/content/settings.css"` 两个空样式、自己的颜色、脚本 |
| `build.mjs` | `export default () => makeBoard('<代号>')` |

约定：

- 格子是一个数：行 × 列数 + 列，第 0 行在后手（1）那边。`at(格)` 正数是先手的子，负数是后手的，绝对值不超过 31。
- 一步是游戏自己编的非负整数。从同一格到同一格有几步可选时（升变），页面会弹出选择。落子的 `from` 给 -1。
- 页面和存档里 3 是“两人同屏”，后来加的“高手”是 4，旧存档不用换；交给 `think` 和联机的是 0 到 3。
- `tune.mjs` 让电脑自己下棋来调棋子和位置的数值，象棋和国际象棋各有 `tools/tune.mjs` 用它。
- `think` 按看过的局面数停，不看时钟；`share` 小于 1 时照比例少看。它在引擎的 `Thinker` 里运行，不能开 Worker 的页面和装了 Mod 时在网页上少想一点。
- 画面按前后两个局面对比来动，所以一步可以动几个子。
- 悔棋是从头重放 `log`。Mod 摆的子也记在 `log` 里，是负数。
- 可选的：`boardPage` 的 `skins`（几套棋子外观，标题页多一组选择），`Position.row()` 和 `Look.row`（赢的那几格，不写 `Look.row` 就画圈），`Position.barred()`（看着能走其实不能走的空格和原因），`BoardGame.variants`（几种规则）。
- 棋盘铺满整个窗口（不写就和以前一样）：`boardPage` 写 `full: true`，`look` 写 `stretch`（格子最多比正方形长多少倍，正方形棋盘写 1）。这时 `look.board` 多收到一个 `Field`：格子宽 `ux`、高 `uy`，窗口四边和中间空地的上下边，底色要自己画满整个窗口。名牌和按钮浮在上面：横屏在两侧，竖屏在上下。
- 动物的手（不写就没有）：`boardPage` 写 `hand: (h) => [handOf(h), armOf(h)]`（`shared/content/hands.ts`）。“设置”里会自动多一项“动物的手”，默认关（Grant 觉得挡棋盘，2027-01-01），对局中也能改，选择会记住；测试里写 `window.<代号>.hands = true` 打开。手从走棋那一方伸进来，拿起棋子，放下，再缩回去，拖着走时也握着；落子和吃子的声音等放下才响。系统设成减少动态效果时没有手。从棋盘外落子的，手拿着棋子一起伸进来。
- `look.reach` 是棋子连同伸出来的部分有多大（最多 1.6 格），`look.sides(who, faces)` 在开局和标题页选动物时收到两边是谁和他们的图，象棋用来画将帅。`look.under` 在棋盘上、棋子下面画东西。
- 一局短的游戏要在 `online.test.mjs` 里导出 `early`（走几步以后弄乱一边，默认 300），不然那时已经下完，`test/online.mjs` 会报没修好。
- 测试里能用 `window.<代号>`：`match`、`start()`、`tap(格, 直接落)`、`act()`、`set({ log })`。
