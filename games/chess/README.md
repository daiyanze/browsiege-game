# 未响应（国际象棋）

标准的国际象棋，外文名 Not Responding。把对方的国王逼到“未响应”就赢。和三档电脑下，两个人同一块屏幕下，或者和同一个局域网的朋友下，五种语言。

- `bun build.mjs --chess` 生成 `dist/chess/`（`index.html` 和 `chess.js`），直接打开就能玩。
- 页面、悔棋、提和、认输、联机、存档、字节币都在 [`shared/board/`](../../shared/board/README.md)，和另外两款棋共用。这里只有：
  - `src/rules.ts` 规则。格子从 a1 = 0 数到 h8 = 63，一步是一个数，里面有起点、终点和兵变成什么。
  - `src/bots.ts` 电脑。自己写的搜索，不用别人的引擎。只数看过多少个局面，不看时钟，所以同样的局面、档位和种子在每台设备上走法都一样。
  - `src/game.ts` 把上面两个转成公用部分要的样子。那边的格子从左上角数起，两种数法在这里换。
  - `src/art.ts` 棋子的画，`src/look.ts` 棋盘，`src/coins.ts` 一步值几个字节币，`src/words.ts` 文字和规则页。
- 规则全：王车易位、吃过路兵、兵升变（四选一），逼和、三次重复、五十回合、子力不足都自动判和，不用玩家提出。
- 三档：轻松只看一步，会看错，四分之一的时候随手走；普通看三步；困难看 25 万个局面，这里的机器上一步约一秒。普通和困难会走常见开局。
- 改规则后一定要跑 `rules`：它数出几个局面后面一共有多少种走法，和公认的数字比，少一种规则都对不上。
- 调平衡：`bun games/chess/tools/balance.mjs [局数] [一方水平] [另一方水平]`，水平 0 到 2，-1 是随便走。也在 `bun run auto chess` 里。
- 测试：`bun games/chess/test.mjs`，加 `rules`、`bots`、`page`、`keys`、`pad`、`touch` 或 `words` 只跑一部分，几份能同时跑；联机是 `bun test/online.mjs chess` 和 `bun test/two.mjs chess`。真手机、Safari 和真手柄没测过。
- 还没放进大厅和 App。

## Mod

标题页点“Mod”，可以玩样例，也可以打开自己的 `.js` 或 `.json` 文件。怎么写、怎么接见根目录 README 的“每款游戏都能加 Mod”。

- 样例在 `games/chess/mods/`：`hill.json`（抢首页：国王走到正中间四格就赢，三次将军也赢），`undo.js`（撤销删除：马或象被吃掉，就在自己的第二排补回一个兵）。
- 能改的：开局怎么摆、多少回合判和、重复几次判和、能不能易位、兵第一步能不能走两格、能变成什么、占中间算不算赢、几次将军算赢。范围写在 `src/mods.ts` 的 `KIND`。
- 能写的规则：用 `Chess.mod({ … })` 交出去，函数放在 `on` 里，有 `start`、`move`、`take`、`over`，能读什么、能做什么见 `shared/board/mods.ts`。棋子的数：1 兵、2 马、3 象、4 车、5 后、6 王，黑方是负数。
- 开了 Mod 时电脑在页面里想，不在 Worker 里，所以想得少一些。
