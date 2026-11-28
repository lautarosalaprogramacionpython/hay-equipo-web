import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const isGitHubPages = process.env.GITHUB_PAGES === "true";
const base = isGitHubPages ? "/hay-equipo-web/" : "/";
const publicSiteUrl = process.env.VITE_PUBLIC_SITE_URL;

if (isGitHubPages) {
  let parsedSiteUrl: URL;
  try {
    parsedSiteUrl = new URL(publicSiteUrl ?? "");
  } catch {
    throw new Error("VITE_PUBLIC_SITE_URL debe ser una URL absoluta al compilar para GitHub Pages.");
  }

  if (
    parsedSiteUrl.protocol !== "https:" ||
    parsedSiteUrl.origin !== "https://lautarosalaprogramacionpython.github.io" ||
    parsedSiteUrl.pathname !== base ||
    parsedSiteUrl.search ||
    parsedSiteUrl.hash
  ) {
    throw new Error(`VITE_PUBLIC_SITE_URL debe apuntar a https://lautarosalaprogramacionpython.github.io${base}`);
  }
}

export default defineConfig({
  base,
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
  },
});
