# 两人棋类的公用部分

国际象棋、中国象棋、五子棋共用。标题、对局、暂停、结束、悔棋、提和、认输、两人同屏、联机、存档、字节币、记分牌、Mod 都在这里，每款只写规则、棋力、画法和文字。

一款游戏要有：

| 文件 | 写什么 |
| --- | --- |
| `src/game.ts` | 导出 `game: BoardGame`（见 `game.ts`）：规则和电脑怎么想。不碰页面，它会另外打包进 Worker |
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
- `think` 按看过的局面数停，不看时钟；`share` 小于 1 时照比例少看。
- 画面按前后两个局面对比来动，所以一步可以动几个子。
- 悔棋是从头重放 `log`。Mod 摆的子也记在 `log` 里，是负数。
- 测试里能用 `window.<代号>`：`match`、`start()`、`tap(格, 直接落)`、`act()`、`set({ log })`。
