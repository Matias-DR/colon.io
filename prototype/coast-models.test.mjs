import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('the Blender library contains four solid, self-contained miniatures with paintable player pieces', () => {
  const bytes = readFileSync(new URL('./coast-pieces.glb', import.meta.url));
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF');
  const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
  assert.equal(gltf.buffers.length, 1);
  assert.equal(gltf.buffers[0].uri, undefined);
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
