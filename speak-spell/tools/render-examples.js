import { writeFileSync, mkdirSync } from 'node:fs';
import { examples, exampleTraces } from '../sound-examples.js';
import { renderSpeech } from '../lpc.js';
import rom from '../data/rom.json';
const out = process.argv[2] || '/tmp/speak-spell-reference/listening';
mkdirSync(out, {recursive:true});
function wav(id, pcm) {
  const buffer = Buffer.alloc(44 + pcm.length * 2);
  buffer.write('RIFF'); buffer.writeUInt32LE(buffer.length - 8, 4); buffer.write('WAVEfmt ', 8);
  buffer.writeUInt32LE(16, 16); buffer.writeUInt16LE(1, 20); buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(8000, 24); buffer.writeUInt32LE(16000, 28); buffer.writeUInt16LE(2, 32); buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36); buffer.writeUInt32LE(pcm.length * 2, 40);
  pcm.forEach((sample, i) => buffer.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(sample * 32767))), 44 + i*2));
  writeFileSync(`${out}/${id}.wav`, buffer);
}
for (const id of Object.keys(examples)) {
  wav(id, exampleTraces[id].pcm); wav(id+'-raw', exampleTraces[id].excitation);
}
for (const id of ['cat', 'spell_cat', 'letter_C', 'letter_A', 'letter_T', 'correct']) wav(id, renderSpeech(Uint8Array.from(rom[id].bytes)).pcm);
