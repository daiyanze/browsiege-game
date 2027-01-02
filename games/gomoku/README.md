# 五子棋

轮流往插线板上插插头，先把五个连成一线的赢。和电脑下（三档）、两人同屏、局域网两人。

棋子是双方所选动物的头，`src/heads.ts` 记着每只动物的头在图里的位置，加新动物时补一行。头像画小，四周留出棋子，标题页可以选不显示，这也是 Grant 要的。棋子中间和棋盘交叉点上都不画圆圈，这是 Grant 要的。连成三个以上会自己接上线。

- 构建：`bun build.mjs --gomoku`，结果在 `dist/gomoku/`。页面、悔棋、联机、存档都是三款棋共用的 `shared/board/`，见它的 README，这里只有规则、棋力、画法和文字。
- `src/data.ts` 是棋盘大小、几个算赢和三档电脑；`rules.ts` 是规则；`mind.ts` 是电脑看盘用的表和往后算，编译成 WebAssembly（`mind.wasm.ts`），改完要重新编译，见根目录 README“电脑的重活用 WebAssembly”；`bots.ts` 是按档位去问它；`look.ts` 是画法；`words.ts` 是文字。
- 两种规则：“自由”是五个以上都赢，没有限制。“黑棋禁手”是黑棋必须刚好五个，不能走三三、四四、长连；白棋没有限制。禁手点画叉，点了会说原因，所以黑棋不会误走而输（正式比赛里走了算输）。
- 三三要数“真的”活三：再下一个能成两头都空的四，而且那个点自己不是禁手，见 `rules.ts` 的 `foul`。
- 没做：换手开局（三手交换、五手两打）和计时。自由规则下先走的占便宜。
- 电脑先看有没有五，再找连续冲四的必胜，再往前算几步。按看过的局面数停，不看时钟，同样的局面和种子走法总一样。调难度改 `LEVELS`，再跑 `bun games/gomoku/tools/balance.mjs [free|renju] [局数] [档位] [档位|still]`，或者 `bun run auto gomoku`。电脑互打，不代表真人。
- `mind.ts` 的表和 `rules.ts` 是两套写法，测试 `bots` 用随机棋盘互相核对，改了一边要跑。
- 测试：`bun games/gomoku/test.mjs`，加 `rules`、`wasm`、`bots`、`page`、`keys`、`pad`、`touch` 或 `sizes` 只跑一部分，几部分可以同时跑。联机是 `bun test/online.mjs gomoku` 和 `bun test/two.mjs gomoku`。真手机、真手柄和 Safari 没测过。

## Mod

标题页点“Mod”，可以玩样例，也可以打开自己的 `.js` 或 `.json` 文件。怎么写、怎么接见根目录 README 的“每款游戏都能加 Mod”。

- 样例在 `mods/`：`tiny.json`（9×9 的棋盘，连成 4 个就赢），`unplug.js`（每下八步，最早插上的那个会掉下来）。
- 能改的数值：`size`（9 到 19）、`need`（4 到 6）和三档电脑 `minds`。
- 能写的规则：用 `Gomoku.mod({ … })` 交出去，函数放在 `on` 里，有 `start`、`move`、`take`、`over`，见 `shared/board/mods.ts`。
