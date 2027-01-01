# 结束任务（三人组队对打，小样）

选三只动物组队，一对一打，输的下场换下一只，赢的留场并回一点血，对面三只都倒下就赢。外文名 End Task，名字是暂用的：Steam 上没有同名游戏，商标和应用商店没查。没上官网。角色、招式、数值、电量和界面都是自己的，加东西时也要自己设计，不照搬别的格斗游戏的招式名、造型和数字。

```
bun build.mjs --fighter             # 写到 dist/fighter/，直接用浏览器打开 index.html
bun games/fighter/test.mjs                # 加 rules、keys、touch、pad 或 words 只跑一部分
bun games/fighter/tools/balance.mjs 60 1 1 --moves   # 电脑互打：每对几局、左右两边的难度 0 到 2；--moves 列出每招占多少伤害
```

- 三种玩法：打电脑（三档难度）、同一台电脑上两人对打、练习。手机上不出现两人对打。
- 36 只都能选，名单和名字来自 `shared/content/`。打电脑时对面是其余 33 只里随机的三只。选人页的键盘方向键（或 WASD）、手柄十字键都能走到每一只，点下面的队伍格子可以把人换下来。
- `data.ts` 是角色和全局的数字，`blows.ts` 是招式的写法和各类招式的常用数字，`kits.ts`（最早六只）和 `kits-more.ts`（后来三十只）是每只动物的招式、图和光，`sim.ts` 是规则，`bots.ts` 是电脑，`pad.ts` 认提前按、连按两下和搓招。每秒 60 步，状态是纯数据，存下来再读结果一样，角色只通过 `Input` 行动，以后接联机不用改规则。
- 每只的图是单独一个文件 `heroes/<id>.js`，选中或上场时才加载，换了对手就放掉（`render.ts` 的 `summon`、`dismiss`）。用脚本文件不用图片，是为了直接双击打开也能玩。图和 `fighter.js` 放在同一个文件夹里，页面可以在别处。更新官网时要把 `heroes/` 一起带上。官网卡片的录像用 `bun games/fighter/tools/film.mjs <文件夹>` 录。
- 招式可以带：减速 `slow`、回血 `heal`、偷电量 `steal`、空中能放 `sky`、从人身边穿过 `soft`、躲起来 `hide`，飞行物可以从天而降 `rain`、落地等人踩 `lies`。电脑喜欢怎么打是从招式算出来的（`bots.ts` 的 `TASTE`），新角色不用另写。
- 招式分轻、重、绝活、大招四级，打中或被挡以后只能接更高的一级。连招有上限（`MOST`），到了就打不中，`games/fighter/test.mjs rules` 会用乱按来查有没有无限连。
- 电量每队一条，0 到 100%：25% 强化绝活或防守时滚出来，50% 大招，100% 终结招（每只一场一次）。最后一只上场时至少有 50%。
- 在窗口边挨两下重的，窗口会破，两只一起掉进下一个标签页，回到场地中间（`burst`、`through`）。现在四个标签页只换颜色。
- 两人对打的按键在 `hands.ts`：键盘左右各一半，接一个手柄归玩家 2，接两个一人一个。引擎的 `Pad` 只认最后用的那个手柄，所以对打时自己读。
- `words.ts` 里讲操作的句子只写一遍，`<l>`、`<t>` 这类记号按玩家手上的东西换成键、手柄键或屏幕按钮的名字，`%f %u %d %s` 换成招式名。
- 出招图：最早六只在 `shared/tools/heroes/fight.mjs`（和“全部关闭”共用），后来三十只在 `shared/tools/heroes/ring.mjs`，那里把 `shapes.mjs` 的侧面图拆成头、身子、尾巴、四肢再摆姿势。`HERO=owl bun shared/tools/heroes/draw.mjs --fight` 重画一只，招式里用到却没画的图会报错。加角色：先画，再在 `data.ts`、`kits-more.ts`、`words-more.ts` 和 `render.ts` 的 `HUE` 各加一条。
- 调强弱：先跑 `balance.mjs`，再改 `data.ts` 里的血量 `hp` 和出手轻重 `hit`。普通难度互打，每对 24 局，36 只的平均胜率都在 46% 到 54%；困难难度差得多一些，每对 10 局时是 36% 到 65%。
- 还没做：另外 3 张场地、闯关和首领、音乐。真手机、Safari、真手柄和真人难度没测，译文没请母语者校对。

## Mod

标题页点“Mod”，可以玩样例，也可以打开自己的 `.js` 或 `.json` 文件。怎么写、怎么接见根目录 README 的“每款游戏都能加 Mod”。

- 样例在 `games/fighter/mods/`：`charged.json`（满电开打：大招只要一点电，赢的人回一半血，窗户一撞就碎），`thirst.js`（打人回血：打中对方回复伤害的三成，格挡一次充 6% 电）。
- 能改的数值：时间和回血、每个角色、招式、怒气、电脑水平。每一项的范围写在 `src/mods.ts` 的 `KIND`，超出范围的文件会被退回，并说明哪里不对。
- 能写的规则：用 `Fighter.mod({ … })` 交出去，函数放在 `on` 里，有 `start`、`second`、`round`、`hit`、`block`、`ko`、`crack`。每个函数第一个参数是 `game`，能读什么、能做什么写在同一个文件的 `RULES`。
- 测试：`bun build.mjs --fighter && bun test/mods.mjs fighter`。
