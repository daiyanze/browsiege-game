// The mod that the AI workshop opens with. Written the way the AI writes them: art() is put in
// front of it by wrap() in workshop.ts.
const KING = art({ k: '#0b0f1a', p: '#8a4df0', l: '#b98cff', d: '#5a2bb0', w: '#ffffff', r: '#ff3b4e', y: '#ffd23f', o: '#ff8a3d' }, 4, `
      .......y....y......y....y.......
      .......yy..yyy....yyy..yy.......
      .......yyyyyyyyyyyyyyyyyy.......
      .......yoyyyoyyyyyyoyyyoy.......
      ...kkkkkkkkkkkkkkkkkkkkkkkkkk...
      ..kppppppppppppppppppppppppppk..
      .kpllllllllllppppppllllllllllpk.
      .kplpppppppppppppppppppppppplpk.
      .kppkkkkkppppppppppppppkkkkkppk.
      .kpkwwwwwkkppppppppppkkwwwwwkpk.
      .kpkwwwwwwwkppppppppkwwwwwwwkpk.
      .kpkwwwrrwwkppppppppkwwrrwwwkpk.
      .kpkwwwrrwwkppppppppkwwrrwwwkpk.
      .kppkwwwwwkppppppppppkwwwwwkppk.
      .kpppkkkkkppppppppppppkkkkkpppk.
      .kppppppppppppppppppppppppppppk.
      .kpppkkkkkkkkkkkkkkkkkkkkkkpppk.
      .kpppkwkwwkwwkwwwwkwwkwwkwkpppk.
      .kpppkwkwwkwwkwwwwkwwkwwkwkpppk.
      .kpppkrrrrrrrrrrrrrrrrrrrrkpppk.
      .kpppkwwkwwkwwkwwkwwkwwkwwkpppk.
      .kpppkkkkkkkkkkkkkkkkkkkkkkpppk.
      .kddppppppppppppppppppppppppddk.
      .kddddddddddddddddddddddddddddk.
      ..kkkkkkkkkkkkkkkkkkkkkkkkkkkk..
      ......kddk............kddk......
      ......kddk............kkkk......
      ......kkkk......................`, `
      .......y....y......y....y.......
      .......yy..yyy....yyy..yy.......
      .......yyyyyyyyyyyyyyyyyy.......
      .......yoyyyoyyyyyyoyyyoy.......
      ...kkkkkkkkkkkkkkkkkkkkkkkkkk...
      ..kppppppppppppppppppppppppppk..
      .kpllllllllllppppppllllllllllpk.
      .kplpppppppppppppppppppppppplpk.
      .kppkkkkkppppppppppppppkkkkkppk.
      .kpkwwwwwkkppppppppppkkwwwwwkpk.
      .kpkwwwwwwwkppppppppkwwwwwwwkpk.
      .kpkwwwrrwwkppppppppkwwrrwwwkpk.
      .kpkwwwrrwwkppppppppkwwrrwwwkpk.
      .kppkwwwwwkppppppppppkwwwwwkppk.
      .kpppkkkkkppppppppppppkkkkkpppk.
      .kppppppppppppppppppppppppppppk.
      .kpppkkkkkkkkkkkkkkkkkkkkkkpppk.
      .kpppkwkwwkwwkwwwwkwwkwwkwkpppk.
      .kpppkwkwwkwwkwwwwkwwkwwkwkpppk.
      .kpppkrrrrrrrrrrrrrrrrrrrrkpppk.
      .kpppkwwkwwkwwkwwkwwkwwkwwkpppk.
      .kpppkkkkkkkkkkkkkkkkkkkkkkpppk.
      .kddppppppppppppppppppppppppddk.
      .kddddddddddddddddddddddddddddk.
      ..kkkkkkkkkkkkkkkkkkkkkkkkkkkk..
      ......kddk............kddk......
      ......kkkk............kddk......
      ......................kkkk......`);
const COUPON = art({ k: '#0b0f1a', y: '#ffd23f', o: '#ff8a3d', r: '#ff3b4e', w: '#fff6d8' }, 2, `
  .kkkkkkkkkkkkkk.
  kyyyyyyoyyyyyyyk
  kywwwwyoyyrryyrk
  .kwwwwyoyyrryryk
  .kyyyyyoyyyyryyk
  .kwwwwyoyyyryyyk
  kywwwwyoyyryrryk
  kyyyyyyoyryyrryk
  .kkkkkkkkkkkkkk.`);

Browsiege.mod({
  api: 1,
  id: 'renew-king',
  version: '1.0.0',
  name: '自动续费魔王',
  about: '第 1 波就来一位首领：绕圈撒账单，扣款时朝你连开三枪，半血后越催越急。商店多一张过期优惠券。',
  numbers: { waves: { 1: { secs: 60, foes: { popup: 12 } } } },
  foes: {
    'renew-king': {
      name: '自动续费魔王', hp: 650, speed: 42, touch: 14, bytes: 45, heavy: true, color: '#8a4df0', look: KING,
      step(game, foe, dt) {
        const d = foe.data;
        d.wait = (d.wait ?? 2) - dt;
        if (!d.angry && foe.hp < foe.maxHp / 2) {
          d.angry = true;
          game.banner('恢复原价！', '他开始催得更急');
          for (const side of [-90, 90]) game.spawn('popup', { x: foe.x + side, y: foe.y + 40 });
        }
        if (d.wait > 0) return;
        d.turn = (d.turn ?? 0) + 1;
        d.wait = d.angry ? 1.9 : 2.7;
        if (d.turn % 2) {
          const n = d.angry ? 14 : 10;
          const from = game.random() * Math.PI;
          for (let i = 0; i < n; i++) game.bullet({ x: foe.x, y: foe.y - 40, angle: from + (i * Math.PI * 2) / n, speed: 130, dmg: 7 });
          return;
        }
        game.text(foe.x, foe.y - 70, '正在扣款…', '#ffd23f');
        for (let i = 0; i < 3; i++) {
          game.after(0.6 + i * 0.18, () => {
            if (foe.dead) return;
            game.bullet({ x: foe.x, y: foe.y - 40, angle: Math.atan2(game.player.y - foe.y + 40, game.player.x - foe.x), speed: 190, dmg: 8 });
          });
        }
      },
      dies(game) { game.banner('已取消订阅', '这次是真的'); },
    },
  },
  boosts: {
    'old-coupon': { name: '过期优惠券', about: '伤害 +30%，护甲 -10%', price: 14, max: 3, picture: COUPON, like: { damage: 2, armor: -1 } },
  },
  on: {
    waveStart(game) {
      if (game.wave % 5 !== 1) return;
      game.after(2.5, () => {
        game.banner('自动续费魔王', '您的免费试用已结束');
        game.spawn('renew-king');
      });
    },
  },
});
