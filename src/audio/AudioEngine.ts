import type { Vector3 } from 'three';
import type { LineId } from '../config/voice.ts';
import { clamp01, lerp } from '../core/math.ts';
import { SOUND_IDS, impulse, synthesise, type SoundId } from './library.ts';

export type Bus = 'outdoor' | 'indoor' | 'player' | 'direct';

/** What the player can turn up or down apart from the rest. */
export type Group = 'ambience' | 'effects' | 'steps' | 'voice';

export interface PlayOptions {
  /** Which volume it obeys. Without one: steps for the player's own body, effects for everything else. */
  group?: Group;
  volume?: number;
  rate?: number;
  bus?: Bus;
  position?: Vector3 | { x: number; y: number; z: number };
  /** Distance at which the sound begins to weaken. */
  near?: number;
  rolloff?: number;
  loop?: boolean;
  /** How much goes to the echo of the space, 0..1. */
  echo?: number;
  /** Muffling, in Hz. */
  lowpass?: number;
  delay?: number;
}

export interface Voice {
  setVolume(v: number, seconds?: number): void;
  setPosition(x: number, y: number, z: number): void;
  setLowpass(hz: number, seconds?: number): void;
  stop(fade?: number): void;
}

const NULL_VOICE: Voice = { setVolume: () => {}, setPosition: () => {}, setLowpass: () => {}, stop: () => {} };

/**
 * Web Audio graph:
 *
 *   outdoor ─ lowpass ─┐
 *   indoor  ─ lowpass ─┤
 *   player  ───────────┼─ master ─ limiter ─ out
 *   direct  ───────────┘
 *   each voice also feeds a room echo or an open-air echo
 */
export class AudioEngine {
  readonly context: AudioContext;
  private readonly buffers = new Map<SoundId | LineId, AudioBuffer[]>();
  private readonly lastTake = new Map<SoundId | LineId, number>();
  private readonly master: GainNode;
  private readonly buses: Record<Bus, GainNode>;
  private readonly outdoorFilter: BiquadFilterNode;
  private readonly indoorFilter: BiquadFilterNode;
  private readonly roomSend: GainNode;
  private readonly airSend: GainNode;
  private readonly hallSend: GainNode;
  private readonly hrtf: boolean;
  private readonly levels: Record<Group, number> = { ambience: 1, effects: 1, steps: 1, voice: 1 };
  private readonly mixes = new Map<string, { group: Group; node: GainNode }>();
  private yielding = 1;
  private still = 1;
  private volume = 0.8;
  private enclosure = 0;

  constructor(hrtf: boolean) {
    this.hrtf = hrtf;
    const c = (this.context = new AudioContext({ latencyHint: 'interactive' }));
    const gain = (v = 1): GainNode => new GainNode(c, { gain: v });
    this.master = gain(0);
    const limiter = new DynamicsCompressorNode(c, { threshold: -10, ratio: 8, attack: 0.004, release: 0.2, knee: 8 });
    this.master.connect(limiter).connect(c.destination);
    this.buses = { outdoor: gain(), indoor: gain(), player: gain(), direct: gain() };
    this.outdoorFilter = new BiquadFilterNode(c, { type: 'lowpass', frequency: 20000, Q: 0.5 });
    this.indoorFilter = new BiquadFilterNode(c, { type: 'lowpass', frequency: 900, Q: 0.5 });
    this.buses.outdoor.connect(this.outdoorFilter).connect(this.master);
    this.buses.indoor.connect(this.indoorFilter).connect(this.master);
    this.buses.player.connect(this.master);
    this.buses.direct.connect(this.master);

    this.roomSend = gain(0);
    this.airSend = gain(1);
    this.hallSend = gain(0);
    const reverb = (seconds: number, brightness: number, early: number[], seed: number, level: number): ConvolverNode => {
      const [l, r] = impulse(c.sampleRate, seconds, brightness, early, seed);
      const b = c.createBuffer(2, l.length, c.sampleRate);
      b.copyToChannel(l, 0);
      b.copyToChannel(r, 1);
      const node = new ConvolverNode(c, { buffer: b });
      node.connect(gain(level)).connect(this.master);
      return node;
    };
    this.roomSend.connect(reverb(0.85, 3600, [0.007, 0.011, 0.017, 0.023, 0.031], 3, 0.75));
    this.roomSend.connect(this.hallSend).connect(reverb(2.3, 2400, [0.019, 0.034, 0.052, 0.071], 5, 0.9));
    this.airSend.connect(reverb(3.4, 1300, [0.21, 0.38, 0.61, 0.97], 9, 0.9));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) void c.suspend();
      else if (this.volume >= 0 && this.unlocked) void c.resume();
    });
  }

  private unlocked = false;

  /** Must be called from a tap or key press; browsers keep audio off until then. */
  async unlock(): Promise<void> {
    this.unlocked = true;
    if (this.context.state !== 'running') await this.context.resume();
  }

  /** Render the library a sound at a time, giving the page room to breathe in between. */
  async prepare(onProgress: (fraction: number) => void): Promise<void> {
    const rate = this.context.sampleRate;
    let done = 0;
    for (const id of SOUND_IDS) {
      this.buffers.set(id, synthesise(id, rate).map((s) => {
        const b = this.context.createBuffer(1, s.length, rate);
        b.copyToChannel(s, 0);
        return b;
      }));
      onProgress(++done / SOUND_IDS.length);
      await new Promise((r) => setTimeout(r));
    }
  }

  /** A recording. The rest of the library is made here. */
  async bring(id: LineId, data: ArrayBuffer): Promise<void> {
    this.buffers.set(id, [await this.context.decodeAudioData(data)]);
  }

  /** In seconds; 0 while it is not here. */
  length(id: LineId): number { return this.buffers.get(id)?.[0]?.duration ?? 0; }

  private readonly envelopes = new Map<LineId, Float32Array>();
  /** How loud a recording is this far into it, 0 .. 1. */
  loudness(id: LineId, seconds: number): number {
    let e = this.envelopes.get(id);
    if (!e) {
      const b = this.buffers.get(id)?.[0];
      if (!b) return 0;
      const data = b.getChannelData(0), step = Math.floor(b.sampleRate / 30);
      e = Float32Array.from({ length: Math.ceil(data.length / step) }, (_, i) => { let sum = 0, n = 0; for (let k = i * step; k < Math.min(data.length, (i + 1) * step); k += 4, n++) sum += data[k]! ** 2; return Math.sqrt(sum / Math.max(1, n)); });
      const top = e.reduce((a, v) => Math.max(a, v), 1e-4) * 0.75;
      e = e.map((v) => Math.min(1, v / top));
      this.envelopes.set(id, e);
    }
    const at = seconds * 30, i = Math.floor(at);
    return lerp(e[i] ?? 0, e[i + 1] ?? 0, at - i);
  }

  setVolume(v: number): void {
    this.volume = v;
    this.fadeMaster(1, 0.1);
  }

  setLevels(levels: Record<Group, number>): void {
    Object.assign(this.levels, levels);
    for (const m of this.mixes.values()) m.node.gain.setTargetAtTime(this.level(m.group), this.context.currentTime, 0.05);
  }

  private level(group: Group): number { return this.levels[group] * (group === 'ambience' ? this.yielding : 1); }

  /** Let the wind and the rest of the ambience down to this much, or back up to 1. */
  yield(to: number): void {
    if (to === this.yielding) return;
    this.yielding = to;
    for (const m of this.mixes.values()) if (m.group === 'ambience') m.node.gain.setTargetAtTime(this.level('ambience'), this.context.currentTime, 0.25);
  }

  /** Everything around the player down to this much, at once; what is theirs is still heard. */
  hush(to: number): void { this.still = to; }

  /** The way into a bus or an echo for one group: one knob each, made when first needed. */
  private mix(group: Group, name: string, to: AudioNode): GainNode {
    const key = `${group}>${name}`;
    let m = this.mixes.get(key);
    if (!m) {
      m = { group, node: new GainNode(this.context, { gain: this.level(group) }) };
      m.node.connect(to);
      this.mixes.set(key, m);
    }
    return m.node;
  }

  /** Overall fade, for the opening and the menu. */
  fadeMaster(level: number, seconds: number): void {
    this.master.gain.setTargetAtTime(this.volume * level, this.context.currentTime, Math.max(0.01, seconds / 3));
  }

  setListener(p: Vector3, forward: Vector3, up: Vector3): void {
    const l = this.context.listener, t = this.context.currentTime;
    if (l.positionX) {
      const set = (a: AudioParam, v: number): void => { a.setTargetAtTime(v, t, 0.015); };
      set(l.positionX, p.x); set(l.positionY, p.y); set(l.positionZ, p.z);
      set(l.forwardX, forward.x); set(l.forwardY, forward.y); set(l.forwardZ, forward.z);
      set(l.upX, up.x); set(l.upY, up.y); set(l.upZ, up.z);
    } else {
      // Older Safari only has the deprecated setters.
      l.setPosition(p.x, p.y, p.z);
      l.setOrientation(forward.x, forward.y, forward.z, up.x, up.y, up.z);
    }
  }

  /** `opening` is how much an open door lets through, 0..1. */
  setEnclosure(enclosure: number, opening: number, size = 0): void {
    this.enclosure = enclosure;
    const t = this.context.currentTime, through = clamp01(opening);
    const out = 1 - enclosure * (1 - through * 0.45);
    this.outdoorFilter.frequency.setTargetAtTime(lerp(230 + 1500 * through, 20000, out ** 3), t, 0.12);
    this.buses.outdoor.gain.setTargetAtTime(this.still * lerp(0.3 + 0.35 * through, 1, 1 - enclosure), t, 0.12);
    const into = clamp01(enclosure + through * 0.35);
    this.indoorFilter.frequency.setTargetAtTime(lerp(350, 20000, into ** 3), t, 0.12);
    this.buses.indoor.gain.setTargetAtTime(this.still * lerp(0.12, 1, into), t, 0.12);
    this.hallSend.gain.setTargetAtTime(size, t, 0.3);
    this.roomSend.gain.setTargetAtTime(enclosure * lerp(0.35, 1, this.still), t, 0.15);
    this.airSend.gain.setTargetAtTime((1 - enclosure * 0.85) * this.still, t, 0.15);
  }

  play(id: SoundId | LineId, o: PlayOptions = {}): Voice {
    const set = this.buffers.get(id);
    if (!set || set.length === 0 || this.context.state === 'closed') return NULL_VOICE;
    let take = Math.floor(Math.random() * set.length);
    if (set.length > 1 && take === this.lastTake.get(id)) take = (take + 1) % set.length;
    this.lastTake.set(id, take);

    const c = this.context, start = c.currentTime + (o.delay ?? 0);
    const source = new AudioBufferSourceNode(c, { buffer: set[take]!, loop: o.loop ?? false, playbackRate: o.rate ?? 1 });
    const gain = new GainNode(c, { gain: o.volume ?? 1 });
    const tone = new BiquadFilterNode(c, { type: 'lowpass', frequency: o.lowpass ?? 20000, Q: 0.4 });
    let tail: AudioNode = source.connect(tone).connect(gain);
    let panner: PannerNode | null = null;
    if (o.position) {
      panner = new PannerNode(c, {
        panningModel: this.hrtf ? 'HRTF' : 'equalpower', distanceModel: 'inverse', refDistance: o.near ?? 1.5, rolloffFactor: o.rolloff ?? 1, maxDistance: 10000,
        positionX: o.position.x, positionY: o.position.y, positionZ: o.position.z,
      });
      tail = tail.connect(panner);
    }
    const bus = o.bus ?? 'outdoor', group = o.group ?? (bus === 'player' ? 'steps' : 'effects');
    tail.connect(this.mix(group, bus, this.buses[bus]));
    const echo = o.echo ?? (bus === 'indoor' ? 0.4 : bus === 'player' ? 0.22 : 0);
    if (echo > 0) {
      const send = new GainNode(c, { gain: echo });
      tail.connect(send);
      if (bus === 'outdoor') send.connect(this.mix(group, 'air', this.airSend));
      else send.connect(this.mix(group, 'room', this.roomSend));
    }
    source.start(start, o.loop ? Math.random() * set[take]!.duration : 0);
    source.onended = () => { source.disconnect(); tone.disconnect(); gain.disconnect(); panner?.disconnect(); };
    return {
      setVolume: (v, seconds = 0.1) => { gain.gain.setTargetAtTime(v, c.currentTime, Math.max(0.005, seconds / 3)); },
      setPosition: (x, y, z) => {
        if (!panner) return;
        panner.positionX.setTargetAtTime(x, c.currentTime, 0.02);
        panner.positionY.setTargetAtTime(y, c.currentTime, 0.02);
        panner.positionZ.setTargetAtTime(z, c.currentTime, 0.02);
      },
      setLowpass: (hz, seconds = 0.1) => { tone.frequency.setTargetAtTime(hz, c.currentTime, Math.max(0.005, seconds / 3)); },
      stop: (fade = 0.05) => {
        gain.gain.setTargetAtTime(0, c.currentTime, Math.max(0.004, fade / 4));
        try { source.stop(c.currentTime + fade + 0.05); } catch { /* it had already ended */ }
      },
    };
  }

  get isEnclosed(): boolean {
    return this.enclosure > 0.5;
  }
}
