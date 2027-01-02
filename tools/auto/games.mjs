// Every game with what the computer plays of it and what counts as normal.
// jobs(long): which balance script with what, how often. `n` is split over the cores in lots of `lot`, the counts are added up.
// judge(r, c): `r` has the counts of each job by its key; `c` writes the report. The bounds are wide on purpose:
// they are for the computer's play, and something outside of them is worth a look, not proof of a fault.
// A new game needs a script that hands its counts to tell() (tools/auto/tell.mjs) and an entry here.

export const PCT = (v) => Math.round(v * 100) + '%';
const mins = (secs, n) => +(secs / n / 60).toFixed(1);
/** Three levels, with a middling stand-in for the player. */
export const EASY = [0.6, 1], MID = [0.3, 0.75], HARD = [0.02, 0.5];
const STILL = [0, 0.15];
const DIFF = ['轻松', '普通', '困难'];
const shares = (o, name = (k) => k) => Object.entries(o).filter(([, v]) => v.n).map(([k, v]) => ({ name: name(k), won: v.won, n: v.n }));

export const GAMES = [
  {
    id: 'city', name: '开放世界任务', coins: 'all', page: true,
    jobs: (long) => [{ key: 'all', script: 'games/city/tools/balance', n: long ? 120 : 24, lot: 6, args: (n) => [n] }],
    judge({ all }, c) {
      const TASKS = { delivery: '快递', demolition: '拆迁', race: '竞速', heist: '劫案', hit: '清理机器人' };
      c.sound('网页报错', all.errors);
      c.rate('一章的任务能全部做完', all.chapters, all.pages, [0.95, 1], '只靠走路，不开车');
      for (const [k, t] of Object.entries(all.kinds)) {
        c.fact(TASKS[k], `${t.n} 次，做完 ${t.done}，超时 ${t.late}，被打倒 ${t.dead}，平均 ${Math.round(t.secs / Math.max(1, t.done))} 秒`);
        c.rate(`${TASKS[k]}：一次做成`, t.done, t.n, [0.75, 1]);
        if (t.timed) c.between(`${TASKS[k]}：走路做完时还剩多少时间`, t.left / t.timed, [0.1, 0.6], PCT, '太多等于没有限时，太少就只能开车');
      }
    },
  },
  {
    id: 'tide', name: '弹窗潮', coins: 'desk keen', page: true,
    jobs: (long) => ['desk', 'phone'].flatMap((w) => [
      { key: `${w} keen`, script: 'games/city/tools/tide/balance', n: long ? 288 : 36, lot: 9, args: (n) => [n, w, 'keen'] },
      { key: `${w} slow`, script: 'games/city/tools/tide/balance', n: long ? 144 : 36, lot: 18, args: (n) => [n, w, 'slow'] },
    ]).concat({ key: 'still', script: 'games/city/tools/tide/balance', n: 12, lot: 12, args: (n) => [n, 'desk', 'still'] }),
    judge(r, c, { hero }) {
      const all = {};
      c.sound('没打完的局', Object.values(r).reduce((n, x) => n + x.stuck, 0));
      c.sound('网页报错', Object.values(r).reduce((n, x) => n + x.errors, 0));
      for (const [w, name] of [['desk', '电脑'], ['phone', '手机']]) {
        const a = r[`${w} keen`], b = r[`${w} slow`];
        c.fact(`${name}：反应快的玩家`, `过第 10 波 ${PCT(a.past10 / a.runs)}，过第 20 波 ${PCT(a.past20 / a.runs)}，打完 30 波 ${PCT(a.won / a.runs)}`);
        c.fact(`${name}：反应慢的玩家`, `过第 10 波 ${PCT(b.past10 / b.runs)}，打完 30 波 ${PCT(b.won / b.runs)}`);
        c.rate(`${name}：反应快的打完 30 波`, a.won, a.runs, [0.3, 0.75]);
        c.rate(`${name}：反应慢的过第 10 波`, b.past10, b.runs, [0.2, 0.7]);
        for (const [k, v] of Object.entries(a.heroes)) { const h = (all[k] ??= { n: 0, won: 0 }); h.n += v.n; h.won += v.past10; }
      }
      c.rate('站着不动打完 30 波', r.still.won, r.still.runs, [0, 0.01]);
      c.bars('每个角色过第 10 波的比例（反应快的玩家）', shares(all, hero), [0.45, 1]);
    },
  },
  {
    id: 'escape', name: '撤离 404',
    jobs: (long, { heroes }) => [
      ...['page', 'tabs', 'power', 'lift', 'jump'].map((m) => ({ key: m, script: 'games/escape/tools/balance', n: long ? 120 : 40, lot: 5, args: (n) => [n, m] })),
      // The long ones take a computer as long as five or six of the short ones.
      ...['offline', 'metro', 'cloud'].map((m) => ({ key: m, script: 'games/escape/tools/balance', n: long ? 60 : 16, lot: 2, args: (n) => [n, m] })),
      ...[0, 2].map((l) => ({ key: `level ${l}`, script: 'games/escape/tools/balance', n: long ? 120 : 40, lot: 10, args: (n) => [n, 'page', '-', '-', l] })),
      ...(long ? heroes.map((h) => ({ key: `hero ${h}`, script: 'games/escape/tools/balance', n: 40, lot: 20, args: (n) => [n, 'page', h] })) : []),
    ],
    judge(r, c, { hero }) {
      const names = { page: '感染网页', tabs: '挑个标签页', power: '电量 1%', lift: '滚动条电梯', jump: '随机跳转', offline: '断网街区', metro: '地铁线路图', cloud: '登上云端' };
      for (const [m, name] of Object.entries(names)) {
        const a = r[m];
        c.sound(`${name}：没打完的局`, a.stuck);
        c.fact(`${name}：一局`, `${mins(a.secs, a.rounds)} 分钟，成功时平均 ${(a.out / Math.max(1, a.won)).toFixed(1)} 人撤离`);
        c.fact(`${name}：失败在哪一段`, Object.entries(a.fell).filter(([, v]) => v).map(([k, v]) => `第 ${+k + 1} 段 ${v} 局`).join('，') || '没有失败');
        c.rate(`${name}：有人撤离`, a.won, a.rounds, [0.5, 0.9]);
        c.rate(`${name}：高水平玩家自己撤离`, a.mine, a.rounds, [0.3, 0.75]);
        if (a.again) c.fact(`${name}：一局里重来的章`, `平均 ${(a.again / a.rounds).toFixed(1)} 次`);
      }
      c.rate('轻松难度（感染网页）：有人撤离', r['level 0'].won, r['level 0'].rounds, [0.7, 1]);
      c.rate('噩梦难度（感染网页）：有人撤离', r['level 2'].won, r['level 2'].rounds, [0.15, 0.5]);
      const by = Object.fromEntries(Object.entries(r).filter(([k]) => k.startsWith('hero ')).map(([k, v]) => [k.slice(5), { n: v.rounds, won: v.mine }]));
      if (Object.keys(by).length) c.bars('每个角色自己撤离的比例', shares(by, hero), [0.35, 0.75]);
    },
  },
  {
    id: 'siege', name: '守住首页', coins: '1',
    jobs: (long, { kinds }) => [
      ...Array.from({ length: 9 }, (_, i) => ({ key: `${i + 1}`, script: 'games/siege/tools/balance', n: long ? 40 : 8, lot: 8, args: (n) => [i + 1, n] })),
      ...(long ? kinds.map((k) => ({ key: `kind ${k}`, script: 'games/siege/tools/kinds', n: 1, args: () => [k] })) : []),
    ],
    judge(r, c, { hero }) {
      const WAY = { both: '迷宫加推坑', maze: '只摆迷宫', pits: '只推坑', road: '守路' };
      let won = 0, tries = 0;
      for (let i = 1; i <= 9; i++) for (const l of Object.values(r[i].levels)) {
        // The lots of a level play the same four styles again: whoever wins once wins every time.
        const ways = Object.entries(l.styles).filter(([, v]) => v > 0).map(([k]) => WAY[k] ?? k);
        c.fact(`第 ${i} 关`, `能赢的打法：${ways.join('、') || '没有'}；乱摆赢 ${l.careless}/${l.tries}`);
        c.atLeast(`第 ${i} 关能赢的打法`, ways.length, i === 3 ? 1 : 2, '种');
        won += l.careless; tries += l.tries;
      }
      c.rate('乱摆也能守住', won, tries, [0, 0.1]);
      const by = Object.entries(r).filter(([k]) => k.startsWith('kind '));
      if (by.length) c.bars('以一种守卫为主能扛住多难的敌人（24 分满分）', by.map(([k, v]) => ({ name: hero(k.slice(5)), won: v.scores[k.slice(5)], n: 24, exact: true })), [0.4, 0.95]);
    },
  },
  {
    id: 'brawl', name: '打下线', coins: 'level 1',
    jobs: (long) => [
      ...[[0.5, 0.36], [0.55, 0.55], [0.6, 0.7]].map(([blue, orange], i) => ({ key: `level ${i}`, script: 'games/brawl/tools/balance', n: long ? 200 : 60, lot: 30, args: (n) => [n, blue, orange, 0.5] })),
      { key: 'good', script: 'games/brawl/tools/balance', n: long ? 200 : 60, lot: 30, args: (n) => [n, 0.55, 0.55, 0.9] },
      { key: 'still', script: 'games/brawl/tools/balance', n: 30, lot: 30, args: (n) => [n, 0.55, 0.55, -1] },
      { key: 'even', script: 'games/brawl/tools/balance', n: long ? 600 : 160, lot: 40, args: (n) => [n, 0.6, 0.6] },
    ],
    judge(r, c, { hero }) {
      const e = r.even;
      c.fact('一局', `${mins(e.secs, e.rounds)} 分钟，出局 ${(e.kos / e.rounds).toFixed(0)} 次，自己掉下去的占 ${PCT(e.own / e.kos)}`);
      c.levels(DIFF.map((_, i) => [r[`level ${i}`].blue, r[`level ${i}`].rounds]));
      c.fact('普通难度，高水平玩家', PCT(r.good.blue / r.good.rounds));
      c.rate('站着不动也能赢', r.still.blue, r.still.rounds, STILL);
      c.rate('水平相同时蓝队赢', e.blue, e.blue + e.orange, [0.42, 0.58]);
      c.between('一局的分钟数', e.secs / e.rounds / 60, [1.5, 4], (v) => v.toFixed(1));
      c.bars('每个角色所在队的胜率（水平相同）', shares(e.heroes, hero), [0.38, 0.62]);
    },
  },
  {
    id: 'combo', name: '组合键', coins: 'good',
    jobs: (long) => [
      { key: 'good', script: 'games/combo/tools/balance', n: long ? 120 : 40, lot: 10, args: (n) => [n, 'good', 10] },
      { key: 'bots', script: 'games/combo/tools/balance', n: long ? 120 : 40, lot: 10, args: (n) => [n, 'bots', 10] },
      { key: 'idle', script: 'games/combo/tools/balance', n: long ? 80 : 24, lot: 8, args: (n) => [n, 'idle', 10] },
      ...(long ? [20, 30].map((k) => ({ key: `good ${k}`, script: 'games/combo/tools/balance', n: 40, lot: 5, args: (n) => [n, 'good', k] })) : []),
    ],
    judge(r, c) {
      c.sound('没打完的局', Object.values(r).reduce((n, x) => n + x.stuck, 0));
      for (const [k, name] of [['good', '反应快的玩家，10 关'], ['bots', '普通玩家，10 关'], ['idle', '站着不动，10 关'], ['good 20', '反应快的玩家，20 关'], ['good 30', '反应快的玩家，30 关']]) if (r[k]) c.fact(name, `一次打通 ${PCT(r[k].clean / r[k].runs)}，算上重来打通 ${PCT(r[k].won / r[k].runs)}，${r[k].won ? mins(r[k].secs, r[k].won) + ' 分钟' : '-'}`);
      c.rate('反应快的一次打通', r.good.clean, r.good.runs, [0.6, 0.98]);
      c.rate('普通玩家一次打通', r.bots.clean, r.bots.runs, [0.4, 0.95]);
      c.rate('站着不动也一次打通', r.idle.clean, r.idle.runs, [0, 0.3], '三个队友会替玩家打');
    },
  },
  {
    id: 'legion', name: '全员上线', coins: 'even',
    jobs: (long) => [
      { key: 'even', script: 'games/legion/tools/balance', n: long ? 64 : 24, lot: 4, args: (n) => [n, 'normal', 'normal'] },
      { key: 'easy', script: 'games/legion/tools/balance', n: long ? 24 : 8, lot: 4, args: (n) => [n, 'normal', 'easy'] },
      { key: 'hard', script: 'games/legion/tools/balance', n: long ? 24 : 8, lot: 4, args: (n) => [n, 'normal', 'hard'] },
      { key: 'rich', script: 'games/legion/tools/balance', n: long ? 64 : 16, lot: 4, args: (n) => [n, 'normal', 'normal', '', 'rich'] },
      { key: 'rush', script: 'games/legion/tools/balance', n: long ? 64 : 16, lot: 4, args: (n) => [n, 'normal', 'normal', '', 'rush'] },
      { key: 'wall', script: 'games/legion/tools/balance', n: long ? 32 : 8, lot: 4, args: (n) => [n, 'normal', 'normal', '', 'wall'] },
      { key: 'one', env: { SIZE: 1 }, script: 'games/legion/tools/balance', n: long ? 96 : 32, lot: 16, args: (n) => [n, 'normal', 'normal'] },
    ],
    judge(r, c) {
      const S = { site: '工地', night: '夜班', rush: '快递', drawn: '随机' };
      c.sound('没打完的局', Object.values(r).reduce((n, x) => n + x.stuck, 0));
      c.fact('一局', `4 对 4 ${(r.even.mins / r.even.rounds).toFixed(0)} 分钟，1 对 1 ${(r.one.mins / r.one.rounds).toFixed(0)} 分钟`);
      c.rate('水平相同时一队赢', r.even.one, r.even.rounds, [0.35, 0.65]);
      c.rate('普通打赢简单', r.easy.one, r.easy.rounds, [0.7, 1]);
      c.rate('普通打赢困难', r.hard.one, r.hard.rounds, [0, 0.35]);
      c.rate('多雇弹窗、攒收入的打法', r.rich.one, r.rich.rounds, [0.3, 0.7], '对手是普通打法，太高就是只剩这一种玩法');
      c.rate('早早进攻的打法', r.rush.one, r.rush.rounds, [0.3, 0.7]);
      c.rate('只防守的打法', r.wall.one, r.wall.rounds, [0.1, 0.7], '太低就是不能只守');
      c.bars('每套阵容的胜率（4 对 4）', shares(r.even.squads, (k) => S[k] ?? k), [0.4, 0.6]);
      c.bars('每套阵容的胜率（1 对 1）', shares(r.one.squads, (k) => S[k] ?? k), [0.35, 0.65]);
    },
  },
  {
    id: 'hoops', name: '弹窗篮球', coins: 'level 1',
    jobs: (long) => [
      ...[[0.7, 0.1], [0.65, 0.5], [0.6, 0.8]].map(([a, b], i) => ({ key: `level ${i}`, script: 'games/hoops/tools/balance', n: long ? 200 : 60, lot: 30, args: (n) => [n, a, b] })),
      { key: 'even', script: 'games/hoops/tools/balance', n: long ? 1440 : 360, lot: 60, args: (n) => [n, 0.6, 0.6] },
      ...[['half', 2], ['half', 4], ['full', 2], ['full', 3], ['full', 4]].map(([ground, size]) => ({ key: `${ground} ${size}`, script: 'games/hoops/tools/balance', n: long ? 200 : 60, lot: 30, args: (n) => [n, 0.6, 0.6, '-', ground, size] })),
      { key: 'still', script: 'games/hoops/tools/balance', n: 30, lot: 30, args: (n) => [n, 0.65, 0.5, 'idle'] },
    ],
    judge(r, c, { hero }) {
      const e = r.even;
      c.sound('没打完的局', Object.values(r).reduce((n, x) => n + x.stuck, 0));
      c.fact('一局', `${mins(e.secs, e.games)} 分钟，平均 ${(e.blue / e.games).toFixed(0)} 比 ${(e.red / e.games).toFixed(0)}`);
      c.levels(DIFF.map((_, i) => [r[`level ${i}`].wins, r[`level ${i}`].games]), [EASY, [0.4, 0.8], HARD]);
      c.rate('站着不动也能赢', r.still.wins, r.still.games, STILL);
      c.rate('水平相同时蓝队赢', e.wins, e.games, [0.4, 0.6]);
      for (const [ground, name] of [['half', '半场'], ['full', '全场']]) for (const n of [2, 3, 4]) { const x = r[`${ground} ${n}`]; if (x) c.fact(`${name} ${n} 对 ${n}`, `${mins(x.secs, x.games)} 分钟，平均 ${(x.blue / x.games).toFixed(0)} 比 ${(x.red / x.games).toFixed(0)}`); }
      c.bars('每个角色所在队的胜率（水平相同）', shares(e.heroes, hero), [0.35, 0.65]);
    },
  },
  {
    id: 'closeall', name: '全部关闭', coins: 'level 1',
    jobs: (long) => [
      ...[0, 1, 2].map((l) => ({ key: `level ${l}`, script: 'games/closeall/tools/balance', n: long ? 60 : 12, lot: 6, args: (n) => [n, 0.6, l] })),
      { key: 'poor', script: 'games/closeall/tools/balance', n: long ? 60 : 12, lot: 6, args: (n) => [n, 0.2, 1] },
    ],
    judge(r, c, { hero }) {
      const sum = (x) => Object.values(x.heroes).reduce((a, h) => ({ n: a.n + h.n, won: a.won + h.won, secs: a.secs + h.secs }), { n: 0, won: 0, secs: 0 });
      const by = [0, 1, 2].map((l) => sum(r[`level ${l}`])), poor = sum(r.poor);
      c.sound('没打完的局', Object.values(r).reduce((n, x) => n + x.stuck, 0));
      c.fact('一局', by.map((b, i) => `${DIFF[i]} ${mins(b.secs, b.n)} 分钟`).join('，'));
      c.levels(by.map((b) => [b.won, b.n]), [[0.9, 1], [0.6, 1], [0.2, 0.9]]);
      c.rate('普通难度，低水平玩家打通', poor.won, poor.n, [0.2, 0.9]);
      c.bars('每个角色打通困难的比例', shares(r['level 2'].heroes, hero), [0.2, 0.95]);
    },
  },
  {
    id: 'football', name: '进网', coins: 'level 1',
    jobs: (long) => [
      ...[[0.6, 0.35], [0.55, 0.7], [0.5, 1]].map(([a, b], i) => ({ key: `level ${i}`, script: 'games/football/tools/matches', n: long ? 80 : 24, lot: 6, args: (n) => [n, a, b, 180, '4-3-3', 'player'] })),
      { key: 'even', script: 'games/football/tools/matches', n: long ? 120 : 40, lot: 10, args: (n) => [n, 0.6, 0.6] },
    ],
    judge(r, c) {
      const e = r.even;
      c.sound('没踢完的场', Object.values(r).reduce((n, x) => n + x.stuck, 0));
      c.fact('一场', `${mins(e.secs, e.matches)} 分钟，平均 ${(e.goals.blue / e.matches).toFixed(1)} 比 ${(e.goals.red / e.matches).toFixed(1)}，平局 ${PCT(e.drew / e.matches)}`);
      for (const i of [0, 1, 2]) { const x = r[`level ${i}`]; c.fact(`${DIFF[i]}：胜 平 负`, `${x.won} ${x.drew} ${x.lost}`); }
      c.levels([0, 1, 2].map((i) => { const x = r[`level ${i}`]; return [x.won, x.won + x.lost]; }), [EASY, MID, HARD], '只算分出胜负的');
      c.rate('水平相同时蓝队赢（只算分出胜负的）', e.won, e.won + e.lost, [0.35, 0.65]);
      c.rate('平局', e.drew, e.matches, [0, 0.4], '太多说明球太难进');
      c.between('一场的进球数', (e.goals.blue + e.goals.red) / e.matches, [1.5, 6], (v) => v.toFixed(1));
    },
  },
  {
    id: 'busyline', name: '占线', coins: 'even',
    jobs: (long) => [{ key: 'even', script: 'games/busyline/tools/balance', n: long ? 60 : 16, lot: 1, args: (n) => [n, long ? 32 : 16, 'short'] }],
    judge({ even: e }, c) {
      c.sound('没打完的局', e.endless);
      c.fact('一局', `${mins(e.secs, e.matches)} 分钟，蓝队赢 ${e.blue}，红队赢 ${e.red}`);
      c.rate('水平相同时蓝队赢', e.blue, e.blue + e.red, [0.35, 0.65]);
      c.between('想走却没走动的人', e.stuck / e.seen, [0, 0.06], (v) => (v * 100).toFixed(1) + '%', '电脑卡在墙角或互相挡住');
    },
  },
  {
    id: 'blockade', name: '封锁端口', coins: 'duel',
    jobs: (long) => {
      const job = (key, n, lot, ...args) => ({ key, script: 'games/blockade/tools/balance', n, lot, args: (k) => [k, ...args] });
      return [
        job('duel', long ? 96 : 24, 3, 'duel', 9, 'all', 1),
        ...[0, 2].map((l) => job(`few ${l}`, long ? 96 : 24, 6, 'few', 0, 'all', l)),
        ...['dd', 'ca', 'bb', 'cv'].map((k) => job(k, long ? 96 : 24, 6, 'few', 0, 'all', 1, k)),
        job('still', long ? 24 : 12, 6, 'few', 0, 'all', 0, 'ca', 'still'),
      ];
    },
    judge(r, c) {
      const SHIP = { dd: '驱逐舰', ca: '巡洋舰', bb: '战列舰', cv: '航母' }, d = r.duel, all = Object.values(r);
      c.fact('一局', `歼灭战 9 对 9 ${mins(d.secs, d.rounds)} 分钟，以少胜多 1 对 4 ${mins(r.ca.secs, r.ca.rounds)} 分钟`);
      c.rate('歼灭战：水平相同时蓝队赢', d.blue, d.blue + d.red, [0.35, 0.65]);
      c.rate('歼灭战：打到时间用完', d.late, d.rounds, [0, 0.1]);
      c.between('在岸边卡住 8 秒以上的船，每局', all.reduce((n, x) => n + x.stuck, 0) / all.reduce((n, x) => n + x.rounds, 0), [0, 0.05], (v) => v.toFixed(3));
      c.fact('蹭到岸的时间', `${((all.reduce((n, x) => n + x.aground, 0) / all.reduce((n, x) => n + x.ticks, 0)) * 100).toFixed(1)}%`);
      c.bars('以少胜多：每种舰 1 对 4 的胜率', Object.entries(SHIP).map(([k, name]) => ({ name, won: r[k].blue, n: r[k].rounds })), [0.35, 0.85]);
      c.easier('以少胜多：轻松比困难好打', [r['few 0'].blue, r['few 0'].rounds], [r['few 2'].blue, r['few 2'].rounds]);
      c.rate('以少胜多：站着不动，轻松难度', r.still.blue, r.still.rounds, STILL);
    },
  },
  {
    id: 'pairs', name: '关闭重复标签页', coins: 'average',
    jobs: (long) => ['average', 'good', 'slow', 'easy', 'hard', 'still'].map((k) => ({ key: k, script: 'games/pairs/tools/balance', n: k === 'still' ? 4 : long ? 200 : 40, lot: 20, args: (n) => [n, k] })),
    judge(r, c) {
      const all = (k, from = 1, to = 24) => { const sum = { n: 0, won: 0, secs: 0, stars: 0, free: 0 }; for (let l = from; l <= to; l++) { const q = r[k].cells[`${k} ${l}`]; for (const f in sum) sum[f] += q[f]; } return sum; };
      c.sound('没有能连的、或打不完的局', Object.values(r).reduce((n, x) => n + x.stuck, 0));
      const a = all('average'), rate = (k) => { const q = all(k); return q.won / q.n; };
      c.fact('普通玩家一局', `${Math.round(a.secs / a.n)} 秒，过关时平均 ${(a.stars / Math.max(1, a.won)).toFixed(1)} 颗星，免费重排 ${(a.free / a.n).toFixed(1)} 次`);
      for (const [k, name, from, to, want] of [['average', '普通难度，普通玩家过前 8 关', 1, 8, [0.9, 1]], ['average', '普通难度，普通玩家过后 8 关', 17, 24, [0.6, 0.98]], ['good', '普通难度，熟练玩家过后 8 关', 17, 24, [0.9, 1]], ['slow', '普通难度，慢的玩家过前 4 关', 1, 4, [0.8, 1]], ['easy', '轻松难度，普通玩家全部关卡', 1, 24, [0.95, 1]], ['hard', '困难难度，普通玩家全部关卡', 1, 24, [0.3, 0.8]]]) { const q = all(k, from, to); c.rate(name, q.won, q.n, want); }
      c.order('普通比困难容易', rate('average'), rate('hard'), PCT);
      const s = all('still'); c.rate('什么都不做', s.won, s.n, [0, 0]);
    },
  },
  {
    id: 'slide', name: '滑动验证', coins: 'all',
    jobs: (long) => ['normal', 'easy', 'hard', 'ways', 'arms', ...(long ? ['ups'] : [])].map((k) => ({ key: k, script: 'games/slide/tools/balance', n: long ? 96 : 24, lot: 12, args: (n) => [n, k] })),
    judge(r, c) {
      const cell = (k) => { for (const q of Object.values(r)) if (q?.cells?.[k]) return q.cells[k]; return null; };
      for (const [k, name, want] of [['normal average', '普通难度，普通玩家通关', [0.2, 0.75]], ['normal good', '普通难度，熟练玩家通关', [0.55, 0.98]], ['easy average', '轻松难度，普通玩家通关', [0.6, 1]], ['hard average', '困难难度，普通玩家通关', [0.02, 0.5]]]) { const q = cell(k); if (q) c.rate(name, q.won, q.n, want); }
      for (const [k, name] of [['still', '站着不动通关'], ['left', '只走左边通关'], ['middle', '只走中间通关'], ['right', '只走右边通关']]) { const q = cell(k); if (q) c.rate(name, q.won, q.n, [0, 0.2]); }
      // One gun alone from start to end: none may be hopeless, none may win by itself.
      const guns = Object.entries(r.arms?.arms ?? {}).sort((a, b) => a[1].won / a[1].n - b[1].won / b[1].n);
      if (guns.length) for (const [name, [k, q], want] of [['最弱的武器单独用时通关', guns[0], [0.1, 0.8]], ['最强的武器单独用时通关', guns.at(-1), [0.2, 0.95]]]) c.rate(`${name}（${k}）`, q.won, q.n, want);
      const q = cell('normal good'); if (q?.won) c.fact('普通难度通关用时', `${mins(q.wonSecs, q.won)} 分钟`);
    },
  },
  {
    id: 'cache', name: '清理缓存', coins: 'average',
    jobs: (long) => [
      ...['weak', 'average'].map((k) => ({ key: k, script: 'games/cache/tools/balance', n: long ? 96 : 16, lot: 8, args: (n) => [n, 'levels', k] })),
      { key: 'duel', script: 'games/cache/tools/balance', n: long ? 160 : 40, lot: 20, args: (n) => [n, 'duel'] },
      { key: 'skills', script: 'games/cache/tools/balance', n: long ? 32 : 8, lot: 2, args: (n) => [n, 'skills'] },
    ],
    judge(r, c) {
      const SKILL = { trade: '偷换', smash: '砸开', eat: '塞满腮帮', lift: '吸尘器', paint: '变色', lines: '多开', rest: '慢一点', hop: '跳一圈' };
      const sum = (o, yes = () => true) => Object.entries(o).filter(([k]) => yes(+k)).reduce((a, [, q]) => [a[0] + q.won, a[1] + q.n], [0, 0]), d = r.duel.cells;
      c.sound('15 分钟还没打完的局', Object.values(r).reduce((n, q) => n + q.stuck, 0));
      c.rate('前五关，生疏的玩家过关', ...sum(r.weak.cells, (k) => k < 6), [0.65, 1]);
      c.rate('前十关，普通玩家过关', ...sum(r.average.cells, (k) => k < 11), [0.7, 1]);
      c.rate('后十关，普通玩家过关', ...sum(r.average.cells, (k) => k > 10), [0.5, 0.92]);
      for (const [k, n, want] of [['0', '轻松', [0.75, 1]], ['1', '普通', [0.35, 0.65]], ['2', '困难', [0, 0.25]]]) c.rate(`对战，普通玩家赢${n}电脑`, d[k].won, d[k].n, want);
      c.easier('轻松电脑比困难电脑好打', [d[0].won, d[0].n], [d[2].won, d[2].n]);
      c.bars('每一关过关的比例（普通玩家）', shares(r.average.cells, (k) => `第 ${k} 关`), [0.35, 1]);
      c.bars('每种绝活在对战里赢的比例', shares(r.skills.skills, (k) => SKILL[k]), [0.38, 0.62]);
      c.bars('每种绝活过关的比例（普通玩家）', shares(r.average.skills, (k) => SKILL[k]), [0.5, 1]);
    },
  },
  {
    id: 'pinball', name: '弹珠台', coins: 'average',
    jobs: (long) => ['average', 'good', 'easy', 'hard', 'still'].map((k) => ({ key: k, script: 'games/pinball/tools/balance', n: long ? 96 : 16, lot: 8, args: (n) => [n, k] })),
    judge(r, c) {
      const NAMES = { home: '首页', servers: '机房', spam: '垃圾邮件', firewall: '防火墙', router: '路由器', split: '分屏', loading: '正在加载', scroll: '无限下滑', feed: '推荐算法', chat: '群聊' };
      const sum = (k) => Object.values(r[k].cells).reduce((a, q) => ({ n: a.n + q.n, won: a.won + q.won, secs: a.secs + q.secs, stuck: a.stuck + q.stuck }), { n: 0, won: 0, secs: 0, stuck: 0 });
      const all = Object.fromEntries(Object.keys(r).map((k) => [k, sum(k)]));
      c.sound('20 分钟还没打完的局', Object.values(all).reduce((n, q) => n + q.stuck, 0));
      c.rate('普通难度，普通玩家通关', all.average.won, all.average.n, [0.15, 0.6]);
      c.rate('普通难度，熟练玩家通关', all.good.won, all.good.n, [0.25, 0.8]);
      c.rate('只发球，不动拨片，通关', all.still.won, all.still.n, [0, 0.03]);
      c.easier('轻松比困难好打', [all.easy.won, all.easy.n], [all.hard.won, all.hard.n]);
      c.between('一局多长，分钟', all.average.secs / all.average.n / 60, [1, 6], (v) => v.toFixed(1));
      c.bars('每张台通关的比例（普通难度，普通玩家）', Object.entries(r.average.cells).map(([k, q]) => ({ name: NAMES[k.split(' ')[1]], won: q.won, n: q.n })), [0.08, 0.75]);
    },
  },
  {
    id: 'run', name: '滚到底', coins: 'all',
    jobs: (long) => [{ key: 'all', script: 'games/run/tools/balance', n: long ? 80 : 16, lot: 4, args: (n) => [n] }],
    judge({ all }, c) {
      const L = { easy: '轻松', normal: '普通' }, W = { average: '普通玩家', good: '高水平玩家' };
      for (const [k, t] of Object.entries(all.cells)) { const [l, w] = k.split(' '); c.fact(`${L[l]}，${W[w]}`, `一次打通 ${PCT(t.first / t.n)}，平均续关 ${(t.overs / t.n).toFixed(1)} 次，${mins(t.secs, t.n)} 分钟`); }
      const at = (k) => all.cells[k];
      c.rate('最后都能打通', Object.values(all.cells).reduce((n, t) => n + t.finished, 0), Object.values(all.cells).reduce((n, t) => n + t.n, 0), [0.98, 1]);
      c.rate('轻松：普通玩家一次打通', at('easy average').first, at('easy average').n, [0.4, 0.9]);
      c.rate('普通：普通玩家一次打通', at('normal average').first, at('normal average').n, [0.05, 0.6]);
      c.rate('普通：高水平玩家一次打通', at('normal good').first, at('normal good').n, [0.25, 0.9]);
      c.easier('轻松比普通好打', [at('easy average').first, at('easy average').n], [at('normal average').first, at('normal average').n]);
    },
  },
  {
    id: 'climb', name: '回到顶部', coins: '1 30',
    jobs: (long) => [0, 1, 2].flatMap((l) => [10, 30, ...(long ? [50] : [])].map((f) => ({ key: `${l} ${f}`, script: 'games/climb/tools/balance', n: long ? 100 : 40, lot: 20, args: (n) => [n, f, l, 0.5] }))),
    judge(r, c) {
      c.sound('一直没到顶的', Object.values(r).reduce((n, x) => n + x.never, 0));
      for (const l of [0, 1, 2]) { const x = r[`${l} 30`]; c.fact(`${DIFF[l]}，30 层`, `第一名 ${(x.first / x.races).toFixed(0)} 秒，最后一名 ${(x.last / x.races).toFixed(0)} 秒；10 秒倒数内到顶 ${(x.inTime / x.races).toFixed(1)} 人；普通玩家平均第 ${(x.rank / x.races).toFixed(1)} 名`); }
      const rank = (l) => r[`${l} 30`].rank / r[`${l} 30`].races;
      c.between('轻松：普通玩家的名次', rank(0), [1, 8], (v) => v.toFixed(1), '24 人');
      c.between('普通：普通玩家的名次', rank(1), [6, 18], (v) => v.toFixed(1), '24 人');
      c.between('困难：普通玩家的名次', rank(2), [12, 23], (v) => v.toFixed(1), '24 人，一直垫底就没意思了');
      c.order('难度越高第一名越快', r['0 30'].first / r['0 30'].races, r['2 30'].first / r['2 30'].races, (v) => v.toFixed(0) + ' 秒');
    },
  },
  {
    id: 'partners', name: '红十', coins: 'classic',
    jobs: (long) => [
      { key: 'classic', script: 'games/partners/tools/balance', n: long ? 8000 : 2000, lot: 500, args: (n) => [n, 1, 1] },
      ...['bounty', 'even'].map((rule) => ({ key: rule, script: 'games/partners/tools/balance', n: long ? 8000 : 2000, lot: 500, args: (n) => [n, 1, 1, 0, rule] })),
      { key: 'easy', script: 'games/partners/tools/balance', n: long ? 4000 : 1000, lot: 500, args: (n) => [n, 1, 0, 0, 'classic', 'teams'] },
      { key: 'hard', script: 'games/partners/tools/balance', n: long ? 2400 : 480, lot: 40, args: (n) => [n, 2, 1, 0, 'classic', 'teams'] },
      { key: 'expert', script: 'games/partners/tools/balance', n: long ? 1200 : 240, lot: 20, args: (n) => [n, 3, 2, 0, 'classic', 'teams'] },
      // Somebody who plays like the normal computer, among three of each kind.
      ...[0, 1, 2, 3].map((k) => ({ key: `lone${k}`, script: 'games/partners/tools/balance', n: (long ? 5 : 1) * [2000, 2000, 800, 240][k], lot: [500, 500, 80, 16][k], args: (n) => [n, 1, k, 0, 'classic', 'lone'] })),
    ],
    judge({ easy, hard, expert, lone0, lone1, lone2, lone3, ...rules }, c) {
      const edge = (x) => [x.points / x.hands, 2 * Math.sqrt(x.sq) / x.hands], e = rules.classic;
      c.fact('一副牌', `${(e.steps / e.hands).toFixed(0)} 步，一个人拿两张红十的占 ${PCT(e.solo / e.hands)}，亮或揪过的占 ${PCT(e.open / e.hands)}`);
      for (const [rule, name] of [['classic', '原味'], ['bounty', '悬赏'], ['even', '公平']]) {
        const r = rules[rule], pts = r.redPoints / r.pairs / 2;
        c.fact(`${name}：两人一队`, `红十队赢 ${PCT(r.pairsRed / r.pairs)}，平局 ${PCT(r.draws / r.pairs)}，另一队赢 ${PCT((r.pairs - r.pairsRed - r.draws) / r.pairs)}`);
        c.fact(`${name}：一个打三个`, `那一个人赢 ${PCT(r.soloRed / r.solo)}，春天 ${PCT(r.spring / r.solo)}，每副平均 ${(r.soloPoints / r.solo).toFixed(2)} 分`);
        // The first is not fair, and is meant to stay so.
        if (rule === 'classic') c.fact('原味：红十队每人每副平均得分', `${pts.toFixed(2)}，家乡的玩法，本来就不公平`);
        else c.between(`${name}：红十队每人每副平均得分`, pts, [-0.25, 0.25], (x) => x.toFixed(2));
      }
      c.better('普通电脑比简单的多赢', ...edge(easy), '每副平均得分');
      c.better('困难电脑比普通的多赢', ...edge(hard), '每副平均得分');
      c.better('高手电脑比困难的多赢', ...edge(expert), '每副平均得分');
      [lone0, lone1, lone2, lone3].forEach((x, k) => c.fact(`水平普通的人对三个“${['轻松', '普通', '难', '高手'][k]}”`, `赢 ${PCT(x.won1 / x.seats1)}，平 ${PCT(x.draw1 / x.seats1)}，每副平均 ${(x.points / x.hands).toFixed(2)} 分`));
    },
  },
  {
    id: 'maximize', name: '大老二', coins: 'even',
    jobs: (long) => [
      { key: 'even', script: 'games/maximize/tools/balance', n: long ? 16000 : 4000, lot: 1000, args: (n) => [n, 1, 1] },
      { key: 'easy', script: 'games/maximize/tools/balance', n: long ? 8000 : 2000, lot: 1000, args: (n) => [n, 1, 0] },
      { key: 'hard', script: 'games/maximize/tools/balance', n: long ? 2400 : 480, lot: 60, args: (n) => [n, 2, 1] },
      { key: 'match', script: 'games/maximize/tools/balance', n: long ? 4000 : 1000, lot: 250, args: (n) => [n, 1, 1, 0, 'match'] },
    ],
    judge({ even: e, easy, hard, match: m }, c) {
      const edge = (x) => [x.points / x.hands, 2 * Math.sqrt(x.sq) / x.hands];
      c.fact('一局', `四家合计轮到 ${(e.steps / e.hands).toFixed(0)} 次；输家剩 10 张以上的占 ${PCT(e.many / e.hands / 3)}；打到 30 分平均 ${(m.hands / m.games).toFixed(1)} 局`);
      c.rate('先出的人赢', e.first, e.hands, [0.22, 0.33]);
      c.rate('拿黑桃 2 的人赢', e.spade, e.hands, [0.25, 0.42]);
      Object.values(e.seat).forEach((n, p) => c.rate(`第 ${p + 1} 个座位赢`, n, e.hands, [0.22, 0.28]));
      c.better('普通电脑比简单的少罚', ...edge(easy), '每局平均分');
      c.better('困难电脑比普通的少罚', ...edge(hard), '每局平均分');
    },
  },
  {
    id: 'admin', name: '斗地主', coins: 'even',
    jobs: (long) => [
      { key: 'even', script: 'games/admin/tools/balance', n: long ? 24000 : 6000, lot: 1500, args: (n) => [n, 1, 1] },
      { key: 'easy', script: 'games/admin/tools/balance', n: long ? 12000 : 3000, lot: 750, args: (n) => [n, 1, 0] },
      { key: 'hard', script: 'games/admin/tools/balance', n: long ? 2400 : 480, lot: 60, args: (n) => [n, 2, 1] },
      { key: 'top', script: 'games/admin/tools/balance', n: long ? 1200 : 240, lot: 60, args: (n) => [n, 2, 2] },
    ],
    judge({ even: e, easy, hard, top }, c) {
      const edge = (x) => [x.points / x.hands, 2 * Math.sqrt(x.sq) / x.hands];
      c.sound('打不完的局', e.stuck + easy.stuck + hard.stuck + top.stuck);
      c.fact('一局', `出 ${(e.turns / e.hands).toFixed(0)} 手牌，炸弹 ${(e.bombs / e.hands).toFixed(2)} 个；叫 1、2、3 分的占 ${PCT(e.bid1 / e.hands)}、${PCT(e.bid2 / e.hands)}、${PCT(e.bid3 / e.hands)}`);
      c.rate('普通电脑互打，管理员赢', e.admin, e.hands, [0.45, 0.6], '自己觉得牌好才会当，所以比一半高一点');
      c.rate('困难电脑互打，管理员赢', top.admin, top.hands, [0.45, 0.68]);
      c.rate('春天', e.spring, e.hands, [0.005, 0.1], '输的一方几乎没出过牌');
      c.between('每局重新发牌的次数', e.again / e.hands, [0, 0.2], (v) => v.toFixed(2), '三个人都不当才重发');
      c.better('普通电脑比简单的多赢', ...edge(easy), '每局平均得分');
      c.better('困难电脑比普通的多赢', ...edge(hard), '每局平均得分');
    },
  },
  {
    id: 'unpack', name: '拆包', coins: 'shop',
    jobs: (long) => [
      ...['shop', 'beach', 'retro', 'bistro', 'carousel'].map((m) => ({ key: m, script: 'games/unpack/tools/balance', n: long ? 80 : 24, lot: 8, args: (n) => [n, 'normal', 'normal', 40, 5, m] })),
      { key: 'easy', script: 'games/unpack/tools/balance', n: long ? 60 : 24, lot: 12, args: (n) => [n, 'normal', 'easy'] },
      { key: 'hard', script: 'games/unpack/tools/balance', n: long ? 60 : 24, lot: 12, args: (n) => [n, 'normal', 'hard'] },
      ...(long ? ['shop', 'beach', 'retro', 'bistro', 'carousel'].map((m) => ({ key: `${m} 16`, script: 'games/unpack/tools/balance', n: 16, lot: 2, args: (n) => [n, 'normal', 'normal', 40, 16, m] })) : []),
    ],
    judge(r, c) {
      const M = { shop: '商品页', beach: '海边壁纸', retro: '旧版首页', bistro: '美食博客', carousel: '轮播大厅' };
      const guns = {}; let kills = 0, won = 0, n = 0, secs = 0, rounds = 0;
      for (const [k, x] of Object.entries(r)) {
        const [m, big] = k.split(' ');
        if (!M[m]) continue;
        c.rate(`${M[m]}${big ? '，16 对 16' : ''}：进攻方赢的回合`, x.raid, x.rounds, [0.4, 0.62]);
        won += x.team0; n += x.matches; secs += x.secs; rounds += x.rounds;
        for (const [g, v] of Object.entries(x.guns)) { guns[g] = (guns[g] ?? 0) + v; kills += v; }
      }
      c.fact('一回合', `${(secs / rounds).toFixed(0)} 秒，一场 ${(rounds / n).toFixed(1)} 回合`);
      const top = Object.entries(guns).sort((a, b) => b[1] - a[1]);
      c.fact('击倒最多的武器', top.slice(0, 5).map(([g, v]) => `${g} ${PCT(v / kills)}`).join('，'));
      c.rate('水平相同时玩家这队赢', won, n, [0.4, 0.6]);
      c.rate('普通打赢简单', r.easy.team0, r.easy.matches, [0.65, 1]);
      c.rate('普通打赢困难', r.hard.team0, r.hard.matches, [0, 0.4]);
      c.between('最常用的一把枪占的击倒', top[0][1] / kills, [0, 0.3], PCT, '太高就是别的枪没人用');
    },
  },
  {
    id: 'pool', name: '台球', coins: 'nine even',
    jobs: (long) => ['nine', 'eight', 'snooker6'].flatMap((k) => [
      { key: `${k} even`, script: 'games/pool/tools/balance', n: long ? 100 : 32, lot: 8, args: (n) => [k, n, 1, 1] },
      { key: `${k} easy`, script: 'games/pool/tools/balance', n: long ? 40 : 16, lot: 8, args: (n) => [k, n, 1, 0] },
      { key: `${k} hard`, script: 'games/pool/tools/balance', n: long ? 40 : 16, lot: 8, args: (n) => [k, n, 2, 1] },
    ]),
    judge(r, c) {
      const K = { nine: '9 球', eight: '中式八球', snooker6: '斯诺克（6 红）' };
      c.sound('没打完的局', Object.values(r).reduce((n, x) => n + x.stuck, 0));
      for (const [k, name] of Object.entries(K)) {
        const e = r[`${k} even`], a = r[`${k} easy`], b = r[`${k} hard`];
        c.fact(name, `一局 ${(e.shots / e.frames).toFixed(0)} 杆`);
        c.rate(`${name}：先开球的赢`, e.wins.a, e.wins.a + e.wins.b, [0.3, 0.7]);
        c.rate(`${name}：普通打赢简单`, a.wins.a, a.frames, [0.55, 1]);
        c.rate(`${name}：困难打赢普通`, b.wins.a, b.frames, [0.55, 1]);
      }
    },
  },
  {
    id: 'gomoku', name: '五子棋', coins: 'free even',
    jobs: (long) => ['free', 'renju'].flatMap((rule) => [
      { key: `${rule} even`, script: 'games/gomoku/tools/balance', n: long ? 400 : 100, lot: 25, args: (n) => [rule, n, 1, 1] },
      { key: `${rule} easy`, script: 'games/gomoku/tools/balance', n: long ? 200 : 60, lot: 20, args: (n) => [rule, n, 1, 0] },
      { key: `${rule} hard`, script: 'games/gomoku/tools/balance', n: long ? 80 : 24, lot: 4, args: (n) => [rule, n, 2, 1] },
      { key: `${rule} still`, script: 'games/gomoku/tools/balance', n: 20, lot: 20, args: (n) => [rule, n, 'still', 0] },
    ]),
    judge(r, c) {
      c.sound('走了不能走的棋', Object.values(r).reduce((n, x) => n + x.stuck, 0));
      for (const [rule, name] of [['free', '自由'], ['renju', '黑棋禁手']]) {
        const e = r[`${rule} even`], a = r[`${rule} easy`], b = r[`${rule} hard`], s = r[`${rule} still`];
        c.fact(name, `一局 ${(e.moves / e.games).toFixed(0)} 步，和棋 ${PCT(e.draws / e.games)}`);
        c.rate(`${name}：水平相同时先走的赢`, e.begins.first, e.games, rule === 'free' ? [0.45, 0.75] : [0.4, 0.68], '五子棋本来就是先走的占便宜');
        c.rate(`${name}：普通打赢轻松`, a.wins.a, a.games, [0.6, 1]);
        c.rate(`${name}：困难打赢普通`, b.wins.a, b.games, [0.6, 1]);
        c.rate(`${name}：随便乱下能赢轻松`, s.wins.a, s.games, STILL);
      }
    },
  },
  {
    id: 'chess', name: '国际象棋', coins: 'even',
    jobs: (long) => [
      { key: 'even', script: 'games/chess/tools/balance', n: long ? 240 : 40, lot: 5, args: (n) => [n, 1, 1] },
      { key: 'easy', script: 'games/chess/tools/balance', n: long ? 100 : 20, lot: 5, args: (n) => [n, 1, 0] },
      { key: 'hard', script: 'games/chess/tools/balance', n: long ? 40 : 8, lot: 1, args: (n) => [n, 2, 1] },
      // The expert thinks for about two seconds a move.
      { key: 'expert', script: 'games/chess/tools/balance', n: long ? 40 : 8, lot: 1, args: (n) => [n, 3, 2] },
      { key: 'still', script: 'games/chess/tools/balance', n: 60, lot: 20, args: (n) => [n, -1, 0] },
    ],
    judge({ even: e, easy, hard, expert, still }, c) {
      c.fact('一局', `每边平均 ${(e.moves / e.games).toFixed(0)} 步；将死 ${e.mate}，逼和 ${e.stuck}，三次重复 ${e.repeat}，五十回合 ${e.fifty}，子力不足 ${e.bare}`);
      c.between('一局每边几步', e.moves / e.games, [30, 100], (v) => v.toFixed(0));
      c.rate('白方赢（和棋不算）', e.white, e.white + e.black, [0.35, 0.68]);
      c.rate('普通对普通：和棋', e.draws, e.games, [0, 0.35]);
      c.rate('普通打赢轻松', easy.first, easy.games, [0.85, 1]);
      c.rate('困难打赢普通', hard.first, hard.games, [0.75, 1]);
      c.rate('高手对困难的得分（和棋算半局）', expert.first + expert.draws / 2, expert.games, [0.55, 1]);
      c.rate('随便走打赢轻松', still.first, still.games, [0, 0.03]);
    },
  },
  {
    id: 'patience', name: '纸牌接龙',
    jobs: (long) => ['klondike', 'spider', 'freecell', 'peaks', 'pyramid', 'golf', 'yukon', 'scorpion', 'canfield', 'forty', 'baker'].map((g) => ({ key: g, script: 'games/patience/tools/balance', n: long ? 200 : 40, lot: 20, args: (n) => [n, g] })),
    judge(r, c) {
      const G = { klondike: ['经典', '翻一张', '翻三张'], spider: ['蜘蛛', '一种花色', '两种花色', '四种花色'], freecell: ['空当', '4 个空位', '3 个空位', '2 个空位'], peaks: ['三峰'], pyramid: ['金字塔', '牌堆三遍', '牌堆一遍'], golf: ['高尔夫'], yukon: ['育空'], scorpion: ['蝎子'], canfield: ['坎菲尔德'], forty: ['四十大盗'], baker: ['同花空当'] };
      let n = 0, solved = 0, slow = 0;
      for (const [g, [name, ...modes]] of Object.entries(G)) {
        const rows = Object.values(r[g].modes);
        rows.forEach((t, i) => {
          n += t.n; solved += t.solved; slow = Math.max(slow, t.slow.max);
          c.fact(modes[i] ? `${name}，${modes[i]}` : name, `只看眼前一步的玩家赢 ${PCT(t.simple / t.n)}；要想 ${Math.round(t.looked / t.n)} 个局面才能找到赢法`);
          if (i) c.order(`${name}：${modes[i - 1]}比${modes[i]}容易`, -rows[i - 1].looked / rows[i - 1].n, -t.looked / t.n, (v) => `${Math.round(-v)} 个局面`);
        });
      }
      c.sound('发出来却赢不了的局', n - solved, `查了 ${n} 局`);
      c.between('求解最慢的一局', slow / 1000, [0, 6], (v) => v.toFixed(1) + ' 秒', '决定提示要等多久');
    },
  },
  {
    id: 'poker', name: '德州扑克',
    jobs: (long) => [
      { key: 'even', script: 'games/poker/tools/balance', n: long ? 1200 : 240, lot: 60, args: (n) => [n, 1] },
      { key: 'good', script: 'games/poker/tools/balance', n: long ? 600 : 180, lot: 60, args: (n) => [n, 0, 'rock,hunter,caller,liar,reader,reader:2'] },
    ],
    judge({ even: e, good }, c) {
      const S = { rock: '石头（紧）', hunter: '猎手（紧凶）', caller: '跟注站（松）', liar: '诈唬', reader: '读牌' };
      const by = {};
      for (const [k, v] of Object.entries(e.seats)) { const s = (by[k.split(' ')[1]] ??= { n: 0, won: 0 }); s.n += v.n; s.won += v.won; }
      c.fact('一场', `平均 ${(e.hands / e.games).toFixed(0)} 手，最长 ${e.most.max} 手`);
      const best = good.seats['5 reader:2'];
      c.rate('困难水平坐进简单桌能赢', best.won, best.n, [0.17, 0.6], '平均是 17%，高手应当更高');
      c.between('平均手数', e.hands / e.games, [25, 80], (v) => v.toFixed(0));
      c.bars('每种打法赢下整场的比例（平均 17%）', shares(by, (k) => S[k] ?? k), [0.08, 0.3]);
    },
  },
  {
    id: 'slots', name: '老虎机',
    jobs: (long) => ['never', 'wild', 'holds', 'waits'].flatMap((me) => ['never', 'holds', 'waits'].filter((x) => x === 'holds' || me === 'holds').map((them) => ({ key: `${me} ${them}`, script: 'games/slots/tools/balance', n: long ? 40000 : 4000, lot: long ? 5000 : 1000, args: (n) => [n, me, them] }))),
    judge(r, c) {
      const K = { never: '只拉不固定', wild: '乱固定', holds: '会固定', waits: '会固定也会挑时机' }, back = (k) => r[k].back / r[k].paid;
      c.sound('中途 Cookie 不够的局', Object.values(r).reduce((n, x) => n + x.broke, 0));
      for (const k of Object.keys(K)) c.fact(K[k], `每押 100 拿回 ${Math.round(back(`${k} holds`) * 100)}，每次中的机会 ${PCT(r[`${k} holds`].hits / r[`${k} holds`].pulls)}`);
      c.fact('最长连续不中', `${Math.max(...Object.values(r).map((x) => x.dry.max))} 次`);
      c.between('只拉不固定拿回多少', back('never holds'), [0.68, 0.78], PCT, '算出来是 73%');
      c.between('会固定拿回多少', back('holds holds'), [0.9, 1], PCT, '不挑时机时不该超过押的');
      c.rate('水平相同时拿第一', r['holds holds'].won, r['holds holds'].games, [0.23, 0.27], '四个人，应当是 25%');
      c.rate('对会固定的：只拉不固定拿第一', r['never holds'].won, r['never holds'].games, [0.08, 0.2], '不动脑筋应当吃亏，但还有机会');
      c.rate('对会固定的：会挑时机拿第一', r['waits holds'].won, r['waits holds'].games, [0.33, 0.5]);
      ['never', 'holds', 'waits'].forEach((k, i) => c.rate(`${DIFF[i]}：会固定的玩家拿第一`, r[`holds ${k}`].won, r[`holds ${k}`].games, [[0.3, 0.5], [0.23, 0.27], [0.1, 0.22]][i]));
    },
  },
  {
    id: 'mahjong', name: '麻将', coins: 'gb',
    jobs: (long) => ['gb', 'sc'].flatMap((rule) => [['', 1, 1, 1], ['Easy', 0, 1, 1], ['Hard', 2, 1, 2], ['Still', -1, 0, 1]].map(([key, me, them, more]) => ({ key: `${rule}${key}`, script: 'games/mahjong/tools/balance', n: (long ? 1600 : 160) / more, lot: 20, args: (n) => [rule, n, me, them] }))),
    judge(r, c) {
      for (const [rule, name] of [['gb', '国标'], ['sc', '四川']]) {
        const e = r[rule], rate = (key) => [r[`${rule}${key}`].odd, r[`${rule}${key}`].games];
        c.fact(`${name}一盘`, `平均打出 ${Math.round(e.drops / e.hands)} 张牌，胡牌平均 ${(e.worth / e.wins).toFixed(1)} ${rule === 'gb' ? '番' : '分'}，自摸占 ${PCT(e.self / e.wins)}`);
        c.rate(`${name}：没有人胡的盘`, e.dry, e.hands, rule === 'gb' ? [0.02, 0.2] : [0, 0.05]);
        c.bars(`${name}：每个座位赢的比例（平均 25%）`, [0, 1, 2, 3].map((p) => ({ name: ['下', '右', '上', '左'][p], won: e[`seat${p}`], n: e.games })), [0.19, 0.31]);
        c.rate(`${name}：简单电脑坐进普通桌能赢`, ...rate('Easy'), [0.02, 0.2]);
        c.rate(`${name}：困难电脑坐进普通桌能赢`, ...rate('Hard'), [0.24, 0.55]);
        c.rate(`${name}：摸什么打什么，坐进简单桌能赢`, ...rate('Still'), [0, 0.12]);
      }
    },
  },
  {
    id: 'hearts', name: '红心大战', coins: 'even',
    jobs: (long) => [
      { key: 'even', script: 'games/hearts/tools/balance', n: long ? 12000 : 3000, lot: 1000, args: (n) => [n, 1, 1] },
      { key: 'easy', script: 'games/hearts/tools/balance', n: long ? 6000 : 1500, lot: 500, args: (n) => [n, 0, 1] },
      { key: 'hard', script: 'games/hearts/tools/balance', n: long ? 1200 : 160, lot: 20, args: (n) => [n, 2, 1] },
      { key: 'top', script: 'games/hearts/tools/balance', n: long ? 400 : 80, lot: 10, args: (n) => [n, 2, 2] },
      { key: 'still', script: 'games/hearts/tools/balance', n: 500, lot: 500, args: (n) => [n, -1, 0] },
    ],
    judge({ even: e, easy, hard, top, still }, c) {
      c.fact('一局', `到 50 赞平均 ${(e.rounds / e.games).toFixed(1)} 轮，并列赢的占 ${PCT(e.ties / e.games)}`);
      c.between('平均几轮', e.rounds / e.games, [4, 7], (v) => v.toFixed(1));
      c.bars('每个座位赢的比例（平均 25%）', [0, 1, 2, 3].map((p) => ({ name: ['下', '右', '上', '左'][p], won: e[`seat${p}`], n: e.games })), [0.21, 0.29]);
      c.rate('简单电脑坐进普通桌能赢', easy.odd, easy.games, [0.05, 0.2]);
      c.rate('困难电脑坐进普通桌能赢', hard.odd, hard.games, [0.33, 0.65]);
      c.rate('总出第一张能出的牌，坐进简单桌能赢', still.odd, still.games, [0, 0.18]);
      c.rate('普通电脑一轮里有人爆红', e.viral, e.rounds, [0.003, 0.06]);
      c.rate('困难电脑一轮里有人爆红', top.viral, top.rounds, [0.01, 0.15]);
    },
  },
  {
    id: 'xiangqi', name: '中国象棋', coins: 'even',
    jobs: (long) => [
      { key: 'even', script: 'games/xiangqi/tools/balance', n: long ? 400 : 100, lot: 10, args: (n) => [n, 1, 1] },
      { key: 'easy', script: 'games/xiangqi/tools/balance', n: long ? 200 : 40, lot: 20, args: (n) => [n, 1, 0] },
      { key: 'hard', script: 'games/xiangqi/tools/balance', n: long ? 40 : 10, lot: 1, args: (n) => [n, 2, 1] },
      { key: 'expert', script: 'games/xiangqi/tools/balance', n: long ? 40 : 10, lot: 1, args: (n) => [n, 3, 2] },
      { key: 'still', script: 'games/xiangqi/tools/balance', n: 40, lot: 40, args: (n) => [n, -1, 0] },
    ],
    judge({ even: e, easy, hard, expert, still }, c) {
      c.sound('没有下完的局', e.stuck + easy.stuck + hard.stuck + expert.stuck + still.stuck);
      c.fact('一局', `${(e.moves / e.games).toFixed(0)} 步，和棋 ${PCT(e.draws / e.games)}`);
      c.between('水平相同时一局几步', e.moves / e.games, [80, 220], (v) => v.toFixed(0));
      c.rate('水平相同时红方赢', e.red, e.games, [0.3, 0.6], '红方先走，略占便宜');
      c.rate('水平相同时和棋', e.draws, e.games, [0.05, 0.4]);
      c.rate('普通打赢轻松', easy.won, easy.games, [0.8, 1]);
      c.rate('困难打赢普通', hard.won, hard.games, [0.7, 1]);
      c.rate('高手对困难的得分（和棋算半局）', expert.won + expert.draws / 2, expert.games, [0.55, 1]);
      c.rate('总走第一步能走的，能赢轻松', still.won, still.games, STILL);
    },
  },
  {
    id: 'blackjack', name: '21 点',
    jobs: (long) => [
      { key: 'even', script: 'games/blackjack/tools/balance', n: long ? 3000 : 1000, lot: 250, args: (n) => [n, 1] },
      { key: 'good', script: 'games/blackjack/tools/balance', n: long ? 1500 : 400, lot: 100, args: (n) => [n, 0, 'miser,steady,gambler,copycat,steady:2'] },
    ],
    judge({ even: e, good }, c) {
      const S = { miser: '守财奴（总下最少）', steady: '稳健', gambler: '赌徒', copycat: '跟风', reader: '算账' }, by = {};
      for (const [k, v] of Object.entries(e.seats)) by[k.split(' ')[1]] = v;
      c.fact('一场', `平均 ${(e.hands / e.games).toFixed(0)} 手，最长 ${e.most.max} 手`);
      c.fact('每下注 100 块', `平均拿回 ${(e.got / e.bet * 100).toFixed(1)} 块`);
      const best = good.seats['4 steady:2'];
      c.rate('困难水平坐进简单桌能赢', best.won, best.n, [0.25, 0.6], '平均是 20%，高手应当更高');
      c.between('平均手数', e.hands / e.games, [14, 26], (v) => v.toFixed(0));
      c.bars('每种下注方式赢下整场的比例（平均 20%）', shares(by, (k) => S[k] ?? k), [0.05, 0.4]);
    },
  },
  {
    id: 'bubbles', name: '群发', coins: 'four',
    jobs: (long) => [
      { key: 'four', script: 'games/bubbles/tools/balance', n: long ? 240 : 72, lot: 12, args: (n) => [n, 'clear', 'four', 1] },
      { key: 'solo', script: 'games/bubbles/tools/balance', n: long ? 160 : 48, lot: 12, args: (n) => [n, 'clear', 'solo', 1] },
      { key: 'haul', script: 'games/bubbles/tools/balance', n: long ? 80 : 24, lot: 8, args: (n) => [n, 'haul', 'four', 1] },
      ...[0, 2].map((l) => ({ key: `level ${l}`, script: 'games/bubbles/tools/balance', n: long ? 100 : 32, lot: 8, args: (n) => [n, 'clear', 'four', l, 1] })),
    ],
    judge(r, c) {
      const K = { more: '多一条', far: '传更远', fast: '网速', push: '转发', redo: '刷新', mute: '免打扰', undo: '撤回', step: '后退', popup: '弹窗', ghost: '无痕', direct: '私信', jump: '跳转' };
      const f = r.four, all = (x) => Object.values(x.won).reduce((a, b) => a + b, 0);
      c.sound('没打完的场', Object.values(r).reduce((n, x) => n + x.stuck, 0));
      c.fact('一局', `4 对 4 ${(f.secs / f.rounds).toFixed(0)} 秒，各打各的 ${(r.solo.secs / r.solo.rounds).toFixed(0)} 秒，搬附件 ${(r.haul.secs / r.haul.rounds).toFixed(0)} 秒`);
      c.fact('拖到网页往里关', PCT(f.shut / f.rounds));
      c.levels([r['level 0'], f, r['level 2']].map((x) => [x.won[0] || 0, all(x)]), [[0.5, 1], [0.35, 0.65], [0.02, 0.5]], '玩家一直是普通水平');
      c.rate('平局', f.draws, f.rounds, [0, 0.12]);
      c.bars('带每种技能那一局的胜率（4 对 4，平均约 48%）', shares(f.skills, (k) => K[k] ?? k), [0.4, 0.6]);
      c.bars('带每种技能那一局的胜率（各打各的，平均 12.5%）', shares(r.solo.skills, (k) => K[k] ?? k), [0.07, 0.19]);
    },
  },
  {
    id: 'fighter', name: '结束任务', coins: 'level 1',
    jobs: (long) => [
      ...[0, 1, 2].map((l) => ({ key: `level ${l}`, script: 'games/fighter/tools/balance', n: long ? 400 : 100, lot: 50, args: (n) => [n, 1, l, '--teams'] })),
      { key: 'still', script: 'games/fighter/tools/balance', n: 40, lot: 40, args: (n) => [n, 0, 0, '--still'] },
      ...[1, 2].map((l) => ({ key: `duels ${l}`, script: 'games/fighter/tools/balance', n: long ? 140 : 35, lot: 5, args: (n) => [n, l, l, '--duels'] })),
    ],
    judge(r, c, { hero }) {
      const e = r['level 1'];
      c.sound('没打完的场', Object.values(r).reduce((n, x) => n + x.stuck, 0));
      c.fact('一场', `三对三 ${mins(e.secs, e.bouts)} 分钟，时间到才分胜负的回合每场 ${(e.time / e.bouts).toFixed(2)} 个`);
      c.levels([0, 1, 2].map((l) => [r[`level ${l}`].left, r[`level ${l}`].bouts]), [EASY, [0.35, 0.65], HARD], '玩家一直是普通水平');
      c.rate('站着不动也能赢', r.still.left, r.still.bouts, STILL, '对手是轻松难度');
      c.rate('水平相同时左边赢', e.left, e.left + e.right, [0.4, 0.6]);
      c.bars('每个角色一对一的胜率（普通难度）', shares(r['duels 1'].heroes, hero), [0.4, 0.6]);
      c.bars('每个角色一对一的胜率（困难难度）', shares(r['duels 2'].heroes, hero), [0.35, 0.65]);
    },
  },
  {
    id: 'patch', name: '加载更多', coins: 'level 1',
    jobs: (long) => [
      ...[0, 1, 2].map((l) => ({ key: `level ${l}`, script: 'games/patch/tools/balance', n: long ? 160 : 48, lot: 8, args: (n) => [n, l] })),
      { key: 'turns', script: 'games/patch/tools/balance', n: long ? 320 : 64, lot: 16, args: (n) => [n, 1, 'turns'] },
      { key: 'still', script: 'games/patch/tools/balance', n: 16, lot: 16, args: (n) => [n, 0, 'still'] },
    ],
    judge(r, c, { hero }) {
      const e = r['level 1'], t = r.turns, done = (x) => x.rounds - x.stuck;
      c.sound('没打完的局', Object.values(r).reduce((n, x) => n + x.stuck, 0));
      c.fact('一局', `平均 ${(e.days / done(e)).toFixed(0)} 天，最短 ${e.shortest.min} 天，最长 ${e.longest.max} 天，真人估计要 ${mins(e.secs, done(e))} 分钟`);
      c.levels([0, 1, 2].map((l) => [r[`level ${l}`].won, done(r[`level ${l}`])]), [EASY, MID, HARD], '玩家一直是电脑的打法，先走');
      c.rate('只过天、什么都不做也能赢', r.still.won, done(r.still), STILL, '对手是最容易的难度');
      c.rate('水平相同时先走的赢', t.first, done(t), [0.4, 0.7], '先走的总占一点便宜，网页里玩家先走');
      c.bars('每座城的胜率', shares(t.towns, (k) => ({ pop: '弹窗城', sys: '系统城' })[k] ?? k), [0.4, 0.6]);
      c.bars('每个英雄带队的胜率', shares(t.heroes, hero), [0.3, 0.7]);
    },
  },
  {
    id: 'plug', name: '拔网线', coins: 'level 1',
    jobs: (long) => [
      { key: 'even', script: 'games/plug/tools/balance', n: long ? 400 : 80, lot: 10, args: (n) => [n, 1, 1] },
      ...[0, 1, 2].map((l) => ({ key: `level ${l}`, script: 'games/plug/tools/balance', n: long ? 160 : 40, lot: 10, args: (n) => [n, 'play', l] })),
      ...[0, 1].map((l) => ({ key: `still ${l}`, script: 'games/plug/tools/balance', n: long ? 160 : 40, lot: 10, args: (n) => [n, 'still', l] })),
    ],
    judge(r, c, { hero }) {
      const e = r.even;
      c.sound('没打完的局', Object.values(r).reduce((n, x) => n + x.stuck, 0));
      c.fact('一局', `${mins(e.secs, e.matches)} 分钟，最短 ${e.length.min.toFixed(1)}，最长 ${e.length.max.toFixed(1)}，击败 ${(e.kills / e.matches).toFixed(0)} 次，第一座防火墙在第 ${mins(e.first, e.matches)} 分钟倒`);
      c.levels([0, 1, 2].map((l) => [r[`level ${l}`].blue, r[`level ${l}`].matches]), [EASY, [0.35, 0.7], HARD], '玩家一直是普通水平');
      c.rate('站着不动也能赢（轻松）', r['still 0'].blue, r['still 0'].matches, [0, 0.4], '四个队友会替玩家打');
      c.rate('站着不动也能赢（普通）', r['still 1'].blue, r['still 1'].matches, [0, 0.3], '四个队友会替玩家打');
      c.rate('水平相同时蓝队赢', e.blue, e.matches, [0.4, 0.6]);
      c.between('一局的分钟数', e.secs / e.matches / 60, [10, 17], (v) => v.toFixed(1));
      c.bars('每个角色所在队的胜率（水平相同）', shares(e.heroes, hero), [0.38, 0.62]);
      c.fact('插件', `电脑每种位置买固定的几个，16 个里用到 ${Object.keys(e.plugs).length} 个，所以这里看不出插件的强弱`);
      c.fact('一局里没用上的技能', `每局 ${(e.idle / e.matches).toFixed(1)} 个（一共 30 个）`);
    },
  },
  {
    id: 'history', name: '清除历史记录', coins: 'level 1',
    jobs: (long) => [
      ...[0, 1, 2].map((l) => ({ key: `level ${l}`, script: 'games/history/tools/balance', n: long ? 80 : 16, lot: 2, args: (n) => [n, 'rescue', 'builds', l] })),
      ...[0, 1, 2].map((l) => ({ key: `endless ${l}`, script: 'games/history/tools/balance', n: long ? 24 : 4, lot: 1, args: (n) => [n, 'endless', 'builds', l] })),
      { key: 'walks', script: 'games/history/tools/balance', n: long ? 40 : 12, lot: 2, args: (n) => [n, 'rescue', 'walks', 1] },
      { key: 'still', script: 'games/history/tools/balance', n: 8, lot: 4, args: (n) => [n, 'rescue', 'still', 0] },
    ],
    judge(r, c) {
      const e = r['level 1'], nights = (l) => r[`endless ${l}`].nights / r[`endless ${l}`].rounds;
      c.sound('没打完的局', Object.values(r).reduce((n, x) => n + x.stuck, 0));
      c.fact('无尽能撑几夜', [0, 1, 2].map((l) => `${DIFF[l]} ${nights(l).toFixed(1)}`).join('，') + '，25 分钟封顶');
      c.levels([0, 1, 2].map((l) => [r[`level ${l}`].won, r[`level ${l}`].rounds]), [[0.8, 1], [0.6, 1], [0.3, 0.85]], '会盖营地的电脑玩家');
      c.between('等救援一局几分钟', e.secs / e.rounds / 60, [4, 14], (v) => v.toFixed(1));
      c.rate('还没天黑就输了', e.dusk, e.rounds, [0, 0.05]);
      c.rate('从不建造也能获救', r.walks.won, r.walks.rounds, [0, 0.2]);
      c.rate('站着不动也能获救', r.still.won, r.still.rounds, STILL, '轻松难度');
    },
  },
  {
    id: 'flight', name: '飞行模式', coins: 'level 1',
    jobs: (long) => {
      const job = (key, who, planes, off, play) => ({ key, script: 'games/flight/tools/balance', n: long ? 8000 : 1600, lot: long ? 1000 : 400, args: (n) => [n, who, planes, off, ...(play ? ['play'] : [])] });
      return [...[0, 1, 2].map((l) => job(`level ${l}`, `1,${l},${l},${l}`, 2, 56, true)), job('mixed', '0,1,2', 4, 56), job('even', '1,1,1,1', 2, 56), job('four', '1,1,1,1', 4, 56, true), job('two', '1,1', 2, 56, true), job('three', '1,1,1', 2, 56, true), job('six', '1,1,1,1', 4, 6, true), job('pairs', '1,1,1,1', 4, 246, true)];
    },
    judge(r, c) {
      c.sound('没打完的局', Object.values(r).reduce((n, x) => n + x.stuck, 0));
      for (const [k, t] of Object.entries({ 'level 1': '四方，每人 2 架', four: '四方，每人 4 架', three: '三方，每人 2 架', two: '两方，每人 2 架', six: '四方 4 架，只有 6 能起飞', pairs: '四方 4 架，双数能起飞' })) c.fact(t, `${mins(r[k].secs, r[k].matches)} 分钟，掷 ${Math.round(r[k].rolls / r[k].matches)} 次，撞 ${(r[k].hits / r[k].matches).toFixed(1)} 次`);
      c.levels([0, 1, 2].map((l) => [r[`level ${l}`].won[0], r[`level ${l}`].matches]), [[0.28, 0.6], [0.2, 0.3], [0.1, 0.25]], '玩家一直是普通水平，四个人里拿第一');
      const m = r.mixed;
      c.bars('轻松、普通、困难同桌，各赢多少', Object.values(m.won).map((won, i) => ({ name: DIFF[i], won, n: m.matches })), [0.05, 0.62]);
      c.bars('水平一样时，每个位置赢多少', Object.values(r.even.seat).map((won, i) => ({ name: ['下', '左', '上', '右'][i], won, n: r.even.matches })), [0.21, 0.29]);
      c.between('一局的分钟数（每人 2 架）', r['level 1'].secs / r['level 1'].matches / 60, [3, 8], (v) => v.toFixed(1));
    },
  },
  {
    id: 'lobby', name: '主线“开游戏厅”', coins: '',
    jobs: (long) => [{ key: 'all', script: 'lobby/tools/own', n: long ? 24 : 8, lot: 2, args: (n) => [n, 100] }],
    judge({ all }, c) {
      const WAYS = { games: '只买游戏', decor: '先装饰', shops: '先开零食柜和吧台', even: '样样都买' }, per = (k, f) => all[k][f] / all[k].n, ways = Object.keys(WAYS);
      c.fact('怎么跑', '同一间店按四种打法各经营 100 天');
      for (const k of ways) c.fact(WAYS[k], `第 ${(all[k].second / Math.max(1, all[k].moved)).toFixed(0)} 天换到门面，第 ${(all[k].full / Math.max(1, all[k].filled)).toFixed(0)} 天摆满六款；开头每天赚 ${Math.round(per(k, 'first'))}，最后每天赚 ${Math.round(per(k, 'late'))}，口碑 ${Math.round(per(k, 'fame'))}`);
      for (const k of ways) c.rate(`${WAYS[k]}：100 天里能换到门面`, all[k].moved, all[k].n, [1, 1], '哪种打法都不该卡住');
      c.sound('把钱赔光的天数', ways.reduce((n, k) => n + all[k].low, 0));
      const rich = ways.map((k) => per(k, 'rich')), top = Math.max(...rich), bottom = Math.min(...rich);
      c.between('最好的打法是最差的几倍', top / bottom, [1, 2.2], (v) => v.toFixed(2));
      c.between('开头每天赚多少', ways.reduce((n, k) => n + per(k, 'first'), 0) / ways.length, [30, 90], (v) => String(Math.round(v)));
    },
  },
];
