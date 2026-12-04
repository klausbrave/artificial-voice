// SVG traces remain visible when a browser discards offscreen canvas surfaces.
// Values come from the reference PCM and the decoded LPC frames, never artwork.
export function waveformPath(samples, width = 1000, height = 170) {
  const bins = Math.min(500, samples.length), points = [];
  let peak = .001;
  for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
  for (let bin = 0; bin < bins; bin++) {
    let low = 0, high = 0;
    for (let i = Math.floor(bin * samples.length / bins); i < Math.floor((bin + 1) * samples.length / bins); i++) {
      low = Math.min(low, samples[i]); high = Math.max(high, samples[i]);
    }
    const x = (bin * width / bins).toFixed(2);
    points.push(`M${x},${(height / 2 - high / peak * height * .43).toFixed(2)}V${(height / 2 - low / peak * height * .43).toFixed(2)}`);
  }
  return points.join('');
}

export function laboratoryFrame(time, duration, count) {
  return Math.max(0, Math.min(count - 1, Math.floor(Math.max(0, time) / Math.max(.001, duration) * count)));
}

export function createLaboratory(reference, trace) {
  const get = id => document.getElementById(id);
  const waves = ['reference-wave', 'lab-analysis-wave', 'rebuilt-wave'];
  for (const id of waves) {
    const data = id === 'rebuilt-wave' ? trace.pcm : reference.samples;
    get(id).innerHTML = `<rect width="1000" height="170" fill="#171e1a"/><path d="M0 85H1000" stroke="#465448"/><path d="${waveformPath(data)}" stroke="#d8ba76" stroke-width="2" fill="none"/><rect class="analysis-window" y="0" width="36" height="170" fill="#efaa66" fill-opacity=".24"/><path class="wave-playhead" d="M0 0V170" stroke="#fbf2d7" stroke-width="4"/>`;
  }
  const coeff = get('lab-coefficients');
  coeff.innerHTML = '<path d="M10 62H310" stroke="#a29885"/>' + Array.from({length:10}, (_,i) => `<rect x="${13+i*30}" width="17" y="62" height="1" fill="#b5441c"/><text x="${21+i*30}" y="121" text-anchor="middle" fill="#544e43" font-size="12">K${i+1}</text>`).join('');
  let manualFrame = 10, manualPhase = '';
  get('lab-slice').max = String(trace.frames.length - 1);
  get('lab-slice').addEventListener('input', e => { manualFrame = Number(e.target.value); manualPhase = 'analyze'; });
  function draw({phase = manualPhase, progress = 0, active = false} = {}) {
    const index = phase === 'analyze' && active ? laboratoryFrame(progress, 1, trace.frames.length) : manualFrame;
    const frame = trace.frames[index];
    document.querySelectorAll('[data-lab-stage]').forEach(el => el.classList.toggle('lab-active', el.dataset.labStage === phase));
    get('lab-energy').textContent = String(frame.energy);
    get('lab-pitch').textContent = frame.pitch ? Math.round(8000 / frame.pitch) + ' Hz' : 'Noise';
    get('lab-frame').textContent = `${index * 25} ms`;
    get('lab-slice').value = String(index);
    coeff.querySelectorAll('rect').forEach((bar, i) => {
      const k = (frame.k?.[i] || 0) / 512, height = Math.max(1, Math.abs(k) * 48);
      bar.setAttribute('height', height); bar.setAttribute('y', k > 0 ? 62-height : 62);
      bar.setAttribute('fill', k > 0 ? '#b5441c' : '#267974');
    });
    waves.forEach(id => {
      const wave = get(id), analyzing = id === 'lab-analysis-wave';
      const playing = active && ((phase === 'record' && id === 'reference-wave') || (phase === 'rebuild' && id === 'rebuilt-wave'));
      wave.querySelector('.analysis-window').setAttribute('x', index / trace.frames.length * 1000);
      wave.querySelector('.analysis-window').setAttribute('opacity', analyzing ? '1' : '0');
      wave.querySelector('.wave-playhead').setAttribute('transform', `translate(${Math.max(0,Math.min(1,progress))*1000} 0)`);
      wave.querySelector('.wave-playhead').setAttribute('opacity', playing ? '1' : '0');
    });
    document.querySelectorAll('[data-reel]').forEach(reel => reel.setAttribute('transform', `rotate(${phase === 'record' && active ? progress*360 : 0} ${reel.dataset.reel === 'left' ? 157 : 259} 53)`));
    get('lab-status').textContent = {record:'The recorded voice is the starting point.',analyze:'Move through 25 ms slices: energy, pitch, and ten filter settings.',rebuild:'Listen, adjust the numbers, and listen again.'}[phase] || 'Listen to the reference, inspect a slice, then hear its reconstruction.';
  }
  draw();
  return {draw, select(phase) { manualPhase = phase; }};
}
