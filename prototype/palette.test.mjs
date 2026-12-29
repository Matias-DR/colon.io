import { strict as assert } from "node:assert";
import { hash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = file => readFileSync(new URL(file, import.meta.url), "utf8");

test("Lyra b1GM7HHdg retains the dark Mauve / Blue / Amber preset and bold menu", () => {
  const config = JSON.parse(read("../components.json"));
  assert.deepEqual([config.style, config.tailwind.baseColor, config.menuAccent, config.tailwind.css],
    ["radix-lyra", "mauve", "bold", "prototype/theme.css"]);
  // Fingerprint of the pinned registry roles and their aliases, not a second color table.
  const roles = Array.from(read("palette.css").matchAll(/--([\w-]+):\s*([^;]+);/g),
    ([, name, value]) => name + ":" + value.trim()).sort();
  assert.equal(hash("sha256", roles.join(";")),
    "4aaae6a03b62ecab52191149f4108791a38e5aa407da173ee5100ab2a9ac79ae",
    "Restore the original shadcn variables. Add game roles in materials.css instead.");
});
