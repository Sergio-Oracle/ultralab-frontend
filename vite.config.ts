import { resolve } from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
  server: { port: 5173, strictPort: true },
  // Deux pages : l'accueil (index.html) et le laboratoire (lab.html).
  build: { rollupOptions: { input: { index: resolve(__dirname, "index.html"), lab: resolve(__dirname, "lab.html") } } },
  test: { environment: "node", include: ["src/**/*.test.ts"] },
});
