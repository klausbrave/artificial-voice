import { renderSpeech, SAMPLE_RATE } from "./lpc.js";

export class SpeechPlayer extends EventTarget {
  constructor(rom) {
    super();
    this.rom = rom;
    this.context = null;
    this.source = null;
    this.trace = null;
    this.id = null;
    this.startedAt = 0;
    this.offset = 0;
    this.playing = false;
    this.token = 0;
    this.queue = [];
    this.loading = false;
    this.pitch = 1;
    this.speed = 1;
    this.raw = false;
    this.volume = 0.55;
    this.done = null;
  }
  async play(id, onDone = null) {
    if (!this.rom[id]) throw new Error("This phrase is not in the ROM.");
    this.stop();
    await this.loadPhrase(id, onDone);
  }
  async enqueue(id) {
    if (!this.rom[id]) throw new Error("This phrase is not in the ROM.");
    if (this.playing || this.loading) {
      this.queue.push(id);
      return;
    }
    await this.loadPhrase(id);
  }
  async loadPhrase(id, onDone = null) {
    const token = this.token;
    this.loading = true;
    this.id = id;
    this.done = onDone;
    this.trace = renderSpeech(Uint8Array.from(this.rom[id].bytes), {
      pitch: this.pitch,
      speed: this.speed,
    });
    this.offset = 0;
    try {
      await this.start(token);
    } finally {
      if (token === this.token) this.loading = false;
    }
  }
  async start(token = this.token) {
    this.context ||= new AudioContext({ latencyHint: "interactive" });
    this.gain ||= this.context.createGain();
    if (!this.connected) {
      this.gain.connect(this.context.destination);
      this.connected = true;
    }
    await this.context.resume();
    if (token !== this.token || !this.trace) return;
    this.gain.gain.value = this.volume;
    const samples = this.raw ? this.trace.excitation : this.trace.pcm;
    const buffer = this.context.createBuffer(1, samples.length, SAMPLE_RATE);
    buffer.copyToChannel(samples, 0);
    const node = this.context.createBufferSource();
    node.buffer = buffer;
    node.connect(this.gain);
    this.source = node;
    this.startedAt = this.context.currentTime - this.offset;
    this.playing = true;
    node.onended = () => {
      if (this.source !== node) return;
      this.playing = false;
      this.offset = this.trace.duration;
      this.source = null;
      this.dispatchEvent(new Event("change"));
      const done = this.done;
      this.done = null;
      const next = this.queue.shift();
      if (next)
        this.loadPhrase(next).catch((error) =>
          this.dispatchEvent(new CustomEvent("error", { detail: error })),
        );
      else done?.();
    };
    node.start(
      0,
      Math.min(this.offset, Math.max(0, this.trace.duration - 0.001)),
    );
    this.dispatchEvent(new Event("change"));
  }
  get time() {
    return this.trace
      ? Math.min(
          this.trace.duration,
          this.playing
            ? this.context.currentTime - this.startedAt
            : this.offset,
        )
      : 0;
  }
  pause() {
    if (!this.playing) return;
    this.offset = this.time;
    this.playing = false;
    if (this.source) {
      this.source.onended = null;
      this.source.stop();
      this.source = null;
    }
    this.dispatchEvent(new Event("change"));
  }
  resume() {
    if (this.trace && !this.playing && this.offset < this.trace.duration)
      return this.start();
  }
  stop() {
    this.token++;
    this.queue = [];
    this.loading = false;
    if (this.source) {
      this.source.onended = null;
      this.source.stop();
      this.source = null;
    }
    this.playing = false;
    this.offset = 0;
    this.done = null;
    this.dispatchEvent(new Event("change"));
  }
  setRaw(value) {
    const playing = this.playing;
    this.pause();
    this.raw = value;
    if (playing) this.start();
    this.dispatchEvent(new Event("change"));
  }
  setVolume(value) {
    this.volume = value;
    if (this.gain)
      this.gain.gain.setTargetAtTime(value, this.context.currentTime, 0.012);
  }
  state() {
    if (!this.trace) return null;
    const index = Math.min(
      this.trace.frames.length - 1,
      Math.floor((this.time * SAMPLE_RATE) / this.trace.frameSize),
    );
    const sub = Math.min(
      this.trace.states.length - 1,
      Math.floor(((this.time * SAMPLE_RATE) / this.trace.frameSize) * 8),
    );
    return {
      frame: this.trace.frames[index],
      values: this.trace.states[sub],
      index,
      time: this.time,
      trace: this.trace,
    };
  }
}
