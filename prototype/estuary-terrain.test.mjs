import assert from "node:assert/strict";
import { test } from "node:test";
import { estuaryVersion, generateEstuary } from "./estuary-terrain.mjs";

test("the versioned estuary regenerates its axial tiles without drawing match randomness", () => {
  const originalRandom = Math.random;
  Math.random = () => { throw new Error("Terrain must not consume match randomness"); };
  try {
    const board = generateEstuary();
    assert.equal(estuaryVersion, "estuary-v1");
    assert.deepEqual(board, generateEstuary());
    assert.notDeepEqual(board, generateEstuary("terrain-test"));
    assert.ok(board.length > 700 && board.length <= 1200);
    assert.equal(new Set(board.map(({ q, r }) => `${q}:${r}`)).size, board.length);
    assert.deepEqual([...new Set(board.map(({ biome }) => biome))].sort(),
      ["channel", "deep", "forest", "grass", "marsh", "ridge", "shoal"]);
    assert.ok(board.every(({ variant }) => variant >= 0 && variant < 3));
  } finally {
    Math.random = originalRandom;
  }
});

test("the authored estuary keeps its ford shelf, ferry channel and dry ridge", () => {
  for (const seed of [undefined, "terrain-test", "another-seed"]) {
    const cells = generateEstuary(seed);
    const biomeAt = (x, y) => cells.reduce((closest, cell) => {
      const distance = ({ x: cx, y: cy }) => (cx - x) ** 2 + (cy - y) ** 2;
      return distance(cell) < distance(closest) ? cell : closest;
    }).biome;
    assert.ok(["shoal", "marsh"].includes(biomeAt(320, 58)), "An intertidal shelf under the ford");
    assert.ok(["deep", "channel"].includes(biomeAt(320, 122)), "Water under the ferry");
    assert.ok(["grass", "forest", "ridge"].includes(biomeAt(320, 186)), "Dry terrain under the road");
    for (const [x, y] of [[65, 50], [65, 122], [65, 194], [153, 122], [491, 122]]) {
      assert.ok(["grass", "forest", "ridge"].includes(biomeAt(x, y)), `Dry landmark at ${x}, ${y}`);
    }
  }
});
