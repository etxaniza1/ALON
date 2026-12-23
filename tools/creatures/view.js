// A turntable for the creatures: every clip, from two sides, at even moments. Used by view.ts.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const W = 260, H = 330;
const gl = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
document.body.append(gl.domElement);

window.show = async (url, clip, frames) => {
  const gltf = await loader.loadAsync(url), scene = new THREE.Scene(), root = gltf.scene;
  scene.background = new THREE.Color(0x8fa3b0);
  const sun = new THREE.DirectionalLight(0xffffff, 2.6);
  sun.position.set(2, 3, 2);
  scene.add(root, sun, new THREE.HemisphereLight(0xcfe4ff, 0x6b7a4a, 1.5));
  root.traverse((o) => { o.frustumCulled = false; });
  root.updateWorldMatrix(true, true);
  const box = new THREE.Box3().setFromObject(root), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
  let vertices = 0, triangles = 0; const bones = [], textures = [];
  root.traverse((o) => {
    if (o.isBone) bones.push(o.name);
    if (o.isMesh) { vertices += o.geometry.attributes.position.count; triangles += (o.geometry.index?.count ?? 0) / 3; for (const k of ['map', 'normalMap', 'roughnessMap']) if (o.material[k]) textures.push(`${k} ${o.material[k].image.width}`); }
  });
  const info = { size: size.toArray().map((v) => +v.toFixed(2)), vertices, triangles, bones, textures, clips: gltf.animations.map((a) => `${a.name} ${a.duration.toFixed(2)}s ${a.tracks.length}`) };
  const views = [0.35, 1.9], animation = gltf.animations[clip];
  gl.setSize(W * frames, H * views.length);
  gl.setScissorTest(true);
  const mixer = new THREE.AnimationMixer(root);
  if (animation) mixer.clipAction(animation).play();
  const r = Math.max(size.x, size.y, size.z) * 0.62, camera = new THREE.OrthographicCamera(-r * W / H, r * W / H, r, -r, 0.01, 100);
  for (let i = 0; i < frames; i++) {
    if (animation) mixer.setTime((animation.duration * i) / frames);
    views.forEach((a, v) => {
      camera.position.set(mid.x + Math.sin(a) * 10, mid.y + 1.5, mid.z + Math.cos(a) * 10);
      camera.lookAt(mid);
      const rect = [W * i, H * (views.length - 1 - v), W, H];
      gl.setViewport(...rect); gl.setScissor(...rect);
      gl.render(scene, camera);
    });
  }
  return info;
};
window.ready = true;
