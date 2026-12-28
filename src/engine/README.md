# 自研引擎

我们所有的游戏都建在它上面。引擎管主循环、操作、声音、存档、镜头、粒子、角色图和网页地图；规则、数值、电脑玩家和每款游戏自己的画法由游戏写。

- 这个文件夹不能引用外面的任何文件，游戏之间也不能互相引用；几款游戏共用的角色名单和怪物图放在 `src/content/`，它也只能引用引擎。`test/engine.mjs` 会检查（还没搬完的游戏列在里面）。从外面用时，从 `index.ts` 引入。
- 至少两款游戏真的要用的东西才放进来。每个文件只做一件事。

## 通用部分

| 部分 | 做什么 |
|---|---|
| `Loop` | 主循环。`steps` 按固定步长走规则，`between` 给画面补间；不要固定步长的游戏直接用 `dt`。只用 `steps` 时不用给画面函数，比如页面上的小动图 |
| `Keys`、`onPress` | 按键映射成动作，每步读一次，两帧之间按下又松开的也算。`down` 是按着，`hit` 只在按下后的那一步是真。`onPress` 给暂停、静音这类命令用，不管一局有没有在走。用在我们自己的页面上 |
| `Thumbs` | 触屏：左手摇杆落在哪就从哪开始，右手多个按钮，能从一个滑到另一个。画布本身也能当摇杆区，按钮另放 |
| `Synth` | 一张声音表，现场合成，不用下载。一个声音可以是一个音，也可以是先后几个音 |
| `kept`、`keep`、`keptText`、`keepText` | 存档，读不到或坏了就当没有。浏览器不让存时，关页面前还记得。带 `Text` 的存一段原文，比如整局的存档。键名一旦用了就不能改 |
| `Rng`、`hashStr` | 带种子的随机数 |
| `Camera`、`fillWindow` | 平滑跟随、不出边界、震动（`off` 有规律，`jitter` 没规律；系统设了减少动态效果就不震） |
| `Bits` | 粒子、光圈、飘字，能往下掉（`fall`）；`act` 是自带画法的一次性特效，能晚点开始；数量有上限；要分前后几层就各建一个；游戏能加自己的种类 |
| `Figures` | 像素角色图：描边、整体变色、按姿势压扁拉长旋转，做过的图会留着 |
| `words` | 在画布上写带描边的字 |
| `moveBody`、`stepPlatforms` | 侧视的地面：实心块、只能从上面落上去的薄台、会沉和会来回走的台子；人站在上面会跟着走，能上小台阶、能往下穿 |
| `fire`、`stepShots`、`sweep` | 弹丸池。每步按走过的整段路判断打中，飞得再快也不会穿过去 |
| `GroundView` | 高处斜看一块平地的镜头，用普通 2D 画布就能画：`at` 算出某点在屏幕哪里、一个单位有多少像素，`back` 从屏幕点找回地面点，`order` 按远近排序。x 向右，y 向镜头，z 向上 |
| `stepBall`、`toss`、`foresee` 等 | 有高度的球：飞、拐弯、弹、滚，碰杆、板和圆环。`toss` 算出几秒后正好到某点的速度，`rollFor` 算地滚球，`foresee` 预先看球会到哪 |

```ts
const loop = new Loop((dt) => {
  loop.steps(dt, () => { sim.step(read()); });   // 规则，每秒 60 步
  draw(loop.between, dt);                         // 画面，在两步之间补间
});
loop.start();
```

规则的约定：只读输入，不看时钟和画面，不用 `Math.random`，状态是纯数据。这样一局能存、能重放、以后能联机。按住多久由规则按步数数，输入只给“按着没有”。

坐标：没有纵深的游戏 x 向右、y 向下。有纵深的平地游戏 x 向右、y 向镜头（越大越近）、z 向上。

完整的例子见 `src/brawl/main.ts`、`src/combo/main.ts` 和用鼠标、手指拖放的 `src/siege/main.ts`。

### 搬一款旧游戏

1. 留一份旧版的构建。
2. 只换外围，不动规则和数值。
3. 在 `tools/same/<游戏>.mjs` 写几段操作，跑 `node tools/same/run.mjs <游戏> <旧构建> <新构建>`。两版用同样的时钟、随机数和操作，逐步比状态，每 15 帧逐像素比画面，再比声音、存档、页面文字和每帧用时（最多慢 5%）。页面上还有别的画布要比，写进 `also`。只看对错不量用时，前面加 `TIMES=0`，几段可以同时跑。

## 把网页变成地图

把任意网页变成一张能碰撞、能打坏、还能完全复原的地图。

| 部分 | 做什么 |
|---|---|
| `PageMap` | 分片扫描网页，把元素变成方块；查附近的方块、推开碰撞、判断视线、找空位；页面变了会重扫 |
| `PageFx` | 对网页的全部改动：打碎元素、敲掉单词、抖动。`rollback` 退回到 `mark` 那一刻，`restore` 全部复原 |
| `Walls` | 斜俯视角用：给元素画出立体的墙，颜色取自元素本身。侧视的游戏不需要 |
| `Input` | 键盘、鼠标、触屏摇杆。游戏期间网页收不到这些操作 |

### 最小用法

```ts
import { Input, PageFx, PageMap, type PageBlock } from '../engine';

const map = new PageMap<PageBlock>({ hp: () => 10, wall: () => 0, dress: (b) => b }, 'mygame');
const fx = new PageFx('mygame');
const input = new Input();
fx.init();
input.attach();
map.observe();
map.startScan();

// 每一帧
if (map.scanning) map.scanStep(4);      // 最多用 4 毫秒
map.resolve(player, 9);                 // 把半径 9 的圆推出方块
input.endFrame();

// 打碎一个方块
map.kill(block);
fx.destroy(block);

// 退出
input.detach();
map.dispose();
fx.restore();
```

每隔零点几秒还要调用 `map.refreshVisible(...)` 和 `map.maybeRescan(performance.now())`，地图才会跟上网页的变化。完整的例子见 `src/samples/hop/main.ts`。

### 游戏自己决定什么

- 引擎只说元素是什么（`role`）：`picture`、`button`、`field`、`heading`、`ad`、`link`、`panel`。
- `PageRules` 决定它在游戏里多耐打（`hp`）、多高（`wall`），`dress` 给方块加上游戏自己的字段，也能改 `solid` 和 `flat`。城市的规则在 `src/game/world.ts`。
- `WallStyle` 改墙的颜色、加装饰。城市的窗户和霓虹在 `src/game/facade.ts`。
- 名字（上面的 `mygame`）用来区分同一张网页上的不同游戏。游戏加进网页的元素要带上 `data-<名字>`，这样不会被当成地图。

### 要注意的

- 坐标都是网页坐标，滚动网页就是移动镜头。
- `panel` 里面还有别的方块，打碎它会把里面的内容一起藏起来。`panel` 和 `link` 默认 `solid: false`。
- 只认整个窗口滚动的网页；浮在屏幕上的固定栏不算地图；读不到别的网站的内嵌页面。
