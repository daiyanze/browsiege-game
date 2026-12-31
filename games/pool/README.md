# 清空回收站（台球）

美式 9 球、中式八球（Heyball）和斯诺克，俯视和 3D 随时切换。能和电脑打，也能两个人用同一台设备打。

- `bun build.mjs --pool` 只生成 `dist/pool/`（`index.html` 和 `pool.js`），直接打开就能玩。
- `games/pool/src/data.ts` 是球桌尺寸、物理常数和难度；`table.ts` 算库边和袋口；`physics.ts` 是球怎么滚、怎么碰；`rules.ts` 是三种规则；`bots.ts` 是电脑；`view.ts`、`sound.ts`、`words.ts`、`main.ts` 是画面、声音、文字、页面和操作。
- 物理用米、秒、弧度，每秒 400 步，步内按准确的相碰时刻算。x 沿球桌长边，负的一头是开球那头；y 向 x 的右手边。画面里 10 个单位是 1 米。同样的球形和同样的一杆，结果总是一样。
- 规则只有一份状态 `State`，是纯数据。页面和电脑都只调用 `shoot`、`choose`、`place`、`call`，以后做联机也从这里接。
- 两种视角是同一个镜头，只是站的地方不同。滚动的球用引擎的 `Balls`。
- 和规则书不同的地方：中式八球在没分组时一杆打进两组球，仍算没分组；没有球进袋也没有球碰库算犯规（规则书写了“必须”，但没列进犯规表）；不做跳球。
- 弹性和阻力照公开的测量值定（https://drdavepoolinfo.com/?p=2349 ）：库边恢复系数 0.8，袋口橡胶 0.5，滚动阻力 0.0105。球速照 https://drdavepoolinfo.com/?p=2486 ：力度条一半约 4 英里每小时，拉满约 15。
- 碰撞声是真实录音，来源和授权见 `games/pool/assets/README.md`。台呢是代码画的斜纹羊毛布，见 `view.ts` 的 `weave`。
- 调电脑难度看 `LEVELS`，再跑 `bun games/pool/tools/balance.mjs [nine|eight|snooker|snooker6] [局数] [难度 0-2] [难度 0-2]`，电脑互打，不代表真人。
- 五种语言，文字在 `words.ts`，按页面的 `lang` 选；带名字的句子里，名字传 `null` 就是“你”。外文名 Empty Trash。没做：练习、回放、联机。
- 官网卡片的录像：`bun games/pool/tools/film.mjs <文件夹>`，八秒，每种语言一份。官网用 `<html data-hall>` 写“返回列表”去的地址。
- 微调：触屏和手柄时屏幕上有一对弯箭头（`#fine`），点一下转 `HAIR`（0.0008 弧度，约 0.05 度），按住 0.3 秒后慢慢连续转。手柄十字键左右、键盘 Shift 加左右方向键走同一段代码（`main.ts` 的 `fine`）。只用鼠标时不显示这对按钮，因为鼠标移回球桌就会重新瞄准。手柄的键名直接标在按钮、力度条和白球上，小屏幕也看得到。
- 测试：`bun games/pool/test.mjs`，加 `rules`、`mouse`、`camera`、`games`、`touch`、`pad` 或 `sizes` 只跑一部分，几部分可以同时跑。`sizes` 用五种语言在十二种屏幕尺寸上检查，改界面或文字后要跑。真手机、Safari 和真手柄没测过。
- 手机和平板：竖屏、横屏都能玩。触屏时点一下“爬”就抓住并自己往上爬，按“跳”松手；旁边有东西可爬时“爬”变蓝。触摸监听必须装在 `document.body` 上，只装在 `window` 上时 iPhone 不会把触摸送进 iframe。改界面或文字后跑 `page`，它用五种语言在八种屏幕尺寸上检查按钮有没有出屏或被挡住。

## Mod

标题页点“Mod”，可以玩样例，也可以打开自己的 `.js` 或 `.json` 文件。怎么写、怎么接见根目录 README 的“每款游戏都能加 Mod”。

- 样例在 `games/pool/mods/`：`ice.json`（冰面球桌：球滚得更远，库边更弹，袋口也大一些），`second.js`（再来一杆：没进球也没犯规时可以再打一杆，两边都一样）。
- 能改的数值：桌布和库边的摩擦和弹性、袋口多大、力气上限、电脑水平。每一项的范围写在 `src/mods.ts` 的 `KIND`，超出范围的文件会被退回，并说明哪里不对。
- 能写的规则：用 `Pool.mod({ … })` 交出去，函数放在 `on` 里，有 `start`、`shot`、`pot`、`foul`、`frame`。每个函数第一个参数是 `game`，能读什么、能做什么写在同一个文件的 `RULES`。
- 测试：`bun build.mjs --pool && bun test/mods.mjs pool`。
