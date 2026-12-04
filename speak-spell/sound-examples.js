import { decodeFrames, renderSpeech, SAMPLE_RATE } from './lpc.js';
import rom from './data/rom.json';
import tables from './data/tables.json';
import soundBank from './data/sound-bank.json';

// Hold a measured speech frame to make its voicing easy to hear. These are
// educational sustained sounds, not extra words from a vintage retail ROM.
export function sustainedFrame(frame, count = 64) {
  let bits = '';
  const write = (value, width) => { bits += value.toString(2).padStart(width, '0'); };
  for (let i = 0; i < count; i++) {
    const fade = Math.min(1, (i + 1) / 3, (count - i) / 4);
    const energy = tables.energy.slice(0, 15).reduce((best, value, index) =>
      Math.abs(value - frame.energy * fade) < Math.abs(tables.energy[best] - frame.energy * fade) ? index : best, 1);
    write(Math.max(2, energy), 4);
    write(i ? 1 : 0, 1);
    write(frame.pitchIndex, 5);
    if (!i) frame.k.slice(0, frame.pitch ? 10 : 4).forEach((k, index) => {
      const value = tables.k[index].indexOf(k);
      if (value < 0) throw new Error('Coefficient is outside the TI table');
      write(value, tables.kBits[index]);
    });
  }
  // Two silent frames allow the filter's tail to decay; stop is four bits.
  write(0, 4); write(0, 4); write(15, 4);
  bits = bits.padEnd(Math.ceil(bits.length / 8) * 8, '0');
  return Array.from({ length: bits.length / 8 }, (_, i) =>
    parseInt(bits.slice(i * 8, i * 8 + 8).split('').reverse().join(''), 2));
}
const vowel = decodeFrames(Uint8Array.from(rom.letter_C.bytes))[8];
const hiss = { ...decodeFrames(Uint8Array.from(rom.letter_S.bytes))[11], energy: 15 };
// Raise the held fricative's energy for an audible comparison at the same volume.
export const examples = {
  ...soundBank,
  vowel: { text: 'Eee', title: 'Eee · a vowel', description: 'A repeating source makes a pitched sound. The filter shapes it into “eee.”', bytes: sustainedFrame(vowel), source: 'letter_C', frame: 8 },
  hiss: { text: 'Sss', title: 'Sss · a consonant', description: 'Irregular noise has no steady pitch. The filter shapes it into “sss.”', bytes: sustainedFrame(hiss), source: 'letter_S', frame: 11 },
};
export const exampleTraces = Object.fromEntries(Object.entries(examples).map(([id, value]) => [id, renderSpeech(Uint8Array.from(value.bytes))]));
export function storageStats(bytes, trace) {
  return { encoded: bytes.length, pcm16: trace.pcm.length * 2, samples: trace.pcm.length, duration: trace.pcm.length / SAMPLE_RATE };
}
// Bits consumed by the selected frame. This models serial reads, not wall-clock
// gate propagation. Rounded bytes may include the next frame's first bits.
export function bytesRead(bytes, trace, time) {
  if (time >= trace.duration) return bytes.length;
  const index = Math.min(trace.frames.length - 1, Math.floor(Math.max(0, time) * SAMPLE_RATE / trace.frameSize));
  const frame = trace.frames[index];
  return Math.min(bytes.length, Math.ceil((frame.startBit + frame.bits) / 8));
}
