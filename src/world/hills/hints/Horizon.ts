import { BufferAttribute, BufferGeometry, Color, Group, Mesh, ShaderMaterial, type MeshStandardMaterial, type Texture, type Vector3 } from 'three';
import type { AssetLoader } from '../../../assets/AssetLoader.ts';
import { HORIZON } from '../../../config/hills.ts';
import { TAU, lerp, smoothstep } from '../../../core/math.ts';
import { GLSL_AIR, shared } from '../../../rendering/shared.ts';

const { hills: H, stair: S } = HORIZON;
/** How high the last hills are, in that direction and that far off. */
export const farHeight = (at: number, away: number): number => {
  const rough = 34 + 26 * Math.sin(at * 5 + 1.3 + away / 900) + 17 * Math.sin(at * 11 + away / 520) + 9 * Math.sin(at * 23 + 2.1 - away / 300);
  return lerp(-70, rough + 0.022 * (away - H.from), smoothstep(H.near, H.from, away));
};

/** So far away that light is all there is to it. With a picture, or the colours of its points. */
const far = (map: Texture | null): ShaderMaterial => new ShaderMaterial({
  name: 'horizon', vertexColors: map === null, defines: map ? { PAINTED: '' } : {},
  uniforms: { uMap: { value: map }, uSunDirection: shared.uSunDirection, uHaze: shared.uHaze, uHazeDensity: shared.uHazeDensity, uNight: shared.uNight },
  vertexShader: /* glsl */ `
    varying vec3 vN, vC; varying vec2 vAt; varying float vDist;
    void main() {
      #ifdef PAINTED
        vC = vec3(1.0);
      #else
        vC = color;
      #endif
      vN = mat3(modelMatrix) * normal; vAt = uv; vec4 w = modelMatrix * vec4(position, 1.0); vDist = distance(w.xyz, cameraPosition); gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */ `
    varying vec3 vN, vC; varying vec2 vAt; varying float vDist;
    uniform sampler2D uMap; uniform vec3 uSunDirection; uniform float uNight;
    ${GLSL_AIR}
    void main() {
      vec3 n = normalize(vN), base = vC;
      #ifdef PAINTED
        base = texture2D(uMap, vAt).rgb;
      #endif
      vec3 light = vec3(1.0, 0.955, 0.86) * 1.46 * max(0.0, dot(n, uSunDirection)) + mix(vec3(0.21, 0.33, 0.11), vec3(0.37, 0.5, 0.67), n.y * 0.5 + 0.5);
      // The air is a little clearer up there, or there would be nothing left of it.
      gl_FragColor = vec4(applyAir(base * light * (1.0 - 0.985 * uNight), vDist * 0.62), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

/**
 * What there is of The Hills further off than anybody walks: more hills, and a stair to where nothing is.
 * It goes with whoever looks, as the sky does.
 */
export class Horizon {
  readonly group = new Group();

  constructor(assets: AssetLoader) {
    const { map } = assets.mesh('horizon', 'stair').material as MeshStandardMaterial, stair = new Mesh(assets.mesh('horizon', 'stair').geometry, far(map));
    // It goes up from behind the hills towards the left, and stops.
    stair.position.set(Math.sin(S.at) * S.away, farHeight(S.at, S.away), -Math.cos(S.at) * S.away);
    stair.rotation.y = -S.at;
    stair.scale.setScalar(S.size);
    for (const m of [new Mesh(this.land(), far(null)), stair]) { m.frustumCulled = false; this.group.add(m); }
  }

  private land(): BufferGeometry {
    const around = 288, away = [H.near, 1900, H.from, 2450, 2600, 2770, 2950, 3200, 3500, 3780, H.to], g = new BufferGeometry(), p: number[] = [], c: number[] = [], index: number[] = [], w = around + 1, colour = new Color();
    away.forEach((r, j) => { for (let i = 0; i <= around; i++) {
      const a = (i / around) * TAU, broad = 0.5 + 0.5 * Math.sin(a * 17 + r / 210) * Math.sin(a * 6 - r / 400);
      p.push(Math.sin(a) * r, farHeight(a, r), -Math.cos(a) * r);
      colour.setRGB(lerp(0.052, 0.17, broad), lerp(0.19, 0.36, broad), lerp(0.02, 0.035, broad));
      c.push(colour.r, colour.g, colour.b);
      if (j && i) { const q = j * w + i; index.push(q - w - 1, q - w, q, q - w - 1, q, q - 1); }
    } });
    g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(c), 3));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  }

  follow(eye: Vector3): void { this.group.position.set(eye.x, 0, eye.z); }
}
