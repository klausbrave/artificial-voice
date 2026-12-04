import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";
export default defineConfig({
  build: {
    outDir: fileURLToPath(
      new URL("../out/artificial-voice/site/renode", import.meta.url),
    ),
    emptyOutDir: false,
    lib: {
      entry: fileURLToPath(new URL("./viewer/device.js", import.meta.url)),
      formats: ["es"],
      fileName: () => "device.js",
    },
    target: "es2022",
  },
});
