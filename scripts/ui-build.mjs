import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";

// Both distributions must compile the same component sources and theme.
export const uiAlias = { "@": fileURLToPath(new URL("../prototype", import.meta.url)) };
const fontLicense = readFileSync(new URL(import.meta.resolve("@fontsource-variable/space-grotesk/LICENSE")), "utf8");
export const fontNotice = `/*!\n${fontLicense}\n*/\n`;
export const uiPlugins = () => [{
  name: "space-grotesk-notice",
  enforce: "pre",
  transform(css, id) {
    if (id.endsWith("/prototype/theme.css")) return fontNotice + css;
  },
}, tailwindcss()];

export const uiBuild = {
  rolldownOptions: {
    onwarn(warning, log) {
      // Both targets run entirely in the browser. No server-component boundary is needed.
      if (warning.code === "MODULE_LEVEL_DIRECTIVE" && warning.message.includes('"use client"')) return;
      log(warning);
    },
  },
};
