# 再开一个（21 点淘汰赛）

你和四个电脑一起对庄家，每人 1,000 块 Cookie。每 5 手末位离桌，第 20 手决胜；末位并列就加赛一手。三档难度，五种语言。

- `bun build.mjs --blackjack` 只生成 `dist/blackjack/`（`index.html` 和 `blackjack.js`），直接打开就能玩。
- `games/blackjack/src/rules.ts` 是规则，`bots.ts` 是电脑，`words.ts` 是文字，`main.ts` 是牌桌、操作和节奏，`purse.ts` 是和字节币钱包之间唯一的口子。人数、最少下注、几手淘汰一个在 `HOUSE`。
- 规则：四副牌，庄家 17 点停，先看暗牌有没有 21 点；两张 21 点赔 1.5 倍；能加倍，能分一次牌；没有保险和投降。
- 庄家不参加淘汰，固定坐对面（座位 3）。`view()` 不含暗牌和牌堆，电脑和提示都只看它。
- 电脑的五种下注方式在 `STYLES`，三档水平在 `SKILLS`。淘汰前那一手，提示和困难电脑用 `safest()` 把剩下的牌随机打很多遍，选最能留下的，不是选赢得最多的。
- 牌桌 `shared/content/betting.ts` 和 Cookie 的画法 `cookies.ts` 与“全选”共用，改了两款的测试都要跑。
- 上桌、收回 Cookie 见“字节币”一节。钱不够就坐练习桌。每次下注后就记下剩余，所以押着注退出再开新局，那一注算输。
- 调平衡：`bun games/blackjack/tools/balance.mjs [局数] [水平] [打法列表]`，打法可以写成 `reader:2` 单独定水平。
- 测试：`bun games/blackjack/test.mjs`，加 `rules`、`bots`、`page`、`coins`、`keys`、`pad`、`touch` 或 `words` 只跑一部分，几份能同时跑；`words` 后面加语言只跑一种。真手机、Safari 和真手柄没测过。
