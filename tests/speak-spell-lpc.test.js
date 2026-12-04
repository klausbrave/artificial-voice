import { test, expect } from "bun:test";
import {
  BitReader,
  decodeFrames,
  renderSpeech,
  Exciter,
  latticeStep,
} from "../speak-spell/lpc.js";
import rom from "../speak-spell/data/rom.json";

test("TMS5100 serial words decode consistently and terminate at the stop frame", () => {
  for (const entry of Object.values(rom)) {
    const bytes = Uint8Array.from(entry.bytes);
    const a = renderSpeech(bytes);
    expect(a.frames.length).toBe(entry.frames);
    expect(a.pcm.length).toBe(entry.frames * 200);
    expect(a.pcm.every(Number.isFinite)).toBe(true);
    expect(a.frames.every((f) => f.k.length === 10)).toBe(true);
    expect(a.pcm.some((s) => s !== 0)).toBe(true);
  }
});

test("bit reader is LSB serial and rejects truncated frames", () => {
  expect(new BitReader(Uint8Array.of(0b00001101)).read(4)).toBe(0b1011);
  expect(decodeFrames(Uint8Array.of(0x0f))).toEqual([]);
  expect(() => decodeFrames(Uint8Array.of(0x01))).toThrow("Truncated");
});

test("pitch changes the source without changing the spoken frame duration", () => {
  const bytes = Uint8Array.from(rom.hello.bytes);
  const normal = renderSpeech(bytes),
    higher = renderSpeech(bytes, { pitch: 1.4 });
  expect(normal.pcm.length).toBe(higher.pcm.length);
  expect(normal.excitation).not.toEqual(higher.excitation);
  expect(renderSpeech(bytes).pcm).toEqual(normal.pcm);
});

test("unvoiced source is noise and the zero filter passes its excitation", () => {
  const a = new Exciter();
  const samples = Array.from({ length: 1000 }, () => a.sample(0));
  expect(new Set(samples).size).toBe(2);
  const memory = new Int32Array(10),
    u = new Int32Array(11);
  expect(latticeStep(32, 16, Array(10).fill(0), memory, u)).toBe(64);
});

test("the production code inspector keeps authored names and comments", async () => {
  const { sourceSections } = await import("../speak-spell/source-view.js");
  const source = await Bun.file(
    new URL("../speak-spell/lpc.js", import.meta.url),
  ).text();
  const sections = sourceSections(source);
  expect(sections.rom).toContain("export function readFrame(reader, previous)");
  expect(sections.excitation).toContain("sample(period)");
  expect(sections.filter).toContain("The forward path subtracts");
  expect(sections.filter).toContain("multiply(k[stage], memory[stage])");
  expect(sections.speaker).toContain("export function clipOutput(sample)");
  for (const section of Object.values(sections))
    expect(section.trim().endsWith("}")).toBe(true);
});

test("C preserves the voiced ee vowel after its unvoiced s onset", () => {
  const speech = renderSpeech(Uint8Array.from(rom.letter_C.bytes));
  expect(
    speech.frames.slice(1, 4).every((frame) => frame.kind === "unvoiced"),
  ).toBe(true);
  expect(
    speech.frames.slice(4, 16).every((frame) => frame.kind === "voiced"),
  ).toBe(true);
  let sharpJumps = 0;
  for (let index = 1; index < speech.pcm.length; index++) {
    if (Math.abs(speech.pcm[index] - speech.pcm[index - 1]) > 1) sharpJumps++;
  }
  expect(sharpJumps).toBe(0);
});
