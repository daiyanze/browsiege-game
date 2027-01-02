// For two.mjs and friends-mods.mjs: several people at one table, side by side in one window.
/** The seat around each game: it is the lobby to it. What one says reaches the other a little later, as in a network. */
export const SEAT = `<!DOCTYPE html><body style="margin:0;background:#000"><script>
const me = +location.hash[1], id = location.hash.slice(3), hub = parent;
hub.seats ??= []; const people = () => hub.seats.filter(Boolean).map((s) => s.who).filter((p) => !p.gone);
const mine = hub.seats[me] = { who: { id: me, name: ['Ada', 'Bo', 'Cy'][me], color: ['#ffd257', '#8fd0ff', '#8df0a5'][me], away: false, sat: me }, ear: null };
window.lobbyTable = { me, served: location.search === '?served', people, say(d, to, fast) { const t = JSON.stringify(d); hub.sent = (hub.sent ?? 0) + t.length; for (const s of hub.seats) if (s && s !== mine && !s.who.gone && (to === undefined || to === s.who.id)) setTimeout(() => s.ear?.heard(me, JSON.parse(t)), 8); }, hush(team) { (window.hushed ??= []).push(team); }, listen(e) { mine.ear = e; for (const s of hub.seats) if (s && s !== mine) s.ear?.changed(); } };
window.go = () => { mine.who.gone = true; document.querySelector('iframe').remove(); for (const s of hub.seats) if (s && s !== mine) s.ear?.changed(); };
const f = document.createElement('iframe'); f.style.cssText = 'border:0;width:100vw;height:100vh;display:block'; f.allow = 'gamepad'; f.src = '/' + id; document.body.append(f);
</script>`;

/** What `look` sees in a page now and a little later: as soon as it is something else, or after six seconds if it stays the same. */
export async function goesOn(page, look) {
  const was = await page.evaluate(look);
  let now = was;
  for (const end = Date.now() + 6000; JSON.stringify(now) === JSON.stringify(was) && Date.now() < end; now = await page.evaluate(look)) await new Promise((f) => setTimeout(f, 100));
  return [was, now];
}
