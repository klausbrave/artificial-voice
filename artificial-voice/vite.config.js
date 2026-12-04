import { createReadStream, existsSync, statSync } from "node:fs";
import { resolve, extname, sep } from "node:path";
import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";
export default defineConfig({
  base: "./",
  plugins: [
    {
      name: "embedded-speak-spell-preview",
      configureServer(server) {
        const root = fileURLToPath(
          new URL("../out/speak-spell/site", import.meta.url),
        );
        const types = {
          ".html": "text/html",
          ".js": "text/javascript",
          ".css": "text/css",
          ".json": "application/json",
          ".mp3": "audio/mpeg",
          ".woff2": "font/woff2",
          ".zip": "application/zip",
        };
        server.middlewares.use("/speak-spell", (request, response, next) => {
          let pathname;
          try {
            pathname = decodeURIComponent(
              new URL(request.url, "http://localhost").pathname,
            );
          } catch {
            return next();
          }
          let file = resolve(root, "." + pathname);
          if (file !== root && !file.startsWith(root + sep)) return next();
          if (!existsSync(file)) return next();
          if (statSync(file).isDirectory()) file = resolve(file, "index.html");
          if (!existsSync(file)) return next();
          response.setHeader(
            "Content-Type",
            types[extname(file)] || "application/octet-stream",
          );
          response.setHeader("Cache-Control", "no-cache");
          createReadStream(file).pipe(response);
        });
      },
    },
  ],
  root: fileURLToPath(new URL(".", import.meta.url)),
  publicDir: "../speak-spell/static",
  server: {
    host: "127.0.0.1",
    port: 5321,
    fs: { allow: [fileURLToPath(new URL("..", import.meta.url))] },
  },
  build: {
    outDir: "../out/artificial-voice/site",
    emptyOutDir: true,
    target: "es2022",
  },
});
