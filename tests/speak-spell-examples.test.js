import { test, expect } from 'bun:test';
import { examples, exampleTraces, storageStats, bytesRead } from '../speak-spell/sound-examples.js';
import { renderSpeech } from '../speak-spell/lpc.js';
import rom from '../speak-spell/data/rom.json';
import chapters from '../speak-spell/data/chapters.json';

test('held vowel stays voiced and held S stays unvoiced through the demonstration', () => {
  for (const id of ['vowel', 'hiss']) {
    const trace = exampleTraces[id];
    expect(trace.duration).toBe(1.65);
    expect(trace.frames.slice(0, 64).every(f => f.kind === (id === 'vowel' ? 'voiced' : 'unvoiced'))).toBe(true);
    expect(trace.frames[0].repeat).toBe(0);
    expect(trace.frames.slice(1, 64).every(f => f.repeat === 1)).toBe(true);
    expect(trace.pcm.every(Number.isFinite)).toBe(true);
    expect(Math.max(...trace.pcm.map(Math.abs))).toBeLessThan(1);
    expect(Math.sqrt(trace.pcm.reduce((s, x) => s + x*x, 0) / trace.pcm.length)).toBeGreaterThan(.02);
    let read = 0;
    for (let t = 0; t <= trace.duration; t += .025) {
      const next = bytesRead(examples[id].bytes, trace, t);
      expect(next).toBeGreaterThanOrEqual(read);
      expect(next).toBeLessThanOrEqual(examples[id].bytes.length);
      read = next;
    }
    expect(bytesRead(examples[id].bytes, trace, trace.duration)).toBe(examples[id].bytes.length);
  }
});
test('every quick sound has a finite, audible LPC stream', () => {
  expect(Object.keys(examples).length).toBe(18);
  for (const trace of Object.values(exampleTraces)) {
    expect(trace.pcm.every(Number.isFinite)).toBe(true);
    expect(trace.pcm.some(x=>Math.abs(x)>.001)).toBe(true);
    expect(trace.duration).toBeGreaterThan(.2);
  }
});
test('byte comparison uses actual encoded data and 16-bit PCM sample count', () => {
  const trace = renderSpeech(Uint8Array.from(rom.cat.bytes));
  expect(storageStats(rom.cat.bytes, trace)).toEqual({ encoded: 85, pcm16: 10000, samples: 5000, duration: .625 });
});
test('the audible story cues fit the chapter and compare raw and filtered sources', () => {
  expect(chapters.map(c => c.title)).toEqual(['Use it', 'Origin story', 'Build something']);
  const noise = chapters.find(c => c.id === 'origin');
  expect(noise.scenes.some(s => s.section === 'listen')).toBe(true);
  expect(noise.demos.filter(d => ['vowel','hiss'].includes(d.id)).map(d => [d.id, d.raw])).toEqual([['vowel', true], ['vowel', false], ['hiss', true], ['hiss', false]]);
  for (const chapter of chapters) {
    let end = 0;
    for (const cue of chapter.demos || []) {
      expect(cue.start).toBeGreaterThanOrEqual(end);
      expect(cue.start + cue.duration).toBeLessThanOrEqual(chapter.duration + 1 / 44100);
      end = cue.start + cue.duration;
    }
  }
});
