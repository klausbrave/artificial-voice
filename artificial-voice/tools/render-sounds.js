import { scoreForCue, renderCueScore } from "../story-sequence.js";
import { renderVoice } from "../synthesis.js";
import { renderSpeech } from "../../speak-spell/lpc.js";
import rom from "../../speak-spell/data/rom.json";
import { writeFileSync } from "node:fs";
export function wav(samples, rate) {
  const buffer = Buffer.alloc(44 + samples.length * 2);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(buffer.length - 8, 4);
  buffer.write("WAVEfmt ", 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(rate, 24);
  buffer.writeUInt32LE(rate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++)
    buffer.writeInt16LE(
      Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767),
      44 + i * 2,
    );
  return buffer;
}
const plan = JSON.parse(await Bun.file(process.argv[2]).text());
for (const part of plan) {
  if (!part.sound) continue;
  if (part.sound.text) {
    const process = Bun.spawnSync([
      "espeak-ng",
      "-s",
      "150",
      "-w",
      part.file,
      part.sound.text,
    ]);
    if (process.exitCode) throw new Error("Could not render rule-based speech");
    continue;
  }
  const score = scoreForCue(part);
  const samples = score
    ? renderCueScore(part, score)
    : part.sound.lpc
      ? renderSpeech(Uint8Array.from(rom[part.sound.lpc].bytes)).pcm
      : renderVoice(
          {
            mode: part.exhibit,
            pitch: part.exhibit === "voder" ? 140 : 160,
            ...part.parameters,
          },
          part.sound.duration,
          24000,
        );
  writeFileSync(part.file, wav(samples, part.sound.lpc ? 8000 : 24000));
}
