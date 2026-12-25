import { Color, DoubleSide, Matrix4, ShaderMaterial, type Texture, type Vector3 } from 'three';
import { HAND_INK, type HandInk } from './handInk.ts';
import { GLSL_NOISE, GLSL_SURFACES, GLSL_TORCH, SUN_DIRECTION, shared } from './shared.ts';

/** Small things, in the hand or lying about. `around` is the light of wherever they are. */
export const createToolMaterial = (around = new Color(1, 0.98, 0.93), from = SUN_DIRECTION): ShaderMaterial =>
  new ShaderMaterial({
    name: 'tool',
    uniforms: { ...shared, uAround: { value: around }, uFrom: { value: from }, uOwn: { value: 0 } },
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
      uniform vec3 uAround, uFrom; uniform float uOwn;
      ${GLSL_NOISE} ${GLSL_SURFACES} ${GLSL_TORCH}
      void main() {
        vec3 n = normalize(vN), toEye = normalize(cameraPosition - vWorld), albedo = vTint, l = normalize(uFrom);
        int kind = int(vMisc.z * 255.0 + 0.5);
        if (kind == 5) albedo = mix(albedo, vec3(0.92, 0.87, 0.75), step(0.5, fract(atan(vLocal.z, vLocal.x) * 0.955 + 0.25)));
        else if (kind == 7) { vec2 d = vec2(vLocal.x + vLocal.y, vLocal.x - vLocal.y) * 6.4, c = floor(d); albedo = mix(albedo, vec3(0.78, 0.2, 0.12), mod(c.x + c.y, 2.0)); }
        else if (kind == 6 || kind == 16) albedo *= woodGrain(vLocal.x, vLocal.yz);
        else if (kind == 19) albedo *= woodGrain(vLocal.y, vLocal.xz);
        else if (kind == 20) albedo *= woodGrain(vLocal.z, vLocal.xy);
        else if (kind == 17) { vec2 t = vec2(vLocal.x + vLocal.z, vLocal.y) * 900.0; albedo *= mix(0.8 + 0.35 * abs(sin(t.x) * sin(t.y)), 0.94, smoothstep(0.6, 2.4, max(fwidth(t.x), fwidth(t.y)))); }
        else if (kind == 24) {
          // Hide: small, uneven pebbles, that show only from close by.
          vec3 t = vLocal * 620.0;
          albedo *= 1.0 + 0.5 * (1.0 - smoothstep(0.5, 1.6, length(fwidth(t)))) * (pebbles(t) - 0.5);
        }
        vec3 light = uAround * (0.42 + 0.16 * n.y + 0.72 * max(0.0, dot(n, l)));
        light += torchLight(vWorld, n);
        float fres = pow(1.0 - max(0.0, dot(n, toEye)), 3.0), shine = pow(max(0.0, dot(n, normalize(toEye + l))), 70.0);
        vec3 r = reflect(-toEye, n);
        // What is lit from one side holds a small picture of where that light comes from.
        vec3 c = kind == 18
          ? (uAround * 1.05 + torchLight(vWorld, n)) * mix(albedo, vec3(1.0), fres * 0.5) * (0.12 + metalSees(r, vMisc.w, 0.0) + 0.9 * shine)
          : albedo * light + light * vMisc.w * (0.2 * fres + 0.5 * shine + 0.07 * smoothstep(0.25, 0.6, r.y));
        if (kind == 25) c += uAround * vec3(0.16, 0.24, 0.42) * (0.25 + 0.75 * smoothstep(-0.2, 0.7, r.y + r.x * 0.4));
        c += vec3(1.0, 0.9, 0.66) * vMisc.x * uOwn * 2.5;
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });

/** The player's hands and sleeves around what they hold, in the same light as that. */
export const createHandMaterial = (map: Texture | null, around: Color, from: Vector3, ink: HandInk): ShaderMaterial =>
  new ShaderMaterial({
    name: 'hand',
    side: DoubleSide,
    uniforms: { uMap: { value: map }, uAround: { value: around }, uFrom: { value: from }, uSpade: ink.spade, uTattoo: ink.tattoo },
    vertexShader: /* glsl */ `
      #include <common>
      #include <skinning_pars_vertex>
      attribute vec3 hand; varying vec2 vUv; varying vec3 vN, vWorld, vHand;
      void main() {
        #include <skinbase_vertex>
        #include <beginnormal_vertex>
        #include <skinnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        vUv = uv; vHand = hand; vN = mat3(modelMatrix) * objectNormal; vWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vN, vWorld, vHand; uniform sampler2D uMap; uniform vec3 uAround, uFrom;
      ${HAND_INK}
      void main() {
        vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
        // Darker where it turns away, so that one finger can be told from the next.
        float edge = smoothstep(0.0, 0.75, max(0.0, dot(n, normalize(cameraPosition - vWorld))));
        vec3 skin = texture2D(uMap, vUv).rgb; float ink = inkOn(vHand);
        gl_FragColor = vec4(mix(skin, vec3(0.004, 0.003, 0.006), ink) * uAround * mix(0.42, 1.06, edge) * (0.5 + 0.16 * n.y + 0.72 * max(0.0, dot(n, normalize(uFrom)))), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });

/** A picture on a small surface: a print coming up out of nothing, or the glass of the mirror. */
export const createPictureMaterial = (map: Texture | null, kind: 'print' | 'glass', around: Color): ShaderMaterial =>
  new ShaderMaterial({
    name: kind,
    uniforms: { uMap: { value: map }, uShown: { value: 0 }, uAround: { value: around }, uPicture: { value: new Matrix4() }, uTime: shared.uTime, uBroken: { value: 0 }, uStruck: { value: 0 }, uFlash: { value: 0 }, uGlow: { value: new Color(1, 0.9, 0.7) } },
    // Where each point of the glass is in the picture seen from behind it. Broken, its pieces hang loose, and none quite agrees with the next.
    vertexShader: /* glsl */ `
      attribute vec3 shard; varying vec2 vUv; varying vec4 vIn; uniform mat4 uPicture; uniform float uBroken, uTime, uStruck;
      void main() {
        vUv = uv;
        float t = uTime * 1.1 + shard.z * 37.0, a = uBroken * (0.03 * sin(t) + uStruck * 0.16 * sin(t * 9.0)), c = cos(a), s = sin(a);
        vec3 p = position; vec2 d = p.xy - shard.xy;
        p.xy = shard.xy * (1.0 + uBroken * 0.06 * uStruck) + vec2(c * d.x - s * d.y, s * d.x + c * d.y);
        p.z += uBroken * (0.0022 + 0.0014 * sin(t * 0.8) + 0.007 * uStruck * shard.z);
        vIn = uPicture * vec4(p, 1.0);
        vIn.xy += uBroken * 0.045 * vec2(cos(shard.z * 91.0), sin(shard.z * 91.0)) * vIn.w;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: kind === 'print'
      ? /* glsl */ `
        varying vec2 vUv; uniform sampler2D uMap; uniform float uShown; uniform vec3 uAround;
        void main() {
          vec3 c = texture2D(uMap, vUv).rgb; float g = dot(c, vec3(0.3, 0.55, 0.15));
          // Shapes first, then their colours.
          vec3 early = mix(vec3(0.16, 0.19, 0.17), vec3(g) * vec3(1.05, 1.0, 0.85), smoothstep(0.1, 0.6, uShown));
          gl_FragColor = vec4(mix(early, c * vec3(1.04, 1.0, 0.92), smoothstep(0.45, 1.0, uShown)) * (0.35 + 0.65 * min(vec3(1.0), uAround * 1.2)), 1.0);
          #include <colorspace_fragment>
        }`
      : /* glsl */ `
        varying vec2 vUv; varying vec4 vIn; uniform sampler2D uMap; uniform float uShown, uBroken, uFlash; uniform vec3 uAround, uGlow;
        void main() {
          vec2 q = vIn.xy / vIn.w;
          vec3 c = texture2D(uMap, clamp(q, -1.0, 1.0) * 0.5 + 0.5).rgb;
          float edge = mix(smoothstep(0.5, 0.43, length(vUv - 0.5)), 1.0, uBroken);
          gl_FragColor = vec4(mix(uAround * vec3(0.3, 0.34, 0.36) * (0.8 + 0.5 * vUv.y), c * vec3(0.93, 0.97, 0.95), uShown) * mix(0.6, 1.0, edge)
            + uBroken * vUv.x * uAround * 0.22 + uGlow * uFlash, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
  });
