import { defineConfig } from "vite";

export default defineConfig(({ mode }) => ({
  root: "prototype",
  base: "./",
  plugins: mode === "vercel" && process.env.VERCEL_ENV === "production" ? [{
    name: "private-room-production-entry",
    transformIndexHtml: () => [{
      tag: "meta", attrs: { name: "riskon-room-service", content: "enabled" }, injectTo: "head",
    }],
  }] : [],
  build: { outDir: "../dist", emptyOutDir: true },
}));
