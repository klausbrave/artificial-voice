import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  rmSync,
  renameSync,
  copyFileSync,
  writeFileSync,
  mkdirSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { createServer } from "vite";
import { precursorExhibits } from "../../artificial-voice/archive/exhibits.js";

const root = fileURLToPath(new URL("../../", import.meta.url));
const recipe = join(root, "tools/vork");
const studio = join(root, "artificial-voice/media/studio");
const vork = process.env.VORK_BIN || "vork";
// Unit directions from the subject to the camera, chosen to reveal the playable parts.
const views = {
  darwin: [-0.52, 0.4, 1],
  resonators: [0.32, 0.3, 1],
  kempelen: [0.47, 0.4, 1],
  voder: [0.64, 0.43, 1],
  pattern: [0.53, 0.72, 1],
  daisy: [0.37, 0.27, 1],
  speak: [0.07, 0.1, 1],
  formant: [0.44, 0.35, 1],
};
const ids =
  process.argv.length > 2 ? process.argv.slice(2) : Object.keys(views);
const archived = new Set(precursorExhibits.map(({ id }) => id));
for (const id of ids)
  if (!Object.hasOwn(views, id) && !archived.has(id))
    throw new Error(`Unknown exhibit ${id}`);
const scratch = mkdtempSync(join(tmpdir(), "voice-plates-"));
const run = (cmd, args) => execFileSync(cmd, args, { stdio: "inherit" });
const light = (position, target, energy, size, color) => ({
  type: "light",
  shape: "rectangle",
  translation: position,
  target,
  energy,
  size,
  color,
});
let server, browser;
try {
  mkdirSync(studio, { recursive: true });
  copyFileSync(
    join(recipe, "softboxes.slang"),
    join(scratch, "softboxes.slang"),
  );
  server = await createServer({
    configFile: join(root, "artificial-voice/vite.config.js"),
    server: { host: "127.0.0.1", port: 0, open: false },
    logLevel: "error",
  });
  await server.listen();
  const address = `http://127.0.0.1:${server.httpServer.address().port}`;
  browser = await chromium.launch({
    channel: "chrome",
    ...(process.env.CHROME_BIN && { executablePath: process.env.CHROME_BIN }),
  });
  for (const id of ids) {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 800 },
      reducedMotion: "reduce",
    });
    // Only the site's own models and textures participate in a studio render.
    await page.route(/^https:\/\//, (route) => route.abort());
    await page.goto(archived.has(id) ? address + "/?archive=early" : address, {
      waitUntil: "domcontentloaded",
    });
    await page.locator(`#model-${id}`).scrollIntoViewIfNeeded();
    await page.waitForFunction((id) => {
      const m = window.exhibit?.models.get(id);
      if (!m) return false;
      let loaded = true;
      m.root.traverse((object) => {
        for (const tex of [
          object.material?.map,
          object.material?.normalMap,
          object.material?.roughnessMap,
        ])
          if (tex && !tex.image?.width) loaded = false;
      });
      return loaded;
    }, id);
    const portrait = id === "speak" || id === "sistrum";
    const resolution = portrait ? [1104, 1280] : [1440, 1000];
    const asset = await page.evaluate(
      async ({ id, view, aspect, path }) => {
        const { exportModel } = await import(path);
        return exportModel(id, view, aspect);
      },
      {
        id,
        view: views[id],
        aspect: resolution[0] / resolution[1],
        path: "/@fs/" + join(recipe, "export-model.js"),
      },
    );
    await page.close();
    writeFileSync(
      join(scratch, "object.glb"),
      Buffer.from(asset.data, "base64"),
    );
    const floor = asset.floor - 0.012;
    const backdrop = [0.095, 0.092, 0.082];
    const scene = {
      version: 2,
      programs: { softboxes: { file: "softboxes.slang" } },
      nodes: [
        { type: "asset", name: "instrument", file: "object.glb" },
        {
          type: "mesh",
          geometry: { std: "grid", size: [250, 250] },
          translation: [0, floor, 0],
          materials: [
            { inputs: { base_color: backdrop, specular_roughness: 0.85 } },
          ],
        },
        {
          type: "light",
          shape: "environment",
          material: { program: "softboxes" },
          energy: 0.87,
        },
        light([-5, 9, 6], asset.target, 2200, 5.8, [1, 0.92, 0.8]),
        light([5, 6, -4], asset.target, 1500, 4.5, [0.81, 0.91, 1]),
        {
          type: "camera",
          translation: asset.camera,
          target: asset.target,
          material: {
            program: "std/camera",
            inputs: {
              projection: "ortho",
              fit: "horizontal",
              ortho_scale: asset.scale,
            },
          },
        },
      ],
      render: { resolution, background: backdrop },
    };
    writeFileSync(join(scratch, "scene.json"), JSON.stringify(scene));
    console.log(`Rendering ${id}`);
    run(vork, [
      "render",
      join(scratch, "scene.json"),
      "--profile",
      "std/final",
      "--set",
      "samples=32",
      "--out",
      join(scratch, "plate.png"),
    ]);
    run("cwebp", [
      "-quiet",
      "-q",
      "89",
      "-mt",
      join(scratch, "plate.png"),
      "-o",
      join(scratch, "plate.webp"),
    ]);
    const temporary = join(studio, `.${id}-${process.pid}.tmp`);
    try {
      copyFileSync(join(scratch, "plate.webp"), temporary);
      renameSync(temporary, join(studio, id + ".webp"));
    } finally {
      rmSync(temporary, { force: true });
    }
  }
} finally {
  await browser?.close();
  await server?.close();
  rmSync(scratch, { recursive: true, force: true });
}
