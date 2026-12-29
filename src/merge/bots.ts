// The lords played by the computer. They see what the player sees, never anybody's orders, and act through `give` as well.
import { Rng } from '../engine';
import { CITIES, FORM_IDS, JOBS, PEOPLE, PRICES, type Form, type Job } from './data';
import { isLord, near, type Sim } from './sim';

/** How well attacks have to look, and how much of a city stays at home. The lion likes a fight. */
const MOOD = [{ odds: 1.3, keep: 0.6 }, { odds: 1.2, keep: 0.5 }, { odds: 1.4, keep: 0.65 }];

export function think(g: Sim, side: number, seed = g.s.turn * 31 + side): void {
  const { s } = g;
  if (s.sides[side].out || s.phase !== 'plan') return;
  const rng = new Rng(seed ^ s.seed), mood = MOOD[side], own = g.cities(side), purse = s.sides[side];
  const careful = s.level === 0 && side !== s.me ? 1.4 : 1;
  const hostile = (c: number) => s.cities[c].side !== side && !g.peace(side, s.cities[c].side);
  /** Soldiers that could be at this city soon. */
  const threat = (c: number) => Math.max(0, ...near(c).filter((n) => hostile(n) && s.cities[n].side >= 0).map((n) => s.cities[n].troops)) + s.armies.filter((a) => a.to === c && a.side !== side && !a.home).reduce((n, a) => n + a.troops, 0);
  const front = own.filter((c) => near(c).some(hostile));

  // Armies coming, or fighting: schemes first.
  for (const a of s.armies) {
    if (a.home || g.left(side) <= 1) continue;
    const wits = g.free(side, 'wit').find((i) => PEOPLE[i].wit >= 72);
    if (wits === undefined) break;
    if (a.side === side) { if (a.spirit < 48) g.give(side, { do: 'plot', who: wits, kind: 'cheer', army: a.id }); continue; }
    if (s.cities[a.to].side !== side || g.peace(side, a.side)) continue;
    const kind = a.fights ? 'freeze' : 'fake';
    if (g.chance({ do: 'plot', who: wits, kind, army: a.id }) >= 35) g.give(side, { do: 'plot', who: wits, kind, army: a.id });
  }
  // One that has no chance any more goes home.
  for (const a of s.armies) if (a.side === side && !a.home && a.fights && s.cities[a.to].side !== side && g.odds(a.who, a.form, a.troops, a.spirit, a.to) < 0.45 && s.cities[a.from].side === side) g.give(side, { do: 'turn', army: a.id, to: a.from });

  // Attack where it looks best.
  const best = () => {
    let top = { score: 0, city: -1, to: -1, who: [] as number[], form: 'arrow' as Form, troops: 0 };
    for (const city of own) {
      const people = g.free(side, 'lead', city);
      if (!people.length) continue;
      const danger = threat(city), stay = Math.max(1500, danger * mood.keep);
      for (const to of near(city).filter(hostile)) {
        const helped = s.armies.filter((a) => a.side === side && a.to === to && !a.home).reduce((n, a) => n + g.odds(a.who, a.form, a.troops, a.spirit, to), 0);
        if (helped > 2.2) continue;
        // Fighters go, whoever is best at building stays if there is a choice.
        const who = [...people].sort((a, b) => PEOPLE[b].lead + PEOPLE[b].might - PEOPLE[a].lead - PEOPLE[a].might).filter((i, k) => k === 0 || PEOPLE[i].might + PEOPLE[i].wit > 125).slice(0, Math.max(1, Math.min(5, people.length - (own.length > 1 ? 0 : 1))));
        const troops = Math.floor(Math.min(g.spare(city) - stay, g.holds(who), purse.power / 0.13) / 100) * 100;
        if (troops < 2500) continue;
        for (const form of FORM_IDS) {
          const fit = who.reduce((n, i) => n + (PEOPLE[i].skills.some((v, k) => v && ({ arrow: [0, 1], ring: [1, 3], slash: [2, 0], block: [3, 2] })[form].includes(k)) ? 1 : 0), 0);
          const odds = g.odds(who, form, troops, s.cities[city].spirit + 8, to) * (0.85 + 0.06 * fit) + helped * 0.8;
          if (odds < mood.odds * careful) continue;
          const score = odds * (1 + CITIES[to].size * 0.15) * (s.cities[to].side < 0 ? 1.15 : 1) * rng.range(0.9, 1.1);
          if (score > top.score) top = { score, city, to, who, form, troops };
        }
      }
    }
    return top;
  };
  for (let n = 0; n < 3 && g.left(side) > 0; n++) { const t = best(); if (t.city < 0 || !g.give(side, { do: 'march', city: t.city, who: t.who, form: t.form, troops: t.troops, to: t.to })) break; }

  // Help for a city that is besieged: whoever comes is met outside the gate.
  for (const c of own) {
    const siege = s.armies.filter((a) => a.to === c && a.side !== side && !a.home && !g.peace(side, a.side)).reduce((n, a) => n + a.troops, 0);
    if (!siege || g.left(side) <= 1) continue;
    // Strong enough to go out and meet them oneself?
    const first = s.armies.filter((a) => a.to === c && a.side !== side && !a.home && !g.peace(side, a.side)).sort((a, b) => b.troops - a.troops)[0], guard = g.free(side, 'lead', c).slice(0, 4);
    const out = Math.floor(Math.min(g.spare(c) - 1200, g.holds(guard), purse.power / 0.13) / 100) * 100;
    if (guard.length && out > first.troops * 0.85 && hostile(first.from) && g.give(side, { do: 'march', city: c, who: guard, form: guard.some((i) => PEOPLE[i].skills[0]) ? 'arrow' : 'slash', troops: out, to: near(c).includes(first.from) ? first.from : near(c).filter(hostile)[0] })) continue;
    if (siege < s.cities[c].troops * 0.3) continue;
    for (const from of near(c).filter((n) => s.cities[n].side === side)) {
      const who = g.free(side, 'lead', from).slice(0, 3), troops = Math.floor(Math.min(g.spare(from) - 1500, g.holds(who), purse.power / 0.13) / 100) * 100;
      if (who.length && troops >= 2500) { g.give(side, { do: 'march', city: from, who, form: who.some((i) => PEOPLE[i].skills[0]) ? 'arrow' : 'slash', troops, to: c }); break; }
    }
  }

  // Soldiers and officers who have nothing to fear go to where they are needed.
  for (const c of own) {
    if (front.includes(c) || !front.length || g.left(side) <= 1) continue;
    const who = g.free(side, 'lead', c), troops = Math.floor(Math.min(g.spare(c) - 1200, g.holds(who.slice(0, 1))) / 100) * 100;
    if (who.length < 1 || troops < 2000) continue;
    const to = front.filter((f) => g.route(side, c, f)).sort((a, b) => s.cities[a].troops - threat(a) - s.cities[b].troops + threat(b))[0];
    if (to !== undefined) g.give(side, { do: 'march', city: c, who: who.slice(0, who.length > 2 ? 2 : 1), form: 'arrow', troops, to });
  }
  for (const c of front) {
    if (g.staff(c).length || g.left(side) <= 1) continue;
    const from = own.find((o) => near(o).includes(c) && g.free(side, 'lead', o).length > 1 && g.spare(o) > 2500);
    if (from !== undefined) g.give(side, { do: 'march', city: from, who: [g.free(side, 'lead', from)[1]], form: 'arrow', troops: 600, to: c });
  }

  // Peace with the stronger one while there is another to fight.
  const others = s.sides.flatMap((x, i) => (i !== side && !x.out ? [i] : []));
  if (others.length > 1) {
    const strong = [...others].sort((a, b) => g.total(b) - g.total(a))[0];
    if (!g.peace(side, strong) && g.total(strong) > g.total(side) * 1.25 && rng.next() < 0.4) {
      if (strong === s.me) { if (!s.offers.includes(side)) s.offers.push(side); } else { const who = g.free(side, 'craft')[0]; if (who !== undefined) g.give(side, { do: 'truce', who, to: strong }); }
    }
  }
  for (const w of s.people.flatMap((o, i) => (o.jail === side ? [i] : []))) { const who = g.free(side, 'craft')[0]; if (who !== undefined && g.left(side) > 1) g.give(side, { do: 'talk', who, whom: w }); }
  for (const i of g.at(side)) if (!isLord(i) && s.people[i].loyal < 66 && purse.bytes > PRICES.reward + 250) g.reward(side, i);

  // What is left goes into the cities.
  const wants: { job: Job; city: number; v: number }[] = own.flatMap((city) => {
    const c = s.cities[city], danger = threat(city), size = CITIES[city].size, inc = g.income(side);
    const has = front.includes(city) ? 1 : 0.6;
    return [
      { job: 'recruit' as Job, city, v: (purse.power > 1500 && inc.power > -300 ? 1.1 : 0.2) * has * (danger > c.troops ? 1.7 : 1) * (c.stars / 75) },
      { job: 'shop' as Job, city, v: 1 - c.shop / (260 * size) * 0.8 + (s.turn < 8 ? 0.25 : 0) },
      { job: 'plant' as Job, city, v: 0.85 - c.plant / (260 * size) * 0.8 + (inc.power < 300 ? 0.7 : 0) },
      { job: 'wall' as Job, city, v: danger > c.troops * 0.8 && c.wall < 700 * (size + 1) ? 1 : 0.15 },
      { job: 'drill' as Job, city, v: c.spirit < 85 ? (0.95 - c.spirit / 110) * 1.7 * has : 0 },
      { job: 'search' as Job, city, v: 0.55 },
    ];
  }).map((w) => ({ ...w, v: w.v * rng.range(0.85, 1.15) })).sort((a, b) => b.v - a.v);
  for (const w of wants) { if (g.left(side) <= 0) break; const who = g.free(side, JOBS[w.job].stat, w.city)[0]; if (who !== undefined && w.v > 0.2) g.give(side, { do: 'work', city: w.city, who, job: w.job }); }
}
