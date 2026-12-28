# 引擎：把网页变成地图

把任意网页变成一张能碰撞、能打坏、还能完全复原的地图。画面、主循环、角色和规则由游戏自己写。

这个文件夹不能引用外面的任何文件，`test/hop.mjs` 会检查。从外面用时，从 `index.ts` 引入。

| 部分 | 做什么 |
|---|---|
| `PageMap` | 分片扫描网页，把元素变成方块；查附近的方块、推开碰撞、判断视线、找空位；页面变了会重扫 |
| `PageFx` | 对网页的全部改动：打碎元素、敲掉单词、抖动。`rollback` 退回到 `mark` 那一刻，`restore` 全部复原 |
| `Walls` | 斜俯视角用：给元素画出立体的墙，颜色取自元素本身。侧视的游戏不需要 |
| `Input` | 键盘、鼠标、触屏摇杆。游戏期间网页收不到这些操作 |
| `GroundView` | 高处斜看一块平地的镜头，用普通 2D 画布就能画：`at` 算出某点在屏幕哪里、一个单位有多少像素，`back` 从屏幕点找回地面点，`order` 按远近排序。x 向右，y 向镜头，z 向上 |
| `stepBall`、`toss`、`foresee` 等 | 有高度的球：飞、拐弯、弹、滚，碰杆、板和圆环。`toss` 算出几秒后正好到某点的速度，`rollFor` 算地滚球，`foresee` 预先看球会到哪 |
| `Rng`、`hashStr` | 带种子的随机数，同一个网址得到同一局 |

## 最小用法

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

## 游戏自己决定什么

- 引擎只说元素是什么（`role`）：`picture`、`button`、`field`、`heading`、`ad`、`link`、`panel`。
- `PageRules` 决定它在游戏里多耐打（`hp`）、多高（`wall`），`dress` 给方块加上游戏自己的字段，也能改 `solid` 和 `flat`。城市的规则在 `src/game/world.ts`。
- `WallStyle` 改墙的颜色、加装饰。城市的窗户和霓虹在 `src/game/facade.ts`。
- 名字（上面的 `mygame`）用来区分同一张网页上的不同游戏。游戏加进网页的元素要带上 `data-<名字>`，这样不会被当成地图。

## 要注意的

- 坐标都是网页坐标，滚动网页就是移动镜头。
- `panel` 里面还有别的方块，打碎它会把里面的内容一起藏起来。`panel` 和 `link` 默认 `solid: false`。
- 只认整个窗口滚动的网页；浮在屏幕上的固定栏不算地图；读不到别的网站的内嵌页面。
- 主循环、镜头和粒子还没有放进来，两款游戏和样例各写各的。等有第三款游戏真的需要时再定怎么共用。
