// The outfits part of the options page: shows installed art packs, imports new ones and
// switches between them.
import { ART_CHARS, FACINGS, MAX_PACKS, Pack, PlayerArt, activeId, listPacks, removePack, saveHero, savePack, setActive } from '../../games/city/src/pack';
import { PackError, readPack } from './packzip';
import { O, say as text } from '../../games/city/i18n/options';
import { PLAYER_ART } from '../../games/city/src/generated/player-art';

const list = document.getElementById('packs')!;
const file = document.getElementById('packFile') as HTMLInputElement;
const status = document.getElementById('packStatus')!;
let timer = 0;

function say(lines: { text: string; bad?: boolean }[]): void {
  status.replaceChildren(
    ...lines.map((l) => {
      const d = document.createElement('div');
      d.textContent = l.text;
      if (l.bad) d.className = 'bad';
      return d;
    }),
  );
}

function drawFrame(c: CanvasRenderingContext2D, art: PlayerArt, i: number): void {
  const box = c.canvas.width;
  c.clearRect(0, 0, box, box);
  const ox = Math.round((box - art.w) / 2);
  const oy = Math.round((box - art.h) / 2);
  art.frames[i].forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] === '.') continue;
      c.fillStyle = art.palette[ART_CHARS.indexOf(row[x])];
      c.fillRect(ox + x, oy + y, 1, 1);
    }
  });
}

/** The frame to show at a moment: a few steps in each direction, then a swing. */
function frameAt(art: PlayerArt, tick: number): number {
  const set = art.dirs[FACINGS[Math.floor(tick / 12) % 4]];
  const t = tick % 12;
  return t < 8 ? set.walk[t % set.walk.length] : t < 10 ? set.idle : set.attack;
}

/** A pack's name. Ours are translated, other authors' names stay as they are. */
function nameOf(p: Pack): string {
  return (p.author === 'Browsiege' && O.ourPacks[p.id]) || p.name;
}

export async function showPacks(): Promise<void> {
  const packs = await listPacks();
  const saved = await activeId();
  const active = packs.some((p) => p.id === saved) ? saved : null;
  const items: { id: string | null; name: string; note: string; art: PlayerArt }[] = [
    { id: null, name: O.defaultPack, note: O.defaultNote, art: PLAYER_ART },
    ...packs.map((p) => ({ id: p.id, name: nameOf(p), note: [p.author, p.version && 'v' + p.version].filter(Boolean).join(' · '), art: p.player })),
  ];
  const canvases: [CanvasRenderingContext2D, PlayerArt][] = [];
  list.replaceChildren(
    ...items.map((it) => {
      const on = it.id === active;
      const card = document.createElement('div');
      card.className = on ? 'pack on' : 'pack';
      const pick = document.createElement('button');
      pick.className = 'pick';
      pick.setAttribute('role', 'radio');
      pick.setAttribute('aria-checked', String(on));
      const cv = document.createElement('canvas');
      cv.width = cv.height = Math.max(it.art.w, it.art.h) + 4;
      canvases.push([cv.getContext('2d')!, it.art]);
      const name = document.createElement('b');
      name.textContent = it.name;
      const note = document.createElement('small');
      note.textContent = it.note;
      const state = document.createElement('small');
      state.className = 'state';
      state.textContent = on ? O.packOn : O.packOff;
      pick.append(cv, name, note, state);
      pick.addEventListener('click', async () => {
        await setActive(it.id);
        // A hero chosen in the game would hide it.
        await saveHero(null);
        say([{ text: text(O.packPicked, { name: it.name }) }]);
        await showPacks();
      });
      card.append(pick);
      if (it.id !== null) {
        const id = it.id;
        const drop = document.createElement('button');
        drop.className = 'drop danger';
        drop.textContent = O.packDelete;
        drop.setAttribute('aria-label', text(O.packDeleteLabel, { name: it.name }));
        drop.addEventListener('click', async () => {
          await removePack(id);
          say([{ text: text(O.packDeleted, { name: it.name }) }]);
          await showPacks();
        });
        card.append(drop);
      }
      return card;
    }),
  );
  clearInterval(timer);
  let tick = 8;
  const step = () => canvases.forEach(([c, art]) => drawFrame(c, art, frameAt(art, tick)));
  step();
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    timer = window.setInterval(() => {
      tick++;
      step();
    }, 160);
  }
}

async function add(files: File[]): Promise<void> {
  const lines: { text: string; bad?: boolean }[] = [];
  let last: Pack | null = null;
  say([{ text: O.packChecking }]);
  for (const f of files) {
    try {
      const p = await readPack(f);
      const have = await listPacks();
      const old = have.some((x) => x.id === p.id);
      if (!old && have.length >= MAX_PACKS) throw new PackError('tooManyPacks', { n: MAX_PACKS });
      await savePack(p);
      last = p;
      lines.push({ text: text(old ? O.packUpdated : O.packNew, { name: nameOf(p) }) });
    } catch (err) {
      lines.push({ text: text(O.packFileError, { file: f.name, text: err instanceof PackError ? err.message : O.packErrors.generic }), bad: true });
    }
  }
  // One new pack is put on right away. After several, the player chooses.
  if (last && files.length === 1) {
    await setActive(last.id);
    await saveHero(null);
    lines.push({ text: O.packWorn });
  }
  say(lines);
  await showPacks();
}

export function setupPacks(): void {
  document.getElementById('addPack')!.addEventListener('click', () => file.click());
  file.addEventListener('change', async () => {
    const files = [...(file.files || [])];
    file.value = '';
    if (files.length) await add(files);
  });
}
