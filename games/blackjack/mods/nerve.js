// Those who dare are paid for it: doubling and winning has a prize, and going over costs a little.
const doubled = new Set(), over = new Set();
Blackjack.mod({
  api: 1,
  id: 'nerve',
  version: '1.0.0',
  name: { zh: '胆大有奖', en: 'Paid nerves', fr: 'Prime d’audace', de: 'Mut zahlt sich aus', pt: 'Prêmio de coragem' },
  about: { zh: '加倍后赢钱再得 60；爆掉的人多付 20', en: 'Winning after a double pays 60 more; going over costs 20 more', fr: 'Gagner après avoir doublé rapporte 60 de plus ; dépasser coûte 20 de plus', de: 'Ein Sieg nach dem Verdoppeln bringt 60 dazu; wer sich überkauft, zahlt 20 extra', pt: 'Vencer depois de dobrar rende mais 60; estourar custa mais 20' },
  on: {
    bet() { doubled.clear(); over.clear(); },
    double(game, seat) { doubled.add(seat); },
    bust(game, seat) { over.add(seat); },
    end(game, won) {
      for (const p of over) game.pay(p, -20);
      for (const p of doubled) if (won[p] > 0) {
        game.pay(p, 60);
        if (p === 0) game.say({ zh: '胆大有奖，+60', en: 'Nerve pays: +60', fr: 'Audace payante : +60', de: 'Mut zahlt sich aus: +60', pt: 'Coragem paga: +60' });
      }
    },
  },
});
