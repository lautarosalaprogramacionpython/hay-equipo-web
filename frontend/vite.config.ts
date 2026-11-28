import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: process.env.GITHUB_PAGES === "true" ? "/hay-equipo-web/" : "/",
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
  },
});
