import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { VitePWA } from "vite-plugin-pwa";

const backend = process.env.VITE_BACKEND_URL || "http://127.0.0.1:8000";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  // A new stamp for every build: answers kept on a phone by an older version are then thrown away.
  define: { __APP_BUILD__: JSON.stringify(String(Date.now())) },
  server: {
    host: "::",
    port: 8080,
    proxy: {
      "/api": { target: backend, changeOrigin: true },
      "/media": { target: backend, changeOrigin: true },
    },
  },
  plugins: [
    react(),
    mode === "development" && componentTagger(),
    VitePWA({
      registerType: "autoUpdate",
      devOptions: { enabled: false },
      includeAssets: ["photos/*.webp", "brand/mark-color.png"],
      workbox: {
        importScripts: ["push-sw.js"],
        globPatterns: ["**/*.{js,css,html,woff2}"],
        // Only Latin letters are kept for offline use.
        globIgnores: ["push-sw.js", "**/*cyrillic*", "**/*greek*", "**/*vietnamese*"],
        cleanupOutdatedCaches: true,
        navigateFallbackDenylist: [/^\/api\//, /^\/media\//, /^\/django-admin/],
        runtimeCaching: [
          { urlPattern: /\/api\//, handler: "NetworkOnly" },
        ],
      },
      manifest: {
        id: "/",
        name: "Agrimika",
        short_name: "Agrimika",
        description: "Huduma za droni za kilimo, ramani na ripoti za shamba lako.",
        lang: "sw",
        theme_color: "#F1F2F3",
        background_color: "#F1F2F3",
        display: "standalone",
        start_url: "/",
        scope: "/",
        categories: ["business", "productivity"],
        shortcuts: [
          { name: "Agiza huduma", url: "/huduma" },
          { name: "Oda zangu", url: "/oda" },
          { name: "Shamba Langu", url: "/shamba" },
        ],
        icons: [
          { src: "assets/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
          { src: "assets/icons/icon-512x512.png", sizes: "512x512", type: "image/png" },
          { src: "assets/icons/maskable-512x512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
    }),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
