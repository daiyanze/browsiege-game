// Those who dare are paid for it: doubling and winning has a prize, and going over costs a little.
const doubled = new Set(), over = new Set();
Blackjack.mod({
  api: 1,
  id: 'nerve',
  version: '1.0.0',
  name: { zh: '胆大有奖', en: 'Paid nerves', fr: 'Prime d’audace', de: 'Mut zahlt sich aus', pt: 'Prêmio de coragem' },
  about: { zh: '加倍后赢钱再得 6；爆掉的人多付 2', en: 'Winning after a double pays 6 more; going over costs 2 more', fr: 'Gagner après avoir doublé rapporte 6 de plus ; dépasser coûte 2 de plus', de: 'Ein Sieg nach dem Verdoppeln bringt 6 dazu; wer sich überkauft, zahlt 2 extra', pt: 'Vencer depois de dobrar rende mais 6; estourar custa mais 2' },
  on: {
    bet() { doubled.clear(); over.clear(); },
    double(game, seat) { doubled.add(seat); },
    bust(game, seat) { over.add(seat); },
    end(game, won) {
      for (const p of over) game.pay(p, -2);
      for (const p of doubled) if (won[p] > 0) {
        game.pay(p, 6);
        if (p === 0) game.say({ zh: '胆大有奖，+6', en: 'Nerve pays: +6', fr: 'Audace payante : +6', de: 'Mut zahlt sich aus: +6', pt: 'Coragem paga: +6' });
      }
    },
  },
});
