import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "");
  const backendUrl = env.VITE_BACKEND_URL || "http://127.0.0.1:8000";
  // Backend `frontend/dist` ni `/web` yo'lida beradi (main.py). Shuning uchun build
  // qilingan assetlar ham `/web/assets/...` dan yuklanishi kerak. `VITE_BASE_PATH`
  // orqali boshqa joyga (masalan root "/") joylashtirish mumkin.
  const base = env.VITE_BASE_PATH || "/web/";

  return {
    base,
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        "@": new URL("./src", import.meta.url).pathname,
      },
    },
    server: {
      port: 5273,
      host: true,
      proxy: {
        "/api": {
          target: backendUrl,
          changeOrigin: true,
          secure: false,
        },
      },
    },
    build: {
      target: "es2022",
      sourcemap: false,
      chunkSizeWarningLimit: 1000,
    },
  };
});
