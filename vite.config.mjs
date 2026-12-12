import { defineConfig } from "vite";
import { uiAlias, uiBuild, uiPlugins } from "./scripts/ui-build.mjs";

export default defineConfig(({ mode }) => ({
  root: "prototype",
  base: "./",
  resolve: { alias: uiAlias },
  plugins: [...uiPlugins(), ...(mode === "vercel" && process.env.VERCEL_ENV === "production" ? [{
    name: "private-room-production-entry",
    transformIndexHtml: () => [{
      tag: "meta", attrs: { name: "riskon-room-service", content: "enabled" }, injectTo: "head",
    }],
  }] : [])],
  build: { ...uiBuild, outDir: "../dist", emptyOutDir: true },
}));
