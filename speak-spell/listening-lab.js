import { examples, exampleTraces, storageStats, bytesRead } from './sound-examples.js';
import { renderSpeech } from './lpc.js';
import rom from './data/rom.json';

export function createListeningLab({ play, stop, speechRom = rom }) {
  const $ = id => document.getElementById(id);
  let selected = 'vowel', raw = false, current = null, active = false, displayed = 'vowel';
  const previewTimes = new WeakMap();
  function previewTime(trace) {
    if (!previewTimes.has(trace)) {
      let best = 0, start = 0;
      for (let i = 0; i + 320 <= trace.pcm.length; i += 160) {
        let energy = 0;
        for (let j = i; j < i + 320; j++) energy += trace.pcm[j] ** 2;
        if (energy > best) { best = energy; start = i; }
      }
      previewTimes.set(trace, start / 8000);
    }
    return previewTimes.get(trace);
  }
  const cat = renderSpeech(Uint8Array.from(rom.cat.bytes));
  const size = storageStats(rom.cat.bytes, cat);
  $('stored-size').textContent = size.encoded + ' bytes';
  $('wave-size').textContent = size.pcm16.toLocaleString() + ' bytes';
  $('size-ratio').textContent = Math.round(size.pcm16 / size.encoded) + '× smaller';
  $('cat-duration').textContent = size.duration.toFixed(2) + ' seconds';
  $('stored-bar').style.width = `${100 * size.encoded / size.pcm16}%`;
  $('memory-cell').textContent = size.encoded + ' of 32,768 bytes';

  function select(id, isRaw = false) {
    selected = id; displayed = id; raw = isRaw;
    $('raw-example').checked = raw;
    document.querySelectorAll('[data-example]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.example === id)));
    $('listen-description').textContent = examples[id].description;
    $('listen-wave-title').textContent = raw ? 'Before the filter · raw source' : 'After the filter · sound you hear';
    $('listen-kind').textContent = ['hiss', 'shh'].includes(id) ? 'Irregular noise' : examples[id].glide ? 'Changing vowel' : 'Repeating pattern';
    current = { trace: exampleTraces[id], time: .4 };
    draw(current, false, id);
  }
  document.querySelectorAll('[data-example]').forEach(button => button.addEventListener('click', () => {
    select(button.dataset.example, raw);
    play(selected, raw);
  }));
  $('raw-example').addEventListener('change', () => {
    select(selected, $('raw-example').checked);
    play(selected, raw);
  });
  $('stop-example').addEventListener('click', stop);

  function draw(state, playing, id, preview = false) {
    active = playing;
    if ((playing || preview) && id !== displayed) {
      if (examples[id]) select(id, false);
      else {
        displayed = id; raw = false;
        $('raw-example').checked = false;
        document.querySelectorAll('[data-example]').forEach(b => b.setAttribute('aria-pressed', 'false'));
        $('listen-description').textContent = 'The toy is speaking. Follow the actual sound below.';
        $('listen-wave-title').textContent = 'After the filter · sound you hear';
        $('listen-kind').textContent = speechRom[id]?.text || 'Speech';
      }
    }
    if (state && displayed === id) current = state;
    id = displayed;
    if (id === 'custom') $('listen-kind').textContent = speechRom[id]?.text || 'Your phrase';
    if (!current) return;
    const { trace, time } = current;
    const canvas = $('listen-wave'), c = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
    const samples = raw ? trace.excitation : trace.pcm;
    // Freeze a useful mid-sound view when playback ends, rather than blank silence.
    const t = playing ? time : previewTime(trace);
    const start = Math.min(Math.floor(t * 8000), samples.length - 320);
    const segment = samples.subarray(Math.max(0, start), Math.max(0, start) + 320);
    const peak = Math.max(.001, ...segment.map(Math.abs));
    c.fillStyle = '#171a17'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#394138'; c.lineWidth = 1;
    for (let x = 0; x <= w; x += w / 8) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w, h / 2); c.stroke();
    c.strokeStyle = '#eac368'; c.lineWidth = 2.5; c.beginPath();
    segment.forEach((value, index) => {
      const x = index / 319 * w, y = h / 2 - value / peak * h * .37;
      if (index) c.lineTo(x, y); else c.moveTo(x, y);
    }); c.stroke();
    $('listen-state').textContent = playing ? 'Playing' : 'Ready to replay';
    $('stop-example').disabled = !playing;
    $('listen-progress').max = trace.duration;
    $('listen-progress').value = playing || time === trace.duration ? time : 0;
    const bytes = (examples[id] || speechRom[id])?.bytes;
    if (bytes) {
      const size = storageStats(bytes, trace);
      $('listen-bytes').textContent = size.encoded + ' bytes → ' + size.samples.toLocaleString() + ' samples';
      $('read-bytes').textContent = playing ? bytesRead(bytes, trace, time) + ' / ' + size.encoded + ' bytes read' : size.encoded + ' encoded bytes';
    }
    document.querySelectorAll('.live-path').forEach(element => element.classList.toggle('is-playing', playing));
  }
  select(selected);
  return { draw, select, preview: (id, trace) => draw({ trace, time: 0 }, false, id, true), get active() { return active; } };
}
