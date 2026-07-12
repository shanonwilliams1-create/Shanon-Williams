import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";

// Pass 1 of the build.
// Builds the side panel (React) and the background service worker as ES modules.
// The content script is built separately (see vite.content.config.ts) because
// MV3 content scripts must be a single self-contained file, not an ES module.
export default defineConfig({
  root: __dirname,
  publicDir: resolve(__dirname, "public"), // copies public/ (manifest.json, icons) into dist/
  plugins: [react()],
  build: {
    outDir: resolve(__dirname, "dist"),
    emptyOutDir: true, // this pass runs first and clears dist
    target: "es2020",
    modulePreload: false,
    rollupOptions: {
      input: {
        background: resolve(__dirname, "src/background.ts"),
        sidepanel: resolve(__dirname, "src/sidepanel/index.html"),
      },
      output: {
        entryFileNames: "[name].js",
        chunkFileNames: "assets/[name]-[hash].js",
        assetFileNames: "assets/[name]-[hash][extname]",
      },
    },
  },
});
