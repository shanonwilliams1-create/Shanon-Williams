import { defineConfig } from "vite";
import { resolve } from "node:path";

// Pass 2 of the build.
// Builds the content script as a single self-contained IIFE file. MV3 content
// scripts cannot use ES module `import` at runtime, so everything the content
// script imports (element-finder, highlighter, etc.) is inlined into content.js.
// emptyOutDir is false so this pass ADDS to the dist/ produced by vite.config.ts.
export default defineConfig({
  root: __dirname,
  publicDir: false,
  build: {
    outDir: resolve(__dirname, "dist"),
    emptyOutDir: false,
    target: "es2020",
    cssCodeSplit: false,
    rollupOptions: {
      input: {
        content: resolve(__dirname, "src/content.ts"),
      },
      output: {
        format: "iife",
        entryFileNames: "content.js",
        assetFileNames: "content.css", // content.css imported by content.ts
        inlineDynamicImports: true,
      },
    },
  },
});
