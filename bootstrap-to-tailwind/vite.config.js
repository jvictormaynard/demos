import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss()],
  // The page is served from the folder itself, so the source page has its own name.
  build: { outDir: "site", rollupOptions: { input: "app.html" } },
});
