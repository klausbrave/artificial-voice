import { test, expect } from 'bun:test';
import { waveformPath, laboratoryFrame } from '../speak-spell/laboratory.js';
import reference from '../speak-spell/data/reference.json';
import chapters from '../speak-spell/data/chapters.json';

test('the persistent waveform keeps brief peaks when thousands of samples are reduced for display', () => {
  const samples = new Float32Array(8000);
  samples[7] = 1;
  const path = waveformPath(samples);
  expect(path).toContain('11.90');
  expect(path.split('M')).toHaveLength(501);
  expect(waveformPath(reference.samples)).not.toMatch(/NaN|Infinity/);
});

test('analysis seeking stays within real frames, including either end of the story', () => {
  expect(laboratoryFrame(-1, 1, 28)).toBe(0);
  expect(laboratoryFrame(.5, 1, 28)).toBe(14);
  expect(laboratoryFrame(1, 1, 28)).toBe(27);
  expect(laboratoryFrame(2, 1, 28)).toBe(27);
});

test('the laboratory story lets people hear a reference and its reconstruction around the analysis', () => {
  const origin = chapters.find(c => c.id === 'origin');
  const analysis = origin.scenes.find(s => s.phase === 'analyze');
  const rebuild = origin.scenes.find(s => s.phase === 'rebuild');
  const reference = origin.demos.find(d => d.id === 'reference');
  const comparison = origin.demos.find(d => d.id === 'cat');
  expect(reference.start + reference.duration).toBeLessThanOrEqual(analysis.start + .001);
  expect(comparison.start).toBeGreaterThanOrEqual(rebuild.start);
  expect(comparison.start).toBeLessThan(origin.scenes.find(s=>s.section==='listen').start);
});
