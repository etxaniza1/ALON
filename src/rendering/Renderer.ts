import { NeutralToneMapping, PCFShadowMap, PerspectiveCamera, SRGBColorSpace, Scene, WebGLRenderer, type WebGLRenderTarget } from 'three';
import { clamp } from '../core/math.ts';

/** Owns the WebGL context, the main camera and the resolution. */
export class Renderer {
  readonly gl: WebGLRenderer;
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(72, 1, 0.05, 4200);
  private maxPixelRatio = 1.5;
  private scale = 1;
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
    host.append(this.gl.domElement);
    window.addEventListener('resize', this.resize);
    this.resize();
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

  render(): void {
    this.gl.render(this.scene, this.camera);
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
