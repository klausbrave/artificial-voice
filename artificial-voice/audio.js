import earlySource from "./early-sound.js?raw";
import synthesisSource from "./synthesis.js?raw";
import { VoiceSynthesis, renderVoice } from "./synthesis.js";
const processorSource =
  earlySource.replaceAll("export ", "") +
  synthesisSource.replace(/^import .*?;\n/gm, "").replaceAll("export ", "") +
  `
class MuseumProcessor extends AudioWorkletProcessor {
  constructor() { super(); this.voice = new VoiceSynthesis(sampleRate); this.port.onmessage = e => this.voice.set(e.data); }
  process(inputs, outputs) { const channel=outputs[0][0]; for(let i=0;i<channel.length;i++)channel[i]=this.voice.sample(); return true; }
}
registerProcessor('museum-voice',MuseumProcessor);`;
export class MuseumAudio {
  constructor() {
    this.active = null;
    this.request = 0;
  }
  async ready() {
    this.context ||= new AudioContext();
    await this.context.resume();
    if (this.node) return;
    this.loading ||= (async () => {
      const url = URL.createObjectURL(
        new Blob([processorSource], { type: "application/javascript" }),
      );
      try {
        await this.context.audioWorklet.addModule(url);
      } finally {
        URL.revokeObjectURL(url);
      }
      this.node = new AudioWorkletNode(this.context, "museum-voice", {
        outputChannelCount: [1],
      });
      this.gain = this.context.createGain();
      this.gain.gain.value = 0;
      this.analyser = this.context.createAnalyser();
      this.analyser.fftSize = 2048;
      this.node.connect(this.gain);
      this.gain.connect(this.analyser);
      this.analyser.connect(this.context.destination);
    })();
    await this.loading;
  }
  async play(id, parameters) {
    const request = ++this.request;
    await this.ready();
    if (request !== this.request) return;
    this.active = id;
    this.node.port.postMessage({ ...parameters, mode: id });
    this.gain.gain.setTargetAtTime(0.65, this.context.currentTime, 0.02);
  }
  update(parameters) {
    this.node?.port.postMessage(parameters);
  }
  stop() {
    this.request++;
    this.active = null;
    if (this.gain)
      this.gain.gain.setTargetAtTime(0, this.context.currentTime, 0.015);
    window.meSpeak?.stop();
  }
}
export async function prepareText(text, context, pitch = 50) {
  if (!window.meSpeak) {
    await new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "/mespeak/mespeak.js";
      script.onload = () =>
        window.meSpeak.loadVoice("en/en-us", (ok) =>
          ok ? resolve() : reject(new Error("Voice could not load")),
        );
      script.onerror = () => reject(new Error("Speech engine could not load"));
      document.head.append(script);
    });
  }
  const wave = await new Promise((resolve, reject) =>
    window.meSpeak.speak(
      text,
      { rawdata: true, speed: 150, pitch },
      (ok, id, data) =>
        ok ? resolve(data) : reject(new Error("Could not prepare speech")),
    ),
  );
  return context.decodeAudioData(wave.slice(0));
}
