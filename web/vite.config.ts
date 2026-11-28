import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [react()],
  worker: { format: "es" },
  server: {
    host: "127.0.0.1",
    port: 5173,
    proxy: { "/api": "http://127.0.0.1:4173" },
  },
  build: {
    chunkSizeWarningLimit: 1500,
    license: { fileName: "THIRD-PARTY-LICENSES.md" },
  },
});
