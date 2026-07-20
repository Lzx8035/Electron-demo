import { resolve } from "node:path";
import { defineConfig, externalizeDepsPlugin } from "electron-vite";

const productionWebUrl = process.env.EASYXAI_WEB_URL?.trim() ?? "";

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin({ exclude: ["@demo/shared-types"] })],
    define: { __PRODUCTION_WEB_URL__: JSON.stringify(productionWebUrl) },
    build: { rollupOptions: { input: resolve("src/main/index.ts") } }
  },
  preload: {
    plugins: [externalizeDepsPlugin({ exclude: ["@demo/shared-types"] })],
    build: { rollupOptions: { input: resolve("src/preload/index.ts") } }
  }
});
