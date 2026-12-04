export class StoryPlayer extends EventTarget {
  constructor(chapters, files, audio = new Audio()) {
    super();
    this.chapters = chapters;
    this.files = files;
    this.audio = audio;
    this.index = 0;
    this.started = false;
    this.complete = false;
    this.token = 0;
    audio.addEventListener("play", () =>
      this.dispatchEvent(new Event("change")),
    );
    audio.addEventListener("pause", () =>
      this.dispatchEvent(new Event("change")),
    );
    audio.addEventListener("ended", () =>
      this.playChapter(this.index + 1).catch((error) =>
        this.dispatchEvent(new CustomEvent("error", { detail: error })),
      ),
    );
  }
  get duration() {
    return this.chapters.reduce(
      (total, chapter) => total + chapter.duration,
      0,
    );
  }
  get position() {
    if (!this.started) return 0;
    if (this.complete) return this.duration;
    return (
      this.chapters
        .slice(0, this.index)
        .reduce((total, chapter) => total + chapter.duration, 0) +
      Math.min(this.audio.currentTime, this.chapters[this.index].duration)
    );
  }
  async playChapter(index) {
    this.pause();
    if (index >= this.chapters.length) {
      this.complete = true;
      this.dispatchEvent(new Event("complete"));
      this.dispatchEvent(new Event("change"));
      return;
    }
    this.index = index;
    this.started = true;
    this.complete = false;
    this.audio.src = this.files[index];
    this.audio.currentTime = 0;
    this.dispatchEvent(new Event("chapter"));
    await this.resume();
  }
  pause() {
    this.token++;
    this.audio.pause();
    this.dispatchEvent(new Event("change"));
  }
  async resume() {
    if (!this.started || this.complete) return this.playChapter(0);
    const token = ++this.token;
    try {
      await this.audio.play();
    } catch (error) {
      if (token === this.token) throw error;
    }
  }
}
