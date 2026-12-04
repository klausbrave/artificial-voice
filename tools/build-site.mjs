import { execFileSync } from "node:child_process";
import { cpSync } from "node:fs";
execFileSync(
  "node",
  [
    "node_modules/vite/bin/vite.js",
    "build",
    "--config",
    "speak-spell/vite.config.js",
    "--base",
    "/speak-spell/",
  ],
  { stdio: "inherit" },
);
execFileSync(
  "node",
  [
    "node_modules/vite/bin/vite.js",
    "build",
    "--config",
    "artificial-voice/vite.config.js",
  ],
  { stdio: "inherit" },
);
cpSync("out/speak-spell/site", "out/artificial-voice/site/speak-spell", {
  recursive: true,
});

cpSync("renode/viewer", "out/artificial-voice/site/renode", {
  recursive: true,
});

execFileSync(
  "node",
  [
    "node_modules/vite/bin/vite.js",
    "build",
    "--config",
    "renode/vite.config.js",
  ],
  { stdio: "inherit" },
);
