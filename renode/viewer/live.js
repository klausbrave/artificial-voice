const bridge = "http://127.0.0.1:5335";
export class LiveDevice {
  constructor() {
    this.connected = false;
    this.running = false;
    this.token = 0;
    this.state = null;
    this.sources = new Set();
    this.panel = document.getElementById("live-controls");
    this.status = this.panel.querySelector("[data-live-status]");
    this.select = this.panel.querySelector("select");
    this.connectButton = this.panel.querySelector("[data-connect]");
    this.playButton = this.panel.querySelector("[data-live-play]");
    this.connectButton.onclick = () =>
      this.connect().catch((e) => this.fail(e));
    this.playButton.onclick = () => this.toggle().catch((e) => this.fail(e));
    this.panel.querySelector("[data-live-reset]").onclick = () =>
      this.load().catch((e) => this.fail(e));
    for (const button of this.panel.querySelectorAll("[data-step]"))
      button.onclick = () =>
        this.step(Number(button.dataset.step), true).catch((e) => this.fail(e));
    this.select.onchange = () => this.load().catch((e) => this.fail(e));
    window.addEventListener("renode-stop-live", () => this.pause());
    setInterval(() => {
      if (this.connected && !this.running && !this.busy) this.poll();
    }, 700);
  }
  async request(path, body = {}) {
    const response = await fetch(bridge + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(12000),
    });
    const result = await response.json();
    if (!response.ok) throw Error(result.error || "Live Renode request failed");
    return result;
  }
  emit(state) {
    this.state = state;
    window.dispatchEvent(
      new CustomEvent("renode-live-state", { detail: state }),
    );
    this.status.textContent = `Connected to Renode · ${state.talking ? "speech active" : "speech stopped"} · sample ${state.sample}`;
  }
  async connect() {
    this.status.textContent = "Connecting to the live Renode device…";
    const result = await this.request("/connect");
    const selected = this.select.value || "house";
    this.select.replaceChildren(
      ...result.phrases.map((phrase) => {
        const option = document.createElement("option");
        option.value = phrase;
        option.textContent = phrase.replaceAll("_", " ");
        return option;
      }),
    );
    this.select.value = selected;
    this.connected = true;
    for (const button of this.panel.querySelectorAll("[data-requires-live]"))
      button.disabled = false;
    this.select.disabled = false;
    this.connectButton.textContent = "Reconnect";
    document.body.classList.add("live-connected");
    window.dispatchEvent(new Event("renode-live-connected"));
    await this.load();
  }
  pause() {
    this.running = false;
    this.token++;
    this.playButton.textContent = "Run live";
    for (const source of this.sources) {
      try {
        source.stop();
      } catch {}
      source.disconnect();
    }
    this.sources.clear();
    this.nextAudioTime = 0;
  }
  async load(phrase = this.select.value) {
    this.pause();
    this.busy = true;
    try {
      this.select.value = phrase;
      this.emit(await this.request("/load", { phrase }));
    } finally {
      this.busy = false;
    }
  }
  async poll() {
    this.busy = true;
    try {
      this.emit(await this.request("/state"));
    } catch (error) {
      this.fail(error);
    } finally {
      this.busy = false;
    }
  }
  async step(count, audible = false) {
    if (this.busy) return;
    if (audible) this.pause();
    this.busy = true;
    const token = this.token;
    try {
      if (audible) {
        this.context ||= new AudioContext();
        await this.context.resume();
      }
      const result = await this.request("/step", {
        count,
        first: this.state?.sample || 0,
      });
      this.emit(result);
      if (token === this.token && (this.running || audible))
        this.playSamples(result.pcm);
    } finally {
      this.busy = false;
    }
  }
  playSamples(pcm) {
    if (!pcm?.length || !this.context) return;
    const buffer = this.context.createBuffer(1, pcm.length, 8000);
    buffer.copyToChannel(
      Float32Array.from(pcm, (sample) => sample / 32768),
      0,
    );
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.connect(this.context.destination);
    this.nextAudioTime = Math.max(
      this.context.currentTime + 0.015,
      this.nextAudioTime || 0,
    );
    source.start(this.nextAudioTime);
    this.nextAudioTime += buffer.duration;
    this.sources.add(source);
    source.onended = () => {
      this.sources.delete(source);
      source.disconnect();
    };
  }
  async toggle() {
    if (this.running) {
      this.pause();
      return;
    }
    if (!this.connected) await this.connect();
    if (!this.state?.talking) await this.load();
    this.context ||= new AudioContext();
    await this.context.resume();
    this.running = true;
    this.playButton.textContent = "Pause live";
    const token = ++this.token;
    while (this.running && token === this.token) {
      await this.step(800);
      if (!this.state.talking) {
        this.running = false;
        this.playButton.textContent = "Replay live";
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 80));
    }
  }
  async key(key) {
    const phrase = /^[A-Z]$/.test(key) ? "letter_" + key : "house";
    if (key === "OFF") {
      this.pause();
      return;
    }
    if (!this.connected) await this.connect();
    await this.load(phrase);
    await this.toggle();
  }
  fail(error) {
    this.pause();
    this.connected = false;
    this.status.textContent = `Live engine unavailable. ${error.message}. Run the Renode launcher and live bridge, then reconnect.`;
    document.body.classList.remove("live-connected");
    window.dispatchEvent(new Event("renode-live-disconnected"));
  }
}
