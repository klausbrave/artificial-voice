import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

export default defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  publicDir: "static",
  build: {
    outDir: fileURLToPath(new URL("../out/speak-spell/site", import.meta.url)),
    emptyOutDir: true,
    target: "es2022",
  },
});
