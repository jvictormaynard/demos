import { defineConfig } from "vite";
// One file next to index.html, so GitHub Pages can serve the folder as it is.
export default defineConfig({
  define: { "process.env.NODE_ENV": '"production"' },
  build: { outDir: ".", emptyOutDir: false, minify: "esbuild", target: "es2022", lib: { entry: "src/main.ts", formats: ["es"], fileName: () => "app.js" }, rollupOptions: { output: { inlineDynamicImports: true } } },
});
