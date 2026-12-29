import { MeshLambertMaterial, type Mesh, type MeshStandardMaterial } from 'three';
import { GLSL_AIR, GLSL_CLOUD_SHADE, GLSL_NOISE, GLSL_TORCH, shared } from './shared.ts';

/** What was made in Blender for the meadow, with its own pictures: its colour, and which way its surface looks. How much it shines goes with the second. */
export const createHintMaterial = (made: Mesh): MeshLambertMaterial => {
  const { map, normalMap } = made.material as MeshStandardMaterial, m = new MeshLambertMaterial({ map, normalMap });
  for (const t of [map, normalMap]) if (t) t.anisotropy = 4;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorld; varying float vUp;')
      .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
        vec4 standing = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          standing = instanceMatrix * standing;
        #endif
        vWorld = (modelMatrix * standing).xyz; vUp = position.y;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWorld; varying float vUp; uniform float uNight;\n${GLSL_NOISE} ${GLSL_AIR} ${GLSL_CLOUD_SHADE} ${GLSL_TORCH}`)
      .replace('#include <normal_fragment_maps>', /* glsl */ `
        vec3 look = texture2D(normalMap, vNormalMapUv).xyz;
        float gloss = look.z;
        look.xy = look.xy * 2.0 - 1.0;
        normal = normalize(tbn * vec3(look.xy, sqrt(max(0.05, 1.0 - dot(look.xy, look.xy)))));`)
      .replace('#include <lights_fragment_end>', /* glsl */ `#include <lights_fragment_end>
        {
          reflectedLight.directDiffuse *= cloudShade(vWorld.xz);
          vec3 n = inverseTransformDirection(normal, viewMatrix), toEye = normalize(cameraPosition - vWorld), away = reflect(-toEye, n);
          float day = 1.0 - uNight, sun = pow(max(0.0, dot(away, normalize(vec3(0.42, 0.74, 0.52)))), 8.0 + 60.0 * gloss), rim = pow(1.0 - max(0.0, dot(n, toEye)), 4.0);
          // The sun on it, and a little of the sky and of the lawn.
          reflectedLight.directDiffuse *= 1.0 + 2.2 * sun * gloss;
          reflectedLight.directDiffuse += vec3(1.0, 0.96, 0.88) * sun * gloss * gloss * 0.35 * day * step(0.001, dot(reflectedLight.directDiffuse, vec3(1.0)));
          reflectedLight.indirectDiffuse += mix(vec3(0.1, 0.2, 0.04), vec3(0.42, 0.6, 0.85), smoothstep(-0.1, 0.25, away.y)) * gloss * gloss * (0.1 + 0.5 * rim) * day;
          reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.07, 0.13, 0.03) * max(0.0, -n.y * 0.5 + 0.5) * smoothstep(2.0, 0.0, vUp) * day;
          reflectedLight.indirectDiffuse += diffuseColor.rgb * torchLight(vWorld, n);
        }`)
      .replace('#include <opaque_fragment>', 'outgoingLight = applyAir(outgoingLight, distance(vWorld, cameraPosition));\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'hint';
  return m;
};
