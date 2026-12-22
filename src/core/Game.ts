import { Vector3 } from 'three';
import { AssetLoader } from '../assets/AssetLoader.ts';
import { Ambience } from '../audio/Ambience.ts';
import { AudioEngine } from '../audio/AudioEngine.ts';
import { connectFootsteps } from '../audio/Footsteps.ts';
import { CONFIG } from '../config/gameConfig.ts';
import { QUALITY } from '../config/quality.ts';
import { isTouchDevice, type QualityLevel, type Settings } from '../config/settings.ts';
import { LETTERS, setLanguage, t, type LetterId } from '../config/strings.ts';
import { Contamination } from '../contamination/Contamination.ts';
import { Distant } from '../entities/distant/Distant.ts';
import { Figure } from '../entities/distant/Figure.ts';
import { EntityManager } from '../entities/Entity.ts';
import { First } from '../entities/first/First.ts';
import { Second } from '../entities/second/Second.ts';
import { Director } from '../horror/Director.ts';
import { EVENTS } from '../horror/events/index.ts';
import type { HorrorContext } from '../horror/types.ts';
import { InputState } from '../input/InputState.ts';
import { KeyboardMouse } from '../input/KeyboardMouse.ts';
import { TouchControls } from '../input/TouchControls.ts';
import { InteractionSystem } from '../interactions/InteractionSystem.ts';
import type { Station } from '../interactions/Station.ts';
import { PhysicsWorld } from '../physics/PhysicsWorld.ts';
import { CameraRig } from '../player/CameraRig.ts';
import { Opening, START_YAW } from '../player/Opening.ts';
import { PlayerController } from '../player/PlayerController.ts';
import { Renderer } from '../rendering/Renderer.ts';
import { shared } from '../rendering/shared.ts';
import { SkyDome } from '../rendering/SkyDome.ts';
import { SunLight } from '../rendering/SunLight.ts';
import { SaveSystem } from '../save/SaveSystem.ts';
import { TrailRecorder } from '../save/TrailRecorder.ts';
import type { Checkpoint } from '../save/types.ts';
import { enterFullscreen, isFullscreen, leaveFullscreen } from '../ui/fullscreen.ts';
import { Hud } from '../ui/Hud.ts';
import { Menu } from '../ui/Menu.ts';
import { Burrow } from '../world/hills/Burrow.ts';
import { HeightField, START } from '../world/hills/HeightField.ts';
import { HillsZone } from '../world/hills/HillsZone.ts';
import { TV_LAYER } from '../world/hills/Television.ts';
import { chooseDestination, type Destination } from '../world/hills/places/destinations.ts';
import { PLACES } from '../world/hills/places/layout.ts';
import { World } from '../world/World.ts';
import { EventBus } from './EventBus.ts';
import { smoothstep } from './math.ts';
import { createObserver, type GameObserver } from './observer.ts';
import { createRng } from './rng.ts';

export type Mode = 'title' | 'opening' | 'play' | 'reading' | 'paused';

const STEP = 1 / 60;
/** Seconds for the eyes to shut, and to open again somewhere else. */
const BLINK = { shut: 0.16, held: 0.34, open: 1.5 };

/** Builds every system once, runs the frame loop, and moves between title, play and pause. */
export class Game {
  mode: Mode = 'title';
  time = 0;
  runId = 0;
  letterRead = false;
  readonly events = new EventBus();
  readonly input = new InputState();
  readonly interactions = new InteractionSystem();
  readonly entities = new EntityManager();
  readonly world = new World(this.events);
  readonly rng = createRng((Date.now() ^ (Math.random() * 0xffffffff)) >>> 0);
  readonly renderer: Renderer;
  readonly settings: Settings;
  readonly save: SaveSystem;
  readonly audio: AudioEngine;
  readonly ambience: Ambience;
  readonly physics: PhysicsWorld;
  readonly hills: HillsZone;
  readonly player: PlayerController;
  readonly rig: CameraRig;
  readonly director: Director;
  readonly distant: Distant;
  readonly first: First;
  readonly second: Second;
  readonly contamination: Contamination;
  readonly context: HorrorContext;
  readonly menu: Menu;
  /** Set by the debug tools: the loop then only advances when they say so. */
  manual = false;
  private readonly sky: SkyDome;
  private readonly sun: SunLight;
  private readonly hud: Hud;
  private readonly keys: KeyboardMouse;
  private readonly touch: TouchControls | null;
  private readonly trail: TrailRecorder;
  private readonly observer: GameObserver;
  private readonly visited = new Set<string>();
  private readonly field: HeightField;
  private opening: Opening | null = null;
  private station: Station | null = null;
  private readonly stationEye = new Vector3();
  private blink: { time: number; to: Destination | null } | null = null;
  private crossings = 0;
  private sinceSpread = 0;
  private wallStale = true;
  private quality: QualityLevel;
  private accumulator = 0;
  private last = 0;
  private sinceSave = 0;
  private sinceThreshold = 0;
  private titleTime = 0;
  private photoWanted: string | null = null;
  private readonly up = new Vector3();

  static async create(host: HTMLElement, onProgress: (f: number) => void): Promise<Game> {
    const save = new SaveSystem(), assets = new AssetLoader();
    const settings = await save.open();
    setLanguage(settings.language);
    const audio = new AudioEngine(!isTouchDevice());
    const parts = [0, 0];
    const report = (i: number) => (f: number): void => { parts[i] = f; onProgress(parts[0]! * 0.6 + parts[1]! * 0.3); };
    const [physics] = await Promise.all([PhysicsWorld.create(), assets.loadAll(report(0)), audio.prepare(report(1)), document.fonts.load('44px Andika', 'Population')]);
    const field = HeightField.generate();
    onProgress(0.95);
    const game = new Game(host, { save, assets, settings, audio, physics, field });
    onProgress(1);
    return game;
  }

  private constructor(host: HTMLElement, p: { save: SaveSystem; assets: AssetLoader; settings: Settings; audio: AudioEngine; physics: PhysicsWorld; field: HeightField }) {
    this.save = p.save;
    this.settings = p.settings;
    this.audio = p.audio;
    this.physics = p.physics;
    this.field = p.field;
    this.quality = p.settings.quality;
    const profile = QUALITY[this.quality], touch = isTouchDevice();

    this.renderer = new Renderer(host, true);
    this.renderer.setMaxPixelRatio(profile.maxPixelRatio);
    const { scene, camera } = this.renderer;
    this.sky = new SkyDome(p.assets.texture('clouds'));
    scene.add(this.sky.mesh);
    this.sun = new SunLight(scene, profile.shadowSize);

    this.hills = new HillsZone({ scene, camera, renderer: this.renderer, assets: p.assets, audio: p.audio, events: this.events, physics: p.physics, interactions: this.interactions, field: p.field, quality: profile });
    this.world.register(this.hills);
    this.world.go('hills');

    this.player = new PlayerController(p.physics, this.events);
    this.rig = new CameraRig(camera);
    this.observer = createObserver(camera, this.player, this.world, p.field, this.hills.burrow.frontDoor);
    this.ambience = new Ambience(p.audio, this.rng);
    connectFootsteps(this.events, p.audio);
    this.trail = new TrailRecorder(p.save);

    this.distant = new Distant(p.assets, p.field, this.events, this.rng);
    const televised = new Figure(p.assets, TV_LAYER);
    scene.add(this.distant.figure.root, televised.root);
    this.first = new First(p.assets, (x, z) => p.field.height(x, z));
    this.second = new Second(p.assets, this.hills.places.pond, (x, z) => p.field.height(x, z));
    scene.add(this.first.mesh, this.second.own, this.second.shadow);
    for (const e of [this.distant, this.first, this.second]) this.entities.add(e);
    this.contamination = new Contamination(this.rng, (t) => p.save.saveTraces(t));
    this.director = new Director(EVENTS, {
      started: (id) => this.events.emit('horror:started', { id }),
      ended: (id, witnessed) => this.events.emit('horror:ended', { id, witnessed }),
    });
    this.context = {
      time: 0, zone: 'hills', place: null, indoors: false, sinceThreshold: 0, player: this.player.feet, speed: 0, walkingFor: 0, stillFor: 0,
      station: null, observer: this.observer, visited: this.visited, count: (id) => this.director.count(id), memory: p.save.memory, rng: this.rng, entitiesActive: false,
      hills: this.hills, ambience: this.ambience, audio: p.audio, distant: this.distant, televised,
      first: this.first, second: this.second, sky: this.sky, traces: this.contamination.levels,
    };

    this.hud = new Hud(host, touch);
    this.touch = touch ? new TouchControls(host, this.input, () => this.pause()) : null;
    this.keys = new KeyboardMouse(this.input, this.renderer.gl.domElement, () => this.pause(), () => this.escape(), () => this.setFullscreen(!isFullscreen()));
    this.menu = new Menu(host, this.settings, {
      begin: () => void this.begin(),
      resume: () => (this.mode === 'paused' ? this.unpause() : void this.resume()),
      leave: () => this.leave(),
      erase: () => this.save.erase(),
      changed: () => this.applySettings(),
      fullscreen: (on) => this.setFullscreen(on),
    }, touch);
    this.connect();
    this.audio.setVolume(this.settings.volume);
    this.audio.fadeMaster(0, 0.01);
    this.menu.showTitle(this.save.resumable !== null);
    this.last = performance.now();
    this.renderer.gl.setAnimationLoop((now) => this.loop(now));
  }

  private connect(): void {
    this.events.on('letter:read', ({ lines, id }) => {
      if (id !== 'note') { this.letterRead = true; this.visited.add('letter'); }
      this.hud.showLetter(lines);
      this.hold();
    });
    this.events.on('picture:looked', ({ index }) => {
      this.hud.showPicture(this.hills.places.yellow.pictures[index]!.canvas);
      this.hold();
    });
    this.events.on('station:taken', ({ id }) => {
      const s = this.hills.places.stage.stations.get(id);
      if (s) this.settle(s);
    });
    for (const door of [this.hills.places.door, this.hills.places.wandering]) door.onCross = () => this.cross();
    this.events.on('player:land', ({ speed }) => this.rig.land(speed));
    this.events.on('zone:indoors', ({ indoors }) => {
      this.sinceThreshold = 0;
      if (indoors && Burrow.room(this.player.feet) && !this.visited.has('house')) { this.visited.add('house'); this.photoWanted = 'house'; }
    });
    this.events.on('horror:started', ({ id }) => { if (id === 'second_place') this.store(); if (id === 'tunnel_melody') this.contamination.touch('melody'); });
    this.events.on('horror:ended', ({ id, witnessed }) => {
      const p = this.player.feet;
      this.save.recordEvent({ runId: this.runId, type: id, time: this.time, zone: this.world.current.id, x: p.x, y: p.y, z: p.z, witnessed });
      if (witnessed) this.photoWanted = id;
    });
    // The first tap anywhere brings the wind in behind the title.
    const wake = (): void => {
      void this.audio.unlock().then(() => {
        this.ambience.start();
        this.hills.burrow.startSounds();
        if (this.mode === 'title') this.audio.fadeMaster(0.6, 3);
      });
      window.removeEventListener('pointerdown', wake);
      window.removeEventListener('keydown', wake);
    };
    window.addEventListener('pointerdown', wake);
    window.addEventListener('keydown', wake);
    const leaving = (): void => { if (document.hidden) { this.store(); this.pause(); } };
    document.addEventListener('visibilitychange', leaving);
    window.addEventListener('pagehide', () => this.store());
  }

  private applySettings(): void {
    this.save.saveSettings(this.settings);
    this.audio.setVolume(this.settings.volume);
    if (this.settings.quality !== this.quality) {
      this.quality = this.settings.quality;
      const q = QUALITY[this.quality];
      this.renderer.setMaxPixelRatio(q.maxPixelRatio);
      this.sun.setShadowSize(q.shadowSize);
      this.hills.setQuality(q);
    }
  }

  /** Asked for by the player, so it is also remembered. */
  private setFullscreen(on: boolean): void {
    this.settings.fullscreen = on;
    this.save.saveSettings(this.settings);
    void (on ? enterFullscreen(this.touch !== null) : leaveFullscreen());
  }

  private get playing(): boolean { return this.mode === 'play' || this.mode === 'opening' || this.mode === 'reading'; }

  // -------------------------------------------------------------- moving between modes

  /** A new run, from the black screen. */
  async begin(): Promise<void> {
    if (this.settings.fullscreen) void enterFullscreen(this.touch !== null);
    this.keys.capture();
    this.menu.hide();
    this.resetRun();
    this.hud.setEyelids(0);
    this.hud.setFade(0, 0);
    this.opening = new Opening(this.field);
    this.mode = 'opening';
    this.enterPlay();
    this.audio.fadeMaster(0, 0.05);
    setTimeout(() => this.audio.fadeMaster(1, 5), 500);
    this.contamination.begin(this.save.traces);
    this.spread(true);
    this.runId = await this.save.beginRun();
    this.context.memory = this.save.memory;
    this.hills.letter.write(this.firstWords());
  }

  /** What the letter says at the start. The first time, always the same. */
  private firstWords(): LetterId {
    const { runs } = this.save.memory;
    if (runs === 0 || this.rng() > 0.18 + 0.03 * Math.min(8, this.contamination.total)) return 'first';
    return this.rng() < 0.6 ? 'second' : this.rng() < 0.6 ? 'turned' : 'bare';
  }

  /** Something is being held up to the eyes. */
  private hold(): void {
    this.mode = 'reading';
    this.input.reset();
    this.hud.setVisible(false);
    this.touch?.setAction(t('put'));
  }

  private settle(s: Station): void {
    const { exit, yaw, pitch, zoom } = s.o;
    this.station = s;
    this.rig.glide();
    this.player.teleport(exit.x, exit.y + 0.03, exit.z);
    this.rig.turnTo(yaw, pitch ?? 0);
    this.rig.zoom = zoom ?? null;
    this.rig.held = this.stationEye;
    this.hud.setGlass(zoom !== undefined);
    this.input.takeJump();
    this.audio.play('cloth', { bus: 'player', volume: 0.45 });
  }

  /** Back on their feet. `moved` is false when they are about to be somewhere else anyway. */
  private rise(moved = true): void {
    if (!this.station) return;
    this.station = null;
    if (moved) this.rig.glide();
    this.rig.held = null;
    this.rig.zoom = null;
    this.hud.setGlass(false);
  }

  /** Through a white door. It is up to the door where that leads. */
  private cross(): void {
    if (this.blink || this.mode !== 'play') return;
    const to = chooseDestination({ crossings: this.crossings, contamination: this.contamination.total, visited: this.visited, runs: this.save.memory.runs }, this.field, this.rng);
    this.blink = { time: 0, to };
    this.crossings++;
    this.contamination.touch('door');
  }

  private arrive(to: Destination): void {
    const { places, burrow } = this.hills;
    this.director.stop(this.context);
    this.entities.dismissAll();
    places.door.shut();
    places.wandering.hide();
    burrow.frontDoor.set(0);
    if (to.id === 'yellow') places.yellow.door.set(0);
    this.player.teleport(to.x, to.y + 0.04, to.z);
    this.player.yaw = to.yaw;
    this.rig.face(to.yaw, 0);
    // Far from everything, the way back is the way in.
    if (to.id === 'far') {
      const x = to.x + Math.sin(to.yaw) * 2.2, z = to.z + Math.cos(to.yaw) * 2.2;
      places.wandering.place(x, this.field.height(x, z) + 0.02, z, to.yaw);
    }
    this.sinceThreshold = 0;
    this.store();
  }

  private updateBlink(dt: number): void {
    const b = this.blink;
    if (!b) return;
    b.time += dt;
    if (b.to && b.time > BLINK.shut + BLINK.held / 2) { this.arrive(b.to); b.to = null; }
    const { shut, held, open } = BLINK;
    this.hud.setEyelids(b.time < shut + held ? 1 - smoothstep(0, shut, b.time) : smoothstep(shut + held, shut + held + open, b.time));
    if (b.time > shut + held + open) { this.blink = null; this.hud.setEyelids(1); }
  }

  /** Let what has come from elsewhere show. `unseen` when nobody has opened their eyes yet. */
  private spread(unseen: boolean): void {
    const t = this.contamination.levels, { places, burrow } = this.hills;
    for (let i = unseen ? t.chairs : 1; i > 0; i--) places.spread(t, unseen ? null : this.observer);
    this.ambience.melody = t.melody;
    burrow.television.tune = t.melody >= 3;
  }

  /** The photographs on the wall are the player's own, and change while they are away. */
  private rehang(): void {
    const { x, z } = PLACES.yellow, d = Math.hypot(this.player.feet.x - x, this.player.feet.z - z);
    if (d > 70) this.wallStale = true;
    else if (d > 25 && this.wallStale) {
      this.wallStale = false;
      void this.save.photos().then((all) => this.hills.places.hang(all.map((p) => p.image), this.rng));
    }
  }

  private resetRun(): void {
    this.hud.putDown();
    this.rise(false);
    this.blink = null;
    this.crossings = 0;
    this.wallStale = true;
    this.sky.keep(null);
    this.hills.places.reset();
    this.hills.letter.write('first');
    this.director.stop(this.context);
    this.director.reset();
    this.entities.dismissAll();
    this.hills.burrow.reset();
    this.ambience.setWind(1, 0.2);
    this.visited.clear();
    this.trail.reset();
    this.time = 0;
    this.letterRead = false;
    this.sinceSave = 0;
    this.context.walkingFor = this.context.stillFor = 0;
    this.player.teleport(START.x, this.field.height(START.x, START.z) + 0.05, START.z);
    this.player.yaw = START_YAW;
    this.rig.face(START_YAW, 0);
  }

  /** Back to where the last run was left. */
  async resume(): Promise<void> {
    const c = this.save.resumable;
    if (!c) return this.begin();
    if (this.settings.fullscreen) void enterFullscreen(this.touch !== null);
    this.keys.capture();
    this.menu.hide();
    this.resetRun();
    this.restore(c);
    this.mode = 'play';
    this.hud.setFade(1, 0);
    requestAnimationFrame(() => requestAnimationFrame(() => this.hud.setFade(0, 2)));
    this.enterPlay();
    this.audio.fadeMaster(1, 2);
    await this.trail.resume(c.runId);
  }

  private restore(c: Checkpoint): void {
    this.runId = c.runId;
    this.time = c.time;
    this.letterRead = c.letterRead;
    this.player.teleport(c.x, c.y + 0.05, c.z);
    this.player.yaw = c.yaw;
    this.rig.face(c.yaw, c.pitch);
    const b = this.hills.burrow;
    b.frontDoor.set(c.changes.frontDoor ?? 0);
    b.bedroomDoor.set(c.changes.bedroomDoor ?? 0.3);
    b.smallDoor.set(c.changes.smallDoor ?? 0);
    b.setSecondPlace(c.changes.secondPlace === 1);
    for (const [k, v] of Object.entries(c.changes)) if (v === 1 && k.startsWith('visited:')) this.visited.add(k.slice(8));
    this.crossings = c.changes.crossings ?? 0;
    const { places, letter } = this.hills, words = Object.keys(LETTERS) as LetterId[];
    letter.write(words[c.changes.letter ?? 0] ?? 'first');
    places.pond.setPrints(c.changes.prints === 1);
    places.yellow.setColour(c.changes.yellowDoor ?? 0);
    places.chairs.turn(c.changes.chairsTurned === 1);
    if (c.changes.doorX !== undefined) places.wandering.place(c.changes.doorX, c.changes.doorY!, c.changes.doorZ!, c.changes.doorYaw!);
    this.contamination.resume(this.save.traces);
    this.spread(true);
    this.director.restore(c.director);
  }

  private enterPlay(): void {
    this.input.reset();
    this.keys.clear();
    this.keys.enabled = true;
    this.touch?.setVisible(true);
    this.touch?.resetCrouch();
    this.hud.setVisible(this.mode === 'play');
    this.last = performance.now();
  }

  private beforePause: Mode = 'play';
  private pausedAt = -1e4;

  pause(): void {
    if (!this.playing) return;
    if (this.mode === 'reading') this.putDown();
    this.beforePause = this.mode;
    this.pausedAt = performance.now();
    this.mode = 'paused';
    this.keys.enabled = false;
    this.keys.clear();
    this.keys.release();
    this.touch?.setVisible(false);
    this.hud.setVisible(false);
    this.audio.fadeMaster(0.25, 0.5);
    this.store();
    this.menu.showPause();
  }

  private unpause(): void {
    this.menu.hide();
    this.mode = this.beforePause;
    this.keys.capture();
    if (this.settings.fullscreen) void enterFullscreen(this.touch !== null);
    this.enterPlay();
    this.audio.fadeMaster(1, 0.5);
  }

  private escape(): void {
    // Leaving pointer lock already paused the game; some browsers then deliver the same key press too.
    if (performance.now() - this.pausedAt < 300) return;
    if (this.menu.visible) {
      if (!this.menu.back() && this.mode === 'paused') this.unpause();
    } else if (this.mode === 'reading') this.putDown();
    else this.pause();
  }

  private leave(): void {
    this.store();
    this.director.stop(this.context);
    this.entities.dismissAll();
    this.ambience.setWind(1, 1);
    this.hills.burrow.television.set(false, false);
    this.hills.places.television.set(false, false);
    this.sky.keep(null);
    this.rise(false);
    this.blink = null;
    this.hud.setEyelids(1);
    this.opening = null;
    this.mode = 'title';
    this.audio.fadeMaster(0.6, 1);
    this.menu.showTitle(this.save.resumable !== null);
  }

  private putDown(): void {
    this.hud.putDown();
    this.hud.setVisible(true);
    this.audio.play('paper', { bus: 'player', volume: 0.35, rate: 0.9, echo: 0 });
    this.touch?.setAction(null);
    this.mode = 'play';
  }

  private store(): void {
    // Nothing worth keeping until the player is on their feet.
    if (this.runId === 0 && !this.save.persistent) return;
    if (this.mode === 'title' || this.opening) return;
    const p = this.player.feet, b = this.hills.burrow;
    const changes: Record<string, number> = { frontDoor: b.frontDoor.isOpen ? 1 : 0, bedroomDoor: b.bedroomDoor.isOpen ? 1 : 0, smallDoor: b.smallDoor.isOpen ? 1 : 0, secondPlace: b.hasSecondPlace ? 1 : 0 };
    const { places, letter } = this.hills, d = places.wandering;
    Object.assign(changes, {
      crossings: this.crossings, letter: Object.keys(LETTERS).indexOf(letter.text), prints: places.pond.hasPrints ? 1 : 0,
      yellowDoor: places.yellow.colour, chairsTurned: places.chairs.turned ? 1 : 0,
    });
    // Only worth keeping where it is the one way back.
    if (d.present && Math.hypot(d.position.x, d.position.z) > 400) Object.assign(changes, { doorX: d.group.position.x, doorY: d.group.position.y, doorZ: d.group.position.z, doorYaw: d.group.rotation.y });
    for (const v of this.visited) changes[`visited:${v}`] = 1;
    void this.save.saveCheckpoint({
      runId: this.runId, time: this.time, zone: this.world.current.id, x: p.x, y: p.y, z: p.z, yaw: this.rig.yaw, pitch: this.rig.pitch,
      letterRead: this.letterRead, changes, director: this.director.save(),
    });
    this.trail.store(this.runId, this.world.current.id);
  }

  // -------------------------------------------------------------- the frame

  private loop(now: number): void {
    const raw = Math.max(0, (now - this.last) / 1000);
    this.last = now;
    if (this.manual) return;
    if (this.playing) this.renderer.adapt(raw);
    this.frame(Math.min(raw, 0.1));
  }

  /** One frame of everything. */
  frame(dt: number): void {
    if (this.mode === 'title') this.updateTitle(dt);
    else if (this.mode !== 'paused') this.updatePlay(dt);
    this.draw(this.mode === 'paused' ? 0 : dt);
  }

  private updateTitle(dt: number): void {
    this.titleTime += dt;
    const t = this.titleTime, { camera } = this.renderer;
    // Low in the grass, looking at the house, breathing.
    const x = -10 + Math.sin(t * 0.05) * 1.4, z = 31 + Math.cos(t * 0.04) * 1.2, wide = camera.aspect > 1;
    camera.position.set(x, this.field.height(x, z) + 0.62 + Math.sin(t * 0.7) * 0.012, z);
    camera.lookAt(wide ? -5.2 : 0.5, this.field.height(0, 0) + (wide ? 4.1 : 3.2), 0);
    camera.fov = this.rig.verticalFov(50);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    this.world.update(dt, camera.position);
    this.physics.step(STEP);
    camera.getWorldDirection(this.rig.forward);
  }

  private updatePlay(dt: number): void {
    const { player, rig, input } = this;
    if (this.opening) {
      if (this.save.openingSeen && this.opening.time > 1 && input.takeAny()) this.opening.skip();
      this.opening.update(dt, this.renderer.camera);
      this.hud.setEyelids(this.opening.eyelids);
      this.renderer.camera.getWorldDirection(rig.forward);
      this.world.update(dt, player.feet);
      this.physics.step(STEP);
      if (this.opening.done) {
        this.opening = null;
        this.hud.setEyelids(1);
        this.save.markOpeningSeen();
        input.reset();
        rig.face(START_YAW, -0.03);
        this.mode = 'play';
        this.hud.setVisible(true);
      }
      return;
    }
    if (this.mode === 'reading') {
      const close = input.takeAny() || input.takeInteract();
      input.takeLook();
      input.takeJump();
      if (close) { this.putDown(); input.takeInteract(); }
    } else {
      const [lx, ly] = input.takeLook();
      rig.look(lx, ly, this.settings);
      player.yaw = rig.yaw;
      if (this.station) {
        const leaving = Math.hypot(input.moveX, input.moveY) > 0.3 || input.takeJump();
        this.station.o.eye(this.stationEye);
        this.accumulator = 0;
        this.world.update(dt, player.feet);
        this.physics.step(dt || STEP);
        if (leaving) this.rise();
      } else this.simulate(dt);
      this.updateBlink(dt);
      this.time += dt;
      input.takeAny();
    }
    rig.update(dt, player, this.settings);
    this.interactions.update(this.renderer.camera.position, rig.forward);
    const inUse = this.station?.o.zoom !== undefined || this.interactions.focus === this.station;
    const focus = this.mode !== 'play' ? null : this.station && (inUse || !this.interactions.focus) ? null : (this.interactions.focus?.label() ?? null);
    if (this.mode === 'play') {
      this.hud.setFocus(focus);
      this.touch?.setAction(focus ? t(focus) : this.station ? t('stand') : null);
      if (input.takeInteract()) { if (this.station && !focus) this.rise(); else this.interactions.use(); }
      this.direct(dt);
    }
  }

  private simulate(dt: number): void {
    this.accumulator = Math.min(this.accumulator + dt, 0.1);
    while (this.accumulator >= STEP) {
      this.accumulator -= STEP;
      this.world.update(STEP, this.player.feet);
      this.player.step(STEP, this.input, this.world.surfaceAt(this.player.feet));
      this.physics.step(STEP);
    }
    // Safety net: never leave anyone falling under the map.
    const f = this.player.feet;
    if (f.y < this.field.height(f.x, f.z) - 12) this.player.teleport(f.x, this.field.height(f.x, f.z) + 0.2, f.z);
    const wrapped = this.world.current.wrap(f);
    if (wrapped) {
      this.player.shift(wrapped.dx, wrapped.dz);
      this.rig.shift();
      this.entities.shift(wrapped.dx, wrapped.dz);
      this.events.emit('world:wrapped', wrapped);
    }
    this.player.interpolate(this.accumulator / STEP);
  }

  /** Feed the director, and let whatever it has invited act. */
  private direct(dt: number): void {
    const c = this.context, p = this.player;
    this.sinceThreshold += dt;
    c.time = this.time;
    c.zone = this.world.current.id;
    c.place = this.world.placeAt(p.feet);
    c.indoors = this.world.isIndoors;
    c.sinceThreshold = this.sinceThreshold;
    c.speed = p.speed;
    c.station = this.station?.id ?? null;
    this.second.follow(dt, p.position, this.rig.yaw, p.height, !this.station && Burrow.enclosure(p.feet) < 0.2);
    if (p.speed > 1) { c.walkingFor += dt; c.stillFor = 0; }
    else if (p.speed < 0.25) { c.stillFor += dt; if (c.stillFor > 1.2) c.walkingFor = 0; }
    c.entitiesActive = this.entities.anyActive;
    if (c.place && !this.visited.has(c.place)) {
      this.visited.add(c.place);
      if (c.place in PLACES) this.photoWanted = c.place;
      if (c.place === 'circle') this.contamination.touch('chairs');
      if (c.place === 'flowers') this.contamination.touch('flowers');
    }
    this.contamination.update(dt);
    this.sinceSpread += dt;
    if (this.sinceSpread > 1) { this.sinceSpread = 0; this.spread(false); this.rehang(); }
    this.observer.refresh();
    this.director.update(dt, c);
    this.entities.update(dt, this.observer);
    this.trail.update(dt, p.feet.x, p.feet.y, p.feet.z, this.rig.yaw);
    this.sinceSave += dt;
    if (this.sinceSave > CONFIG.save.autosave) { this.sinceSave = 0; this.store(); }
  }

  private draw(dt: number): void {
    const { camera } = this.renderer, eye = camera.position;
    this.ambience.farSounds = this.mode === 'play' && this.time > 30;
    this.ambience.update(dt, eye, this.world.enclosure);
    const wind = this.ambience.wind;
    this.hills.wind = wind;
    shared.uTime.value = (shared.uTime.value + dt) % 3600;
    shared.uWindTravel.value.x += dt * wind * 2.6;
    shared.uWindTravel.value.y += dt * wind * 1.15;
    shared.uWindStrength.value = wind;
    this.sky.update(dt, wind);
    this.hills.seated = this.station?.id ?? null;
    for (const tv of [this.hills.burrow.television, this.hills.places.television]) tv.renderFeed(dt, this.renderer);
    const ground = this.mode === 'title' || this.opening ? eye : this.player.position;
    shared.uPlayer.value.copy(ground);
    this.sun.follow(ground);
    this.hills.updateView(eye);
    this.audio.setListener(eye, this.rig.forward, this.up.set(0, 1, 0));
    this.audio.setEnclosure(this.world.enclosure, this.hills.opening(eye));
    this.renderer.render();
    if (this.photoWanted) this.photograph(this.photoWanted);
  }

  /** Keep a small picture of this moment. Read back straight after drawing, while it is still there. */
  private photograph(place: string): void {
    this.photoWanted = null;
    if (!this.save.persistent) return;
    const c = document.createElement('canvas');
    c.width = 384;
    c.height = Math.round(384 / this.renderer.camera.aspect);
    c.getContext('2d')?.drawImage(this.renderer.gl.domElement, 0, 0, c.width, c.height);
    c.toBlob((image) => {
      if (image) this.save.savePhoto({ runId: this.runId, time: this.time, zone: this.world.current.id, place, image });
    }, 'image/jpeg', 0.82);
  }
}
