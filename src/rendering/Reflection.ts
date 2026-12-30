import { HalfFloatType, Mesh, PerspectiveCamera, PlaneGeometry, ShaderMaterial, WebGLRenderTarget, Vector3 } from 'three';
import { MIRROR } from '../world/hills/houseSite.ts';
import { SITE } from '../world/hills/site.ts';
import type { CameraRig } from '../player/CameraRig.ts';
import type { Zone } from '../world/Zone.ts';
import { BODY_LAYER, HEAD_LAYER, TWICE_LAYER } from './layers.ts';
import type { Renderer } from './Renderer.ts';

/** From how near the glass above the basin starts to show something. */
const NEAR = 4.2;

/**
 * The glass above the basin. The room is drawn again from the other side of it, through a window
 * of exactly its own size, so the picture fits the glass as it is.
 */
export class Reflection {
  readonly glass: Mesh;
  private readonly eye = new PerspectiveCamera(50, 1, 0.05, 400);
  private readonly target = new WebGLRenderTarget(288, 368, { type: HalfFloatType, samples: 4 });
  /** What it shows to the hand mirror, made when that is first held up to it. */
  private other: WebGLRenderTarget | null = null;
  private readonly material: ShaderMaterial;
  private frame = 0;

  constructor() {
    this.material = new ShaderMaterial({
      name: 'reflection',
      uniforms: { uMap: { value: this.target.texture } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `
        varying vec2 vUv; uniform sampler2D uMap;
        void main() {
          gl_FragColor = vec4(texture2D(uMap, vec2(1.0 - vUv.x, vUv.y)).rgb * vec3(0.9, 0.94, 0.93), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.glass = new Mesh(new PlaneGeometry(MIRROR.half[0] * 2, MIRROR.half[1] * 2), this.material);
    this.glass.position.set(MIRROR.x, MIRROR.y, MIRROR.z);
    this.glass.visible = false;
    this.eye.layers.enable(BODY_LAYER);
    this.eye.layers.enable(HEAD_LAYER);
    // Out of the glass and into the room.
    this.eye.rotation.y = Math.PI;
  }

  sharpen(k: number): void { for (const t of [this.target, this.other]) t?.setSize(Math.round(288 * k), Math.round(368 * k)); }

  /** Before anybody comes near it: nothing of what it shows is left to be made ready then. */
  async warm(renderer: Renderer, zone: () => Zone): Promise<void> {
    await renderer.readyFor(this.target);
    if (zone().id !== 'hills' || this.glass.visible) return;
    this.paint(this.first.set(MIRROR.x, SITE.base + MIRROR.y, MIRROR.z + 1.2), this.target, renderer, zone());
    renderer.warm(this.glass);
  }
  private readonly first = new Vector3();

  /** `rig` is null when there is nobody to look into it. */
  update(rig: CameraRig | null, renderer: Renderer, zone: Zone): void {
    const from = rig?.camera.position, y = SITE.base + MIRROR.y;
    const off = from ? from.z - MIRROR.z : 0;
    const on = from !== undefined && off > 0.06 && off < NEAR && Math.abs(from.x - MIRROR.x) < NEAR && Math.abs(from.y - y) < 1.8;
    this.glass.visible = on;
    // Not while looking away from it.
    if (!on || rig!.forward.z > 0.55 || this.frame++ % 2) return;
    this.paint(from, this.target, renderer, zone);
    this.glass.visible = true;
  }

  /**
   * Run `look` with the glass showing what it shows from another glass, held at `from`. Not everything
   * that is in there can be seen any other way.
   */
  lend(from: Vector3, renderer: Renderer, zone: Zone, look: () => void): void {
    const { glass, eye, material } = this, { visible } = glass, map = material.uniforms.uMap!;
    this.other ??= this.target.clone();
    eye.layers.enable(TWICE_LAYER);
    this.paint(from, this.other, renderer, zone);
    eye.layers.disable(TWICE_LAYER);
    map.value = this.other.texture;
    glass.visible = true;
    look();
    map.value = this.target.texture;
    glass.visible = visible;
  }

  /** The room from the other side of the glass, which is left out of it. */
  private paint(from: Vector3, target: WebGLRenderTarget, renderer: Renderer, zone: Zone): void {
    const [w, h] = MIRROR.half, y = SITE.base + MIRROR.y, off = from.z - MIRROR.z, e = this.eye;
    e.position.set(from.x, from.y, MIRROR.z - off);
    e.updateMatrixWorld();
    // Turned round, its right is the room's -X.
    e.projectionMatrix.makePerspective(from.x - MIRROR.x - w, from.x - MIRROR.x + w, y + h - from.y, y - h - from.y, off, off + 400);
    e.projectionMatrixInverse.copy(e.projectionMatrix).invert();
    zone.updateView(e.position, e);
    this.glass.visible = false;
    renderer.renderTo(target, e);
  }
}
