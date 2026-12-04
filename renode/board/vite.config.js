import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";
export default defineConfig({
  publicDir: false,
  build: {
    target: "es2022",
    emptyOutDir: false,
    lib: {
      entry: fileURLToPath(new URL("./panel.js", import.meta.url)),
      formats: ["es"],
      fileName: () => "panel.js",
    },
  },
});
