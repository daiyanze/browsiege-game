// Whoever is behind gets help, and every firewall that falls heals those who tore it down.
Plug.mod({
  api: 1,
  id: 'bounty',
  version: '1.0.0',
  name: { zh: '落后补贴', en: 'Catch-up pay', fr: 'Prime de retard', de: 'Aufholprämie', pt: 'Bônus de virada' },
  about: { zh: '每 30 秒给落后的一方发钱，推掉防火墙的一方回一半血', en: 'Every 30 seconds the side behind is paid, and tearing down a firewall heals half', fr: 'Toutes les 30 secondes le camp mené est payé, et abattre un pare-feu rend la moitié de la vie', de: 'Alle 30 Sekunden bekommt die Seite im Rückstand Geld, und ein Firewall-Fall heilt die Hälfte', pt: 'A cada 30 segundos o lado que perde recebe dinheiro, e derrubar um firewall cura metade' },
  on: {
    second(game, secs) {
      if (secs % 30 || game.mine === game.theirs) return;
      const who = game.mine < game.theirs ? 'mine' : 'theirs';
      game.pay(150, who);
      if (who === 'mine') game.say({ zh: '补贴 150', en: '150 to catch up', fr: '150 pour revenir', de: '150 zum Aufholen', pt: '150 para virar' });
    },
    tower(game, whose) { game.heal(0.5, whose === 'mine' ? 'theirs' : 'mine'); },
  },
});
