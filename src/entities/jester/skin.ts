import { BufferAttribute, MeshBasicMaterial, Vector4, type MeshLambertMaterial, type SkinnedMesh, type Vector2 } from 'three';

/** His skin is almost black: what tells one shape of it from another is the light that runs along its edges. */
/** Where there is still ink on him: how high the floor is, and how far above it he is wet. */
export interface Wet { value: Vector2 }
export const polish = (m: MeshLambertMaterial, wet: Wet): MeshLambertMaterial => {
  const dress = m.onBeforeCompile;
  m.onBeforeCompile = (s, gl) => {
    dress(s, gl);
    s.uniforms.uWet = wet;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec2 uWet;');
    s.fragmentShader = s.fragmentShader.replace('outgoingLight = applyAir(', `
      vec3 toEye = normalize(cameraPosition - vWorld);
      float edge = pow(1.0 - max(0.0, dot(nWorld, toEye)), 3.0), gloss = pow(max(0.0, dot(nWorld, normalize(toEye + normalize(vec3(-0.35, 0.85, 0.4))))), 14.0);
      outgoingLight += roomLight * (0.1 * edge + 0.14 * gloss) * vec3(1.0, 0.96, 0.92) * uIndoors;
      // It runs down off him in streaks.
      float across = vWorld.x * 31.0 + vWorld.z * 23.0, streak = 0.09 * sin(across) + 0.07 * sin(across * 2.3 + 1.7) + 0.04 * sin(across * 5.1), inked = 1.0 - smoothstep(-0.02, 0.02, vWorld.y - uWet.x - uWet.y - streak);
      outgoingLight = mix(outgoingLight, vec3(0.004, 0.003, 0.006) + roomLight * (0.12 * edge + 0.7 * pow(gloss, 3.5)), inked);
      outgoingLight = applyAir(`);
  };
  m.customProgramCacheKey = () => 'body-polished';
  return m;
};

/** How his lids lie over each eye, his right and his left: how far up it is open, how much more inside than outside, and how far down. */
export interface Lids { right: { value: Vector4 }; left: { value: Vector4 } }

/** His eyes are the same in any light, and all that his lids leave of them. */
export const createEyes = (mesh: SkinnedMesh): { material: MeshBasicMaterial; lids: Lids } => {
  const { position } = mesh.geometry.attributes, n = position!.count, out = new Float32Array(n * 3);
  let low = Infinity, high = -Infinity;
  for (let i = 0; i < n; i++) { low = Math.min(low, position!.getX(i)); high = Math.max(high, position!.getX(i)); }
  const middle = (low + high) / 2;
  for (const side of [-1, 1]) {
    const box = [Infinity, -Infinity, Infinity, -Infinity];
    for (let i = 0; i < n; i++) {
      const x = position!.getX(i), y = position!.getY(i);
      if ((x > middle ? 1 : -1) !== side) continue;
      box[0] = Math.min(box[0]!, x); box[1] = Math.max(box[1]!, x); box[2] = Math.min(box[2]!, y); box[3] = Math.max(box[3]!, y);
    }
    for (let i = 0; i < n; i++) {
      const x = position!.getX(i), y = position!.getY(i);
      if ((x > middle ? 1 : -1) === side) {
        // The ball is round, and what shows of it is a slit across it, higher outside: along that, and across.
        const along = (side * ((2 * (x - box[0]!)) / (box[1]! - box[0]!) - 1) - 0.33) / 0.54, up = (2 * (y - box[2]!)) / (box[3]! - box[2]!) - 1;
        out.set([along, (up + 0.33 - 0.28 * along) / 0.27, side], i * 3);
      }
    }
  }
  mesh.geometry.setAttribute('eye', new BufferAttribute(out, 3));
  const lids: Lids = { right: { value: new Vector4(1, 0, 1, 0) }, left: { value: new Vector4(1, 0, 1, 0) } }, material = new MeshBasicMaterial({ color: 0xffffff });
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uRight: lids.right, uLeft: lids.left });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 eye; varying vec3 vEye;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEye = eye;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vEye; uniform vec4 uRight, uLeft;').replace('#include <opaque_fragment>', `
      vec4 lid = vEye.z < 0.0 ? uRight : uLeft;
      float w = max(fwidth(vEye.y), 0.02), bow = pow(max(0.0, 1.0 - vEye.x * vEye.x), 0.65), over = vEye.y - (lid.x - lid.y * vEye.x) * bow, under = -lid.z * bow - vEye.y, shut = max(over, under);
      // The edge of a lid catches a little of what the eye gives.
      outgoingLight = mix(outgoingLight, vec3(0.012, 0.011, 0.014) + vec3(0.09, 0.085, 0.08) * exp(-max(0.0, shut) * 6.0), smoothstep(-w, w, shut));
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => 'jester-eyes';
  return { material, lids };
};
