import { Color, DoubleSide, Matrix4, ShaderMaterial, type Texture, type Vector3 } from 'three';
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
export const createHandMaterial = (map: Texture | null, around: Color, from: Vector3): ShaderMaterial =>
  new ShaderMaterial({
    name: 'hand',
    side: DoubleSide,
    uniforms: { uMap: { value: map }, uAround: { value: around }, uFrom: { value: from } },
    vertexShader: /* glsl */ `
      #include <common>
      #include <skinning_pars_vertex>
      varying vec2 vUv; varying vec3 vN, vWorld;
      void main() {
        #include <skinbase_vertex>
        #include <beginnormal_vertex>
        #include <skinnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        vUv = uv; vN = mat3(modelMatrix) * objectNormal; vWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vN, vWorld; uniform sampler2D uMap; uniform vec3 uAround, uFrom;
      void main() {
        vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
        // Darker where it turns away, so that one finger can be told from the next.
        float edge = smoothstep(0.0, 0.75, max(0.0, dot(n, normalize(cameraPosition - vWorld))));
        gl_FragColor = vec4(texture2D(uMap, vUv).rgb * uAround * mix(0.42, 1.06, edge) * (0.5 + 0.16 * n.y + 0.72 * max(0.0, dot(n, normalize(uFrom)))), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });

/** A picture on a small surface: a print coming up out of nothing, or the glass of the mirror. */
export const createPictureMaterial = (map: Texture | null, kind: 'print' | 'glass', around: Color): ShaderMaterial =>
  new ShaderMaterial({
    name: kind,
    uniforms: { uMap: { value: map }, uShown: { value: 0 }, uAround: { value: around }, uPicture: { value: new Matrix4() }, uTime: shared.uTime, uBroken: { value: 0 }, uPull: { value: 0 }, uFull: { value: 0 }, uFlash: { value: 0 }, uGlow: { value: new Color(1, 0.9, 0.7) } },
    // Where each point of the glass is in the picture seen from behind it. Broken, its pieces hang loose, and none quite agrees with the next.
    vertexShader: /* glsl */ `
      attribute vec3 shard; varying vec2 vUv; varying vec4 vIn; uniform mat4 uPicture; uniform float uBroken, uTime, uPull, uFull;
      void main() {
        vUv = uv;
        float t = uTime * 1.1 + shard.z * 37.0, a = uBroken * (0.03 * sin(t) + uPull * 0.16 * sin(t * 3.0)), c = cos(a), s = sin(a);
        vec3 p = position; vec2 d = p.xy - shard.xy;
        p.xy = shard.xy * (1.0 - uBroken * 0.1 * uPull * (1.0 - uFull)) + vec2(c * d.x - s * d.y, s * d.x + c * d.y);
        p.z += uBroken * (0.0022 + 0.0014 * sin(t * 0.8) + 0.007 * uPull * shard.z);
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
        varying vec2 vUv; varying vec4 vIn; uniform sampler2D uMap; uniform float uShown, uBroken, uPull, uFull, uFlash; uniform vec3 uAround, uGlow;
        void main() {
          // Taken in, it all runs towards the middle; and once it is in there, it stays as it was.
          vec2 q = vIn.xy / vIn.w; float far = length(q), run = uPull * (1.0 - uFull), a = run * 2.6 * max(0.0, 1.0 - far);
          q = mat2(cos(a), sin(a), -sin(a), cos(a)) * q * (1.0 + run * 1.3 * far);
          vec3 c = texture2D(uMap, clamp(q, -1.0, 1.0) * 0.5 + 0.5).rgb;
          c *= 1.0 - run * smoothstep(0.1, 1.0, far) * 0.92;
          c = mix(c, c * 0.45 + uGlow * (0.12 + 0.5 * smoothstep(0.9, 0.0, far)), uFull);
          float edge = mix(smoothstep(0.5, 0.43, length(vUv - 0.5)), 1.0, uBroken);
          gl_FragColor = vec4(mix(uAround * vec3(0.3, 0.34, 0.36) * (0.8 + 0.5 * vUv.y), c * vec3(0.93, 0.97, 0.95), uShown) * mix(0.6, 1.0, edge)
            + uBroken * vUv.x * (uAround * 0.22 + uGlow * (0.7 * uPull + 0.5 * uFull)) + uGlow * uFlash, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
  });
