import { BackSide, BufferAttribute, Color, Mesh, MeshBasicMaterial, SkinnedMesh, Vector2, Vector3, type BufferGeometry, type IUniform, type Material, type WebGLRenderer } from 'three';
import type { CelLook, InkLook } from '../config/cel.ts';
import { GLSL_AIR, shared } from './shared.ts';

type Shader = { vertexShader: string; fragmentShader: string; uniforms: Record<string, IUniform> };

/** An edge between two tones, as sharp as the picture allows. */
export const GLSL_CEL = /* glsl */ `
  float celStep(float v, float at) { float w = clamp(fwidth(v) * 1.2, 0.004, 0.25); return smoothstep(at - w, at + w, v); }`;

/** What the sun gives is either there or it is not. Goes after the lights: \`sunny\` says which, and \`open_\` how much light there is with it. */
export const GLSL_CEL_SUN = /* glsl */ `
  float sunny = 1.0; vec3 open_ = vec3(0.0);
  #if NUM_DIR_LIGHTS > 0
  { vec3 full = BRDF_Lambert(diffuseColor.rgb) * directionalLights[0].color; float all = full.r + full.g + full.b;
    if (all > 1e-6) { sunny = celStep((reflectedLight.directDiffuse.r + reflectedLight.directDiffuse.g + reflectedLight.directDiffuse.b) / all, 0.14); reflectedLight.directDiffuse = full * 0.84 * sunny; open_ += directionalLights[0].color * RECIPROCAL_PI * 0.84 * sunny; } }
  #endif
  // The sky, too, gives the same to all of it, and not a little less to every point further down.
  #if NUM_HEMI_LIGHTS > 0
  { vec3 sky_ = (ambientLightColor + getHemisphereLightIrradiance(hemisphereLights[0], normalize(normal * 0.45 + hemisphereLights[0].direction * 0.35))) * RECIPROCAL_PI * 1.15;
    // Not as blue as it is: black stays black in the shade.
    sky_ = mix(vec3(dot(sky_, vec3(0.3, 0.6, 0.1))), sky_, 0.3); reflectedLight.indirectDiffuse = sky_ * diffuseColor.rgb; open_ += sky_; }
  #endif`;

export const celUniforms = (look: CelLook): Record<string, IUniform> => ({
  uLift: { value: new Color(...look.lift) }, uShade: { value: new Color(...look.shade) }, uRim: { value: new Color(...look.rim) },
  uRing: { value: new Color(...(look.ring ?? [0, 0, 0])) }, uCel: { value: new Vector2(look.flat, look.hair ?? 0) }, uPale: { value: 1 / look.lift[0] },
});

/** Where each point sits, for telling the same one on both sides of a seam. */
const places = (g: BufferGeometry): number[] => {
  const p = g.attributes.position!, low = [Infinity, Infinity, Infinity], size = [0, 0, 0], out: number[] = [], at = [0, 0, 0];
  const read = (i: number): void => { at[0] = p.getX(i); at[1] = p.getY(i); at[2] = p.getZ(i); };
  for (let i = 0; i < p.count; i++) { read(i); for (let k = 0; k < 3; k++) low[k] = Math.min(low[k]!, at[k]!); }
  for (let i = 0; i < p.count; i++) { read(i); for (let k = 0; k < 3; k++) size[k] = Math.max(size[k]!, at[k]! - low[k]!); }
  const most = Math.max(...size, 1e-9), cell = (k: number): number => Math.round(((at[k]! - low[k]!) / most) * 65535);
  for (let i = 0; i < p.count; i++) { read(i); out.push((cell(0) * 65536 + cell(1)) * 65536 + cell(2)); }
  return out;
};

/** Which way the line goes from each point: the same on both sides of a seam, or it would come apart there. */
export const outline = (g: BufferGeometry): void => {
  if (g.attributes.edge) return;
  const n = g.attributes.normal!, at = places(g), sum = new Map<number, [number, number, number]>(), out = new Int8Array(n.count * 4);
  for (let i = 0; i < n.count; i++) {
    const s = sum.get(at[i]!), x = n.getX(i), y = n.getY(i), z = n.getZ(i);
    if (s) { s[0] += x; s[1] += y; s[2] += z; } else sum.set(at[i]!, [x, y, z]);
  }
  for (let i = 0; i < n.count; i++) {
    let [x, y, z] = sum.get(at[i]!)!, l = Math.hypot(x, y, z);
    if (l < 0.05) { x = n.getX(i); y = n.getY(i); z = n.getZ(i); l = Math.hypot(x, y, z) || 1; }
    out.set([Math.round((x / l) * 127), Math.round((y / l) * 127), Math.round((z / l) * 127)], i * 4);
  }
  g.setAttribute('edge', new BufferAttribute(out, 4, true));
};

/**
 * A face and its hair take the light almost as a ball would, or every lock and the nose would throw
 * edges across it. `about` is the middle of that ball in metres, `by` how much of one it is.
 */
export const rounded = (m: SkinnedMesh, about: Vector3, by: number, squash = 1): void => {
  outline(m.geometry);
  const e = m.geometry.attributes.edge!, out = new Int8Array(e.count * 4), p = new Vector3(), n = new Vector3();
  for (let i = 0; i < e.count; i++) {
    m.getVertexPosition(i, p).sub(about).setY((p.y) * squash).normalize();
    n.fromBufferAttribute(e as BufferAttribute, i).normalize().lerp(p, by).normalize();
    out.set([Math.round(n.x * 127), Math.round(n.y * 127), Math.round(n.z * 127)], i * 4);
  }
  m.geometry.setAttribute('normal', new BufferAttribute(out, 4, true));
};

/** How many points the picture has that is being drawn now: the screen, or a mirror. */
const size = { value: new Vector2(1, 1) };
const measure = (gl: WebGLRenderer): void => { const t = gl.getRenderTarget(); if (t) size.value.set(t.width, t.height); else gl.getDrawingBufferSize(size.value); };

/** Every point goes out a little across the picture, whatever put it where it is. */
export const swell = (s: Shader, look: InkLook): void => {
  Object.assign(s.uniforms, { uSize: size, uLine: { value: new Vector3(look.wide, look.most, look.behind) } });
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 edge; uniform vec2 uSize; uniform vec3 uLine;')
    .replace('#include <project_vertex>', /* glsl */ `#include <project_vertex>
      { vec3 out_ = edge.xyz;
      #ifdef USE_SKINNING
        mat4 bend = bindMatrixInverse * (skinWeight.x * boneMatX + skinWeight.y * boneMatY + skinWeight.z * boneMatZ + skinWeight.w * boneMatW) * bindMatrix;
        out_ = mat3(bend) * out_;
      #endif
      vec2 way = (projectionMatrix * vec4(normalMatrix * out_, 0.0)).xy * uSize; float l = length(way), w = gl_Position.w;
      if (l > 1e-5 && w > 0.0) {
        float wide = min(max(1.0, uLine.x * uSize.y / 900.0), uLine.y * projectionMatrix[1][1] * uSize.y * 0.5 / w);
        gl_Position.xy += way / l * wide * 2.0 / uSize * w;
      }
      gl_Position.z += uLine.z * w / max(1.0, w); }`);
};

/** The line itself, in the open air or under a roof. */
const createInk = (look: InkLook): MeshBasicMaterial => {
  const m = new MeshBasicMaterial({ color: new Color(...look.colour), side: BackSide });
  m.onBeforeCompile = (s) => {
    swell(s, look);
    Object.assign(s.uniforms, { uHaze: shared.uHaze, uHazeDensity: shared.uHazeDensity });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vFar;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvFar = length(mvPosition.xyz);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vFar;\n${GLSL_AIR}`).replace('#include <opaque_fragment>', 'outgoingLight = applyAir(outgoingLight, vFar);\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'ink';
  return m;
};
const inks = new Map<InkLook, MeshBasicMaterial>();

/** Put its line round something. It is seen by whoever sees that, and it moves as that does. */
export const inked = <T extends Mesh>(of: T, look: InkLook, material: Material | null = null): Mesh => {
  outline(of.geometry);
  let ink = material;
  if (!ink) { ink = inks.get(look) ?? createInk(look); inks.set(look, ink as MeshBasicMaterial); }
  const line = of instanceof SkinnedMesh ? new SkinnedMesh(of.geometry, ink) : new Mesh(of.geometry, ink);
  if (of instanceof SkinnedMesh) { (line as SkinnedMesh).bindMode = of.bindMode; (line as SkinnedMesh).bind(of.skeleton, of.bindMatrix); }
  if (of.morphTargetInfluences) { line.morphTargetInfluences = of.morphTargetInfluences; line.morphTargetDictionary = of.morphTargetDictionary!; }
  line.name = `${of.name}_line`;
  line.layers = of.layers;
  line.frustumCulled = of.frustumCulled;
  line.onBeforeRender = measure;
  line.position.copy(of.position); line.quaternion.copy(of.quaternion); line.scale.copy(of.scale);
  of.parent!.add(line);
  return line;
};
