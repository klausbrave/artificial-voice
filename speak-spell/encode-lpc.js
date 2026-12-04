/** Browser-side LPC analysis, followed by quantization to the TMS5100 tables.
 * The original toy only decoded prepared words. This runs the preparation step
 * on the visitor's computer. No neural speech model is used.
 */
import tables from './data/tables.json';

const rmsLevels = [0,52,87,123,174,246,348,491,694,981,1385,1957,2764,3904,5514];
function nearest(value, levels, start = 0) {
  let best = start;
  for (let i = start + 1; i < levels.length; i++)
    if (Math.abs(levels[i] - value) < Math.abs(levels[best] - value)) best = i;
  return best;
}

// Standard autocorrelation / Levinson-Durbin analysis of a 50 ms window.
export function analyzeWindow(samples) {
  const r = new Float64Array(11), a = new Float64Array(11), k = [];
  for (let lag = 0; lag <= 10; lag++)
    for (let i = lag; i < samples.length; i++) r[lag] += samples[i] * samples[i - lag];
  let residual = r[0] * 1.00001;
  a[0] = 1;
  for (let order = 1; order <= 10; order++) {
    let sum = r[order];
    for (let j = 1; j < order; j++) sum += a[j] * r[order - j];
    const reflection = Math.max(-.985, Math.min(.985, -sum / Math.max(1e-12, residual)));
    const previous = a.slice();
    for (let j = 1; j < order; j++) a[j] = previous[j] + reflection * previous[order - j];
    a[order] = reflection;
    residual *= 1 - reflection * reflection;
    k.push(reflection);
  }
  return { k, rms: Math.sqrt(Math.max(0, residual) / samples.length) * 32768 };
}

function pitchPeriod(x) {
  const correlations = new Float64Array(155);
  for (let lag = 40; lag <= 154; lag++) {
    let xy = 0, xx = 0, yy = 0;
    for (let i = lag; i < x.length; i++) {
      xy += x[i] * x[i-lag]; xx += x[i] ** 2; yy += x[i-lag] ** 2;
    }
    correlations[lag] = xy / Math.sqrt(Math.max(1e-15, xx * yy));
  }
  const peaks = [];
  for (let lag = 41; lag <= 153; lag++)
    if (correlations[lag] >= correlations[lag-1] && correlations[lag] >= correlations[lag+1]) peaks.push(lag);
  const best = Math.max(0, ...peaks.map(i => correlations[i]));
  return best > .55 ? peaks.find(i => correlations[i] >= best * .92) : 0;
}

export function encodeLpc(input) {
  if (!input.length || input.length > 8000 * 100) throw new Error('Please use a phrase shorter than 100 seconds.');
  if (input.some(x => !Number.isFinite(x))) throw new Error('Invalid audio samples.');
  const peak = input.reduce((p, x) => Math.max(p, Math.abs(x)), 0);
  const x = Float64Array.from(input, v => v * .85 / Math.max(.01, peak));
  const bytes = []; let position = 0;
  function bits(value, count) {
    for (let i = count - 1; i >= 0; i--, position++)
      bytes[position >> 3] = (bytes[position >> 3] || 0) | ((value >> i & 1) << (position & 7));
  }
  for (let start = -200; start < x.length + 400; start += 200) {
    const raw = new Float64Array(400), window = new Float64Array(400);
    let power = 0;
    for (let i = 0; i < 400; i++) {
      const index = start + i, sample = x[index] || 0;
      raw[i] = sample; power += sample * sample;
      window[i] = (sample - .9 * (x[index-1] || 0)) * (.54 - .46 * Math.cos(2 * Math.PI * i / 399));
    }
    if (power / 400 < .000006) { bits(0, 4); continue; }
    const period = pitchPeriod(raw), analysis = analyzeWindow(window);
    const energy = nearest(analysis.rms, rmsLevels, 2);
    const pitch = period ? nearest(period, tables.pitch, 1) : 0;
    bits(energy, 4); bits(0, 1); bits(pitch, 5);
    for (let i = 0; i < (pitch ? 10 : 4); i++) bits(nearest(analysis.k[i] * 512, tables.k[i]), tables.kBits[i]);
  }
  bits(15, 4);
  return Uint8Array.from(bytes);
}
