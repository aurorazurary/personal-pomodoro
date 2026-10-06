import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";

export default defineConfig({
  plugins: [react()],
  // Always the same address. The browser keys saved data and permissions (notifications, location)
  // to protocol + host + port, so a different port would look like a brand-new site.
  // strictPort: fail loudly if 5173 is taken instead of silently moving to 5174.
  server: { port: 5173, strictPort: true },
  preview: { port: 5173, strictPort: true },
  // MapLibre loads its own web worker by a relative URL; Vite's dependency pre-bundling breaks it.
  optimizeDeps: { exclude: ["maplibre-gl"] },
  // The MapLibre worker (see PlaceMap.tsx) imports shared chunks, which needs ES-module workers.
  worker: { format: "es" },
  // The largest chunk is MapLibre (~290 kB gzipped), loaded only when the Places page opens.
  build: { chunkSizeWarningLimit: 1200 },
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
  },
});
