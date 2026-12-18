import { defineConfig } from "vite";
import { uiAlias, uiBuild, uiPlugins } from "./scripts/ui-build.mjs";

export default defineConfig({
  root: "prototype",
  base: "./",
  resolve: { alias: uiAlias },
  plugins: uiPlugins(),
  build: { ...uiBuild, outDir: "../dist", emptyOutDir: true },
});
