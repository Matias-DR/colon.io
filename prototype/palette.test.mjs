import { strict as assert } from "node:assert";
import { hash } from "node:crypto";
import { globSync, readFileSync } from "node:fs";
import { test } from "node:test";

const read = file => readFileSync(new URL(file, import.meta.url), "utf8");

const declarations = css => Array.from(css.matchAll(/(--[\w-]+)\s*:/g), m => m[1]);
const sources = ["palette.css", "materials.css", "theme.css"];
const shared = new Map();
for (const file of sources) {
  for (const name of declarations(read(file))) {
    assert.ok(!shared.has(name), "Duplicate theme role: " + name);
    shared.set(name, file);
  }
}
const literal = /#[\da-f]{3,8}\b|\b0x[\da-f]{6}\b|\b(?:rgba?|hsla?|hwb|(?:ok)?l(?:ab|ch))\(\s*[\d.+-]|\bcolor\(\s*(?:srgb|display-p3)/i;
const utility = /\b(?:bg|text|border|ring|fill|stroke|from|via|to|outline|shadow|decoration|accent)-(?:white|black|(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d+)\b/i;
const paintWord = /(?:^|[;{\s"'])(?:[\w-]*color|background|fill|stroke)\s*[:=]\s*["']?([a-z]+)(?=["';}\s]|$)/gi;
const keyword = /^(?:none|transparent|inherit|initial|currentcolor|canvastext|unset|revert|auto)$/i;

function issues(file, source) {
  const errors = [];
  const css = file.endsWith(".css");
  for (const [i, line] of source.split(/\r?\n/).entries()) {
    const flag = problem => errors.push(file + ":" + (i + 1) + " " + problem);
    const named = Array.from(line.matchAll(paintWord), m => m[1]);
    if (literal.test(line) || utility.test(line) || named.some(name => !keyword.test(name))) {
      flag("use a palette role instead of literal paint");
    }
    if (css && !["theme.css", "materials.css"].includes(file) &&
        /(?:font|font-family):[^;}]*(?:serif|monospace|Grotesk)/i.test(line)) flag("use a shared font");
    const assignments = Array.from(line.matchAll(/setProperty\(\s*["'](--[\w-]+)["']/g), m => m[1]);
    for (const role of [...declarations(line), ...assignments]) {
      if (shared.has(role) && shared.get(role) !== file) flag("shadowed " + role);
    }
  }
  return errors;
}

test("the style guard rejects local colors, utilities, aliases and preset overrides", () => {
  for (const bad of ["color: #123", "fill='rgb(1 2 3)'", "stroke: red", "background: tomato", "bg-blue-500", "text-white",
    "style.setProperty('--primary', value)", "--primary: var(--gold)", "--panel: var(--card)", "color: oklch(0.8 0.1 20)"]) {
    assert.ok(issues("example.css", bad).length, bad);
  }
  assert.deepEqual(issues("example.css", "color: color-mix(in oklab, var(--primary), var(--ink));"), []);
});

test("all web views reuse the shared palette and typography", () => {
  const errors = [];
  const files = globSync("**/*.{css,html,mjs,cjs,js,jsx,tsx,ts}", { cwd: new URL(".", import.meta.url) });
  for (const path of files) {
    const file = path.replaceAll("\\", "/");
    if (file.includes(".test.") || file === "palette.css") continue;
    errors.push(...issues(file, read(file)));
  }
  assert.deepEqual(errors, []);
});

test("game surfaces share repeated gradients and resource edges", () => {
  const seen = new Map();
  for (const file of globSync("**/*.css", { cwd: new URL(".", import.meta.url) })) {
    for (const [, declaration] of read(file).matchAll(/:\s*((?:linear-gradient|radial-gradient|1px solid color-mix)\([^;{}]+\))\s*[;}]/g)) {
      const value = declaration.replace(/\s/g, "");
      assert.ok(!seen.has(value), file + " repeats " + declaration + " from " + seen.get(value));
      seen.set(value, file);
    }
  }
});

test("Lyra b1GM7HHdg retains the dark Mauve / Blue / Amber preset and bold menu", () => {
  const config = JSON.parse(read("../components.json"));
  assert.deepEqual([config.style, config.tailwind.baseColor, config.menuAccent, config.tailwind.css],
    ["radix-lyra", "mauve", "bold", "prototype/theme.css"]);
  // Fingerprint of the pinned registry roles and their aliases, not a second color table.
  assert.match(read("theme.css"), /@import "\.\/palette\.css";/);
  const roles = Array.from(read("palette.css").matchAll(/--([\w-]+):\s*([^;]+);/g),
    ([, name, value]) => name + ":" + value.trim()).sort();
  assert.equal(hash("sha256", roles.join(";")),
    "4aaae6a03b62ecab52191149f4108791a38e5aa407da173ee5100ab2a9ac79ae",
    "Restore the original shadcn variables. Add game roles in materials.css instead.");
});
