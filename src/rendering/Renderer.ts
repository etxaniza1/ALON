import { InstancedMesh, Mesh, MeshBasicMaterial, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, SRGBColorSpace, Scene, SkinnedMesh, WebGLRenderer, type BufferGeometry, type Material, type Object3D, type WebGLRenderTarget } from 'three';
import { clamp } from '../core/math.ts';
import { BODY_LAYER, VOID_LAYER } from './layers.ts';
import { wearOut } from './worn.ts';

/** How many bytes the card is given in one frame while somebody plays. */
const PER_FRAME = 1e6;

/** Owns the WebGL context, the main camera and the resolution. */
export class Renderer {
  readonly gl: WebGLRenderer;
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(72, 1, 0.05, 4200);
  /** What the player holds: drawn over everything, with an eye of its own, so that no wall cuts it. */
  readonly near = new Scene();
  private readonly nearEye = new PerspectiveCamera(50, 1, 0.02, 4);
  private maxPixelRatio = 1.5;
  private scale = 1;
  /** The card has let go of everything, and may or may not take it up again. */
  onLost: () => void = () => {};
  onBack: () => void = () => {};
  private slow = 0;
  private fast = 0;

  constructor(host: HTMLElement, antialias: boolean) {
    this.gl = new WebGLRenderer({ antialias, powerPreference: 'high-performance', stencil: false });
    this.gl.outputColorSpace = SRGBColorSpace;
    this.gl.toneMapping = NeutralToneMapping;
    this.gl.toneMappingExposure = 1;
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = PCFShadowMap;
    this.gl.domElement.className = 'view';
    this.gl.domElement.addEventListener('webglcontextlost', () => this.onLost());
    this.gl.domElement.addEventListener('webglcontextrestored', () => { wearOut(this.gl); this.onBack(); });
    wearOut(this.gl);
    host.append(this.gl.domElement);
    this.camera.layers.enable(BODY_LAYER);
    window.addEventListener('resize', this.resize);
    this.resize();
  }

  /** Nothing is left to be seen but them and whoever is there with them. */
  get empty(): boolean { return this.camera.layers.isEnabled(VOID_LAYER); }
  set empty(on: boolean) {
    if (on === this.empty) return;
    this.camera.layers.set(on ? VOID_LAYER : 0);
    this.camera.layers.enable(BODY_LAYER);
  }

  setMaxPixelRatio(v: number): void {
    this.maxPixelRatio = v;
    this.scale = 1;
    this.resize();
  }

  readonly resize = (): void => {
    const w = window.innerWidth, h = window.innerHeight;
    this.gl.setPixelRatio(Math.min(window.devicePixelRatio, this.maxPixelRatio) * this.scale);
    this.gl.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.nearEye.aspect = w / h;
    this.nearEye.updateProjectionMatrix();
  };

  /** Trade resolution for smoothness: down when frames stay slow, back up when there is room. */
  adapt(dt: number): void {
    // Gaps this long come from a hidden or covered window, not from a slow graphics card.
    if (dt > 0.25) return;
    this.slow = dt > 1 / 40 ? this.slow + dt : Math.max(0, this.slow - dt);
    this.fast = dt < 1 / 56 ? this.fast + dt : Math.max(0, this.fast - dt * 4);
    let next = this.scale;
    if (this.slow > 1.5) next = clamp(this.scale - 0.12, 0.55, 1);
    else if (this.fast > 12) next = clamp(this.scale + 0.06, 0.55, 1);
    if (next !== this.scale) {
      this.scale = next;
      this.slow = this.fast = 0;
      this.resize();
    }
  }

  /** How much wider than what is held the world is drawn: by this, something in the hand is where it covers the same of it. */
  get spread(): number { return Math.tan((this.camera.fov * Math.PI) / 360) / Math.tan((this.nearEye.fov * Math.PI) / 360); }

  render(): void {
    this.gl.render(this.scene, this.camera);
    if (!this.near.visible) return;
    this.gl.autoClear = false;
    this.gl.clearDepth();
    this.gl.render(this.near, this.nearEye);
    this.gl.autoClear = true;
  }

  /** Draw something once where nobody can see it, so that the first time it is met it is all on the card. */
  warm(what: Object3D): void {
    const { gl, scene, camera } = this, visible = what.visible, culled: Object3D[] = [];
    what.traverse((o) => { if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; } });
    what.visible = true;
    gl.setScissor(0, 0, 1, 1);
    gl.setScissorTest(true);
    gl.render(scene, camera);
    gl.setScissorTest(false);
    what.visible = visible;
    for (const o of culled) o.frustumCulled = true;
  }

  /** The same for a whole world, one kind of thing in each frame. Gives up if somebody gets there first. */
  async warmAll(parts: readonly Object3D[]): Promise<void> {
    const kinds = new Map<string, Mesh>(), all: [Object3D, number][] = [];
    for (const part of parts) part.traverse((o) => {
      all.push([o, o.layers.mask]);
      if (o instanceof Mesh) for (const m of [o.material].flat() as Material[]) { const key = [m.uuid, o instanceof InstancedMesh, o instanceof SkinnedMesh, o.castShadow, o.receiveShadow].join(); if (!kinds.has(key)) kinds.set(key, o as Mesh); }
    });
    for (const one of new Set(kinds.values())) {
      if (parts.some((p) => p.parent)) return;
      const hidden: Object3D[] = [];
      for (const [o] of all) o.layers.mask = 0;
      one.layers.mask = this.camera.layers.mask;
      let top: Object3D = one;
      for (let o: Object3D | null = one; o; o = o.parent) { if (!o.visible) { hidden.push(o); o.visible = true; } top = o; }
      this.scene.add(top);
      this.warm(top);
      top.removeFromParent();
      for (const o of hidden) o.visible = false;
      for (const [o, mask] of all) o.layers.mask = mask;
      await new Promise((go) => setTimeout(go, 16));
    }
  }

  /**
   * Everything there is, made ready to be drawn into a picture instead of on the screen: it is compiled
   * apart for that, and whoever came up to a mirror for the first time stopped until it was done.
   */
  async readyFor(target: WebGLRenderTarget): Promise<void> {
    const { gl, scene, camera } = this;
    gl.setRenderTarget(target);
    // Where it cannot be done on the side it is done at once, which still is better now than later.
    const done = gl.extensions.has('KHR_parallel_shader_compile') ? gl.compileAsync(scene, camera) : gl.compile(scene, camera);
    gl.setRenderTarget(null);
    await Promise.resolve(done).catch(() => undefined);
  }

  /** Hand the card all the shapes of something big, hidden or not, a little in each frame: all at once, whoever is playing stops. */
  async stock(all: readonly Object3D[]): Promise<void> {
    const { gl, camera } = this, dock = new Scene(), one = new Mesh<BufferGeometry, MeshBasicMaterial>(undefined, new MeshBasicMaterial({ colorWrite: false, depthWrite: false })), shapes = new Set<BufferGeometry>();
    for (const o of all) o.traverse((m) => { if (m instanceof Mesh) shapes.add(m.geometry as BufferGeometry); });
    one.frustumCulled = false;
    dock.add(one);
    let room = PER_FRAME;
    for (const g of shapes) {
      one.geometry = g;
      gl.autoClear = false;
      gl.setScissor(0, 0, 1, 1);
      gl.setScissorTest(true);
      gl.render(dock, camera);
      gl.setScissorTest(false);
      gl.autoClear = true;
      for (const a of Object.values(g.attributes)) room -= a.array.byteLength;
      if (room > 0) continue;
      room = PER_FRAME;
      await new Promise((go) => setTimeout(go, 16));
    }
    one.material.dispose();
  }

  /** The same for what is held, all of it at once. */
  warmNear(): void {
    const { gl, near } = this, { visible } = near;
    near.visible = true;
    gl.setScissor(0, 0, 1, 1);
    gl.setScissorTest(true);
    gl.render(near, this.nearEye);
    gl.setScissorTest(false);
    near.visible = visible;
  }

  /** What a camera in the player's hand would see now, including what only film is given. A square. */
  snap(size: number, layers: readonly number[]): HTMLCanvasElement {
    const { camera, gl } = this, mask = camera.layers.mask, view = gl.domElement, side = Math.min(view.width, view.height), out = document.createElement('canvas');
    for (const l of layers) camera.layers.enable(l);
    gl.render(this.scene, camera);
    camera.layers.mask = mask;
    out.width = out.height = size;
    out.getContext('2d')?.drawImage(view, (view.width - side) / 2, (view.height - side) / 2, side, side, 0, 0, size, size);
    return out;
  }

  renderTo(target: WebGLRenderTarget, camera: PerspectiveCamera): void {
    const shadows = this.gl.shadowMap.autoUpdate;
    this.gl.shadowMap.autoUpdate = false;
    this.gl.setRenderTarget(target);
    this.gl.render(this.scene, camera);
    this.gl.setRenderTarget(null);
    this.gl.shadowMap.autoUpdate = shadows;
  }
}
