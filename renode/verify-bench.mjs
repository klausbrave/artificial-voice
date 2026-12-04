// Compare real Renode execution against the site's existing signal renderer.
// Run from the repository root with RENODE_BIN=/path/to/renode bun renode/verify-bench.mjs.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { spawnSync } from "node:child_process";
import { renderSpeech } from "../speak-spell/lpc.js";
const root = resolve(import.meta.dir, "..");
const output = join(root, "renode", "generated");
const binary = process.env.RENODE_BIN || "renode";
const prepare = spawnSync("python3", [join(root, "renode/prepare-bench.py")], {
  cwd: root,
  encoding: "utf8",
});
if (prepare.status !== 0) throw new Error(prepare.stderr);
const rom = JSON.parse(readFileSync(join(root, "speak-spell/data/rom.json")));
const manifest = JSON.parse(
  readFileSync(join(output, "manifest.json")),
).phrases;
const pulse = (value) => [
  `speech WriteCtl ${value}`,
  "speech SetPdc 1",
  "speech SetPdc 0",
];
const commands = [
  `include @${join(root, "renode/speech-bench.resc")}`,
  `speech LoadRom @${join(output, "speech.bin")}`,
];
for (const [name, phrase] of Object.entries(manifest)) {
  commands.push(...pulse(0));
  for (let shift = 0; shift < 16; shift += 4)
    commands.push(...pulse(2), ...pulse((phrase.address >> shift) & 15));
  commands.push(
    ...pulse(10),
    "speech ClockSamples 960000",
    `speech SaveWave @${join(output, name + ".wav")}`,
  );
}
// A falling edge is required. Virtual time must produce exactly 800 samples in 100 ms.
commands.push(...pulse(0));
for (let shift = 0; shift < 16; shift += 4)
  commands.push(...pulse(2), ...pulse((manifest.house.address >> shift) & 15));
commands.push(
  "speech UseVirtualTime true",
  "speech WriteCtl 10",
  "speech SetPdc 0",
  "speech Inspect",
  "speech SetPdc 1",
  "speech Inspect",
  "speech SetPdc 0",
  "speech Inspect",
  'emulation RunFor "0.1"',
  "speech Inspect",
  "speech UseVirtualTime false",
  "speech ClockSamples 960000",
  `speech SaveWave @${join(output, "virtual-house.wav")}`,
  `speech SaveTrace @${join(output, "house.csv")}`,
  "quit",
);
const script = join(output, "verify.resc");
writeFileSync(script, commands.join("\n") + "\n");
const run = spawnSync(
  binary,
  ["--disable-gui", "--console", "--plain", script],
  { cwd: root, encoding: "utf8", timeout: 120000 },
);
writeFileSync(join(output, "verify.log"), run.stdout + "\n" + run.stderr);
if (
  run.status !== 0 ||
  /error|unhandled exception/i.test(run.stdout + run.stderr)
)
  throw new Error("Renode failed. See renode/generated/verify.log");
const statusLines = run.stdout
  .split("\n")
  .filter((line) => line.includes("CTL=0xA"));
if (
  statusLines.length !== 4 ||
  !statusLines[0].includes("TALK=0") ||
  !statusLines[1].includes("TALK=0") ||
  !statusLines[2].includes("TALK=1") ||
  !statusLines[3].includes("sample=800")
) {
  throw new Error(
    "PDC edge or virtual-time check failed: " + statusLines.join("\n"),
  );
}
if (
  !readFileSync(join(output, "house.wav")).equals(
    readFileSync(join(output, "virtual-house.wav")),
  )
)
  throw new Error("Virtual-time output differs from stepped output");
let count = 0;
for (const [name, entry] of Object.entries(rom)) {
  const expected = renderSpeech(Uint8Array.from(entry.bytes));
  const wave = readFileSync(join(output, name + ".wav"));
  if (wave.length !== 44 + expected.pcm.length * 2)
    throw new Error(`${name}: sample count differs`);
  for (let i = 0; i < expected.pcm.length; i++) {
    const reference = Math.round(expected.pcm[i] * 32768);
    const actual = wave.readInt16LE(44 + i * 2);
    if (actual !== reference)
      throw new Error(
        `${name}: sample ${i}, expected ${reference}, got ${actual}`,
      );
  }
  count += expected.pcm.length;
}
console.log(
  `PASS: ${Object.keys(rom).length} phrases, ${count.toLocaleString()} PCM samples match exactly after Renode CTL/PDC command execution.`,
);

console.log(
  "PASS: PDC falling-edge gating and 100 ms of Renode virtual time = 800 samples.",
);
