import { writeFileSync } from 'node:fs';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import type { Mesh } from './mesher.ts';

/** One named node with one mesh. `light` is the baked light, four channels, square-root encoded 0..1. */
export interface GlbNode {
  name: string;
  mesh: Mesh;
  light?: Float32Array | undefined;
  /** Pivot: vertices are stored relative to it and the node is translated back. */
  pivot?: [number, number, number] | undefined;
  /** Largest geometric error allowed when simplifying, in metres. 0 keeps every vertex. */
  error?: number;
  positionOnly?: boolean;
  /** Keep open edges exactly where they are, for pieces that meet other pieces. */
  lockBorder?: boolean;
}

interface Attribute {
  name: string;
  componentType: number;
  type: string;
  normalized: boolean;
  count: number;
  bytes: Uint8Array;
  min?: number[];
  max?: number[];
}

const FLOAT = 5126, UBYTE = 5121, BYTE = 5120, UINT = 5125, USHORT = 5123;
const u8 = (v: number): number => Math.max(0, Math.min(255, Math.round(v * 255)));
const s8 = (v: number): number => Math.max(-127, Math.min(127, Math.round(v * 127)));

/** Points put in the middle of something flat are there for the light, which nobody has worked out yet. */
const forLight = (m: Mesh): Uint8Array => {
  const n = m.position.length / 3, big = new Uint8Array(n), kept = new Uint8Array(n), p = m.position, wide = 0.0025;
  for (let t = 0; t < m.index.length; t += 3) {
    const [a, b, c] = [m.index[t]! * 3, m.index[t + 1]! * 3, m.index[t + 2]! * 3] as const;
    const ux = p[b]! - p[a]!, uy = p[b + 1]! - p[a + 1]!, uz = p[b + 2]! - p[a + 2]!, vx = p[c]! - p[a]!, vy = p[c + 1]! - p[a + 1]!, vz = p[c + 2]! - p[a + 2]!;
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, area = Math.hypot(x, y, z) || 1;
    for (const i of [a, b, c]) {
      const flat = (x * m.normal[i]! + y * m.normal[i + 1]! + z * m.normal[i + 2]!) / area > 0.995;
      if (!flat) big[i / 3] = 2; else if (area > 2 * wide && big[i / 3] === 0) big[i / 3] = 1;
    }
  }
  for (let i = 0; i < n; i++) kept[i] = big[i] === 1 ? 1 : 0;
  return kept;
};

const simplify = (node: GlbNode, keep: Uint8Array | null = null): Uint32Array => {
  const index = new Uint32Array(node.mesh.index);
  if (!node.error) return index;
  const count = node.mesh.position.length / 3;
  const pos = new Float32Array(node.mesh.position);
  const stride = 10;
  const attr = new Float32Array(count * stride);
  for (let i = 0; i < count; i++) {
    for (let c = 0; c < 3; c++) attr[i * stride + c] = node.mesh.normal[i * 3 + c]!;
    for (let c = 0; c < 3; c++) attr[i * stride + 3 + c] = node.mesh.color[i * 3 + c]!;
    if (node.light) for (let c = 0; c < 4; c++) attr[i * stride + 6 + c] = node.light[i * 4 + c]!;
  }
  const weights = node.positionOnly ? new Array<number>(stride).fill(0) : [0.4, 0.4, 0.4, 1, 1, 1, 1.4, 1.4, 1, 1];
  const [out] = MeshoptSimplifier.simplifyWithAttributes(
    index, pos, 3, attr, stride, weights, keep, 0, node.error, node.lockBorder ? ['ErrorAbsolute', 'LockBorder'] : ['ErrorAbsolute'],
  );
  return out;
};

/** Thin a dense mesh out now, before anything expensive is worked out for each of its vertices. */
export const thin = (node: GlbNode): GlbNode => {
  const index = simplify(node, node.error ? forLight(node.mesh) : null), m = node.mesh, remap = new Map<number, number>();
  const out: Mesh = { position: [], normal: [], color: [], misc: [], index: [] };
  for (const i of index) {
    let j = remap.get(i);
    if (j === undefined) {
      remap.set(i, (j = remap.size));
      out.position.push(...m.position.slice(i * 3, i * 3 + 3)); out.normal.push(...m.normal.slice(i * 3, i * 3 + 3));
      out.color.push(...m.color.slice(i * 3, i * 3 + 3)); out.misc.push(...m.misc.slice(i * 4, i * 4 + 4));
    }
    out.index.push(j);
  }
  return { ...node, mesh: out };
};

/** Positions to a quarter of a millimetre: nobody can tell, and the file is half the size. */
const FINE = 4096;

/** `packed`: compressed. A number says to how many parts of a metre, for what is seen from closer by. */
export const writeGlb = (path: string, nodes: GlbNode[], packed: boolean | number = false): void => {
  const grid = packed === true ? FINE : Number(packed);
  const chunks: Uint8Array[] = [];
  let offset = 0;
  const bufferViews: object[] = [], accessors: object[] = [], meshes: object[] = [], gltfNodes: object[] = [];
  let unpacked = 0;
  const push = (bytes: Uint8Array, target: number, count = 0): number => {
    if (packed) {
      const stride = bytes.length / count, mode = target === 34963 ? 'TRIANGLES' : 'ATTRIBUTES', small = MeshoptEncoder.encodeGltfBuffer(bytes, count, stride, mode), pad = (4 - (small.length % 4)) % 4;
      bufferViews.push({ buffer: 1, byteOffset: unpacked, byteLength: bytes.length, ...(target === 34962 ? { byteStride: stride } : {}), target, extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: offset, byteLength: small.length, byteStride: stride, count, mode } } });
      chunks.push(small, new Uint8Array(pad));
      offset += small.length + pad;
      unpacked += bytes.length + ((4 - (bytes.length % 4)) % 4);
      return bufferViews.length - 1;
    }
    const pad = (4 - (bytes.length % 4)) % 4;
    bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: bytes.length, target });
    chunks.push(bytes, new Uint8Array(pad));
    offset += bytes.length + pad;
    return bufferViews.length - 1;
  };

  for (const node of nodes) {
    const full = simplify(node);
    const remap = new Map<number, number>();
    const order: number[] = [];
    const index = full.map((i) => {
      let j = remap.get(i);
      if (j === undefined) { j = order.length; remap.set(i, j); order.push(i); }
      return j;
    });
    const n = order.length;
    const m = node.mesh;
    const [px, py, pz] = node.pivot ?? [0, 0, 0];
    const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), col = new Uint8Array(n * 4);
    const misc = new Uint8Array(n * 4), light = new Uint8Array(n * 4), uv = new Float32Array(n * 2);
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    order.forEach((i, j) => {
      const p = [m.position[i * 3]! - px, m.position[i * 3 + 1]! - py, m.position[i * 3 + 2]! - pz].map((v) => (packed ? Math.round(v * grid) / grid : v));
      for (let c = 0; c < 3; c++) {
        pos[j * 3 + c] = p[c]!;
        lo[c] = Math.min(lo[c]!, Math.fround(p[c]!)); hi[c] = Math.max(hi[c]!, Math.fround(p[c]!));
        nor[j * 4 + c] = s8(m.normal[i * 3 + c]!);
        // Square-root encoding keeps precision in the darks; the shaders square it back.
        col[j * 4 + c] = u8(Math.sqrt(m.color[i * 3 + c]!));
      }
      col[j * 4 + 3] = 255;
      for (let c = 0; c < 4; c++) {
        misc[j * 4 + c] = u8(m.misc[i * 4 + c]!);
        light[j * 4 + c] = node.light ? u8(node.light[i * 4 + c]!) : 255;
      }
      if (m.uv) { uv[j * 2] = m.uv[i * 2]!; uv[j * 2 + 1] = m.uv[i * 2 + 1]!; }
    });

    const raw = (a: ArrayBufferView): Uint8Array => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
    const attributes: Attribute[] = [
      { name: 'POSITION', componentType: FLOAT, type: 'VEC3', normalized: false, count: n, bytes: raw(pos), min: lo, max: hi },
    ];
    if (!node.positionOnly) {
      attributes.push({ name: 'NORMAL', componentType: BYTE, type: 'VEC3', normalized: true, count: n, bytes: raw(nor) });
      attributes.push({ name: '_TINT', componentType: UBYTE, type: 'VEC4', normalized: true, count: n, bytes: col });
      attributes.push({ name: '_MISC', componentType: UBYTE, type: 'VEC4', normalized: true, count: n, bytes: misc });
      attributes.push({ name: '_LIGHT', componentType: UBYTE, type: 'VEC4', normalized: true, count: n, bytes: light });
      if (m.uv) attributes.push({ name: 'TEXCOORD_0', componentType: FLOAT, type: 'VEC2', normalized: false, count: n, bytes: raw(uv) });
    }
    const prim: Record<string, number> = {};
    for (const a of attributes) {
      const view = push(a.bytes, 34962, a.count);
      if (a.name === 'NORMAL') (bufferViews[view] as { byteStride?: number }).byteStride = 4;
      accessors.push({
        bufferView: view, componentType: a.componentType, count: a.count, type: a.type, normalized: a.normalized,
        ...(a.min ? { min: a.min, max: a.max } : {}),
      });
      prim[a.name] = accessors.length - 1;
    }
    const small = n < 65535;
    const view = push(raw(small ? new Uint16Array(index) : index), 34963, index.length);
    accessors.push({ bufferView: view, componentType: small ? USHORT : UINT, count: index.length, type: 'SCALAR' });
    meshes.push({ name: node.name, primitives: [{ attributes: prim, indices: accessors.length - 1 }] });
    gltfNodes.push({ name: node.name, mesh: meshes.length - 1, translation: [px, py, pz] });
    console.log(`  ${node.name.padEnd(18)} ${String(n).padStart(7)} verts ${String(index.length / 3).padStart(7)} tris`);
  }

  const json = JSON.stringify({
    asset: { version: '2.0', generator: 'ALON model tools' },
    scene: 0,
    scenes: [{ nodes: gltfNodes.map((_, i) => i) }],
    nodes: gltfNodes, meshes, accessors, bufferViews,
    buffers: [{ byteLength: offset }, ...(packed ? [{ byteLength: unpacked, extensions: { EXT_meshopt_compression: { fallback: true } } }] : [])],
    ...(packed ? { extensionsUsed: ['EXT_meshopt_compression'], extensionsRequired: ['EXT_meshopt_compression'] } : {}),
  });
  const text = Buffer.from(json.padEnd(Math.ceil(Buffer.byteLength(json) / 4) * 4, ' '));
  const head = Buffer.alloc(20), binHead = Buffer.alloc(8);
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4);
  head.writeUInt32LE(20 + text.length + 8 + offset, 8);
  head.writeUInt32LE(text.length, 12); head.writeUInt32LE(0x4e4f534a, 16);
  binHead.writeUInt32LE(offset, 0); binHead.writeUInt32LE(0x004e4942, 4);
  const file = Buffer.concat([head, text, binHead, ...chunks]);
  writeFileSync(path, file);
  console.log(`${path}  ${(file.length / 1024).toFixed(0)} KB`);
};
