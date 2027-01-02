// The simulation. One loop drives everything, in steps as long as the last frame took; only entities near
// the viewport are simulated, so cost stays flat no matter how long the page is.
import { TENTH, earn } from '../../../shared/content/coins';
import { Drops } from '../../../shared/content/pay';
import { CITY_COINS } from './coins';
import { Block, Bullet, Car, COLORS, Decal, Npc, NpcKind, Pickup, Profile, angDiff, clamp, dist, footDist, rectDist, truncate } from './types';
import { Input, Loop, PadButton, PageFx, hashStr } from '../../../shared/engine';
import { NAME, World, blockLabel } from './world';
import { HAND_Z, Renderer, View } from './render';
import { DialogSpec, Hud } from './hud';
import { makeSfx } from './audio';
import { newMusic } from './music';
import { MOST, makeFlecks } from './bits';
import { Host, Missions, Narrative } from './missions';
import { TideBest, saveProfile, saveTide, send } from './store';
import { Tide, TideHost } from './tide/tide';
import { Rules, makeRules } from './tide/rules';
import { PLAYER_ART } from './generated/player-art';
import { PlayerArt, saveHero, watchArt, watchHero } from './pack';
import type { Rally } from './rally';
import { HERO_IDS, Wardrobe } from './wardrobe';
import { Act, Binds, KeyAct, KeyGrid, PadAct } from './keys';
import type { HeroId } from './tide/data';
import { heroArt } from './tide/heroes';
import type { Dir, PlayerPose } from './sprites';
import { T, ask, dec, keyName, lang, pad, say, setLang } from '../i18n/game';
import { Choice, Hand, HandHost } from './hand';
import { LANGS, LANG_NAMES, Lang, saveLang, watchLang } from '../i18n/lang';
import { hyp } from '../../../shared/content/hyp';

/** Hammer, pistol, rocket launcher. Their names are T.weapons. */
const WEAPONS = [{ cd: 0.3 }, { cd: 0.19 }, { cd: 0.95 }];
const MOD_COUNT = [0, 2, 3, 4, 6, 7];
const rand = Math.random;
const oneOf = <V>(list: V[]): V => list[Math.floor(rand() * list.length)];

interface Dialog {
  spec: DialogSpec;
  keys: Record<string, () => void>;
  /** Opens the dialog again, with fresh numbers or in another language. */
  again: () => void;
  /** A click anywhere on the screen. */
  click?: (x: number, y: number) => void;
}

/** What the city puts aside while another mode uses the page. */
interface Shelf {
  npcs: Npc[];
  cars: Car[];
  bullets: Bullet[];
  pickups: Pickup[];
  decals: Decal[];
  target: View['target'];
  checkpoints: View['checkpoints'];
  nextPortal: Block | null;
  car: Car | null;
  weapon: number;
  x: number;
  y: number;
  /** Block health when the mode started. */
  blocks: Map<Block, number>;
}

/** A page of our own with nothing but the popup tide on it. There is no city then. */
export interface OwnPage {
  /** Played with a thumb, not with keys. */
  touch: boolean;
  rules: Rules;
  /** Goes back to the page that lists the levels, if there is one. */
  toHall: (() => void) | null;
  /** Keeps the result if it is the best. Returns the best wave count before it. */
  save(run: TideBest): number;
  /** Coins were earned, for a page that cannot keep them itself. */
  earn?(n: number): void;
  modFailed(text: string): void;
  /** Friends, where a lobby is around the page. `hush` shuts and opens the ears of the game. */
  rally?(hush: (on: boolean) => void, news: () => void): Rally | null;
}

export class Game implements Host, View, TideHost, HandHost {
  world = new World();
  time = 0;
  player = { x: 0, y: 0, r: PLAYER_ART.radius, angle: 0, walk: 0, moving: false, hitT: -9, dead: false, weapon: 1, fireT: -9, swingT: -9, car: null as Car | null, hp: 100, cd: 0 };
  npcs: Npc[] = [];
  cars: Car[] = [];
  bullets: Bullet[] = [];
  pickups: Pickup[] = [];
  readonly bits = makeFlecks();
  bitTime = 0;
  decals: Decal[] = [];
  target: View['target'] = null;
  checkpoints: View['checkpoints'] = null;
  focus: Block | null = null;
  holdProg = 0;
  nextPortal: Block | null = null;
  layer: Tide | null = null;

  private fx = new PageFx(NAME, `html.${NAME}-on,html.${NAME}-on *{cursor:crosshair !important;}html.${NAME}-on.${NAME}-pad,html.${NAME}-on.${NAME}-pad *{cursor:none !important;}`);
  private renderer = new Renderer();
  private hud: Hud;
  input: Input;
  readonly binds: Binds;
  readonly hand: Hand;
  audio = makeSfx();
  private music = newMusic(this.audio);
  private missions = new Missions(this);
  private mode: 'loading' | 'play' | 'dead' = 'loading';
  private dialogState: Dialog | null = null;
  private loop = new Loop((dt) => this.frame(dt), 60, 0.05);
  /** When the last frame began, for the frame rate shown. */
  private last = 0;
  private heat = 0;
  private calmT = 0;
  private seen = false;
  private deadT = 0;
  private robT = 0;
  private camX = 0;
  private camY = 0;
  private aimX = 0;
  private aimY = 0;
  /** The crosshair is on a person or a car. */
  private aimLive = false;
  private nextNpcId = 1;
  private timers = { hud: 0, refresh: 0, slow: 0, spawn: 0, mod: 0, save: 5, seen: 0, plow: 0 };
  private district = '';
  /** Names this site in the save data, so it must not depend on the language. */
  private site = location.hostname.replace(/^www\./, '') || '本地页面';
  private href = location.href.split('#')[0];
  private cityPending = false;
  private showPerf = false;
  private fps = 60;
  private workMs = 0;
  private tmp: Block[] = [];
  private shelf: Shelf | null = null;
  private lastSize = '';
  private onResize = () => {
    this.fitBar();
    this.renderer.resize();
    // Another sharpness says `resize` too. The window is as it was then, and nobody has to be interrupted.
    const size = `${innerWidth} ${innerHeight}`, other = size !== this.lastSize;
    this.lastSize = size;
    if (this.layer && other) this.tideResized();
  };
  private onHide = () => {
    if (document.hidden && this.layer?.running && !this.dialogState) this.pauseTide();
  };
  /** Worn instead of the player's own look, for as long as a mode wants it. */
  private costume: PlayerArt | null = null;
  private stopWatch = () => {};
  private stopHero = () => {};
  /** Who walks through the city, and who a run starts with. */
  hero: HeroId = 'badger';
  private stopLang = () => {};
  private asked: Lang = lang;
  private exited = false;

  constructor(private profile: Profile, public art: PlayerArt, private onExit: () => void, private own: OwnPage | null = null, private shutPurse: (() => void) | null = null) {
    this.solo = !!own;
    this.touch = !!own?.touch;
    this.rules = own?.rules || makeRules();
    this.toHall = own?.toHall || null;
    this.hud = new Hud(this.touch);
    this.hud.news = () => this.cap('news');
    this.input = new Input(this.touch ? { steers: (x, y) => !this.dialogState && !!this.layer?.steers(x, y), wake: () => this.audio.wake() } : null);
    this.rally = own?.rally?.((on) => { if (on) this.input.detach(); else this.input.attach(); }, () => this.layer?.rallied()) ?? null;
    this.binds = new Binds(this.input);
    this.binds.changed = () => {
      this.hand.rename();
      this.hud.relabel();
      this.updateHud();
    };
    // Before the input is attached, which lets nobody after it hear of the keys.
    this.hand = new Hand(this);
    this.renderer.sprites.wear(art);
  }

  // ---- a gamepad ------------------------------------------------------------

  /** The key or button for it, as it is called now. */
  cap(act: KeyAct & PadAct): string {
    return this.hand.active ? this.hand.cap(this.binds.pad[act]) : keyName(this.binds.keys[act]);
  }
  get tiding(): boolean {
    return !!this.layer;
  }
  get cross(): { x: number; y: number } | null {
    return this.mode === 'play' ? this.hand.cross : null;
  }
  threats(): Npc[] {
    return this.npcs.filter((n) => !n.dead && n.kind !== 'visitor' && n.kind !== 'bot');
  }
  choice(): Choice | null {
    const d = this.dialogState, sheet = this.rally?.sheet;
    if (sheet) { const els = [...sheet.querySelectorAll<HTMLButtonElement>('button')].filter((b) => !b.disabled && b.offsetParent); return { id: 'party', els, first: els.find((b) => b.matches('.go')) ?? els[0], grid: false, shop: false, menu: true }; }
    if (!d) return this.layer?.choice() ?? null;
    const els = this.hud.options();
    return { id: 'dialog ' + d.spec.title, els: d.spec.extra && !d.spec.wide && this.layer ? [...els, ...this.layer.gearSpots()] : els, first: els[0], grid: 'ArrowLeft' in d.keys, shop: false, menu: true };
  }
  handChanged(lost: boolean): void {
    if (this.hand.active) this.audio.wake();
    document.documentElement.classList.toggle(`${NAME}-pad`, this.hand.active);
    this.hud.caps = this.hand.active ? { screen: (code, shop, grid) => this.hand.screenCap(code, shop, grid) } : null;
    this.grab = null;
    this.hud.root.classList.toggle('pads', this.hand.active);
    this.hud.relabel();
    if (this.mode === 'loading') return;
    this.updateHud();
    this.layer?.relabel();
    if (this.dialogState) this.dialogState.again();
    else if (lost && this.layer?.running) this.pauseTide();
    else if (lost && !this.layer && this.mode === 'play') this.menu();
  }

  dress(art: PlayerArt | null): void {
    this.costume = art;
    // The badger of a mode is whoever the player is without a hero.
    this.renderer.sprites.wear(art || (!this.layer && heroArt(this.hero)) || this.art);
  }

  /** Puts on a hero for the city. Anything unknown is the player's own look. */
  wearHero(id: string | null): void {
    this.hero = HERO_IDS.find((h) => h === id) || 'badger';
    if (!this.layer) this.dress(null);
  }

  figure(dir: Dir, moving: boolean, walk: number, swinging: boolean): PlayerPose {
    return this.renderer.sprites.player(dir, moving, walk, swinging);
  }

  private get city(): string {
    return location.hostname ? this.site : T.localPage;
  }

  // ---- lifecycle ------------------------------------------------------------

  readonly rally: Rally | null;
  readonly solo: boolean;
  readonly touch: boolean;
  readonly rules: Rules;
  readonly toHall: (() => void) | null;

  modFailed(text: string): void {
    this.own?.modFailed(text);
  }

  /** Height of the strip with health and clock at the top of a phone. The arena begins below it. */
  get bar(): number {
    return this.touch ? 60 : 0;
  }

  /** The level page lays itself out below the strip, so it has to know its height. */
  private fitBar(): void {
    if (!this.solo) return;
    document.documentElement.style.setProperty('--bar', this.bar + 'px');
  }

  // ---- byte coins ----
  /** Of this visit, or of this run of the tide. */
  coinsMade = 0;
  private drops: Drops | null = null;
  private part = 0;
  /** `tenths` of a coin for the purse, seen to fall at a place of the page. With a mod there are none: it could hand out any number. */
  coin(tenths: number, x: number, y: number): void {
    if (this.rules.modded || !(tenths > 0)) return;
    const all = this.part + tenths * TENTH, n = Math.floor(all + 1e-6);
    this.part = Math.max(0, all - n);
    if (!n) return;
    this.coinsMade += n;
    earn(n);
    this.own?.earn?.(n);
    if (!this.drops) return;
    this.drops.owed += n;
    this.drops.fall([x - this.camX, y - this.camY]);
  }

  begin(): void {
    this.fitBar();
    this.fx.init();
    document.documentElement.appendChild(this.renderer.canvas);
    this.drops = new Drops(this.renderer.canvas, () => [this.player.x - this.camX, this.player.y - this.camY - 30]);
    document.documentElement.appendChild(this.hud.host);
    this.hand.rename();
    this.input.attach();
    this.audio.muted = this.profile.muted;
    this.player.hp = clamp(this.profile.hp, 20, 100);
    this.player.weapon = clamp(this.profile.weapon, 0, 2);
    this.camX = window.scrollX;
    this.camY = window.scrollY;
    this.lastSize = `${innerWidth} ${innerHeight}`;
    window.addEventListener('resize', this.onResize);
    if (this.solo) document.addEventListener('visibilitychange', this.onHide);
    this.stopWatch = watchArt((art) => {
      this.art = art;
      this.dress(this.costume);
    });
    if (!this.solo) {
      this.stopHero = watchHero((id) => {
        // The page that chose it knows already.
        if ((id || 'badger') !== this.hero) this.wearHero(id);
      });
    }
    this.stopLang = watchLang((l) => void this.speak(l));
    this.world.observe();
    this.world.startScan();
    if (!this.solo) this.hud.banner(T.building, this.city, false, 60000);
    this.last = performance.now();
    this.loop.start();
  }

  exit(): void {
    if (this.exited) return;
    this.leaveTide();
    this.exited = true;
    this.loop.stop();
    this.persist();
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('visibilitychange', this.onHide);
    document.documentElement.style.removeProperty('--bar');
    this.stopWatch();
    this.stopHero();
    this.stopLang();
    this.input.detach();
    this.hand.close();
    document.documentElement.classList.remove(`${NAME}-pad`);
    this.fx.restore();
    this.world.dispose();
    this.hud.dispose();
    this.renderer.canvas.remove();
    this.drops?.remove();
    this.shutPurse?.();
    this.audio.close();
    this.music.close();
    this.onExit();
  }

  private persist(): void {
    this.profile.hp = this.player.dead ? 100 : this.player.hp;
    this.profile.weapon = this.player.weapon;
    this.profile.muted = this.audio.muted;
    saveProfile(this.profile);
  }

  private frame(passed: number): void {
    const dt = Math.max(0.001, passed);
    const t0 = performance.now();
    this.fps += (1000 / Math.max(1, t0 - this.last) - this.fps) * 0.05;
    this.last = t0;
    this.bitTime = 0;
    this.hand.read(dt);
    // A browser lets sound begin only after a key or a click. Touches do it themselves.
    if (!this.audio.muted && (this.input.pressed.size || this.input.clicked)) { this.audio.wake(); this.music.wake(); }
    this.music.scene(this.mode === 'loading' ? null : this.layer ? 'tide' : 'streets', !!this.dialogState || (this.solo && document.hidden));
    try {
      if (this.mode === 'loading') {
        if (this.world.scanStep(8)) this.cityReady(true);
      } else {
        if (this.world.scanning && this.world.scanStep(3) && this.cityPending) this.cityReady(false);
        if (this.rally?.sheet) this.partyKeys();
        else if (this.dialogState) this.dialogKeys();
        else if (this.layer) this.updateTide(dt);
        else this.update(dt);
      }
      this.renderer.draw(this);
    } catch (err) {
      console.error('[browsiege]', err);
    }
    this.input.endFrame();
    this.workMs += (performance.now() - t0 - this.workMs) * 0.08;
  }

  /** The panel of friends is made of ordinary buttons, so only a gamepad needs help there. */
  private partyKeys(): void {
    const { input } = this;
    if (input.hit('Escape')) { this.rally!.back(); return; }
    if (!this.hand.active) return;
    const b = document.elementFromPoint(input.mouseX, input.mouseY)?.closest('button');
    b?.focus();
    if (input.clicked) b?.click();
  }

  /** Called when a scan finishes for a page we have not set up yet. */
  private cityReady(first: boolean): void {
    this.cityPending = false;
    const w = this.world;
    const p = this.player;
    if (first) {
      const spot = w.findFree(window.scrollX + window.innerWidth / 2, window.scrollY + window.innerHeight / 2, p.r + 2) || { x: 40, y: 40 };
      p.x = spot.x;
      p.y = spot.y;
      this.mode = 'play';
    }
    if (this.solo) {
      if (first) this.startTide();
      return;
    }
    const key = location.origin + location.pathname + location.search;
    const already = !!this.profile.done[key];
    this.missions = new Missions(this);
    this.missions.generate(hashStr(key), this.profile.chapter, () => this.city, already);
    this.nextPortal = null;
    this.profile.pages++;
    this.hud.banner(this.city, already ? T.cityDone : say(pad ? T.pad.cityStart : T.cityStart, { n: this.profile.chapter }), false, 3200);
    this.updateHud();
    if (first) {
      for (let i = 0; i < 6; i++) this.spawnWalker(true);
      const c = w.findFree(p.x + 90, p.y + 40, 26, 500);
      if (c) this.addCar(c.x, c.y);
      if (!this.profile.seenHelp) {
        this.profile.seenHelp = true;
        this.help();
      }
    }
    this.narrate(key);
  }

  private narrate(key: string): void {
    const m = this.missions;
    if (!m.list.length) return;
    const counts = this.world.counts();
    const inLang = lang;
    const payload = {
      host: this.city,
      title: truncate(document.title || '', 80),
      headings: this.world.headings.slice(0, 8).map((h) => blockLabel(h)),
      counts,
      chapter: this.profile.chapter,
      missions: m.list.map((x) => ({ id: x.id, type: x.type, vars: x.vars, reward: x.reward })),
    };
    send<{ ok: boolean; data?: Narrative }>({ t: 'narrate', key, lang, payload }).then((res) => {
      if (this.exited || this.missions !== m || lang !== inLang || !res || !res.ok || !res.data) return;
      m.applyNarrative(res.data);
      if (m.intro) this.hud.toast('📡 ' + m.intro, 'info', 6000);
    });
  }

  // ---- Host (used by missions) ------------------------------------------------

  pos(): { x: number; y: number; inCar: boolean } {
    return { x: this.player.x, y: this.player.y, inCar: !!this.player.car };
  }
  holding(): boolean {
    return this.binds.down('use');
  }
  spawnTarget(x: number, y: number, name: string): Npc {
    const n = this.addNpc('target', x, y);
    n.name = name;
    n.essential = true;
    return n;
  }
  reward(n: number): void {
    this.profile.money += n;
    this.coin(CITY_COINS.mission, this.player.x, this.player.y - 30);
  }
  raiseHeat(level: number): void {
    if (this.heat < level) this.heat = level + 0.2;
    this.calmT = 0;
    this.audio.play('siren');
    this.hud.toast(T.wanted, 'bad');
  }
  toast(text: string, tone: 'good' | 'bad' | 'info' | 'gold' = 'info'): void {
    this.hud.toast(text, tone);
  }
  banner(big: string, sub: string, bad = false): void {
    this.hud.banner(big, sub, bad);
  }
  sfx(name: 'ok' | 'fail' | 'coin'): void {
    this.audio.play(name);
  }
  chapterDone(bonus: number): void {
    this.profile.money += bonus;
    this.coin(CITY_COINS.chapter, this.player.x, this.player.y - 30);
    this.profile.done[location.origin + location.pathname + location.search] = Date.now();
    this.profile.chapter++;
    this.nextPortal = this.missions.nextPortal && this.missions.nextPortal.alive ? this.missions.nextPortal : null;
    setTimeout(() => {
      if (this.exited) return;
      this.hud.banner(T.chapterDone, say(this.nextPortal ? T.chapterRamp : T.chapterLink, { n: bonus }), false, 5000);
      this.audio.play('ok');
    }, 3000);
    this.persist();
  }

  // ---- popup tide ---------------------------------------------------------------

  /** Puts the city aside and hands this screen of the page to the popup tide. */
  startTide(): void {
    if (this.layer) return;
    this.close();
    const p = this.player;
    this.shelf = {
      npcs: this.npcs, cars: this.cars, bullets: this.bullets, pickups: this.pickups, decals: this.decals,
      target: this.target, checkpoints: this.checkpoints, nextPortal: this.nextPortal, car: p.car, weapon: p.weapon, x: p.x, y: p.y,
      blocks: new Map(this.world.blocks.filter((b) => b.alive).map((b) => [b, b.hp])),
    };
    this.npcs = [];
    this.cars = [];
    this.bullets = [];
    this.pickups = [];
    this.decals = this.decals.slice();
    this.target = this.checkpoints = this.nextPortal = this.focus = null;
    this.holdProg = 0;
    p.car = null;
    this.fx.mark();
    this.world.refreshVisible(window.scrollX, window.scrollY, window.scrollX + window.innerWidth, window.scrollY + window.innerHeight);
    this.layer = new Tide(this, this.hud.root, () => (Math.random() * 2 ** 32) | 0);
    // Before the first touch a phone would only keep the sound for later.
    if (!this.solo) this.audio.play('door');
  }

  leaveTide(): void {
    const s = this.shelf;
    if (!this.layer || !s) return;
    this.close();
    this.mend();
    this.layer.dispose();
    this.layer = null;
    this.shelf = null;
    this.dress(null);
    const p = this.player;
    this.npcs = s.npcs;
    this.cars = s.cars;
    this.bullets = s.bullets;
    this.pickups = s.pickups;
    this.decals = s.decals;
    this.target = s.target;
    this.checkpoints = s.checkpoints;
    this.nextPortal = s.nextPortal;
    p.car = s.car;
    p.weapon = s.weapon;
    p.x = s.x;
    p.y = s.y;
    p.dead = false;
    this.camX = window.scrollX;
    this.camY = window.scrollY;
    this.updateHud();
  }

  mend(): void {
    this.fx.rollback();
    for (const [b, hp] of this.shelf!.blocks) this.world.revive(b, hp);
    this.decals = this.shelf!.decals.slice();
    this.bits.clear();
  }

  record(waves: number, kills: number, reward: number): Promise<number> {
    this.profile.money += reward;
    this.persist();
    if (this.own) return Promise.resolve(this.own.save({ waves, kills }));
    return saveTide(this.site, { waves, kills });
  }

  pauseTide(): void {
    this.open(
      {
        tagline: T.paused,
        title: T.tide.name,
        lines: [say(this.touch && !pad ? T.tide.touchPause : T.tide.pauseText)],
        extra: this.layer!.gear(),
        opts: [
          { key: 'E', label: T.tide.resume },
          { key: 'M', label: this.audio.muted ? T.soundOn : T.soundOff },
          // There is nothing to change for a thumb or a stick.
          ...(this.touch || pad ? [] : [{ key: 'O', label: T.keys.entry }]),
          { key: 'B', label: this.solo ? T.tide.restart : T.tide.giveUp },
          ...(this.solo ? [] : [{ key: 'X', label: T.quit }]),
          ...(this.toHall ? [{ key: 'X', label: T.tide.toHall }] : []),
        ],
      },
      {
        KeyE: () => this.close(),
        KeyO: () => this.controls(() => this.pauseTide()),
        Escape: () => this.close(),
        KeyM: () => {
          this.audio.muted = !this.audio.muted;
          this.pauseTide();
        },
        KeyB: () => {
          if (!this.solo) return this.leaveTide();
          this.close();
          this.layer!.restart();
        },
        ...(this.solo ? {} : { KeyX: () => this.exit() }),
        ...(this.toHall ? { KeyX: this.toHall } : {}),
      },
      () => this.pauseTide(),
    );
  }

  private tideResized(): void {
    const t = this.layer!;
    t.fitArea();
    this.world.dirty = true;
    if (t.phase === 'fight' && !this.dialogState) this.pauseTide();
  }

  private updateTide(dt: number): void {
    const t = this.layer!;
    const a = t.area;
    // The screen stays locked. A page that got shorter cannot scroll back, so the arena follows it.
    if (Math.abs(window.scrollX - a.x) > 1 || Math.abs(window.scrollY - a.y) > 1) {
      window.scrollTo({ left: a.x, top: a.y, behavior: 'instant' as ScrollBehavior });
      if (Math.abs(window.scrollX - a.x) > 1 || Math.abs(window.scrollY - a.y) > 1) t.fitArea();
    }
    this.tendWorld(dt);
    t.update(dt);
    this.bitTime = dt;
  }

  // ---- dialogs --------------------------------------------------------------

  private open(spec: DialogSpec, keys: Record<string, () => void>, again: () => void): void {
    this.dialogState = { spec, keys, again };
    this.hud.dialog(spec);
    this.hud.prompt(null);
    this.input.mouseDown = false;
  }

  private close(): void {
    this.dialogState = null;
    this.hud.dialog(null);
  }

  private dialogKeys(): void {
    const d = this.dialogState!;
    if (this.grab) {
      if (this.input.clicked || this.input.pressed.has('Escape')) this.stopGrab();
      else for (const code of this.input.pressed) if (this.grabKey(code)) return;
      return;
    }
    if (d.spec.extra && !d.spec.wide) this.layer?.point(this.input.mouseX, this.input.mouseY);
    if (this.hand.active) this.hud.mark(this.input.mouseX, this.input.mouseY);
    if ((this.solo || this.hand.active) && this.input.clicked) {
      const cap = this.hud.optionAt(this.input.mouseX, this.input.mouseY);
      const fn = cap && d.keys[cap.length > 1 ? 'Escape' : (cap >= '0' && cap <= '9' ? 'Digit' : 'Key') + cap];
      if (fn) return fn();
    }
    if (d.click && this.input.clicked) return d.click(this.input.mouseX, this.input.mouseY);
    for (const code of this.input.pressed) {
      const fn = d.keys[code] ?? d.keys[this.binds.arrow(code)];
      if (fn) {
        fn();
        return;
      }
    }
  }

  // ---- other keys -----------------------------------------------------------

  /** Takes the next button of the gamepad while the page waits for a new one. */
  grab: ((b: PadButton) => void) | null = null;
  private grabKey: (code: string) => boolean = () => false;
  private stopGrab: () => void = () => {};

  /** The page that shows what the keys do and lets players change them. `back` leads to where they came from. */
  controls(back: () => void = () => this.close(), on = 0, wait = false): void {
    const inTide = !!this.layer;
    // In the tide a gamepad only needs its stick.
    if (pad && inTide) return back();
    const grid = new KeyGrid(this.binds, inTide, pad ? (b) => this.hand.cap(b) : null, on, wait);
    const show = (to = on, waits = false) => this.controls(back, to, waits);
    const act = grid.acts[on];
    const ask = (i: number) => {
      if (i < grid.acts.length) return show(i, true);
      this.binds.reset();
      show(i);
    };
    const go = (x: number, y: number) => () => show(grid.to(x, y));
    this.grab = !wait ? null : (b) => {
      if (b === 'menu' || (pad && this.binds.button(act as PadAct, b))) show();
    };
    this.grabKey = (code) => {
      if (pad || !this.binds.key(act as KeyAct, code)) return false;
      show();
      return true;
    };
    this.stopGrab = () => show();
    this.open(
      {
        tagline: inTide ? T.tide.name : this.city,
        title: T.keys.title,
        lines: [wait ? say(pad ? T.keys.pressPad : T.keys.press) : T.keys.change],
        dim: inTide ? [] : [say(pad ? T.pad.helpLines[0] : T.keys.fixed, { esc: T.esc })],
        extra: grid.el,
        wide: true,
        opts: [{ key: 'E', label: T.keys.entry }, { key: T.esc, label: T.keys.done }],
      },
      { ArrowLeft: go(-1, 0), ArrowRight: go(1, 0), ArrowUp: go(0, -1), ArrowDown: go(0, 1), KeyE: () => ask(on), Enter: () => ask(on), KeyO: back, Escape: back },
      () => show(),
    );
    this.dialogState!.click = (x, y) => {
      const i = grid.at(x, y);
      if (i >= 0) ask(i);
    };
  }

  private help(): void {
    this.open(
      {
        tagline: T.helpTag,
        title: T.helpTitle,
        lines: (pad ? [...T.pad.helpLines, T.helpLines[4]] : T.helpLines).map((l) => say(l)),
        dim: [pad ? say(T.pad.helpDim) : T.helpDim],
        opts: [{ key: 'E', label: T.begin }, { key: 'O', label: T.keys.entry }],
      },
      { KeyE: () => this.close(), KeyO: () => this.controls(() => this.help()), KeyH: () => this.close(), Escape: () => this.close(), Enter: () => this.close() },
      () => this.help(),
    );
  }

  private menu(): void {
    this.open(
      {
        tagline: T.paused,
        title: this.city,
        lines: [say(T.menuStats, { money: Math.floor(this.profile.money), chapter: this.profile.chapter, pages: this.profile.pages, wrecked: this.profile.destroyed })],
        opts: [
          { key: 'E', label: T.resume },
          { key: 'B', label: T.menuTide },
          { key: 'C', label: `${T.menuHero}: ${T.tide.heroes[this.hero].name}` },
          { key: 'H', label: T.menuHelp },
          { key: 'M', label: this.audio.muted ? T.soundOn : T.soundOff },
          { key: 'P', label: this.showPerf ? T.perfOff : T.perfOn },
          { key: 'L', label: `${T.menuLanguage}: ${LANG_NAMES[lang]}` },
          { key: 'O', label: T.menuOptions },
          { key: 'X', label: T.quit },
        ],
      },
      {
        KeyE: () => this.close(),
        Escape: () => this.close(),
        KeyB: () => this.startTide(),
        KeyC: () => this.heroes(),
        KeyH: () => this.help(),
        KeyM: () => {
          this.audio.muted = !this.audio.muted;
          this.menu();
        },
        KeyP: () => {
          this.showPerf = !this.showPerf;
          if (!this.showPerf) this.hud.perf(null);
          this.menu();
        },
        KeyL: () => this.languages(),
        KeyO: () => void send({ t: 'options' }),
        KeyX: () => this.exit(),
      },
      () => this.menu(),
    );
  }

  /** Everyone who can walk through the city. The choice counts at once. */
  private heroes(): void {
    const w = new Wardrobe(this.hero, this.art);
    const n = HERO_IDS.length;
    const go = (id: HeroId) => {
      this.wearHero(id);
      void saveHero(id === 'badger' ? null : id);
      this.audio.play('door');
      this.heroes();
    };
    const by = (d: number) => () => go(HERO_IDS[(HERO_IDS.indexOf(this.hero) + d + n) % n]);
    const [left, right, up, down] = [by(-1), by(1), by(-w.row), by(w.row)];
    const next = () => go(HERO_IDS[w.page + 1 < w.pages ? (w.page + 1) * w.size : 0]);
    this.open(
      {
        tagline: T.paused,
        title: T.menuHero,
        lines: [say(pad ? T.pad.heroNote : T.heroNote)],
        extra: w.el,
        wide: true,
        opts: [...(w.pages > 1 ? [{ key: 'Q', label: say(T.tide.heroPage, { n: w.page + 1, all: w.pages }) }] : []), { key: 'E', label: T.resume }, { key: T.esc, label: T.back }],
      },
      { ...(w.pages > 1 ? { KeyQ: next } : {}), ArrowLeft: left, KeyA: left, ArrowRight: right, KeyD: right, ArrowUp: up, KeyW: up, ArrowDown: down, KeyS: down, KeyE: () => this.close(), Escape: () => this.menu() },
      () => this.heroes(),
    );
    this.dialogState!.click = (x, y) => {
      const id = w.at(x, y);
      if (id) go(id);
    };
  }

  private languages(): void {
    const keys: Record<string, () => void> = { Escape: () => this.menu() };
    LANGS.forEach((l, i) => {
      keys['Digit' + (i + 1)] = () => {
        void saveLang(l);
        void this.speak(l).then(() => !this.exited && this.menu());
      };
    });
    this.open(
      {
        tagline: T.paused,
        title: T.menuLanguage,
        lines: [],
        opts: [...LANGS.map((l, i) => ({ key: String(i + 1), label: LANG_NAMES[l] + (l === lang ? ' ✓' : '') })), { key: T.esc, label: T.back }],
      },
      keys,
      () => this.languages(),
    );
  }

  /** Switches everything on screen to another language. */
  private async speak(l: Lang): Promise<void> {
    // Saving the choice reports it back to this page too, so the same request can come twice.
    if (l === this.asked) return;
    this.asked = l;
    await setLang(l);
    if (this.exited) return;
    this.missions.relabel();
    this.hud.relabel();
    this.hud.district(this.district);
    this.updateHud();
    this.layer?.relabel();
    this.dialogState?.again();
    if (this.mode !== 'loading') this.narrate(location.origin + location.pathname + location.search);
  }

  private briefing(): void {
    const m = this.missions.offered();
    if (!m) return;
    this.open(
      {
        tagline: T.dmTag,
        title: m.title,
        lines: [m.brief],
        dim: [say(T.pay, { n: m.reward })],
        opts: [{ key: 'E', label: T.accept }, { key: T.esc, label: T.later }],
      },
      {
        KeyE: () => {
          this.missions.accept();
          this.close();
          this.audio.play('door');
        },
        Enter: () => {
          this.missions.accept();
          this.close();
        },
        Escape: () => this.close(),
      },
      () => this.briefing(),
    );
  }

  private shop(b: Block): void {
    const p = this.profile;
    const buy = (cost: number, fn: () => void) => () => {
      if (p.money < cost) {
        this.audio.play('fail');
        return;
      }
      p.money -= cost;
      fn();
      this.audio.play('coin');
      this.shop(b);
    };
    this.open(
      {
        tagline: T.shopTag,
        title: say(T.shopTitle, { name: blockLabel(b) || T.button }),
        lines: [say(T.shopStats, { money: Math.floor(p.money), ammo: p.ammo, rockets: p.rockets, hp: Math.round(this.player.hp) })],
        opts: [
          { key: '1', label: T.buyAmmo, off: p.money < 40 },
          { key: '2', label: T.buyRockets, off: p.money < 120 },
          { key: '3', label: T.buyPatch, off: p.money < 60 || this.player.hp >= 100 },
          { key: T.esc, label: T.leave },
        ],
      },
      {
        Digit1: buy(40, () => (p.ammo += 30)),
        Digit2: buy(120, () => (p.rockets += 2)),
        Digit3: buy(60, () => (this.player.hp = Math.min(100, this.player.hp + 50))),
        Escape: () => this.close(),
        KeyE: () => this.close(),
      },
      () => this.shop(b),
    );
  }

  private travel(b: Block): void {
    const href = b.href;
    if (!href) return;
    let url: URL;
    try {
      url = new URL(href);
    } catch {
      return;
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
    if (url.href.split('#')[0] === location.href.split('#')[0]) {
      // A link to another part of this page is a subway line.
      const id = decodeURIComponent(url.hash.slice(1));
      const dest = id ? document.getElementById(id) || document.getElementsByName(id)[0] : null;
      const r = dest ? dest.getBoundingClientRect() : null;
      const spot = this.world.findFree(r ? r.left + window.scrollX + 20 : this.player.x, r ? r.top + window.scrollY + 20 : 30, 12, 500);
      if (spot) {
        const c = this.player.car;
        if (c) {
          c.x = spot.x;
          c.y = spot.y;
          c.speed = 0;
        }
        this.player.x = spot.x;
        this.player.y = spot.y;
        this.camY = spot.y - window.innerHeight / 2;
        this.hud.toast(T.subway, 'info');
        this.audio.play('door');
      }
      return;
    }
    const go = () => {
      this.close();
      this.persist();
      this.hud.banner(T.onRoad, url.hostname, false, 8000);
      send({ t: 'travel', url: url.href }).then(() => {
        location.assign(url.href);
      });
    };
    this.open(
      {
        tagline: url.origin === location.origin ? T.roadHere : T.roadAway,
        title: blockLabel(b) || url.hostname,
        lines: [truncate(url.hostname + url.pathname, 70)],
        dim: [T.roadDim],
        opts: [{ key: 'E', label: T.go }, { key: T.esc, label: T.cancel }],
      },
      { KeyE: go, Enter: go, Escape: () => this.close() },
      () => this.travel(b),
    );
  }

  // ---- update ---------------------------------------------------------------

  private update(dt: number): void {
    const inp = this.input;
    const p = this.player;
    const w = this.world;
    this.time += dt;
    const tm = this.timers;

    if (inp.hit('Escape')) return this.menu();
    const { binds } = this;
    if (inp.hit('KeyH')) return this.help();
    // As in every game.
    if (inp.hit('KeyO')) return this.controls();
    if (binds.hit('news') && this.missions.offered()) return this.briefing();
    if (binds.hit('perf')) {
      this.showPerf = !this.showPerf;
      if (!this.showPerf) this.hud.perf(null);
    }
    if (binds.hit('mute')) this.audio.muted = !this.audio.muted;

    const vx0 = window.scrollX;
    const vy0 = window.scrollY;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    this.tendWorld(dt);
    if ((tm.slow -= dt) <= 0) {
      tm.slow = 1;
      this.guardAds(vx0, vy0, vw, vh);
      this.manageCars();
      const href = location.href.split('#')[0];
      if (href !== this.href) {
        // Single-page apps change the URL without a reload: treat it as a new city.
        this.href = href;
        this.cityPending = true;
        if (!w.scanning) w.startScan();
      }
    }
    if ((tm.save -= dt) <= 0) {
      tm.save = 6;
      this.persist();
    }

    if (this.mode === 'dead') {
      if ((this.deadT -= dt) <= 0) this.respawn();
    } else {
      this.takeAim(inp.mouseX + vx0, inp.mouseY + vy0);
      if (p.car) this.drive(p.car, dt);
      else this.walk(dt);
      this.interact(dt);
      this.weapons(dt);
    }

    this.updateCars(dt);
    this.updateNpcs(dt);
    this.updateBullets(dt);
    this.updatePickups(dt);
    this.updateHeat(dt);
    this.bitTime = dt;
    if (this.mode !== 'dead') this.missions.update(dt);
    this.target = this.missions.target();
    this.checkpoints = this.missions.checkpoints();
    this.camera(dt);

    if ((tm.hud -= dt) <= 0) {
      tm.hud = 0.1;
      this.updateHud();
    }
  }

  /** Keeps the map in step with the page. Every mode needs this. */
  private tendWorld(dt: number): void {
    const tm = this.timers;
    const w = this.world;
    const vx = window.scrollX;
    const vy = window.scrollY;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if ((tm.refresh -= dt) <= 0) {
      tm.refresh = 0.4;
      w.refreshVisible(vx - 300, vy - 300, vx + vw + 300, vy + vh + 300);
      w.maybeRescan(performance.now());
    }
    w.raiseWalls(vw, vh, 6);
  }

  /**
   * Turns the crosshair into a target on the ground. People stand upright and roofs are
   * raised, so what the player points at stands further down the page than the pixel does.
   */
  private takeAim(x: number, y: number): void {
    this.aimX = x;
    this.aimY = y + HAND_Z;
    let front = -Infinity;
    for (const n of this.npcs) {
      if (n.dead || n.y < front || Math.abs(n.x - x) > 14 || y < n.y - 38 || y > n.y + 10) continue;
      front = n.y;
      this.aimX = n.x;
      this.aimY = n.y;
    }
    for (const c of this.cars) {
      if (c.dead || c === this.player.car || c.y < front || Math.abs(c.x - x) > 26 || y < c.y - 36 || y > c.y + 24) continue;
      front = c.y;
      this.aimX = c.x;
      this.aimY = c.y;
    }
    this.aimLive = front > -Infinity;
    if (this.aimLive) return;
    const b = this.world.visibleAt(x, y);
    if (b && !b.flat) this.aimY = Math.min(y + b.wall, b.y + b.wall + b.h - 1);
  }

  private walk(dt: number): void {
    const { binds } = this;
    const p = this.player;
    const mx = +binds.down('right') - +binds.down('left');
    const my = +binds.down('down') - +binds.down('up');
    const push = this.hand.walk();
    p.moving = push ? !!(push.x || push.y) : mx !== 0 || my !== 0;
    if (p.moving && push) {
      // All the way is running.
      const far = hyp(push.x, push.y);
      const sp = (far > 0.9 ? 240 : 155 * Math.min(1, far / 0.7)) / far;
      p.x += push.x * sp * dt;
      p.y += push.y * sp * dt;
      p.walk += dt;
    } else if (p.moving) {
      const sp = (binds.down('run') ? 240 : 155) / hyp(mx, my);
      p.x += mx * sp * dt;
      p.y += my * sp * dt;
      p.walk += dt;
    }
    this.world.resolve(p, p.r);
    p.angle = Math.atan2(this.aimY - p.y, this.aimX - p.x);
  }

  private drive(car: Car, dt: number): void {
    const { binds } = this;
    const p = this.player;
    const hand = this.hand.drive();
    const thr = hand ? hand.gas : +binds.down('up') - +binds.down('down');
    const steer = hand ? hand.turn : +binds.down('right') - +binds.down('left');
    if (car.burnT <= 0) {
      if (thr > 0) car.speed += thr * (car.speed < 0 ? 800 : 480) * dt;
      else if (thr < 0) car.speed += thr * (car.speed > 0 ? 800 : 320) * dt;
    }
    if (thr === 0 || car.burnT > 0) car.speed *= Math.max(0, 1 - 1.3 * dt);
    if (binds.down('brake')) car.speed *= Math.max(0, 1 - 4.5 * dt);
    car.speed = clamp(car.speed, -180, 440);
    car.angle += steer * 3.1 * clamp(car.speed / 170, -1, 1) * dt;
    this.moveCar(car, dt, true);
    p.x = car.x;
    p.y = car.y;
    p.angle = car.angle;
    p.moving = false;
    const fast = Math.abs(car.speed);
    // Plough through text: words under the wheels get knocked out.
    if (fast > 110 && (this.timers.plow -= dt) <= 0) {
      this.timers.plow = 0.03;
      const ca = Math.cos(car.angle);
      const sa = Math.sin(car.angle);
      const side = rand() < 0.5 ? 9 : -9;
      this.knock(car.x + ca * 14 - sa * side, car.y + sa * 14 + ca * side, ca * fast * 0.6, sa * fast * 0.6, false);
    }
  }

  private moveCar(car: Car, dt: number, mine: boolean): void {
    const ca = Math.cos(car.angle);
    const sa = Math.sin(car.angle);
    car.x += ca * car.speed * dt;
    car.y += sa * car.speed * dt;
    const q = { x: 0, y: 0 };
    for (const off of [13, -13]) {
      q.x = car.x + ca * off;
      q.y = car.y + sa * off;
      const hit = this.world.resolve(q, 11);
      car.x = q.x - ca * off;
      car.y = q.y - sa * off;
      if (!hit) continue;
      const fast = Math.abs(car.speed);
      if (fast > 120) {
        this.damageBlock(hit, fast * 0.1, ca * Math.sign(car.speed), sa * Math.sign(car.speed), mine);
        car.hp -= fast * 0.016;
        car.speed *= hit.alive ? -0.28 : 0.6;
        this.burst(q.x + ca * off * 0.6, q.y + sa * off * 0.6, 6, '#c9d2e6', 160, 4);
        this.audio.play('crash');
      } else {
        car.speed *= 0.6;
      }
    }
    const fast = Math.abs(car.speed);
    if (fast > 80) {
      for (const n of this.npcs) {
        if (n.dead) continue;
        if (dist(n.x, n.y, car.x + ca * 10, car.y + sa * 10) < 19 || dist(n.x, n.y, car.x - ca * 10, car.y - sa * 10) < 19) {
          n.x += -sa * 14 * (rand() < 0.5 ? 1 : -1);
          n.y += ca * 14;
          this.hurtNpc(n, fast * 0.32, car.x, car.y, mine);
          car.speed *= 0.93;
        }
      }
    }
  }

  private interact(dt: number): void {
    const { binds } = this;
    const p = this.player;
    const w = this.world;
    this.focus = null;
    let prompt: string[] | null = null;
    let car: Car | null = null;

    if (p.car) {
      if (binds.hit('car')) {
        const c = p.car;
        const side = w.findFree(c.x - Math.sin(c.angle) * 26, c.y + Math.cos(c.angle) * 26, p.r + 1, 200);
        if (side) {
          p.x = side.x;
          p.y = side.y;
        }
        c.driven = false;
        p.car = null;
        this.audio.play('door');
        return;
      }
      const portal = w.linkAt(p.x, p.y, 14);
      if (portal) {
        this.focus = portal;
        prompt = ask(T.askDriveRoad, this.cap('use'), blockLabel(portal) || T.link);
        if (binds.hit('use')) this.travel(portal);
      } else if (Math.abs(p.car.speed) < 30) prompt = ask(T.askLeaveCar, this.cap('car'));
      this.hud.prompt(prompt);
      this.robT = 0;
      this.holdProg = this.missions.holdProg();
      return;
    }

    let cd = 44;
    for (const c of this.cars) {
      const d = dist(c.x, c.y, p.x, p.y);
      if (!c.dead && c.burnT <= 0 && d < cd) {
        cd = d;
        car = c;
      }
    }
    if (car && binds.hit('car')) {
      car.driven = true;
      p.car = car;
      this.audio.play('door');
      return;
    }

    const hold = this.missions.wantsHold();
    let robbing = false;
    if (hold) {
      prompt = ask(T.askCrack, this.cap('use'));
    } else {
      let vault = w.nearest(p.x, p.y, 24, 'field');
      let fac = w.nearest(p.x, p.y, 22, 'button');
      // Inputs and their button often sit side by side: the nearer one is meant.
      if (vault && fac) {
        if (!vault.robbed && footDist(p.x, p.y, vault) <= footDist(p.x, p.y, fac)) fac = null;
        else vault = null;
      }
      const portal = vault || fac ? null : w.linkAt(p.x, p.y, 16);
      if (vault && !vault.robbed) {
        this.focus = vault;
        prompt = ask(T.askVault, this.cap('use'), blockLabel(vault));
        if (binds.down('use')) {
          robbing = true;
          this.robT += dt;
          if (this.robT >= 3) {
            vault.robbed = true;
            const loot = 80 + ((vault.id * 37) % 140);
            this.profile.money += loot;
            this.hud.toast(say(T.looted, { n: loot }), 'gold');
            this.audio.play('ok');
            this.crime(1.6);
            this.noise(p.x, p.y, 300);
          }
        }
      } else if (fac) {
        this.focus = fac;
        prompt = ask(T.askShop, this.cap('use'), blockLabel(fac));
        if (binds.hit('use')) this.shop(fac);
      } else if (portal) {
        this.focus = portal;
        prompt = ask(T.askRoad, this.cap('use'), blockLabel(portal) || T.link);
        if (binds.hit('use')) this.travel(portal);
      }
    }
    if (!robbing) this.robT = 0;
    if (!prompt && car) prompt = ask(T.askCar, this.cap('car'));
    this.holdProg = Math.max(this.missions.holdProg(), this.robT / 3);
    this.hud.prompt(this.dialogState ? null : prompt);
  }

  private weapons(dt: number): void {
    const inp = this.input;
    const p = this.player;
    const pr = this.profile;
    const { binds } = this;
    if (binds.hit('one')) p.weapon = 0;
    if (binds.hit('two')) p.weapon = 1;
    if (binds.hit('three')) p.weapon = 2;
    if (binds.hit('swap') || inp.wheel) p.weapon = (p.weapon + (inp.wheel < 0 ? 2 : 1)) % 3;
    p.cd -= dt;
    if (!inp.mouseDown || p.car || p.cd > 0) return;
    const ca = Math.cos(p.angle);
    const sa = Math.sin(p.angle);
    const wp = p.weapon;
    if (wp === 0) {
      p.cd = WEAPONS[0].cd;
      p.fireT = -9;
      p.swingT = this.time;
      const hx = p.x + ca * 20;
      const hy = p.y + sa * 20;
      let hitSomething = false;
      for (const n of this.npcs) {
        if (!n.dead && dist(n.x, n.y, hx, hy) < 22) {
          this.hurtNpc(n, 34, p.x, p.y, true);
          hitSomething = true;
        }
      }
      for (const c of this.cars) {
        if (!c.dead && c !== p.car && dist(c.x, c.y, hx, hy) < 26) {
          c.hp -= 8;
          hitSomething = true;
        }
      }
      const list = this.world.query(hx - 16, hy - 16, hx + 16, hy + 16, this.tmp);
      for (const b of list) {
        if (b.solid && footDist(hx, hy, b) < 12) {
          this.damageBlock(b, 16, ca, sa, true);
          hitSomething = true;
          break;
        }
      }
      if (!hitSomething) this.knock(hx, hy, ca * 180, sa * 180, false);
      this.burst(hx, hy - HAND_Z, 2, COLORS.white, 60, 3);
      this.audio.play('punch');
      return;
    }
    const mx = p.x + ca * 22;
    const my = p.y + sa * 22;
    // Shots end at the crosshair, but people run from the noise, so those at them fly on a bit.
    const reach = Math.max(40, dist(p.x, p.y, this.aimX, this.aimY)) + (this.aimLive ? 110 : 0);
    if (wp === 1) {
      if (pr.ammo <= 0) {
        p.cd = 0.4;
        this.hud.toast(T.noAmmo, 'bad');
        this.audio.play('fail');
        return;
      }
      pr.ammo--;
      p.cd = WEAPONS[1].cd;
      const spread = (rand() - 0.5) * 0.04;
      const sp = 980;
      this.bullets.push({ x: mx, y: my, vx: Math.cos(p.angle + spread) * sp, vy: Math.sin(p.angle + spread) * sp, life: Math.min(0.8, (reach - 22) / sp), dmg: 12, mine: true, rocket: false, trailT: 0 });
      this.audio.play('shot');
      this.noise(p.x, p.y, 260);
    } else {
      if (pr.rockets <= 0) {
        p.cd = 0.4;
        this.hud.toast(T.noRockets, 'bad');
        this.audio.play('fail');
        return;
      }
      pr.rockets--;
      p.cd = WEAPONS[2].cd;
      const sp = 560;
      this.bullets.push({ x: mx, y: my, vx: ca * sp, vy: sa * sp, life: Math.min(1.5, (reach - 22) / sp), dmg: 130, mine: true, rocket: true, trailT: 0 });
      this.audio.play('rocket');
      this.noise(p.x, p.y, 320);
    }
    p.fireT = this.time;
  }

  // ---- world effects ----------------------------------------------------------

  /** Knocks out the word at a page position (if it is on screen) and throws it. */
  knock(x: number, y: number, vx: number, vy: number, burn: boolean): boolean {
    const hit = this.fx.knockWord(x - window.scrollX, y - window.scrollY, burn);
    if (!hit) return false;
    if (this.bits.count < MOST) {
      this.bits.add({
        kind: 'text', word: hit.text, font: hit.font, color: hit.color,
        x: hit.x + hit.w / 2 + window.scrollX, y: hit.y + hit.h / 2 + window.scrollY,
        vx: vx + (rand() - 0.5) * 80, vy: vy + (rand() - 0.5) * 80, t: 0.9, drag: 3, spin: (rand() - 0.5) * 9,
      });
    }
    return true;
  }

  burst(x: number, y: number, n: number, color: string, speed: number, size: number): void {
    for (let i = 0; i < n && this.bits.count < MOST; i++) {
      const a = rand() * 6.283;
      const s = speed * (0.3 + rand() * 0.7);
      const life = 0.3 + rand() * 0.4;
      this.bits.add({ kind: 'sq', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: life, r: size * (0.6 + rand() * 0.8), color, drag: 3 });
    }
  }

  puff(x: number, y: number, kind: 'smoke' | 'flash' | 'ring', size: number, color: string, life: number): void {
    if (this.bits.count >= MOST) return;
    this.bits.add({ kind: kind === 'ring' ? 'blast' : kind, x, y, vx: (rand() - 0.5) * 20, vy: kind === 'smoke' ? -20 - rand() * 20 : 0, t: life, r: size, color });
  }

  private damageBlock(b: Block, dmg: number, dx: number, dy: number, mine: boolean): void {
    if (!b.alive || b.gone || !b.solid) return;
    b.hp -= dmg;
    b.hitT = this.time;
    this.jolt(b, dx, dy);
    if (b.kind === 'ad') this.alertGoons(b);
    if (b.hp <= 0) this.destroyBlock(b, mine);
  }

  jolt(b: Block, dx: number, dy: number): void {
    this.fx.hit(b, dx, dy);
    this.audio.play('hit');
  }

  /** Tears a block down: rubble, dust and noise, but no rewards and no trouble with the mods. */
  wreck(b: Block): void {
    this.world.kill(b);
    this.fx.destroy(b);
    b.target = false;
    const color = b.kind === 'ad' ? COLORS.magenta : b.kind === 'landmark' ? COLORS.cyan : b.kind === 'vault' ? COLORS.yellow : b.kind === 'facility' ? COLORS.green : '#aab3c5';
    this.decals.push({ type: 'rubble', x: b.x, y: b.y, w: b.w, h: b.h, seed: b.id * 7919, color, born: this.time, wall: b.wall });
    if (this.decals.length > 260) this.decals.shift();
    const n = clamp(Math.floor((b.w * b.h) / 700), 8, 36);
    for (let i = 0; i < n; i++) this.burst(b.x + rand() * b.w, b.y + rand() * b.h, 1, i % 3 ? '#8a93a6' : color, 150, 6);
    this.puff(b.x + b.w / 2, b.y + b.h / 2, 'ring', Math.max(b.w, b.h) * 0.7, color, 0.35);
    this.audio.play('crash');
    this.noise(b.x + b.w / 2, b.y + b.h / 2, 340);
  }

  private destroyBlock(b: Block, mine: boolean): void {
    this.wreck(b);
    if (!mine) return;
    this.profile.destroyed++;
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    if (b.kind === 'ad') {
      const bounty = Math.round(clamp(30 + (b.w * b.h) / 900, 40, 160));
      this.dropCoins(cx, cy, bounty, 5);
      this.hud.toast(say(T.adDown, { n: bounty }), 'gold');
    } else if (b.kind === 'vault') {
      if (!b.robbed) this.hud.toast(T.vaultLost, 'bad');
      this.crime(0.5);
    } else {
      this.dropCoins(cx, cy, b.kind === 'building' ? Math.round(clamp((b.w * b.h) / 2500, 4, 30)) : 6, 3);
      this.crime(0.4);
    }
  }

  private dropCoins(x: number, y: number, total: number, n: number): void {
    const each = Math.max(1, Math.round(total / n));
    for (let i = 0; i < n; i++) {
      const a = rand() * 6.283;
      const s = 60 + rand() * 90;
      this.pickups.push({ x, y, type: 'coin', value: each, t: 0, vx: Math.cos(a) * s, vy: Math.sin(a) * s });
    }
  }

  private explode(x: number, y: number, R: number, dmg: number, mine: boolean): void {
    const p = this.player;
    const list = this.world.query(x - R, y - R, x + R, y + R, []);
    for (const b of list) {
      if (!b.solid) continue;
      const d = footDist(x, y, b);
      if (d < R) this.damageBlock(b, dmg * (1 - d / R), 0, 1, mine);
    }
    for (const n of this.npcs) {
      const d = dist(n.x, n.y, x, y);
      if (!n.dead && d < R) this.hurtNpc(n, dmg * (1 - d / R), x, y, mine);
    }
    for (const c of this.cars) {
      const d = dist(c.x, c.y, x, y);
      if (!c.dead && d < R) c.hp -= dmg * 0.7 * (1 - d / R);
    }
    const dp = dist(p.x, p.y, x, y);
    if (!p.dead && !p.car && dp < R) this.hurtPlayer(dmg * 0.3 * (1 - dp / R), false);
    // Scorch the text: sample the blast area and knock out the words found there.
    for (let dy = -R; dy <= R; dy += 15) {
      for (let dx = -R; dx <= R; dx += 22) {
        const d2 = dx * dx + dy * dy;
        if (d2 > R * R) continue;
        const d = Math.sqrt(d2) || 1;
        this.knock(x + dx, y + dy, (dx / d) * 260, (dy / d) * 260, true);
      }
    }
    this.decals.push({ type: 'scorch', x: x - R * 0.8, y: y - R * 0.8, w: R * 1.6, h: R * 1.6, seed: Math.floor(x * 31 + y * 17), color: '', born: this.time, wall: 0 });
    if (this.decals.length > 260) this.decals.shift();
    this.puff(x, y, 'flash', R * 0.9, '#fff6a8', 0.18);
    this.puff(x, y, 'ring', R * 1.25, '#ffb347', 0.4);
    for (let i = 0; i < 7; i++) this.puff(x + (rand() - 0.5) * R, y + (rand() - 0.5) * R, 'smoke', 14 + rand() * 16, '#4a4f5c', 0.7 + rand() * 0.6);
    this.burst(x, y, 18, '#ffb347', 320, 6);
    this.audio.play('boom');
    this.noise(x, y, 520);
  }

  /** Frightens visitors around a loud event. */
  private noise(x: number, y: number, r: number): void {
    for (const n of this.npcs) {
      if (n.dead || (n.kind !== 'visitor' && n.kind !== 'bot' && n.kind !== 'target')) continue;
      if (dist(n.x, n.y, x, y) > r) continue;
      if (n.state !== 'flee' && n.kind !== 'bot' && rand() < 0.5) {
        n.say = oneOf(T.screams);
        n.sayT = 1.6;
      }
      n.state = 'flee';
      n.t = 2.5 + rand() * 2.5;
      n.dir = Math.atan2(n.y - y, n.x - x) + (rand() - 0.5) * 0.8;
    }
  }

  private crime(amount: number): void {
    const before = Math.floor(this.heat);
    this.heat = Math.min(5.4, this.heat + amount);
    this.calmT = 0;
    const after = Math.min(5, Math.floor(this.heat));
    if (after > before) {
      this.hud.toast(after === 1 ? T.reported : say(T.heatUp, { n: after }), 'bad');
      this.audio.play('siren');
    }
  }

  private hurtPlayer(dmg: number, byMod: boolean): void {
    const p = this.player;
    if (p.dead) return;
    if (p.car) {
      p.car.hp -= dmg;
      return;
    }
    p.hp -= dmg;
    p.hitT = this.time;
    if (p.hp > 0) return;
    p.hp = 0;
    p.dead = true;
    this.mode = 'dead';
    this.deadT = 2.8;
    const fine = Math.floor(this.profile.money * 0.1);
    this.profile.money -= fine;
    this.missions.fail(T.offline);
    this.hud.banner(byMod ? T.banned : T.disconnected, say(T.respawn, { n: fine }), true, 2800);
    this.burst(p.x, p.y - HAND_Z, 26, COLORS.cyan, 220, 5);
    this.audio.play('fail');
    this.hud.prompt(null);
    this.focus = null;
  }

  private respawn(): void {
    const p = this.player;
    const spot = this.world.findFree(p.x, p.y, p.r + 2, 500) || { x: p.x, y: p.y };
    p.x = spot.x;
    p.y = spot.y;
    p.hp = 100;
    p.dead = false;
    this.heat = 0;
    this.bullets.length = 0;
    this.npcs = this.npcs.filter((n) => n.kind !== 'mod' && n.kind !== 'admin');
    this.mode = 'play';
  }

  // ---- NPCs -------------------------------------------------------------------

  private addNpc(kind: NpcKind, x: number, y: number): Npc {
    const tough = kind === 'admin' ? 110 : kind === 'mod' ? 60 : kind === 'goon' ? 55 : kind === 'target' ? 90 : 30;
    const n: Npc = {
      id: this.nextNpcId++, kind, x, y, r: 8, angle: rand() * 6.283, hp: tough, maxHp: tough,
      speed: kind === 'admin' ? 165 : kind === 'mod' ? 138 : kind === 'goon' ? 120 : kind === 'target' ? 95 : 45 + rand() * 30,
      state: kind === 'mod' || kind === 'admin' ? 'chase' : kind === 'goon' ? 'guard' : 'wander',
      t: rand() * 2, dir: rand() * 6.283, cd: 0.6 + rand(), stuckT: 0, detourT: 0, detourA: 0, walk: rand(), look: Math.floor(rand() * 4096),
      say: null, sayT: 0, homeX: x, homeY: y, block: null, essential: false, name: null, hitT: -9, dead: false, moving: false,
    };
    this.npcs.push(n);
    return n;
  }

  /** Spawns a visitor just outside the viewport (or inside it when the game starts). */
  private spawnWalker(inside: boolean): void {
    const w = this.world;
    const p = this.player;
    const vx = window.scrollX;
    const vy = window.scrollY;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let x = 0;
    let y = 0;
    let ok = false;
    if (!inside) {
      // Try the four sides of the viewport; some may lie outside the page.
      const first = Math.floor(rand() * 4);
      for (let i = 0; i < 4 && !ok; i++) {
        const side = (first + i) % 4;
        x = side === 0 ? vx - 60 : side === 1 ? vx + vw + 60 : vx + rand() * vw;
        y = side === 2 ? vy - 60 : side === 3 ? vy + vh + 60 : vy + rand() * vh;
        ok = x >= 12 && y >= 12 && x <= w.pageW - 12 && y <= w.pageH - 12;
      }
    }
    if (!ok) {
      // The page is no bigger than the screen here, so people have to appear in view.
      x = vx + rand() * vw;
      y = vy + rand() * vh;
      if (!inside && dist(x, y, p.x, p.y) < 320) return;
      inside = true;
    }
    const s = w.findFree(x, y, 10, 160);
    if (!s) return;
    if (!inside && s.x > vx && s.x < vx + vw && s.y > vy && s.y < vy + vh) return;
    this.addNpc(rand() < 0.22 ? 'bot' : 'visitor', s.x, s.y);
  }

  private spawnMod(level: number): void {
    const w = this.world;
    const p = this.player;
    const a = rand() * 6.283;
    const d = hyp(window.innerWidth, window.innerHeight) / 2 + 70;
    const s = w.findFree(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 10, 260);
    if (!s) return;
    const n = this.addNpc(level >= 5 || (level >= 4 && rand() < 0.5) ? 'admin' : 'mod', s.x, s.y);
    n.say = oneOf(T.mods);
    n.sayT = 2;
  }

  private guardAds(vx: number, vy: number, vw: number, vh: number): void {
    const list = this.world.query(vx - 200, vy - 200, vx + vw + 200, vy + vh + 200, this.tmp);
    for (const b of list) {
      if (b.kind !== 'ad' || b.guarded || !b.alive) continue;
      b.guarded = true;
      const n = b.w * b.h > 70000 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const s = this.world.findFree(b.x + b.w * (i ? 0.8 : 0.2), b.y + b.h + 44, 10, 200);
        if (!s) continue;
        const g = this.addNpc('goon', s.x, s.y);
        g.block = b;
      }
    }
  }

  private alertGoons(b: Block): void {
    for (const n of this.npcs) {
      if (n.kind === 'goon' && n.block === b && n.state === 'guard') {
        n.state = 'chase';
        n.say = oneOf(T.goons);
        n.sayT = 2;
      }
    }
  }

  private stepNpc(n: Npc, ang: number, speed: number, dt: number): boolean {
    const ox = n.x;
    const oy = n.y;
    n.x += Math.cos(ang) * speed * dt;
    n.y += Math.sin(ang) * speed * dt;
    const hit = this.world.resolve(n, n.r);
    n.angle += angDiff(ang, n.angle) * Math.min(1, dt * 10);
    n.walk += dt * (speed / 90);
    n.moving = true;
    return hit !== null && hyp(n.x - ox, n.y - oy) < speed * dt * 0.55;
  }

  private hunt(n: Npc, dt: number, level: number, range: number, dmg: number, rate: number, shoots: boolean): void {
    const p = this.player;
    const dp = dist(n.x, n.y, p.x, p.y);
    let a = Math.atan2(p.y - n.y, p.x - n.x);
    const aim = a;
    if (n.detourT > 0) {
      n.detourT -= dt;
      a = n.detourA;
    }
    const stop = shoots ? 120 : 20;
    if (dp > stop || n.detourT > 0) {
      if (this.stepNpc(n, a, n.speed, dt)) {
        n.stuckT += dt;
        if (n.stuckT > 0.18 && n.detourT <= 0) {
          n.detourA = aim + (rand() < 0.5 ? 1 : -1) * (1.3 + rand() * 0.6);
          n.detourT = 0.45 + rand() * 0.6;
          n.stuckT = 0;
        }
      } else n.stuckT = Math.max(0, n.stuckT - dt);
    } else {
      n.angle += angDiff(aim, n.angle) * Math.min(1, dt * 10);
    }
    if (n.cd > 0 || p.dead) return;
    if (dp < 26 && !p.car) {
      n.cd = 0.8;
      this.hurtPlayer(dmg, n.kind !== 'goon');
      this.audio.play('punch');
    } else if (shoots && dp < range && this.world.segClear(n.x, n.y, p.x, p.y)) {
      n.cd = rate * (0.8 + rand() * 0.4);
      const lead = aim + (rand() - 0.5) * 0.14;
      this.bullets.push({ x: n.x + Math.cos(aim) * 12, y: n.y + Math.sin(aim) * 12, vx: Math.cos(lead) * 540, vy: Math.sin(lead) * 540, life: range / 540 + 0.2, dmg, mine: false, rocket: false, trailT: 0 });
      this.audio.play('shot');
    }
    void level;
  }

  private updateNpcs(dt: number): void {
    const p = this.player;
    const level = Math.min(5, Math.floor(this.heat));
    const vx = window.scrollX;
    const vy = window.scrollY;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const tm = this.timers;
    let walkers = 0;
    let mods = 0;

    for (const n of this.npcs) {
      if (n.dead) continue;
      n.moving = false;
      n.cd -= dt;
      if (n.sayT > 0) n.sayT -= dt;
      const off = rectDist(n.x, n.y, vx, vy, vw, vh);
      switch (n.kind) {
        case 'visitor':
        case 'bot':
        case 'target':
          walkers += n.kind === 'target' ? 0 : 1;
          if (off > 900 && !n.essential) {
            n.dead = true;
            break;
          }
          if (off > 500 && !n.essential) break; // far walkers sleep
          n.t -= dt;
          if (n.state === 'flee') {
            if (this.stepNpc(n, n.dir, n.speed * (n.kind === 'target' ? 1.5 : 2.4), dt)) n.dir += 1.2 + rand();
            if (n.t <= 0) n.state = 'wander';
          } else if (n.state === 'idle') {
            if (n.t <= 0) {
              n.state = 'wander';
              n.t = 1.5 + rand() * 3;
              n.dir = rand() * 6.283;
            }
          } else {
            if (this.stepNpc(n, n.dir, n.speed, dt)) n.dir += 1.4 + rand() * 1.5;
            if (n.t <= 0) {
              if (rand() < 0.35) {
                n.state = 'idle';
                n.t = 0.8 + rand() * 2.5;
                if (rand() < 0.3 && off === 0) {
                  const pool = n.kind === 'visitor' ? T.chatter : T.chatterBot;
                  n.say = pool[Math.floor(rand() * pool.length)];
                  n.sayT = 2.2;
                }
              } else {
                n.t = 1.5 + rand() * 3;
                n.dir = rand() * 6.283;
              }
            }
          }
          break;
        case 'mod':
        case 'admin':
          mods++;
          if (level === 0 || n.state === 'leave') {
            n.state = 'leave';
            this.stepNpc(n, Math.atan2(n.y - p.y, n.x - p.x), n.speed * 0.7, dt);
            if (off > 120) n.dead = true;
            mods--;
            break;
          }
          if (off > 1400) {
            n.dead = true;
            mods--;
            break;
          }
          if (n.kind === 'admin') this.hunt(n, dt, level, 400, 11, 0.8, true);
          else this.hunt(n, dt, level, 380, 7, 1.15, level >= 2);
          break;
        case 'goon': {
          if (off > 1300) {
            n.dead = true;
            if (n.block) n.block.guarded = false;
            break;
          }
          const dp = dist(n.x, n.y, p.x, p.y);
          if (n.state === 'guard') {
            if (!p.dead && (dp < 170 || n.hp < n.maxHp)) {
              n.state = 'chase';
              n.say = oneOf(T.goons);
              n.sayT = 2;
            } else if (dist(n.x, n.y, n.homeX, n.homeY) > 14) {
              this.stepNpc(n, Math.atan2(n.homeY - n.y, n.homeX - n.x), 60, dt);
            }
          } else if (dp > 560 || p.dead) {
            n.state = 'guard';
          } else {
            this.hunt(n, dt, level, 300, 6, 1.2, true);
          }
          break;
        }
      }
    }

    // Keep people from standing inside each other.
    const ns = this.npcs;
    for (let i = 0; i < ns.length; i++) {
      const a = ns[i];
      if (a.dead) continue;
      for (let j = i + 1; j < ns.length; j++) {
        const b = ns[j];
        if (b.dead) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 256 && d2 > 0.01) {
          const d = Math.sqrt(d2);
          const push = (16 - d) / 2 / d;
          a.x -= dx * push;
          a.y -= dy * push;
          b.x += dx * push;
          b.y += dy * push;
        }
      }
    }
    if (ns.some((n) => n.dead)) this.npcs = ns.filter((n) => !n.dead);

    if ((tm.spawn -= dt) <= 0) {
      tm.spawn = 0.6;
      const want = clamp(Math.round((vw * vh) / 110000), 5, 12);
      if (walkers < want) this.spawnWalker(false);
    }
    if (level > 0 && (tm.mod -= dt) <= 0) {
      tm.mod = 1.1;
      if (mods < MOD_COUNT[level]) this.spawnMod(level);
    }
    if ((tm.seen -= dt) <= 0) {
      tm.seen = 0.3;
      this.seen = false;
      for (const n of this.npcs) {
        if ((n.kind === 'mod' || n.kind === 'admin') && n.state !== 'leave' && dist(n.x, n.y, p.x, p.y) < 430 && this.world.segClear(n.x, n.y, p.x, p.y)) {
          this.seen = true;
          break;
        }
      }
    }
  }

  private hurtNpc(n: Npc, dmg: number, fx: number, fy: number, mine: boolean): void {
    if (n.dead) return;
    n.hp -= dmg;
    n.hitT = this.time;
    const civilian = n.kind === 'visitor' || n.kind === 'bot';
    if (n.kind === 'goon' && n.state === 'guard') n.state = 'chase';
    if (civilian || n.kind === 'target') {
      n.state = 'flee';
      n.t = 3 + rand() * 2;
      n.dir = Math.atan2(n.y - fy, n.x - fx);
    }
    if (n.hp > 0) {
      if (mine && civilian) this.crime(0.5);
      return;
    }
    n.dead = true;
    const color = n.kind === 'mod' ? '#2f5fd0' : n.kind === 'admin' ? '#c42b2b' : n.kind === 'goon' ? COLORS.magenta : n.kind === 'visitor' ? '#f2c9a0' : '#aab3c5';
    this.burst(n.x, n.y - HAND_Z, 14, color, 170, 5);
    this.burst(n.x, n.y - HAND_Z, 6, COLORS.white, 120, 3);
    if (!mine) return;
    this.profile.kills++;
    this.noise(n.x, n.y, 240);
    if (civilian) {
      this.crime(1);
      this.dropCoins(n.x, n.y, 4 + Math.floor(rand() * 12), 2);
    } else if (n.kind === 'mod' || n.kind === 'admin') {
      this.crime(1.2);
      if (rand() < 0.5) this.pickups.push({ x: n.x, y: n.y, type: rand() < 0.6 ? 'ammo' : 'health', value: 0, t: 0, vx: 0, vy: 0 });
    } else {
      this.dropCoins(n.x, n.y, n.kind === 'target' ? 30 : 16, 3);
      this.coin(CITY_COINS.gang, n.x, n.y);
      if (n.kind === 'goon' && rand() < 0.35) this.pickups.push({ x: n.x, y: n.y, type: rand() < 0.3 ? 'rocket' : 'ammo', value: 0, t: 0, vx: 0, vy: 0 });
    }
  }

  // ---- cars -------------------------------------------------------------------

  private addCar(x: number, y: number): void {
    // Park it facing an open street, so that the first thing it does is not hitting a wall.
    const turn = Math.floor(rand() * 4);
    let angle = (turn * Math.PI) / 2;
    for (let i = 0; i < 4; i++) {
      const a = ((turn + i) * Math.PI) / 2;
      const tx = x + Math.cos(a) * 220;
      const ty = y + Math.sin(a) * 220;
      if (tx > 20 && ty > 20 && tx < this.world.pageW - 20 && ty < this.world.pageH - 20 && this.world.segClear(x, y, tx, ty)) {
        angle = a;
        break;
      }
    }
    this.cars.push({ x, y, angle, speed: 0, hp: 100, color: Math.floor(rand() * this.renderer.carColors), driven: false, burnT: 0, dead: false, smokeT: 0 });
  }

  /** Keeps a few parked cars around the player and forgets far ones. */
  private manageCars(): void {
    const p = this.player;
    let near = 0;
    for (const c of this.cars) {
      const d = dist(c.x, c.y, p.x, p.y);
      if (d > 2600 && !c.driven) c.dead = true;
      else if (d < 1500) near++;
    }
    if (near < 3 && this.cars.length < 8) {
      const a = rand() * 6.283;
      const d = hyp(window.innerWidth, window.innerHeight) / 2 + 80 + rand() * 300;
      const s = this.world.findFree(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 26, 300);
      if (s && rectDist(s.x, s.y, window.scrollX, window.scrollY, window.innerWidth, window.innerHeight) > 30) this.addCar(s.x, s.y);
    }
    if (this.cars.some((c) => c.dead)) this.cars = this.cars.filter((c) => !c.dead);
  }

  private updateCars(dt: number): void {
    const p = this.player;
    for (const c of this.cars) {
      if (c.dead) continue;
      if (!c.driven && Math.abs(c.speed) > 2) {
        c.speed *= Math.max(0, 1 - 2.5 * dt);
        this.moveCar(c, dt, false);
      }
      if (c.hp < 45 && (c.smokeT -= dt) <= 0) {
        c.smokeT = c.hp < 20 ? 0.05 : 0.14;
        this.puff(c.x + Math.cos(c.angle) * 14, c.y + Math.sin(c.angle) * 14, 'smoke', 7 + rand() * 6, c.hp < 20 ? '#2a2d36' : '#8a8f99', 0.7);
      }
      if (c.hp <= 0 && c.burnT <= 0) {
        c.burnT = 1.5;
        if (c.driven) this.hud.toast(say(T.carBurning), 'bad');
      }
      if (c.burnT > 0) {
        c.burnT -= dt;
        if (c.burnT <= 0) {
          c.dead = true;
          if (p.car === c) {
            p.car = null;
            c.driven = false;
            this.hurtPlayer(45, false);
          }
          this.explode(c.x, c.y, 100, 110, false);
        }
      }
    }
  }

  // ---- bullets, pickups, particles -------------------------------------------

  private updateBullets(dt: number): void {
    const p = this.player;
    const w = this.world;
    const bs = this.bullets;
    for (let i = bs.length - 1; i >= 0; i--) {
      const b = bs[i];
      const sp = hyp(b.vx, b.vy);
      const steps = Math.max(1, Math.ceil((sp * dt) / 9));
      const sx = (b.vx * dt) / steps;
      const sy = (b.vy * dt) / steps;
      let gone = false;
      for (let s = 0; s < steps && !gone; s++) {
        b.x += sx;
        b.y += sy;
        if (b.mine) {
          for (const n of this.npcs) {
            if (!n.dead && Math.abs(n.x - b.x) < 11 && Math.abs(n.y - b.y) < 11) {
              if (b.rocket) this.explode(b.x, b.y, 95, b.dmg, true);
              else this.hurtNpc(n, 34, b.x - b.vx, b.y - b.vy, true);
              gone = true;
              break;
            }
          }
          if (!gone) {
            for (const c of this.cars) {
              if (!c.dead && c !== p.car && Math.abs(c.x - b.x) < 15 && Math.abs(c.y - b.y) < 15) {
                if (b.rocket) this.explode(b.x, b.y, 95, b.dmg, true);
                else {
                  c.hp -= 12;
                  this.burst(b.x, b.y - HAND_Z, 3, '#fff6a8', 120, 3);
                }
                gone = true;
                break;
              }
            }
          }
        } else if (!p.dead && Math.abs(p.x - b.x) < (p.car ? 16 : 10) && Math.abs(p.y - b.y) < (p.car ? 16 : 10)) {
          this.hurtPlayer(b.dmg, true);
          this.burst(b.x, b.y - HAND_Z, 3, COLORS.red, 100, 3);
          gone = true;
        }
        if (gone) break;
        const hit = w.solidAt(b.x, b.y);
        if (hit) {
          if (b.rocket) this.explode(b.x, b.y, 95, b.dmg, b.mine);
          else {
            if (b.mine) this.damageBlock(hit, b.dmg, b.vx / sp, b.vy / sp, true);
            this.burst(b.x, b.y - HAND_Z, 3, '#fff6a8', 130, 3);
          }
          gone = true;
        } else if (b.x < 0 || b.y < 0 || b.x > w.pageW || b.y > w.pageH) gone = true;
      }
      if (!gone) {
        b.life -= dt;
        if (b.rocket && (b.trailT -= dt) <= 0) {
          b.trailT = 0.03;
          this.puff(b.x, b.y - HAND_Z, 'smoke', 6, '#9aa0ad', 0.35);
        }
        if (b.life <= 0) {
          gone = true;
          // The shot comes down where the crosshair was. Headings and small icons lie flat, so they are hit here.
          const gy = b.y - HAND_Z;
          if (b.rocket) this.explode(b.x, gy, 95, b.dmg, b.mine);
          else if (b.mine) {
            const flat = w.visibleAt(b.x, gy);
            if (flat && flat.flat) this.damageBlock(flat, b.dmg, b.vx / sp, b.vy / sp, true);
            else if (this.knock(b.x, gy, (b.vx / sp) * 200, (b.vy / sp) * 200, false)) this.burst(b.x, gy, 2, '#8a93a6', 80, 3);
          }
        }
      }
      if (gone) {
        bs[i] = bs[bs.length - 1];
        bs.pop();
      }
    }
  }

  private updatePickups(dt: number): void {
    const p = this.player;
    const ks = this.pickups;
    for (let i = ks.length - 1; i >= 0; i--) {
      const k = ks[i];
      k.t += dt;
      k.x += k.vx * dt;
      k.y += k.vy * dt;
      k.vx *= Math.max(0, 1 - 5 * dt);
      k.vy *= Math.max(0, 1 - 5 * dt);
      const d = dist(k.x, k.y, p.x, p.y);
      let take = false;
      if (!p.dead && k.t > 0.25) {
        if (d < 90) {
          const pull = 420 * (1 - d / 90) + 80;
          k.x += ((p.x - k.x) / (d || 1)) * pull * dt;
          k.y += ((p.y - k.y) / (d || 1)) * pull * dt;
        }
        if (d < (p.car ? 26 : 16)) take = true;
      }
      if (take) {
        if (k.type === 'coin') this.profile.money += k.value;
        else if (k.type === 'ammo') {
          this.profile.ammo += 20;
          this.hud.toast(say(T.gotAmmo, { n: 20 }), 'good', 1500);
        } else if (k.type === 'rocket') {
          this.profile.rockets += 1;
          this.hud.toast(say(T.gotRocket, { n: 1 }), 'good', 1500);
        } else {
          p.hp = Math.min(100, p.hp + 35);
          this.hud.toast(say(T.gotHealth, { n: 35 }), 'good', 1500);
        }
        this.audio.play('coin');
      }
      if (take || k.t > 40) {
        ks[i] = ks[ks.length - 1];
        ks.pop();
      }
    }
  }

  private updateHeat(dt: number): void {
    if (this.heat <= 0) return;
    const level = Math.floor(this.heat);
    if (this.seen) this.calmT = 0;
    else this.calmT += dt;
    if (level === 0) this.heat = Math.max(0, this.heat - 0.05 * dt);
    else if (this.calmT > 5) {
      this.heat = Math.max(0, this.heat - 0.3 * dt);
      if (Math.floor(this.heat) === 0 && level > 0) {
        this.heat = 0;
        this.hud.toast(T.heatOver, 'good');
      }
    }
  }

  // ---- camera and HUD -----------------------------------------------------------

  private camera(dt: number): void {
    const p = this.player;
    const w = this.world;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let tx = p.x;
    let ty = p.y;
    if (p.car) {
      tx += Math.cos(p.car.angle) * p.car.speed * 0.3;
      ty += Math.sin(p.car.angle) * p.car.speed * 0.3;
    } else if (!p.dead) {
      tx += (this.aimX - p.x) * 0.12;
      ty += (this.aimY - p.y) * 0.12;
    }
    const k = Math.min(1, dt * 7);
    this.camX += (clamp(tx - vw / 2, 0, Math.max(0, w.pageW - vw)) - this.camX) * k;
    this.camY += (clamp(ty - vh / 2, 0, Math.max(0, w.pageH - vh)) - this.camY) * k;
    const sx = Math.round(this.camX);
    const sy = Math.round(this.camY);
    if (sx !== Math.round(window.scrollX) || sy !== Math.round(window.scrollY)) {
      window.scrollTo({ left: sx, top: sy, behavior: 'instant' as ScrollBehavior });
    }
  }

  private updateHud(): void {
    const p = this.player;
    const pr = this.profile;
    const level = Math.min(5, Math.floor(this.heat));
    this.hud.stats(p.hp, pr.money, pr.chapter, level, level > 0 && this.calmT > 5, p.car ? T.car : T.weapons[p.weapon], p.car ? say(T.carHp, { n: Math.max(0, Math.round(p.car.hp)) }) : p.weapon === 1 ? `× ${pr.ammo}` : p.weapon === 2 ? `× ${pr.rockets}` : '');
    const m = this.missions.active();
    if (m) this.hud.setMission(m.title, this.missions.objective(), m.timeLeft >= 0 ? say(T.seconds, { n: dec(m.timeLeft, 1) }) : '');
    else this.hud.setMission(null);
    const off = this.missions.offered();
    this.hud.setOffer(off ? off.title : null);
    const d = this.world.headingAbove(p.y);
    const name = d ? blockLabel(d) : '';
    if (name !== this.district) {
      this.district = name;
      this.hud.district(name);
    }
    const tg = this.checkpoints ? this.checkpoints.pts[this.checkpoints.i] : this.target;
    this.hud.minimap(this.world, p.x, p.y, tg || null, this.npcs);
    if (this.showPerf) {
      const w = this.world;
      this.hud.perf(
        say(T.perf, {
          fps: this.fps.toFixed(0), ms: dec(this.workMs, 2), blocks: w.blocks.length, scan: dec(w.scanMs, 1), seen: w.visited,
          people: this.npcs.length, cars: this.cars.length, bits: this.bits.count, words: this.fx.wordsHidden,
        }),
      );
    }
  }

  /** Developer shortcuts, used by the automated tests. */
  cheat(cmd: string, a = 0, b = 0): void {
    const p = this.player;
    if (cmd === 'tp') {
      const s = this.world.findFree(a, b, 12, 600);
      if (!s) return;
      p.x = s.x;
      p.y = s.y;
      if (p.car) {
        p.car.x = s.x;
        p.car.y = s.y;
        p.car.speed = 0;
      }
      this.camX = s.x - window.innerWidth / 2;
      this.camY = s.y - window.innerHeight / 2;
    } else if (cmd === 'money') this.profile.money += a;
    else if (cmd === 'heat') this.heat = a;
    else if (cmd === 'ammo') {
      this.profile.ammo += a;
      this.profile.rockets += b;
    } else if (cmd === 'hp') p.hp = a;
  }

  /** Numbers for the perf panel and automated tests. */
  debug(): Record<string, unknown> {
    const w = this.world;
    return {
      mode: this.mode, dialog: this.dialogState ? this.dialogState.spec.title : null, fps: this.fps, workMs: this.workMs,
      blocks: w.blocks.length, counts: w.counts(), scanMs: w.scanMs, visited: w.visited, scans: w.scanCount,
      page: [w.pageW, w.pageH], walls: w.blocks.filter((b) => b.alive && b.wall > 3).length, player: { x: this.player.x, y: this.player.y, hp: this.player.hp, car: !!this.player.car },
      npcs: this.npcs.length, cars: this.cars.length, particles: this.bits.count, words: this.fx.wordsHidden,
      heat: this.heat, money: this.profile.money, ammo: this.profile.ammo, destroyed: this.profile.destroyed,
      missions: this.missions.list.map((m) => ({ id: m.id, title: m.title, state: m.state, brief: m.brief })),
      objective: this.missions.objective(), cur: this.missions.cur, chapter: this.profile.chapter, finished: this.missions.finished,
      obj: (() => {
        const tg = this.checkpoints ? this.checkpoints.pts[this.checkpoints.i] : this.target;
        return { t: this.missions.objType(), x: tg ? tg.x : 0, y: tg ? tg.y : 0, r: tg ? tg.r : 0 };
      })(),
      tide: this.layer ? this.layer.debug() : null,
      nextPortal: this.nextPortal ? blockLabel(this.nextPortal) : null,
      nearestCar: this.cars.length ? this.cars.map((c) => ({ x: c.x, y: c.y })).sort((a, b) => dist(a.x, a.y, this.player.x, this.player.y) - dist(b.x, b.y, this.player.x, this.player.y))[0] : null,
    };
  }
}
