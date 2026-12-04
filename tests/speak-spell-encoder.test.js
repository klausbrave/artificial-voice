import { test, expect } from 'bun:test';
import { encodeLpc, analyzeWindow } from '../speak-spell/encode-lpc.js';
import { renderSpeech } from '../speak-spell/lpc.js';

test('LPC preparation preserves voiced versus noisy excitation and produces bounded audio', () => {
  let seed = 123;
  const input = Float32Array.from({ length: 16000 }, (_, i) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return i < 8000 ? .5 * Math.sin(2*Math.PI*125*i/8000) + .15 * Math.sin(2*Math.PI*500*i/8000) : (seed/4294967296 - .5) * .3;
  });
  const bytes = encodeLpc(input), trace = renderSpeech(bytes);
  expect(encodeLpc(input)).toEqual(bytes);
  expect(bytes.length).toBeLessThan(input.length / 4);
  expect(trace.duration).toBeCloseTo(2.075, 3);
  expect(trace.frames.slice(6,30).every(f=>f.kind==='voiced')).toBe(true);
  expect(trace.frames.slice(46,70).every(f=>f.kind==='unvoiced')).toBe(true);
  expect(trace.pcm.every(x=>Number.isFinite(x) && Math.abs(x)<=1)).toBe(true);
  expect(trace.pcm.some(x=>Math.abs(x)>.01)).toBe(true);
});
test('silence and invalid samples cannot create unstable LPC coefficients', () => {
  const silence = renderSpeech(encodeLpc(new Float32Array(800)));
  expect(silence.pcm.every(x=>x===0)).toBe(true);
  expect(analyzeWindow(new Float32Array(400)).k.every(Number.isFinite)).toBe(true);
  expect(()=>encodeLpc(Float32Array.of(NaN))).toThrow('Invalid');
  expect(()=>encodeLpc(new Float32Array(0))).toThrow();
});
