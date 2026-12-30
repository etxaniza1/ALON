import { Color, Vector3, type Group } from 'three';
import { AssetLoader, fetchFile } from '../assets/AssetLoader.ts';
import { Ambience } from '../audio/Ambience.ts';
import { AudioEngine } from '../audio/AudioEngine.ts';
import { connectFootsteps } from '../audio/Footsteps.ts';
import { comfort, setComfort } from '../config/comfort.ts';
import { CONFIG } from '../config/gameConfig.ts';
import { QUALITY } from '../config/quality.ts';
import { isTouchDevice, type QualityLevel, type Settings } from '../config/settings.ts';
import { LETTERS, setLanguage, t, translated, type LetterId } from '../config/strings.ts';
import { LINES, VOICE, type LineId } from '../config/voice.ts';
import { Gift } from '../cinema/Gift.ts';
import { Lesson, type Asked } from '../cinema/Lesson.ts';
import { LESSON } from '../config/lesson.ts';
import { Power } from '../power/Power.ts';
import { Contamination } from '../contamination/Contamination.ts';
import { EntityManager } from '../entities/Entity.ts';
import { Jester } from '../entities/jester/Jester.ts';
import { Second } from '../entities/second/Second.ts';
import { Director } from '../horror/Director.ts';
import { EVENTS } from '../horror/events/index.ts';
import type { HorrorContext } from '../horror/types.ts';
import { InputState } from '../input/InputState.ts';
import { KeyboardMouse } from '../input/KeyboardMouse.ts';
import { TouchControls } from '../input/TouchControls.ts';
import { InteractionSystem } from '../interactions/InteractionSystem.ts';
import { wayOut } from '../interactions/wayOut.ts';
import type { Station } from '../interactions/Station.ts';
import { PhysicsWorld } from '../physics/PhysicsWorld.ts';
import { Body } from '../player/Body.ts';
import { CameraRig } from '../player/CameraRig.ts';
import { Mood } from '../player/mood.ts';
import { Life } from '../player/Life.ts';
import { Opening, START_YAW } from '../player/Opening.ts';
import { PlayerController } from '../player/PlayerController.ts';
import { Messages } from '../messages/Messages.ts';
import { HIDDEN_LAYER } from '../rendering/layers.ts';
import { pip } from '../rendering/pip.ts';
import { Reflection } from '../rendering/Reflection.ts';
import { Renderer } from '../rendering/Renderer.ts';
import { setMeadow } from '../rendering/meadow.ts';
import { SUN_DIRECTION, setNight, shared } from '../rendering/shared.ts';
import { SkyDome } from '../rendering/SkyDome.ts';
import { SunLight } from '../rendering/SunLight.ts';
import { SaveSystem } from '../save/SaveSystem.ts';
import { TrailRecorder } from '../save/TrailRecorder.ts';
import type { Checkpoint } from '../save/types.ts';
import { enterFullscreen, isFullscreen, leaveFullscreen } from '../ui/fullscreen.ts';
import { Toolbox } from '../tools/Toolbox.ts';
import { Hud } from '../ui/Hud.ts';
import { Menu } from '../ui/Menu.ts';
import { Speech } from '../voice/Speech.ts';
import { CorridorZone } from '../world/corridor/CorridorZone.ts';
import { CORRIDOR_Y, END } from '../world/corridor/layout.ts';
import { ForestZone } from '../world/forest/ForestZone.ts';
import { CLIMB, GROUND_Y, MOUTH, inStairs } from '../world/forest/layout.ts';
import { LabZone } from '../world/lab/LabZone.ts';
import { AREAS as LAB_AREAS, DOWN, HOLLOW, LAB_Y, LAST } from '../world/lab/layout.ts';
import { SchoolZone } from '../world/school/SchoolZone.ts';
import { SCHOOL_Y, UP as STOREY_UP, areaAt } from '../world/school/layout.ts';
import { HeightField, START } from '../world/hills/HeightField.ts';
import { House } from '../world/hills/House.ts';
import { HOUSE, MIRROR, ROOMS, WAY_ON } from '../world/hills/houseSite.ts';
import { SIGN } from '../world/hills/hints/layout.ts';
import { HillsZone } from '../world/hills/HillsZone.ts';
import { SITE } from '../world/hills/site.ts';
import { Thrown, type Guard } from '../world/Thrown.ts';
import { WayOn, type KeyState } from '../world/WayOn.ts';
import { World } from '../world/World.ts';
import type { ZoneId } from '../world/Zone.ts';
import { EventBus } from './EventBus.ts';
import { damp } from './math.ts';
import { createObserver, type GameObserver } from './observer.ts';
import { createRng } from './rng.ts';

export type Mode = 'title' | 'opening' | 'play' | 'reading' | 'cinema' | 'paused';

const STEP = 1 / 60;
/** Seconds in another world after which the hills are taken off the graphics card. */
const AWAY = 25;
/** How high the light in the wood comes from, in radians, and where the sun is while it is not in the sky. */
const LOW = 0.36, NOWHERE = new Vector3(0, -1, 0);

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
  private readonly assets: AssetLoader;
  readonly save: SaveSystem;
  readonly audio: AudioEngine;
  readonly ambience: Ambience;
  readonly physics: PhysicsWorld;
  readonly hills: HillsZone;
  readonly lab: LabZone;
  readonly forest: ForestZone;
  readonly corridor: CorridorZone;
  readonly school: SchoolZone;
  readonly way: WayOn;
  readonly messages: Messages;
  readonly tools: Toolbox;
  readonly player: PlayerController;
  readonly rig: CameraRig;
  readonly director: Director;
  readonly second: Second;
  readonly contamination: Contamination;
  readonly context: HorrorContext;
  readonly speech: Speech;
  readonly menu: Menu;
  /** The player's own. It arrives behind the title; until then they only have a shadow. */
  body: Body | null = null;
  /** Settles when the body has arrived, or will not. */
  readonly company: Promise<void>;
  /** Him, once he has arrived. Nobody misses him if he does not. */
  jester: Jester | null = null;
  /** What he does the first time, and whether he has. */
  gift: Gift | null = null;
  /** What he does the second time, under the bank; and whether he has come, or will not. */
  lesson: Lesson | null = null;
  private expected = true;
  readonly power: Power;
  given = false;
  readonly thrown: Thrown;
  private readonly guard: Guard;
  private readonly reflection = new Reflection();
  /** Set by the debug tools: the loop then only advances when they say so. */
  manual = false;
  private readonly sky: SkyDome;
  private readonly sun: SunLight;
  private readonly hud: Hud;
  private readonly keys: KeyboardMouse;
  private readonly touch: TouchControls;
  /** Fingers, not a mouse or keys. */
  private fingers = false;
  private readonly trail: TrailRecorder;
  private readonly observer: GameObserver;
  private readonly visited = new Set<string>();
  private readonly field: HeightField;
  private opening: Opening | null = null;
  private station: Station | null = null;
  private readonly stationEye = new Vector3();
  private awayFor = 0;
  private lastEntity = -1e4;
  private sinceSpread = 0;
  private wallStale = true;
  private quality: QualityLevel;
  private accumulator = 0;
  private last = 0;
  private sinceSave = 0;
  private sinceThreshold = 0;
  private titleTime = 0;
  private photoWanted: string | null = null;
  private gone: number | null = null;
  /** How long they have been looking at themselves. */
  private facing = 0;
  private readonly mood = new Mood();
  private readonly up = new Vector3();
  private readonly bodyAt = new Vector3();
  private readonly bodyLight = new Color();

  static async create(host: HTMLElement, onProgress: (f: number) => void): Promise<Game> {
    const save = new SaveSystem(), assets = new AssetLoader();
    const settings = await save.open();
    setLanguage(settings.language);
    const audio = new AudioEngine(!isTouchDevice());
    const parts = [0, 0];
    const report = (i: number) => (f: number): void => { parts[i] = f; onProgress(parts[0]! * 0.6 + parts[1]! * 0.3); };
    const [physics] = await Promise.all([PhysicsWorld.create(), assets.loadAll(report(0), QUALITY[settings.quality].skin), audio.prepare(report(1)), document.fonts.load('44px Andika', 'Population')]);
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
    this.assets = p.assets;
    this.quality = p.settings.quality;
    this.reflection.sharpen(QUALITY[this.quality].glass);
    const profile = QUALITY[this.quality], touch = isTouchDevice();

    this.renderer = new Renderer(host, true);
    this.renderer.setMaxPixelRatio(profile.maxPixelRatio);
    this.renderer.onLost = () => this.lost();
    this.renderer.onBack = () => this.back();
    const { scene, camera } = this.renderer;
    this.sky = new SkyDome(p.assets.texture('clouds'));
    scene.add(this.sky.mesh);
    setMeadow(p.assets.texture('meadow'), p.assets.texture('lawn'), p.assets.texture('clouds'), touch ? 2 : 8);
    this.sun = new SunLight(scene, profile.shadowSize);

    this.hills = new HillsZone({ scene, camera, renderer: this.renderer, assets: p.assets, audio: p.audio, events: this.events, physics: p.physics, interactions: this.interactions, field: p.field, quality: profile, rng: this.rng });
    this.world.register(this.hills);
    this.world.go('hills');
    this.lab = new LabZone({ scene, assets: p.assets, audio: p.audio, events: this.events, physics: p.physics, interactions: this.interactions, toss: (what, from, to, speed, by) => this.thrown.toss(what, from, to, speed, this.world.current, by) });
    this.world.register(this.lab);
    this.lab.say = (line) => this.speech.say(line);
    this.forest = new ForestZone({ scene, camera, assets: p.assets, audio: p.audio, events: this.events, physics: p.physics, interactions: this.interactions, quality: profile, rng: this.rng, bring: (what, mesh) => this.thrown.bring(what, mesh), toss: (what, from, to, speed, by) => this.thrown.toss(what, from, to, speed, this.world.current, by), voice: () => this.speech });
    this.world.register(this.forest);
    this.forest.taken = () => this.station?.id ?? null;
    this.lab.onward = () => this.forest.prepare().then((there) => (this.lab.further = there));
    // What came before. Put away until it is told: nothing in the game asks for either, so neither is fetched.
    this.corridor = new CorridorZone({ scene, assets: p.assets, audio: p.audio, events: this.events, physics: p.physics, interactions: this.interactions });
    this.world.register(this.corridor);
    this.school = new SchoolZone({ scene, camera, assets: p.assets, audio: p.audio, events: this.events, physics: p.physics, interactions: this.interactions, quality: profile, rng: this.rng, toss: (what, from, to, speed, by) => this.thrown.toss(what, from, to, speed, this.world.current, by), voice: () => this.speech });
    this.forest.onward = () => this.school.prepare(true);
    this.world.register(this.school);
    this.corridor.beyond = () => this.school.ready;
    this.corridor.onWaiting = () => void this.school.prepare();
    this.way = new WayOn({ assets: p.assets, audio: p.audio, events: this.events, physics: p.physics, interactions: this.interactions }, this.corridor.light);
    // The checks can fetch what came before, and then that is what is behind it.
    this.way.beyond = () => (this.corridor.ready ? { id: 'corridor', y: CORRIDOR_Y } : this.lab.ready ? { id: 'lab', y: LAB_Y } : null);
    this.way.onWaiting = () => void this.lab.prepare();
    this.way.missing = () => !this.given && this.gift !== null;
    scene.add(this.way.group, this.way.thing.mesh);

    this.player = new PlayerController(p.physics, this.events);
    this.rig = new CameraRig(camera);
    this.observer = createObserver(camera, this.player, this.world);
    this.ambience = new Ambience(p.audio, this.rng);
    connectFootsteps(this.events, p.audio);
    this.trail = new TrailRecorder(p.save);

    this.second = new Second(p.assets, (x, z) => p.field.height(x, z));
    scene.add(this.second.own, this.second.shadow);
    this.messages = new Messages({
      physics: p.physics,
      root: (zone) => (zone === 'hills' ? this.hills.group : this[zone].ready ? this[zone].root : null),
      floor: (of) => ({ sign: p.field.height(SIGN.x, SIGN.z), house: this.hills.floor, upper: SITE.base + HOUSE.upper, cellar: SITE.base + HOUSE.cellar, lab: LAB_Y + DOWN, hollow: LAB_Y + HOLLOW, corridor: CORRIDOR_Y, school: CORRIDOR_Y, storey: CORRIDOR_Y + STOREY_UP })[of],
    });
    this.messages.onRead = (id, words) => {
      if (words && translated() && this.settings.subtitles) this.speech.translate(words);
      const f = this.player.feet;
      this.save.recordEvent({ runId: this.runId, type: `message:${id}`, time: this.time, zone: this.world.current.id, x: f.x, y: f.y, z: f.z, witnessed: true });
    };
    for (const zone of [this.lab, this.forest, this.corridor, this.school]) zone.onBuilt = async () => {
      if (zone === this.forest) this.people();
      if (zone === this.school) this.others();
      // Nothing is compiled in the middle of a step through a door.
      const { gl } = this.renderer, parts = zone === this.school ? this.school.parts : [zone.root];
      if (gl.extensions.has('KHR_parallel_shader_compile')) for (const part of parts) await gl.compileAsync(part, camera, scene).catch(() => undefined);
      await this.renderer.stock(parts);
      await this.renderer.warmAll(parts);
    };
    for (const e of [this.messages, this.second]) this.entities.add(e);
    this.contamination = new Contamination(this.rng, (t) => p.save.saveTraces(t));
    this.director = new Director(EVENTS, {
      started: (id) => this.events.emit('horror:started', { id }),
      ended: (id, witnessed) => this.events.emit('horror:ended', { id, witnessed }),
    });
    this.context = {
      time: 0, zone: 'hills', place: null, indoors: false, sinceThreshold: 0, player: this.player.feet, speed: 0, walkingFor: 0, stillFor: 0,
      station: null, observer: this.observer, visited: this.visited, count: (id) => this.director.count(id), memory: p.save.memory, rng: this.rng, entitiesActive: false, sinceEntity: 1e4,
      hills: this.hills, forest: this.forest, corridor: this.corridor, school: this.school, touch: (id) => this.contamination.touch(id), ambience: this.ambience, audio: p.audio,
      second: this.second, sky: this.sky, traces: this.contamination.levels,
    };

    this.hud = new Hud(host, touch);
    this.speech = new Speech(p.audio, (id, him) => this.hud.setCaption(this.settings.subtitles ? id : null, him));
    this.thrown = new Thrown({ scene, assets: p.assets, physics: p.physics, audio: p.audio });
    this.tools = new Toolbox({ scene, assets: p.assets, physics: p.physics, interactions: this.interactions, ground: (x, z) => p.field.height(x, z) }, {
      renderer: this.renderer, audio: p.audio, rig: this.rig, hud: this.hud, rng: this.rng, physics: p.physics, entities: this.entities, observer: this.observer, contamination: this.contamination,
      world: this.world, hills: this.hills, reflection: this.reflection, keep: (c) => this.keepPhoto(c, 'print'), interrupt: () => this.interrupt(),
      arranging: () => this.director.current,
    });
    const power = (this.power = new Power({
      renderer: this.renderer, audio: p.audio, tools: this.tools, about: () => this.world.current.reachable?.() ?? [],
      clear: (from, to) => this.world.current.clear(from, to), shake: (how) => this.rig.land(how),
    }));
    this.guard = { get up() { return power.guards; }, eye: camera.position, forward: this.rig.forward, meet: () => power.meet() };
    this.corridor.onCarry = (thing) => this.tools.carry(thing);
    this.tools.onDrop = () => this.corridor.room?.setDown();
    this.touch = new TouchControls(host, this.input, () => this.pause());
    this.keys = new KeyboardMouse(this.input, this.renderer.gl.domElement, () => this.pause(), () => this.escape(), () => this.setFullscreen(!isFullscreen()));
    this.menu = new Menu(host, this.settings, {
      begin: () => void this.begin(),
      resume: () => (this.mode === 'paused' ? this.unpause() : void this.resume()),
      leave: () => this.leave(),
      erase: () => this.save.erase(),
      changed: () => this.applySettings(),
      fullscreen: (on) => this.setFullscreen(on),
    }, touch);
    this.fingers = !touch;
    this.setFingers(touch);
    window.addEventListener('pointerdown', (e) => this.setFingers(e.pointerType !== 'mouse'), true);
    // Phones have keys too: volume, back.
    window.addEventListener('keydown', (e) => { if (/^(Key|Arrow|Space|Shift|Control|Enter|Tab)/.test(e.code)) this.setFingers(false); }, true);
    const show = (): void => { if (this.mode !== 'cinema') this.hud.showBag(this.tools.owned, this.tools.held, this.way.key === 1, this.given); };
    this.way.onKey = () => { if (this.mode === 'play') show(); };
    this.tools.onChange = () => {
      show();
      this.touch.setTool(this.tools.held, this.tools.owned.length > 0);
      if (this.tools.held) this.power.fold();
    };
    this.interactions.reaches = (eye, at) => this.world.current.id === 'lab' ? this.lab.reaches(eye, at) : this.world.current.id !== 'hills' || Math.hypot(eye.x, eye.z) > 24 || this.hills.clear(eye, at);
    this.hills.house.group.add(this.reflection.glass);
    // The same thing that is on the blue door, drawn by the same hand.
    const mark = pip(0.075, '#1a2740', 0.62);
    mark.position.set(MIRROR.x + 0.42, MIRROR.y + 0.12, ROOMS.bathroom[2] + 0.004);
    this.hills.house.group.add(mark);
    this.company = Promise.all([this.embody(p.assets).then(() => this.invite(p.assets)), this.learnLines(), this.lab.prepare()]).then(() => this.reflection.warm(this.renderer, () => this.world.current));
    this.connect();
    this.applyComfort();
    this.audio.fadeMaster(0, 0.01);
    this.menu.showTitle(this.save.resumable !== null);
    this.last = performance.now();
    this.renderer.gl.setAnimationLoop((now) => this.loop(now));
  }

  /** Who is in the wood can hurt, and can go. */
  private people(): void {
    const { stalker } = this.forest;
    if (!stalker) return;
    stalker.onHurt = (how, from) => this.hurt(how, from);
    stalker.guarded = () => this.power.guards;
    // Then there is a sun again, where there ought to be one.
    stalker.onGone = () => { this.sky.hang(null); this.store(); };
    this.renderer.warm(stalker.group);
    const { hidden } = this.forest;
    if (!hidden) return;
    hidden.onSay = (what) => this.speech.say(what, 0.9);
    hidden.onRead = (words) => { if (translated() && this.settings.subtitles) this.speech.translate(words); };
    hidden.onKeep = () => this.store();
    // There is no ground to hit: they shut their eyes on the way.
    hidden.onFall = () => { this.life.fill(); this.hurt(1, this.player.feet); };
  }

  private others(): void {
    const { trio } = this.school;
    if (!trio) return;
    trio.onHurt = (how, from) => this.hurt(how, from);
    trio.onSat = trio.onGone = () => this.store();
    const { trail } = this.school;
    if (!trail) return;
    // Dragged out of it.
    this.school.onDragged = () => this.rise();
    trail.onRead = (words, index) => {
      if (translated() && this.settings.subtitles) this.speech.translate(words);
      if (index === 0) this.speech.say('trailWho', translated() ? 4.4 : 1.6);
      const f = this.player.feet;
      this.save.recordEvent({ runId: this.runId, type: `trail:${index}`, time: this.time, zone: 'school', x: f.x, y: f.y, z: f.z, witnessed: true });
    };
    trail.onWarm = () => this.speech.say('trailWarm', 0.8);
    const { thread } = this.school;
    if (!thread) return;
    thread.onRead = (words, index) => {
      if (translated() && this.settings.subtitles) this.speech.translate(words);
      const f = this.player.feet;
      this.save.recordEvent({ runId: this.runId, type: `thread:${index}`, time: this.time, zone: 'school', x: f.x, y: f.y, z: f.z, witnessed: true });
    };
    thread.onFound = () => this.speech.say('threadLeft', 0.6);
    thread.onTake = (piece) => { this.speech.say((['threadEye', 'threadEar', 'threadMouth'] as const)[piece]!, 0.7); this.store(); };
    thread.onEnd = () => this.speech.say('threadChair', 0.8);
  }

  /** What they can still take, and how much the last blow is still felt. */
  readonly life = new Life();
  private wince = 0;
  /** `how` much of their life, from 0 to 1, and where from. */
  private hurt(how: number, from: Vector3): void {
    if (this.mode !== 'play' || !this.life.take(how)) return;
    const { velocity, feet } = this.player, dx = feet.x - from.x, dz = feet.z - from.z, l = Math.hypot(dx, dz) || 1;
    this.wince = 1;
    this.rig.land(8);
    velocity.x += (dx / l) * 9 * how; velocity.z += (dz / l) * 9 * how;
    this.audio.play('knock', { bus: 'player', group: 'effects', volume: 0.8, rate: 0.5 });
    if (this.life.down !== null) { this.power.fold(); this.audio.play('land', { bus: 'player', volume: 0.9 }); }
  }
  /** With no life left they shut their eyes, and open them where they came into this world, with all of it back. */
  private recover(dt: number): void {
    const { life } = this, back = life.update(dt), fell = life.down !== null;
    if (back) this.again();
    if (fell) {
      this.input.reset();
      this.hud.setEyelids(life.lids);
    } else if (this.wince > 0) {
      this.wince = life.left === 1 ? 0 : Math.max(0, this.wince - dt / 0.45);
      this.hud.setEyelids(1 - 0.6 * this.wince);
      if (life.left === 1) this.store();
    }
    const { id } = this.world.current;
    this.hud.setLife(life.left < 1 || id === 'forest' || (id === 'school' && this.school.dry) ? life.left : null);
  }
  /** Where they came in, and whoever put them down does not see it. */
  private again(): void {
    this.thrown.clear();
    this.power.drop();
    this.rise(false);
    const school = this.world.current.id === 'school', yaw = school ? Math.PI / 2 : Math.PI;
    if (school) { this.school.trio?.hide(); this.player.teleport(-49.2, SCHOOL_Y + 0.05, 41.4); }
    else { this.forest.stalker?.hide(); this.forest.stalker?.beaten(); this.player.teleport(MOUTH.x, GROUND_Y + 0.05, MOUTH.z + 1.6); }
    this.player.yaw = yaw;
    this.rig.face(yaw, 0.05);
    this.world.update(0, this.player.feet);
  }
  private unhurt(): void { this.life.fill(); this.wince = 0; this.hud.setEyelids(1); this.hud.setLife(null); }

  /** Without it the game goes on all the same: nothing but looking down would tell. */
  private async embody(assets: AssetLoader): Promise<void> {
    try { await assets.fetch('zen'); } catch { return; }
    const body = new Body(assets.figure('zen'));
    this.renderer.scene.add(body.group);
    this.interactions.used = () => body.reach();
    this.events.on('player:land', ({ speed }) => body.land(speed));
    this.renderer.warm(body.group);
    this.tools.handOver(body);
    this.power.handOver(body.ink);
    this.body = body;
    await this.dress();
  }

  /** In what the settings say. The game goes on in what they have on until the rest has arrived. */
  private async dress(): Promise<void> {
    const { body, assets, settings: { clothes } } = this;
    if (!body || body.worn === clothes) return;
    if (!body.has(clothes)) {
      try { await assets.fetch('zenTrial'); } catch { return; }
      if (!body.has(clothes)) body.add(clothes, assets.figure('zenTrial'));
      // They may have thought better of it.
      if (this.settings.clothes !== clothes) return;
    }
    body.wear(clothes);
    this.renderer.warm(body.group);
    this.tools.handOver(body);
  }

  private async invite(assets: AssetLoader): Promise<void> {
    try { await assets.fetch('jester'); } catch { this.expected = false; return; }
    this.jester = new Jester(assets.figure('jester'));
    this.renderer.scene.add(this.jester.group);
    this.jester.warm(this.renderer);
    // Without a body of their own to give it to, there is nothing to give.
    if (!this.body) { this.jester.met = true; this.expected = false; return; }
    const services = {
      scene: this.renderer.scene, renderer: this.renderer, audio: this.audio, ambience: this.ambience, speech: this.speech, rig: this.rig, player: this.player, tools: this.tools, power: this.power,
      zone: () => this.world.current, lids: (open: number) => this.hud.setEyelids(open),
    };
    this.gift = new Gift({ ...services, done: () => this.receive() }, this.jester, this.body);
    this.lesson = new Lesson({ ...services, done: () => this.learnt() }, this.jester, this.body);
    this.jester.onMet = () => this.meet();
    // They may have gone on from where they were before he got here.
    this.give(this.given);
  }

  /** He has been seen, and nothing else happens until it is over. */
  private meet(): void {
    if (this.mode !== 'play' || this.station || !this.gift) return;
    this.watch();
    this.gift.begin();
  }
  private watch(): void {
    this.director.stop(this.context);
    this.speech.hush();
    this.mode = 'cinema';
    this.input.reset();
    this.hud.setVisible(false);
    this.touch.setVisible(false);
  }

  /** On the way out from under the cellar, before there is anybody to be afraid of: there he is again. */
  private turn(dt: number): void {
    const { id } = this.world.current, { feet } = this.player;
    if (this.power.cuts || !this.given || this.mode !== 'play' || this.station || this.life.down !== null) return;
    if (id === 'lab') { if (feet.x < LAST.x0 || feet.x > LAST.x1 || feet.z < LAST.z0 || feet.z > LAST.z1 || Math.abs(feet.y - LAB_Y - DOWN) > 1) return; this.late = 0; }
    // Gone past before he was there: a game from when he came further on, or one in which he took his time to load.
    else if (this.late < 0 || (id !== 'forest' && !(id === 'school' && this.school.dry)) || (this.late += dt) < LESSON.late) return;
    // With nobody to tell them, they know.
    if (!this.lesson) { if (!this.expected) this.learn(true); return; }
    this.thrown.clear();
    this.watch();
    this.lesson.begin();
  }
  /** For how long they have been past it without him, or -1. */
  private late = -1;
  private learnt(): void {
    this.learn(true);
    this.mode = 'play';
    this.ask(null);
    this.enterPlay();
    const f = this.player.feet;
    this.save.recordEvent({ runId: this.runId, type: 'lesson', time: this.time, zone: this.world.current.id, x: f.x, y: f.y, z: f.z, witnessed: true });
    this.store();
  }
  private learn(to: boolean): void { this.power.cuts = this.menu.cuts = to; }
  /** Which button of the mouse, or that one button of theirs. */
  private ask(what: Asked): void { this.hud.setAsked(this.fingers ? null : what); this.touch.setAlone(what !== null && this.fingers); }

  private receive(): void {
    this.give(true);
    this.mode = 'play';
    this.enterPlay();
    const f = this.player.feet;
    this.save.recordEvent({ runId: this.runId, type: 'gift', time: this.time, zone: this.world.current.id, x: f.x, y: f.y, z: f.z, witnessed: true });
    this.store();
  }

  /** The mark, and what they can do with it: both or neither. */
  private give(to: boolean): void {
    this.given = to;
    this.power.owned = to;
    if (!to) this.power.drop();
    this.touch.setPower(to);
    this.menu.power = to;
    if (this.body) this.body.ink.mark.value = this.body.ink.tattoo.value = to ? 1 : 0;
    if (this.jester) this.jester.met = to || !this.gift;
  }

  /** Without their voice there are still the captions. */
  private async learnLines(): Promise<void> {
    await Promise.all((Object.keys(LINES) as LineId[]).map(async (id) => {
      try { await this.audio.bring(id, await fetchFile(LINES[id].file)); } catch { /* It is only read, then. */ }
    }));
  }

  /** The body follows once the eyes are where they are going to be this frame. */
  private updateBody(dt: number): void {
    const { body, player, rig, station } = this;
    if (!body) return;
    const seat = station && station.o.zoom === undefined ? (station.o.seat?.() ?? station.position) : null, eye = this.renderer.camera.position;
    const waking = this.opening?.time ?? this.gift?.waking ?? null, floor = waking === null ? rig.floor(player) : player.position.y - (this.opening ? 0.05 : 0);
    this.world.current.lightAt(this.bodyAt.set(eye.x, floor + 0.9, eye.z), this.bodyLight);
    body.light.around.value.lerp(this.bodyLight, 1 - Math.exp(-6 * dt));
    body.light.indoors.value = damp(body.light.indoors.value, this.outdoors ? this.world.enclosure : 1, 8, dt);
    // A scene that has their face in it says what is on it.
    const { life, power, speech } = this, looking = this.facing > 0 || this.tools.held === 'mirror', mood = this.mood.update(dt, { hit: life.ago, left: life.left, raised: power.busy, cutting: power.cutting, running: player.speed > CONFIG.player.run * 0.85, speaking: speech.own.some((v) => v > 0.05), looking });
    if (!this.gift?.on) body.mood = mood;
    body.lit(dt, looking, rig.yaw);
    body.update(dt, {
      player, floor, yaw: rig.yaw, pitch: rig.pitch, seat, waking, reading: this.mode === 'reading', aside: this.gift?.aside ?? 0, lips: this.speech.own,
      holding: this.tools.inHand(),
      shown: this.mode !== 'title' && !station?.o.within && (!station || seat !== null) && (rig.zoom === null || this.mode === 'cinema'),
    });
  }

  private connect(): void {
    this.events.on('letter:read', ({ lines, id }) => {
      if (id !== 'note') { this.letterRead = true; this.visited.add('letter'); }
      if (id === 'first') this.speech.say('one', VOICE.after.one);
      this.hud.showLetter(lines);
      this.hold();
    });
    this.events.on('picture:looked', ({ index }) => {
      const picture = this.world.current.picture(index);
      if (!picture) return;
      this.hud.showPicture(picture, this.world.current.id === 'school');
      this.hold();
    });
    this.events.on('station:taken', ({ id }) => {
      const s = this.world.current.station(id);
      if (s) this.settle(s);
    });
    this.events.on('player:land', ({ speed }) => this.rig.land(speed));
    this.events.on('zone:indoors', ({ indoors }) => {
      this.sinceThreshold = 0;
      if (indoors && House.room(this.player.feet) && !this.visited.has('house')) { this.visited.add('house'); this.photoWanted = 'house'; this.speech.say('hello', VOICE.after.hello); }
    });
    this.events.on('door:moved', ({ id, open, byPlayer }) => { if (id === 'gate' && open && byPlayer) this.visited.add('gate'); });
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
        this.hills.house.startSounds();
        this.hills.hints.startSounds();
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

  /** Too much for the card. It is kept where they are, asked for less, and if the card does not come back they are told what to do. */
  private lost(): void {
    this.pause();
    this.renderer.setMaxPixelRatio(1);
    this.sun.setShadowSize(0);
    this.gone ??= window.setTimeout(() => this.hud.setNotice(t('lost')), CONFIG.save.lost * 1000);
  }
  private back(): void {
    if (this.gone !== null) clearTimeout(this.gone);
    this.gone = null;
    this.hud.setNotice(null);
  }

  private applySettings(): void {
    this.save.saveSettings(this.settings);
    this.applyComfort();
    void this.dress();
    if (this.settings.quality !== this.quality) {
      this.quality = this.settings.quality;
      const q = QUALITY[this.quality];
      this.renderer.setMaxPixelRatio(q.maxPixelRatio);
      this.sun.setShadowSize(q.shadowSize);
      this.reflection.sharpen(q.glass);
      this.hills.setQuality(q);
      this.forest.setQuality(q);
      this.school.setQuality(q);
      // Other grass, which the glass above the basin has not seen yet.
      if (this.body) void this.reflection.warm(this.renderer, () => this.world.current);
    }
  }

  private applyComfort(): void {
    const s = this.settings;
    setComfort(s);
    this.audio.setVolume(s.volume);
    this.audio.setLevels({ ambience: s.ambienceVolume, effects: s.effectsVolume, steps: s.stepsVolume, voice: s.voiceVolume });
    if (!s.subtitles) this.hud.setCaption(null);
  }

  /** Whatever was used last is what the game is played with. */
  private setFingers(on: boolean): void {
    if (on === this.fingers) return;
    this.fingers = on;
    this.keys.mouse = !on;
    this.menu.touch = on;
    this.hud.setTouch(on);
    this.touch.setEnabled(on);
  }

  /** Asked for by the player, so it is also remembered. */
  private setFullscreen(on: boolean): void {
    this.settings.fullscreen = on;
    this.save.saveSettings(this.settings);
    void (on ? enterFullscreen(this.fingers) : leaveFullscreen());
  }

  /** Is there a sky over this world? */
  private get outdoors(): boolean { const { id } = this.world.current; return id === 'hills' || id === 'forest' || (id === 'school' && this.school.dry); }

  private get playing(): boolean { return this.mode === 'play' || this.mode === 'opening' || this.mode === 'reading' || this.mode === 'cinema'; }

  // -------------------------------------------------------------- moving between modes

  /** A new run, from the black screen. */
  async begin(): Promise<void> {
    if (this.settings.fullscreen) void enterFullscreen(this.fingers);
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
    this.touch.setAction(t('put'));
  }

  private settle(s: Station): void {
    this.tools.rest();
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
    const { exit, target } = this.station.o;
    this.station = null;
    if (moved) {
      // Not every seat leaves room where one's feet would go.
      const eye = new Vector3(target.x, exit.y + 1.25, target.z), there = new Vector3();
      const to = wayOut(exit, (x, z) => this.player.fits(x, exit.y, z), (x, z) => this.physics.clear(eye, there.set(x, eye.y, z), 0));
      if (to) this.player.teleport(to.x, exit.y + 0.03, to.z);
    }
    if (moved) this.rig.glide();
    this.rig.held = null;
    this.rig.zoom = null;
    this.hud.setGlass(false);
  }

  /** To another world, whichever way. The player's place in it is the caller's business. */
  private travel(to: ZoneId): void {
    if (this.world.current.id === to) return;
    this.director.stop(this.context);
    this.entities.dismissAll();
    this.thrown.clear();
    this.rise(false);
    this.world.go(to);
    if (to === 'lab') void this.forest.prepare();
    this.ambience.under = !this.outdoors;
    this.unhurt();
    this.beside();
    this.sky.hang(to === 'forest' && !this.forest.stalker?.over ? NOWHERE : null);
    this.way.group.visible = to === 'hills';
    this.awayFor = 0;
    this.sinceThreshold = 0;
    this.photoWanted = null;
  }

  /** Rubbed out: whatever was being arranged is not going to happen after all. */
  private interrupt(): boolean {
    if (!this.director.witnessed) return false;
    this.director.stop(this.context);
    return true;
  }

  /** Two worlds meet at the last doors with nothing in between: each is drawn from the other while it can be seen. */
  private beside(): void {
    const { corridor, school, world: { current: { id } }, renderer: { scene }, player: { feet } } = this;
    const put = (root: Group, on: boolean): void => { if (on && !root.parent) scene.add(root); else if (!on && root.parent) root.removeFromParent(); }, show = (zone: CorridorZone | SchoolZone, on: boolean): void => put(zone.root, on);
    const open = corridor.last !== null && (corridor.last.left.amount > 0 || corridor.last.right.amount > 0), room = id === 'school' ? areaAt(feet.x, feet.z, 0.3, feet.y - SCHOOL_Y) : null;
    show(school, id === 'school' || (id === 'corridor' && school.ready && open && feet.z > 5));
    show(corridor, id === 'corridor' || (id === 'school' && corridor.ready && !school.dry && room !== 'class' && room !== 'hall'));
    // The same on the stairs: from the landing one sees both ways.
    const { lab, forest } = this, out = forest.ready && id === 'lab' && feet.x < LAB_AREAS.hall.x0 + 4 && this.leaving, up = out && feet.x < CLIMB.first.x - 2;
    if (forest.ready) { put(forest.climb, id === 'forest' || out); put(forest.root, id === 'forest' || up); }
    if (lab.ready) put(lab.root, id === 'lab' || (id === 'forest' && feet.y < GROUND_Y - 1.2 && inStairs(feet.x, feet.z, 0.4)));
    this.sky.mesh.visible = id === 'hills' || id === 'forest' || up || school.root.parent !== null;
    const plain = id === 'school' && school.dry;
    this.sun.setActive(id === 'hills' || id === 'forest' || up || plain);
    if (up && !forest.stalker?.over) this.sky.hang(NOWHERE);
    this.carry(id === 'forest' || up || plain);
  }

  private readonly carried = new Vector3();
  /** In the wood the light comes from somebody. Anywhere else, from where it always does. */
  private carry(on: boolean): void {
    const { stalker } = this.forest;
    if (!on || !stalker) { if (shared.uSunDirection.value !== SUN_DIRECTION) { shared.uSunDirection.value = SUN_DIRECTION; this.sun.carried(null); this.sky.white = false; } return; }
    const { yaw, strength } = stalker.light, { carried } = this;
    if (stalker.over) carried.copy(SUN_DIRECTION); else carried.set(Math.sin(yaw) * Math.cos(LOW), Math.sin(LOW), Math.cos(yaw) * Math.cos(LOW));
    if (shared.uSunDirection.value !== carried) this.sky.white = true;
    shared.uSunDirection.value = carried;
    this.sky.stain(stalker.air);
    this.sun.carried(carried, strength, (0.3 + 0.7 * stalker.air.g) * (1 - 0.92 * stalker.night));
  }

  /** As far as the way up to the wood goes, and not in what there is of the laboratory further down and to the side of it. */
  private get leaving(): boolean { const { y, z } = this.player.feet; return z < LAB_AREAS.hall.z1 + 0.4 && y > LAB_Y + LAB_AREAS.hall.y - 1; }

  /** Past the landing, up or down. It is all one place here too. */
  private crossStairs(): void {
    const { id } = this.world.current, { x, y, z } = this.player.feet, { x0, x1 } = CLIMB.landing, middle = (x0 + x1) / 2;
    if (id === 'lab' && x < middle && this.leaving && this.forest.ready) this.travel('forest');
    else if (id === 'forest' && y < GROUND_Y - 1.5 && x > middle + 0.5 && inStairs(x, z, 0.4)) this.travel('lab');
    else return;
    this.world.update(0, this.player.feet);
    this.store();
  }

  /** Past the middle of the way under the bank: the rest of it is in the other world. */
  private crossBank(): void {
    const { feet } = this.player, { id } = this.world.current, { forest, school } = this;
    if (id !== 'forest' && id !== 'school') return;
    if (!forest.ready || !school.ready || !school.dry) return;
    const from = id === 'forest' ? forest.crossing(feet) : school.crossing(feet);
    if (!from) return;
    const there = id === 'forest' ? school.wayAt(this.carried) : forest.wayAt(this.carried.set(MOUTH.x, 0, MOUTH.z), this.carried), dx = there.x + from.x - feet.x, dy = there.y + from.y - feet.y, dz = there.z + from.z - feet.z;
    if (id === 'school') forest.arrive();
    this.travel(id === 'forest' ? 'school' : 'forest');
    this.player.shift(dx, dz, dy);
    this.rig.shift();
    this.world.update(0, feet);
    this.store();
  }

  /** Through the last doors, one way or the other. It is all one place, and nothing moves. */
  private crossLast(): void {
    const { id } = this.world.current, { z } = this.player.feet;
    if (id === 'corridor' && z > END.z + 0.3 && this.school.ready) this.travel('school');
    else if (id === 'school' && !this.school.dry && z < END.z - 0.3) this.travel('corridor');
    else return;
    this.world.update(0, this.player.feet);
    this.store();
  }

  /** Walked past the middle of the bend: the rest of it is in the other world. */
  private crossBend(): void {
    const s = this.way.crossing(this.world.current.id, this.player.feet);
    if (!s) return;
    this.travel(s.to);
    this.player.shift(s.dx, s.dz, s.dy);
    this.rig.shift();
    // The ground there has to be under them before the next step.
    this.world.update(0, this.player.feet);
    this.store();
  }

  /** From in there, the hills are not needed on the graphics card. */
  private restHills(dt: number): void {
    if (this.world.current.id !== 'hills' && this.awayFor < AWAY && (this.awayFor += dt) >= AWAY) this.hills.rest();
  }

  /** Let what has come from elsewhere show. `unseen` when nobody has opened their eyes yet. */
  private spread(unseen: boolean): void {
    const t = this.contamination.levels, { television } = this.hills.house;
    this.ambience.melody = t.melody;
    television.tune = t.melody >= 3;
    this.corridor.spread(t, unseen || this.world.current.id === 'hills' ? null : this.observer);
    this.school.spread(t, unseen || this.world.current.id === 'hills' ? null : this.observer);
  }

  /** The photographs on the wall are the player's own, and change while they are away. */
  private rehang(): void {
    if (this.world.current.id !== 'hills') return;
    const d = Math.hypot(this.player.feet.x, this.player.feet.z);
    if (d > 45) this.wallStale = true;
    else if (d > 15 && this.wallStale) {
      this.wallStale = false;
      void this.save.photos().then((all) => this.hills.house.hang(all.map((p) => p.image), this.rng));
    }
  }

  private resetRun(): void {
    this.hud.putDown();
    this.rise(false);
    this.travel('hills');
    this.lab.reset();
    this.forest.reset();
    this.corridor.reset();
    this.school.reset();
    this.way.reset(this.save.memory.runs > 0 ? this.rng : null);
    this.tools.reset(this.save.memory.runs > 0);
    this.speech.reset();
    this.facing = 0;
    this.gift?.stop();
    this.lesson?.stop();
    this.ask(null);
    this.power.drop();
    this.jester?.reset();
    this.give(false);
    this.learn(false);
    this.thrown.clear();
    this.messages.reset(this.save.memory.witnessed);
    this.lastEntity = -1e4;
    this.wallStale = true;
    this.sky.keep(null);
    this.sky.hang(null);
    this.hills.letter.write('first');
    this.director.stop(this.context);
    this.director.reset();
    this.entities.dismissAll();
    this.hills.house.reset();
    this.hills.begin();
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
    if (this.settings.fullscreen) void enterFullscreen(this.fingers);
    this.keys.capture();
    this.menu.hide();
    this.resetRun();
    this.hud.setFade(1, 0);
    // Only what has been built can be gone back to, and a school from before had no plain round it.
    const { corridor, school } = this, past = c.zone === 'school' && c.changes['school:entered'] !== undefined && !corridor.ready, further = c.zone === 'school' && corridor.ready && school.ready;
    // From the school one can walk all the way back.
    const lab = (c.zone === 'lab' || c.zone === 'forest' || past) && (await this.lab.prepare()), wood = lab && (c.zone === 'forest' || past || c.changes['lab:over'] === 1) && (await this.lab.onward()), dry = wood && past && (await school.prepare(true));
    this.restore(c, c.zone === 'forest' && wood ? 'forest' : c.zone === 'lab' && lab ? 'lab' : further || dry ? 'school' : c.zone === 'corridor' && corridor.ready ? 'corridor' : 'hills');
    this.mode = 'play';
    requestAnimationFrame(() => requestAnimationFrame(() => this.hud.setFade(0, 2)));
    this.enterPlay();
    this.audio.fadeMaster(1, 2);
    await this.trail.resume(c.runId);
  }

  private restore(c: Checkpoint, below: ZoneId): void {
    this.runId = c.runId;
    this.time = c.time;
    this.letterRead = c.letterRead;
    this.travel(below);
    // Whatever was behind the blue door then is not what is there now: they are left in front of it.
    const lost = c.zone !== below;
    if (lost) this.player.teleport(WAY_ON.x + 1.2, SITE.base + HOUSE.cellar + 0.05, WAY_ON.z);
    // Kept from when the hills held other things: what stood under those feet may be gone.
    else if (c.zone === 'hills' && !c.changes.house) this.player.teleport(START.x, this.field.height(START.x, START.z) + 0.05, START.z);
    // From when it had one floor: other things stand in its back rooms now.
    else if (c.zone === 'hills' && c.changes.house === 1 && c.y > SITE.base - 0.3 && this.hills.placeAt(new Vector3(c.x, c.y, c.z)) !== 'garden' && c.z < -0.4 && Math.abs(c.x) < HOUSE.x) this.player.teleport(0.05, SITE.base + HOUSE.floor + 0.05, -2.4);
    // There were cells along the corridor under the cellar, and where they were there is only wall.
    else if (c.zone === 'lab' && !this.lab.stands(c.x, c.y, c.z)) this.player.teleport(-19.6, LAB_Y + DOWN + 0.05, 5.4);
    else this.player.teleport(c.x, c.y + 0.05, c.z);
    this.player.yaw = c.yaw;
    this.rig.face(c.yaw, c.pitch);
    this.way.hide(c.changes.keySpot ?? 0);
    this.way.set((c.changes.key ?? 0) as KeyState);
    this.way.gate.set(c.changes.gate ?? 0);
    this.lab.restore(c.changes);
    this.forest.restore(c.changes);
    this.sky.hang(below === 'forest' && !this.forest.stalker?.over ? NOWHERE : null);
    this.corridor.restore(c.changes);
    this.school.restore(c.changes);
    this.tools.restore(c.changes);
    this.give(c.changes.gift === 1);
    this.learn(c.changes.cut === 1);
    this.late = below === 'forest' || below === 'school' ? 0 : -1;
    const b = this.hills.house;
    b.frontDoor.set(c.changes.frontDoor ?? 0);
    b.bedroomDoor.set(c.changes.bedroomDoor ?? 0.3);
    b.smallDoor.set(c.changes.smallDoor ?? 0);
    b.setSecondPlace(c.changes.secondPlace === 1);
    for (const [k, v] of Object.entries(c.changes)) if (v === 1 && k.startsWith('visited:')) this.visited.add(k.slice(8));
    const { letter } = this.hills, words = Object.keys(LETTERS) as LetterId[];
    letter.write(words[c.changes.letter ?? 0] ?? 'first');
    this.messages.restore(c.changes);
    this.speech.restore(c.changes);
    this.contamination.resume(this.save.traces);
    this.spread(true);
    this.director.restore(c.director);
  }

  private enterPlay(): void {
    this.input.reset();
    this.keys.clear();
    this.keys.enabled = true;
    this.touch.setVisible(this.mode !== 'cinema');
    this.touch.resetCrouch();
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
    this.touch.setVisible(false);
    this.hud.setVisible(false);
    this.audio.fadeMaster(0.25, 0.5);
    this.store();
    this.menu.showPause();
  }

  private unpause(): void {
    this.menu.hide();
    this.mode = this.beforePause;
    this.keys.capture();
    if (this.settings.fullscreen) void enterFullscreen(this.fingers);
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
    this.gift?.stop();
    this.lesson?.stop();
    this.ask(null);
    this.power.drop();
    this.speech.hush();
    this.tools.rest();
    this.unhurt();
    this.renderer.near.visible = false;
    this.travel('hills');
    this.director.stop(this.context);
    this.entities.dismissAll();
    this.ambience.setWind(1, 1);
    for (const tv of this.hills.screens) tv.set(false, false);
    this.sky.keep(null);
    this.sky.hang(null);
    this.rise(false);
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
    this.touch.setAction(null);
    this.mode = 'play';
  }

  private store(): void {
    // Nothing worth keeping until the player is on their feet.
    if (this.runId === 0 && !this.save.persistent) return;
    if (this.mode === 'title' || this.opening) return;
    const p = this.player.feet, b = this.hills.house;
    const changes: Record<string, number> = { frontDoor: b.frontDoor.state, bedroomDoor: b.bedroomDoor.state, smallDoor: b.smallDoor.state, secondPlace: b.hasSecondPlace ? 1 : 0 };
    changes.house = 2;
    changes.letter = Object.keys(LETTERS).indexOf(this.hills.letter.text);
    this.tools.save(changes);
    this.messages.save(changes);
    this.speech.save(changes);
    this.lab.save(changes);
    this.forest.save(changes);
    this.corridor.save(changes);
    this.school.save(changes);
    Object.assign(changes, { key: this.way.key, keySpot: this.way.spot, gate: this.way.gate.state, gift: this.given ? 1 : 0, cut: this.power.cuts ? 1 : 0 });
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
    this.speech.update(dt);
    if (this.opening) {
      if (this.save.openingSeen && this.opening.time > 1 && input.takeAny()) this.opening.skip();
      this.opening.update(dt, this.renderer.camera);
      // Whoever skips this says it once they are standing.
      for (const id of ['where', 'remember'] as const) if (this.opening.time >= VOICE.waking[id]) this.speech.say(id);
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
    if (this.mode === 'cinema') {
      // Whoever has seen it in an earlier run need not again.
      const { lesson } = this, seen = this.save.memory.witnessed, any = input.takeAny();
      if (lesson?.on) {
        const cut = input.takePower(), raise = input.takePrimary() || input.takeUse();
        if (lesson.asks) { if (cut || raise) lesson.press(cut ? 'cut' : 'raise'); } else if (any && lesson.time > 1 && lesson.after < 0 && lesson.time < LESSON.asks && seen.lesson) { lesson.skip(); return; }
        lesson.update(dt);
        this.ask(lesson.asks);
      } else if (any && this.gift!.time > 1 && seen.gift) this.gift!.skip(); else this.gift!.update(dt);
      input.reset();
      // While there is nothing else, nothing else goes on: nobody comes nearer in the meantime.
      if (!lesson?.on || !this.renderer.empty) this.world.update(dt, player.feet);
      this.physics.step(dt || STEP);
      this.time += dt;
      rig.update(dt, player, this.settings);
      this.gift!.look(this.renderer.camera);
      this.renderer.camera.getWorldDirection(rig.forward);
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
      const seen = this.mode === 'play' && !this.station && this.world.current.id === 'forest' ? this.forest.stalker?.eyed : null;
      if (seen) rig.follow(dt, seen.x, seen.y, seen.z, comfort.stillCamera ? 0.5 : 1);
      player.yaw = rig.yaw;
      if (this.station) {
        const leaving = Math.hypot(input.moveX, input.moveY) > 0.3 || input.takeJump();
        this.station.o.eye(this.stationEye);
        this.accumulator = 0;
        this.world.update(dt, player.feet);
        this.physics.step(dt || STEP);
        if (leaving || this.station.o.over?.()) this.rise();
      } else this.simulate(dt);
      this.time += dt;
      input.takeAny();
    }
    rig.update(dt, player, this.settings);
    this.interactions.update(this.renderer.camera.position, rig.forward);
    const inUse = this.station?.o.zoom !== undefined || this.interactions.focus === this.station;
    const focus = this.mode !== 'play' ? null : this.station && (inUse || !this.interactions.focus) ? null : (this.interactions.focus?.label() ?? null);
    if (this.mode === 'play') {
      this.hud.setFocus(focus);
      this.touch.setAction(focus ? t(focus) : this.station ? t(this.station.o.leave ?? 'stand') : null);
      const primary = input.takePrimary(), wield = input.takeUse(), able = this.station?.o.zoom === undefined;
      if (input.takePower() && able) this.power.strike();
      if (input.takeInteract() || (primary && focus)) { if (this.station && !focus) this.rise(); else this.interactions.use(); }
      else if ((primary || wield) && able) { if (this.tools.held) this.tools.use(); else this.power.press(); }
      this.tools.control(input);
      this.direct(dt);
      this.turn(dt);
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
    const floor = this.world.current.floorAt(f.x, f.z);
    if (f.y < floor - 12) this.player.teleport(f.x, floor + 0.2, f.z);
    const wrapped = this.world.current.wrap(f);
    if (wrapped) {
      this.player.shift(wrapped.dx, wrapped.dz);
      this.rig.shift();
      this.entities.shift(wrapped.dx, wrapped.dz);
      this.events.emit('world:wrapped', wrapped);
    }
    this.crossBend();
    this.crossLast();
    this.crossStairs();
    this.crossBank();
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
    const beyond = c.zone !== 'hills';
    this.messages.zone = c.zone;
    this.messages.lens = this.renderer.camera.layers.isEnabled(HIDDEN_LAYER) ? 'ahead' : this.tools.held === 'mirror' && this.tools.tools.mirror.busy ? 'behind' : null;
    this.messages.runs = this.save.memory.runs;
    this.messages.know(this.visited, c.station ?? c.place);
    this.restHills(dt);
    this.second.follow(dt, p.position, this.rig.yaw, p.height, !beyond && !this.station && House.enclosure(p.feet) < 0.2);
    // The body throws its own.
    if (this.body) this.second.own.visible = false;
    if (p.speed > 1) { c.walkingFor += dt; c.stillFor = 0; }
    else if (p.speed < 0.25) { c.stillFor += dt; if (c.stillFor > 1.2) c.walkingFor = 0; }
    c.entitiesActive = this.entities.anyActive;
    if (c.entitiesActive) this.lastEntity = this.time;
    c.sinceEntity = this.time - this.lastEntity;
    if (c.place && !this.visited.has(c.place)) {
      this.visited.add(c.place);
      if (c.place === 'lab:hall' || c.place === 'lab:play' || c.place === 'lab:garden' || c.place === 'lab:nave' || c.place === 'lab:tank' || c.place === 'lab:fifth' || c.place === 'forest:mouth' || c.place === 'corridor:between' || c.place === 'corridor:school' || c.place === 'school:road' || c.place === 'school:yard' || c.place === 'school:hall') this.photoWanted = c.place;
      if (c.place === 'corridor:between' || c.place === 'lab:hall') this.speech.say('place', VOICE.after.place);
      // The small chair, and the grass.
      if (c.place === 'cellar') this.contamination.touch('chairs');
      if (c.place === 'garden') this.contamination.touch('flowers');
    }
    this.facing = this.reflection.glass.visible && this.rig.forward.z < -0.85 && p.feet.z - MIRROR.z < VOICE.glass.near ? this.facing + dt : 0;
    if (this.facing > VOICE.glass.seconds) this.speech.say('me');
    this.contamination.update(dt);
    this.sinceSpread += dt;
    if (this.sinceSpread > 1) { this.sinceSpread = 0; this.spread(false); this.rehang(); }
    this.observer.refresh();
    this.beside();
    if (c.zone === 'hills') this.hills.attend(dt, c.station, this.observer);
    if (c.zone === 'lab') this.lab.attend(dt, { feet: p.feet, eye: this.renderer.camera.position, forward: this.rig.forward, station: c.station });
    if (c.zone === 'forest') this.forest.attend(dt, p.feet, this.observer);
    this.recover(dt);
    if (c.zone === 'school') this.school.attend(dt, p.feet, c.station, this.observer);
    if (c.zone === 'corridor') this.corridor.attend(dt, p.feet, c.station, this.observer, this.rng);
    this.thrown.update(dt, this.world.current, this.observer, this.guard);
    this.jester?.update(dt, this.tools.held === 'mirror' ? this.tools.mirror : null, this.world.current);
    this.director.update(dt, c);
    this.entities.update(dt, this.observer);
    this.trail.update(dt, p.feet.x, p.feet.y, p.feet.z, this.rig.yaw);
    this.sinceSave += dt;
    if (this.sinceSave > CONFIG.save.autosave) { this.sinceSave = 0; this.store(); }
  }

  /** Since they met him there is no day over the hills, until there is a sun again. */
  private get dark(): boolean {
    if (this.world.current.id !== 'hills' || this.mode === 'title') return false;
    return this.gift?.on ? this.gift.night : this.given && !this.forest.stalker?.over;
  }
  private darken(): void {
    const night = this.dark ? 1 : 0;
    if (night === shared.uNight.value) return;
    setNight(night);
    this.sun.darken(night);
    this.hills.night = night;
  }

  private draw(dt: number): void {
    const { camera } = this.renderer, eye = camera.position;
    const zone = this.world.current;
    this.ambience.farSounds = this.mode === 'play' && this.time > 30;
    this.ambience.update(dt, eye, this.world.enclosure);
    const wind = this.ambience.wind;
    this.hills.wind = wind;
    shared.uTime.value = (shared.uTime.value + dt) % 3600;
    shared.uWindTravel.value.x += dt * wind * 2.6;
    shared.uWindTravel.value.y += dt * wind * 1.15;
    shared.uWindStrength.value = wind;
    this.sky.update(dt, wind);
    this.darken();
    this.updateBody(dt);
    this.tools.update(dt, (this.mode === 'play' || (this.mode === 'cinema' && !this.gift?.lying)) && !this.station?.o.zoom);
    if (this.mode !== 'paused') this.power.update(dt);
    this.reflection.update(zone.id === 'hills' && this.body?.group.visible && !this.renderer.empty ? this.rig : null, this.renderer, zone);
    if (zone.id === 'hills') this.way.update(dt, this.mode === 'title' ? eye : this.player.feet, (p, out) => this.hills.lightAt(p, out));
    for (const tv of zone.screens) tv.renderFeed(dt, this.renderer);
    const ground = this.mode === 'title' || this.opening ? eye : this.player.position;
    shared.uPlayer.value.copy(ground);
    this.sun.follow(ground);
    zone.updateView(eye);
    for (const next of [this.lab, this.forest, this.corridor, this.school]) if (next !== zone && next.root.parent) next.updateView(eye);
    this.audio.setListener(eye, this.rig.forward, this.up.set(0, 1, 0));
    this.audio.setEnclosure(this.world.enclosure, zone.opening(eye), zone.size(eye));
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
    this.keepPhoto(c, place);
  }

  private keepPhoto(c: HTMLCanvasElement, place: string): void {
    if (!this.save.persistent) return;
    c.toBlob((image) => {
      if (image) this.save.savePhoto({ runId: this.runId, time: this.time, zone: this.world.current.id, place, image });
    }, 'image/jpeg', 0.82);
  }
}
