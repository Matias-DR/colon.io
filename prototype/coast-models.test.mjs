import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('the Blender library contains four solid, self-contained miniatures with paintable player pieces', () => {
  const bytes = readFileSync(new URL('./coast-pieces.glb', import.meta.url));
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF');
  const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
  assert.equal(gltf.buffers.length, 1);
  assert.equal(gltf.buffers[0].uri, undefined);
  const colors = gltf.materials.map(m => m.pbrMetallicRoughness.baseColorFactor.join());
  assert.equal(new Set(colors).size, gltf.materials.length, 'each finish exports its own shader color');
  for (const kind of ['settlement', 'city', 'road', 'robber']) {
    const node = gltf.nodes.find(n => n.name === kind);
    const { primitives } = gltf.meshes[node.mesh];
    assert.equal(primitives.some(p => gltf.materials[p.material].name === 'Paint'), kind !== 'robber');
    for (const p of primitives) {
      const { min, max } = gltf.accessors[p.attributes.POSITION];
      assert.ok(max.every((limit, i) => limit > min[i]), kind);
    }
  }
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
