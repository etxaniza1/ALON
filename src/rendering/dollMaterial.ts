import { ShaderMaterial } from 'three';
import { DENS_Y, DEN_IDS, ROOMS } from '../world/burrows/layout.ts';
import { DIMS, type DenLighting } from './denMaterial.ts';
import { GLSL_NOISE, GLSL_TORCH, shared } from './shared.ts';

const f = (n: number): string => n.toFixed(2);

/**
 * Things that move about under the ground. Their light is not baked: it comes from the middle of
 * the ceiling of whichever room they are in. `amount` fades them out in crumbs, as if rubbed away.
 */
export const createDollMaterial = (light: DenLighting, amount = { value: 1 }): ShaderMaterial =>
  new ShaderMaterial({
    name: 'doll',
    uniforms: { ...shared, uLamps: { value: light.lamps }, uScreens: { value: light.screens }, uStage: { value: light.stage }, uDims: light.dims, uAmount: amount },
    vertexShader: /* glsl */ `
      attribute vec4 _tint; attribute vec4 _misc;
      varying vec3 vTint; varying vec4 vMisc; varying vec3 vWorld; varying vec3 vN; varying vec3 vLocal;
      void main() {
        vTint = _tint.rgb * _tint.rgb; vMisc = _misc; vLocal = position;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz; vN = mat3(modelMatrix) * normal;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vTint; varying vec4 vMisc; varying vec3 vWorld; varying vec3 vN; varying vec3 vLocal;
      uniform vec3 uLamps, uScreens, uStage; uniform vec4 uDims[${DIMS}]; uniform float uAmount;
      ${GLSL_NOISE} ${GLSL_TORCH}
      const vec4 ROOMS[${DEN_IDS.length}] = vec4[${DEN_IDS.length}](${DEN_IDS.map((id) => `vec4(${f(ROOMS[id].x)}, ${f(ROOMS[id].z)}, ${f(ROOMS[id].r)}, ${f(ROOMS[id].h)})`).join(', ')});
      void main() {
        if (uAmount < 0.999 && vnoise(vLocal.xy * 34.0 + vLocal.z * 27.0) > uAmount * 1.05) discard;
        vec3 n = normalize(vN), toEye = normalize(cameraPosition - vWorld), albedo = vTint;
        vec3 p = vWorld - vec3(0.0, ${f(DENS_Y)}, 0.0);
        int kind = int(vMisc.z * 255.0 + 0.5);
        if (kind == 7) { vec2 d = vec2(vLocal.x + vLocal.y, vLocal.x - vLocal.y) * 6.4, c = floor(d); albedo = mix(albedo, vec3(0.78, 0.2, 0.12), mod(c.x + c.y, 2.0)); }
        else if (kind == 8) albedo = mix(albedo, vec3(0.9, 0.86, 0.75), step(0.5, fract(vLocal.y * 7.0)));
        else if (kind == 5) albedo = mix(albedo, vec3(0.92, 0.87, 0.75), step(0.5, fract(atan(vN.z, vN.x) * 0.955 + 0.25)));
        // Felt: a nap that catches the light at the edges.
        albedo *= 0.9 + 0.16 * vnoise(vLocal.xy * 120.0 + vLocal.z * 90.0) * (1.0 - vMisc.w);
        vec4 room = vec4(p.xz, 1.0, 2.2); float best = 1e3;
        for (int i = 0; i < ${DEN_IDS.length}; i++) { float d = length(p.xz - ROOMS[i].xy) - ROOMS[i].z; if (d < best) { best = d; if (d < 0.6) room = ROOMS[i]; } }
        float dim = 1.0;
        for (int i = 0; i < ${DIMS}; i++) dim *= mix(1.0, uDims[i].w, 1.0 - smoothstep(uDims[i].z, uDims[i].z + 1.2, length(p.xz - uDims[i].xy)));
        // The unfinished room has no lamp, and the vast one hardly any.
        float lit = room.x > 13.7 && room.y < -31.0 ? 0.03 : room.y > 50.0 ? 0.3 : room.x < -19.0 ? 0.45 : 1.0;
        vec3 to = vec3(room.x, room.w * 0.92, room.y) - p; float d2 = dot(to, to);
        float key = max(0.0, dot(n, to * inversesqrt(d2)) * 0.8 + 0.2) * (0.55 + 1.1 / (0.6 + d2 * 0.22));
        float ground = smoothstep(-0.05, 0.5, p.y) * 0.45 + 0.55;
        vec3 color_ = uLamps * lit * dim * (0.3 * (0.75 + 0.25 * n.y) * ground + key * 0.62) + vec3(0.006, 0.007, 0.011);
        if (room.x < -19.0) color_ += uStage * (0.22 + max(0.0, dot(n, normalize(vec3(0.75, 0.6, 0.0)))) * 1.0);
        color_ += torchLight(vWorld, n);
        vec3 c = albedo * color_;
        float fres = pow(1.0 - max(0.0, dot(n, toEye)), 3.0);
        c += color_ * (vMisc.w * (fres * 0.3 + pow(max(0.0, dot(n, normalize(toEye + normalize(to)))), 60.0) * 0.8) + (1.0 - vMisc.w) * fres * 0.1 * albedo);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });

/** Something that is only there in the pictures of certain things. Flat, and darker than the room. */
export const createShadeMaterial = (): ShaderMaterial =>
  new ShaderMaterial({
    name: 'shade', transparent: true,
    vertexShader: 'varying vec3 vN; varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'varying vec3 vN; varying vec3 vW; void main() { float e = max(0.0, dot(normalize(vN), normalize(cameraPosition - vW))); gl_FragColor = vec4(vec3(0.012, 0.012, 0.016), smoothstep(0.05, 0.55, e) * 0.93); }',
  });
