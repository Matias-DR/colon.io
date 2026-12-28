import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('the Blender library contains five solid, self-contained miniatures with paintable player pieces', () => {
  const bytes = readFileSync(new URL('./coast-pieces.glb', import.meta.url));
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF');
  const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
  assert.equal(gltf.buffers.length, 1);
  assert.equal(gltf.buffers[0].uri, undefined);
  const colors = gltf.materials.map(m => m.pbrMetallicRoughness.baseColorFactor.join());
  assert.equal(new Set(colors).size, gltf.materials.length, 'each finish exports its own shader color');
  for (const kind of ['settlement', 'city', 'road', 'robber', 'troop']) {
    const node = gltf.nodes.find(n => n.name === kind);
    assert.ok(node, `missing miniature: ${kind}`);
    const { primitives } = gltf.meshes[node.mesh];
    assert.equal(primitives.some(p => gltf.materials[p.material].name === 'Paint'), kind !== 'robber');
    for (const p of primitives) {
      const { min, max } = gltf.accessors[p.attributes.POSITION];
      assert.ok(max.every((limit, i) => limit > min[i]), kind);
    }
  }
});

test('the troop helmet has two red lenses separated by a solid bridge', () => {
  const bytes = readFileSync(new URL('./coast-pieces.glb', import.meta.url));
  const end = 20 + bytes.readUInt32LE(12);
  const gltf = JSON.parse(bytes.toString('utf8', 20, end));
  const node = gltf.nodes.find(n => n.name === 'troop');
  const lenses = gltf.meshes[node.mesh].primitives.find(p => gltf.materials[p.material].name === 'Crimson lenses');
  assert.ok(lenses, 'missing red lenses');
  const [r, g, b] = gltf.materials[lenses.material].pbrMetallicRoughness.baseColorFactor;
  assert.ok(r > g && r > b);
  const offset = accessor => end + 8 + (gltf.bufferViews[accessor.bufferView].byteOffset ?? 0) + (accessor.byteOffset ?? 0);
  const positions = gltf.accessors[lenses.attributes.POSITION];
  const stride = gltf.bufferViews[positions.bufferView].byteStride ?? 12;
  const indices = gltf.accessors[lenses.indices];
  const width = {5121:1, 5123:2, 5125:4}[indices.componentType];
  const x = i => bytes.readFloatLE(offset(positions) + bytes.readUIntLE(offset(indices) + i * width, width) * stride);
  const sides = new Set();
  for (let i = 0; i < indices.count; i += 3) {
    const face = [x(i), x(i + 1), x(i + 2)];
    assert.ok(face.every(v => v < -.03) || face.every(v => v > .03), 'no lens crosses the nose');
    sides.add(Math.sign(face[0]));
  }
  assert.equal(sides.size, 2);
});

test('the robber is an armored green orc with ivory tusks and a red crest', () => {
  const bytes = readFileSync(new URL('./coast-pieces.glb', import.meta.url));
  const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
  const node = gltf.nodes.find(n => n.name === 'robber');
  const materials = gltf.meshes[node.mesh].primitives.map(p => gltf.materials[p.material].name);
  for (const name of ['Orc skin', 'Tusk ivory', 'Battered iron', 'War crest']) {
    assert.ok(materials.includes(name), `missing ${name}`);
  }
});

test('the orc fallback is a square transparent lossless WebP', () => {
  const bytes = readFileSync(new URL('./coast-orc.webp', import.meta.url));
  assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
  assert.equal(bytes.toString('ascii', 8, 16), 'WEBPVP8L');
  assert.equal(bytes[20], 0x2f);
  const header = bytes.readUInt32LE(21);
  assert.equal((header & 0x3fff) + 1, 256);
  assert.equal(((header >>> 14) & 0x3fff) + 1, 256);
  assert.equal((header >>> 28) & 1, 1);
});
