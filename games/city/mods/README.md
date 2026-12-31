# 弹窗潮 Mod

每个 Mod 一个文件夹，名字就是它的 `id`，里面是 `mod.json`（只改数值）或 `mod.js`（写代码）。能写什么、能调用什么，全部在 [`games/city/src/mod/api.ts`](../src/game/mod/api.ts)，编辑器里会有提示。构建时会复制成 `dist/arcade/browsiege-mod.d.ts`。

- `double-tide`：只改数值。敌人更多更脆，换三把起手武器。
- `static-coil`：一把新武器，闪电在敌人之间跳。
- `zombie-tab`：一种新敌人，自己画的像素图，死后重新加载一次。

## 试自己的 Mod

1. `bun build.mjs --web`，用任何静态服务器或直接打开 `dist/arcade/arcade.html`。
2. 点“打开文件”，选你的 `.json` 或 `.js`。写错了会说是哪一项。

最小的数值 Mod：

```json
{ "api": 1, "id": "slow-popups", "version": "1.0.0", "name": "慢弹窗", "about": "小弹窗慢一半",
  "numbers": { "foes": { "popup": { "speed": 46 } } } }
```

最小的代码 Mod：

```js
Browsiege.mod({ api: 1, id: 'free-lunch', version: '1.0.0', name: '免费午餐', about: '每波开始回 20 生命',
  on: { waveStart(game) { game.heal(20); } } });
```

## 规矩

- 会影响结果的随机一律用 `game.random()`、`game.between()`、`game.pick()`，不要用 `Math.random()`。
- 不认识的键、超出范围的数字会被拒绝。范围在 `games/city/src/mod/check.ts`。
- 函数出错时只停用出错的那一个，游戏继续。
- Mod 在没有来源、不能联网的隔离框里跑，读不到网页的存储，也打不开别的页面。写死循环会卡住页面，这一点框拦不住，要靠审查。

## 给商店加物品

写在 `boosts` 里。`like` 表示抵得上游戏里的几份基础强化，例如 `{ damage: 2, armor: -1 }`。`tier` 是稀有度（`common`、`uncommon`、`rare`，不写就是 `common`），`picture` 是图标，约 16×16 像素，不写就显示一个纸箱。
