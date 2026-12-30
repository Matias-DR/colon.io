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

test('the maritime carvings have distinct silhouettes and fittings', () => {
  const bytes = readFileSync(new URL('./coast-pieces.glb', import.meta.url));
  const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
  function bounds(kind, finish) {
    const node = gltf.nodes.find(n => n.name === kind);
    const part = gltf.meshes[node.mesh].primitives.find(p => gltf.materials[p.material].name === finish);
    assert.ok(part, kind + ' missing ' + finish);
    return gltf.accessors[part.attributes.POSITION];
  }
  const span = (part, axis) => part.max[axis] - part.min[axis];
  const hat = bounds('robber', 'Tricorn');
  assert.ok(span(hat, 0) > 2 * span(hat, 1), 'wide folded brim');
  assert.ok(bounds('robber', 'Cutlass').max[1] > hat.min[1], 'saber raised beside the hat');
  const musket = bounds('troop', 'Gunmetal');
  assert.ok(musket.max[1] > bounds('troop', 'Shako').max[1], 'musket clears the cap');
  assert.ok(bounds('settlement', 'Pilings').min[1] < bounds('settlement', 'Plaster').min[1]);
  assert.ok(bounds('city', 'Beacon').min[1] > bounds('city', 'Limestone').max[1]);
  const deck = bounds('road', 'Paint');
  assert.ok(span(deck, 0) > 3 * span(deck, 2), 'long timber walkway');
  assert.ok(deck.max[1] > bounds('road', 'Planking').max[1], 'paint on top of the dock');
  assert.ok(bounds('road', 'Pilings').max[1] > deck.max[1]);
});

for (const kind of ['pirate', 'troop', 'settlement', 'city', 'road']) {
  test(kind + ' has a square transparent lossless WebP miniature', () => {
    const bytes = readFileSync(new URL('./coast-' + kind + '.webp', import.meta.url));
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
    assert.equal(bytes.toString('ascii', 8, 16), 'WEBPVP8L');
    assert.equal(bytes[20], 0x2f);
    const header = bytes.readUInt32LE(21);
    assert.equal((header & 0x3fff) + 1, 256);
    assert.equal(((header >>> 14) & 0x3fff) + 1, 256);
    assert.equal((header >>> 28) & 1, 1);
  });
}
