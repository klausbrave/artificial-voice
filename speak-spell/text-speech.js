import { encodeLpc } from './encode-lpc.js';

let loading;
function loadVoice() {
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Voice preparation timed out. Please retry.')), 30000);
    const script = document.createElement('script');
    script.src = new URL('mespeak/mespeak.js', document.baseURI).href;
    script.onerror = () => { clearTimeout(timeout); script.remove(); reject(new Error('Could not load the text voice. Please retry.')); };
    script.onload = () => window.meSpeak.loadVoice('en/en-us', (ok) => {
      clearTimeout(timeout);
      if (ok) resolve(window.meSpeak); else reject(new Error('Could not load the English pronunciation data.'));
    });
    document.head.append(script);
  }).catch(error => { loading = null; throw error; });
  return loading;
}

export async function textToLpc(text, context) {
  const engine = await loadVoice();
  const wave = await new Promise((resolve, reject) => {
    engine.speak(text, { rawdata: true, speed: 145, pitch: 35, amplitude: 100 }, (ok, id, data) =>
      ok ? resolve(data) : reject(new Error('Could not prepare that phrase.')));
  });
  // Decode/resample silently. Only the newly encoded LPC is sent to the speaker.
  const audio = await context.decodeAudioData(wave.slice(0));
  const offline = new OfflineAudioContext(1, Math.ceil(audio.duration * 8000), 8000);
  const source = offline.createBufferSource(); source.buffer = audio;
  source.connect(offline.destination); source.start();
  const pcm = (await offline.startRendering()).getChannelData(0);
  return encodeLpc(pcm);
}
