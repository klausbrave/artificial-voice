/**
 * Educational TMS5100 signal-level reconstruction.
 * Lattice arithmetic, LFSR and output clipping adapted from MAME's tms5110.cpp.
 * Copyright Frank Palazzolo, Jarek Burczynski, Aaron Giles,
 * Jonathan Gevaryahu and Couriersud. BSD-3-Clause; see vendor/mame-LICENSE.
 * Parameter interpolation uses a simplified subframe scheduler.
 */
import tables from "./data/tables.json";

export const SAMPLE_RATE = 8000;

export class BitReader {
  constructor(bytes) {
    this.bytes = bytes;
    this.position = 0;
  }
  read(count) {
    if (this.position + count > this.bytes.length * 8)
      throw new Error("Truncated LPC frame");
    let value = 0;
    for (let i = 0; i < count; i++) {
      const bit = (this.bytes[this.position >> 3] >> (this.position & 7)) & 1;
      value = (value << 1) | bit;
      this.position++;
    }
    return value;
  }
}

export function readFrame(reader, previous) {
  // Four bits select the energy. Zero is silence; fifteen ends the phrase.
  const startBit = reader.position;
  const energyIndex = reader.read(4);
  if (energyIndex === 15) return null;
  if (energyIndex === 0) {
    return {
      energy: 0,
      pitch: 0,
      k: previous.k.slice(),
      startBit,
      bits: 4,
      kind: "silence",
    };
  }
  const repeat = reader.read(1);
  const pitchIndex = reader.read(5);
  const k = previous.k.slice();
  if (!repeat) {
    // Voiced frames carry ten reflection coefficients. Noise frames carry four.
    for (let i = 0; i < (pitchIndex ? 10 : 4); i++) {
      k[i] = tables.k[i][reader.read(tables.kBits[i])];
    }
  }
  if (!pitchIndex) k.fill(0, 4);
  return {
    energy: tables.energy[energyIndex],
    pitch: tables.pitch[pitchIndex],
    k,
    energyIndex,
    pitchIndex,
    repeat,
    startBit,
    bits: reader.position - startBit,
    kind: pitchIndex ? "voiced" : "unvoiced",
  };
}

function multiply(coefficient, sample) {
  // Keep the signed fixed-point widths used by the chip family.
  coefficient = ((coefficient + 512) & 1023) - 512;
  sample = ((sample + 16384) & 32767) - 16384;
  return (coefficient * sample) >> 9;
}

export function latticeStep(excitation, energy, k, memory, u) {
  // The forward path subtracts each stage's reflected wave.
  u[10] = multiply(energy, excitation << 6);
  for (let stage = 9; stage >= 0; stage--) {
    u[stage] = u[stage + 1] - multiply(k[stage], memory[stage]);
  }
  // The backward path saves the reflections for the next audio sample.
  for (let stage = 9; stage > 0; stage--) {
    memory[stage] = memory[stage - 1] + multiply(k[stage - 1], u[stage - 1]);
  }
  memory[0] = u[0];
  return ((u[0] + 16384) & 32767) - 16384;
}

export function clockNoise(register) {
  const feedback =
    ((register >> 12) ^ (register >> 3) ^ (register >> 2) ^ register) & 1;
  return ((register << 1) | feedback) & 0x1fff;
}

export class Exciter {
  constructor() {
    this.phase = 0;
    this.random = 0x1fff;
  }
  sample(period) {
    // A signed chirp repeats at the pitch period; noise supplies unvoiced speech.
    let value;
    if (period > 0) {
      const byte = tables.chirp[Math.min(this.phase, 51)];
      value = byte > 127 ? byte - 256 : byte;
      this.phase = this.phase + 1 >= period ? 0 : this.phase + 1;
    } else {
      value = this.random & 1 ? -64 : 64;
      this.phase = 0;
    }
    // The real chip advances its feedback shift register twenty times per sample.
    for (let i = 0; i < 20; i++) {
      this.random = clockNoise(this.random);
    }
    return value;
  }
}

export function clipOutput(sample) {
  // Model the low-resolution analogue output before handing PCM to Web Audio.
  const clipped = Math.max(-2048, Math.min(2047, sample)) & ~15;
  const expanded =
    (clipped << 4) | ((clipped & 0x7f0) >> 3) | ((clipped & 0x400) >> 10);
  return expanded / 32768;
}

export function decodeFrames(bytes) {
  const reader = new BitReader(bytes);
  let previous = { k: Array(10).fill(0) };
  const frames = [];
  for (let i = 0; i < 4800; i++) {
    const frame = readFrame(reader, previous);
    if (!frame) return frames;
    frames.push(frame);
    previous = frame;
  }
  throw new Error("LPC stream exceeds two minutes");
}

export function renderSpeech(bytes, { pitch = 1, speed = 1 } = {}) {
  if (!Number.isFinite(pitch) || !Number.isFinite(speed))
    throw new Error("Invalid speech controls");
  pitch = Math.max(0.6, Math.min(1.5, pitch));
  speed = Math.max(0.65, Math.min(1.4, speed));
  const frames = decodeFrames(bytes);
  const frameSize = Math.round(200 / speed);
  const pcm = new Float32Array(frames.length * frameSize);
  const excitation = new Float32Array(pcm.length);
  const memory = new Int32Array(10),
    u = new Int32Array(11),
    exciter = new Exciter();
  let current = { energy: 0, pitch: 0, k: Array(10).fill(0) };
  const states = [];
  for (let index = 0; index < frames.length; index++) {
    const target = frames[index],
      old = frames[index - 1];
    // Avoid gliding between periodic excitation and noise, or out of silence.
    if (
      !old ||
      old.energy === 0 ||
      Boolean(old.pitch) !== Boolean(target.pitch)
    ) {
      current = { ...target, k: target.k.slice() };
      exciter.phase = 0;
    }
    for (let sample = 0; sample < frameSize; sample++) {
      const subframe = Math.floor((sample * 8) / frameSize);
      if (sample === Math.ceil((subframe * frameSize) / 8)) {
        const shift = tables.interpolation[(subframe + 1) % 8];
        current.energy += (target.energy - current.energy) >> shift;
        current.pitch += (target.pitch - current.pitch) >> shift;
        for (let k = 0; k < 10; k++)
          current.k[k] += (target.k[k] - current.k[k]) >> shift;
        states.push({
          sample: index * frameSize + sample,
          frame: index,
          ...current,
          k: current.k.slice(),
        });
      }
      const period = target.pitch
        ? Math.max(1, Math.round(current.pitch / pitch))
        : 0;
      const raw = exciter.sample(period);
      const offset = index * frameSize + sample;
      excitation[offset] = (raw * current.energy) / (128 * 86);
      pcm[offset] = clipOutput(
        latticeStep(raw, current.energy, current.k, memory, u),
      );
    }
  }
  return {
    pcm,
    excitation,
    frames,
    states,
    frameSize,
    sampleRate: SAMPLE_RATE,
    duration: pcm.length / SAMPLE_RATE,
  };
}
