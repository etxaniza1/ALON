import { Vector3 } from 'three';
import { AssetLoader } from '../assets/AssetLoader.ts';
import { Ambience } from '../audio/Ambience.ts';
import { AudioEngine } from '../audio/AudioEngine.ts';
import { connectFootsteps } from '../audio/Footsteps.ts';
import { CONFIG } from '../config/gameConfig.ts';
import { QUALITY } from '../config/quality.ts';
import { isTouchDevice, type QualityLevel, type Settings } from '../config/settings.ts';
import { setLanguage, t } from '../config/strings.ts';
import { Distant } from '../entities/distant/Distant.ts';
import { Figure } from '../entities/distant/Figure.ts';
import { EntityManager } from '../entities/Entity.ts';
import { Director } from '../horror/Director.ts';
import { EVENTS } from '../horror/events/index.ts';
import type { HorrorContext } from '../horror/types.ts';
import { InputState } from '../input/InputState.ts';
import { KeyboardMouse } from '../input/KeyboardMouse.ts';
import { TouchControls } from '../input/TouchControls.ts';
import { InteractionSystem } from '../interactions/InteractionSystem.ts';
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
import { HeightField, START } from '../world/hills/HeightField.ts';
import { HillsZone } from '../world/hills/HillsZone.ts';
import { TV_LAYER } from '../world/hills/Television.ts';
import { World } from '../world/World.ts';
import { EventBus } from './EventBus.ts';
import { createObserver, type GameObserver } from './observer.ts';
import { createRng } from './rng.ts';

export type Mode = 'title' | 'opening' | 'play' | 'reading' | 'paused';

const STEP = 1 / 60;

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
    this.entities.add(this.distant);
    this.director = new Director(EVENTS, {
      started: (id) => this.events.emit('horror:started', { id }),
      ended: (id, witnessed) => this.events.emit('horror:ended', { id, witnessed }),
    });
    this.context = {
      time: 0, zone: 'hills', place: null, indoors: false, sinceThreshold: 0, player: this.player.feet, speed: 0, walkingFor: 0, stillFor: 0,
      observer: this.observer, visited: this.visited, count: (id) => this.director.count(id), memory: p.save.memory, rng: this.rng, entitiesActive: false,
      hills: this.hills, ambience: this.ambience, audio: p.audio, distant: this.distant, televised,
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
    this.events.on('letter:read', () => {
      this.letterRead = true;
      this.mode = 'reading';
      this.input.reset();
      this.hud.showLetter(true);
      this.hud.setVisible(false);
      this.touch?.setAction(t('put'));
    });
    this.events.on('player:land', ({ speed }) => this.rig.land(speed));
    this.events.on('zone:indoors', ({ indoors }) => {
      this.sinceThreshold = 0;
      if (indoors && !this.visited.has('house')) { this.visited.add('house'); this.photoWanted = 'house'; }
    });
    this.events.on('horror:started', ({ id }) => { if (id === 'second_place') this.store(); });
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
    this.runId = await this.save.beginRun();
    this.context.memory = this.save.memory;
  }

  private resetRun(): void {
    this.hud.showLetter(false);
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
    if (this.mode === 'reading') this.closeLetter();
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
    } else if (this.mode === 'reading') this.closeLetter();
    else this.pause();
  }

  private leave(): void {
    this.store();
    this.director.stop(this.context);
    this.entities.dismissAll();
    this.ambience.setWind(1, 1);
    this.hills.burrow.television.set(false, false);
    this.hud.setEyelids(1);
    this.opening = null;
    this.mode = 'title';
    this.audio.fadeMaster(0.6, 1);
    this.menu.showTitle(this.save.resumable !== null);
  }

  private closeLetter(): void {
    this.hud.showLetter(false);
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
      if (close) { this.closeLetter(); input.takeInteract(); }
    } else {
      const [lx, ly] = input.takeLook();
      rig.look(lx, ly, this.settings);
      player.yaw = rig.yaw;
      this.simulate(dt);
      this.time += dt;
      input.takeAny();
    }
    rig.update(dt, player, this.settings);
    this.interactions.update(this.renderer.camera.position, rig.forward);
    const focus = this.mode === 'play' ? (this.interactions.focus?.label() ?? null) : null;
    if (this.mode === 'play') {
      this.hud.setFocus(focus);
      this.touch?.setAction(focus ? t(focus) : null);
      if (input.takeInteract()) this.interactions.use();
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
    if (p.speed > 1) { c.walkingFor += dt; c.stillFor = 0; }
    else if (p.speed < 0.25) { c.stillFor += dt; if (c.stillFor > 1.2) c.walkingFor = 0; }
    c.entitiesActive = this.entities.anyActive;
    if (c.place) this.visited.add(c.place);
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
    this.hills.burrow.television.renderFeed(dt, this.renderer);
    const ground = this.mode === 'title' || this.opening ? eye : this.player.position;
    shared.uPlayer.value.copy(ground);
    this.sun.follow(ground);
    this.hills.updateView(eye);
    this.audio.setListener(eye, this.rig.forward, this.up.set(0, 1, 0));
    this.audio.setEnclosure(this.world.enclosure, this.hills.burrow.opening(eye));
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
