import { test, expect } from "bun:test";
import { StoryPlayer } from "../speak-spell/story-player.js";

class AudioStub extends EventTarget {
  currentTime = 0;
  paused = true;
  src = "";
  async play() {
    this.paused = false;
    this.dispatchEvent(new Event("play"));
  }
  pause() {
    this.paused = true;
    this.dispatchEvent(new Event("pause"));
  }
}

function makeStory() {
  const audio = new AudioStub();
  return new StoryPlayer(
    [{ duration: 10 }, { duration: 20 }, { duration: 15 }],
    ["a.mp3", "b.mp3", "c.mp3"],
    audio,
  );
}

test("a soundbite interruption preserves the current chapter and exact resume position", async () => {
  const story = makeStory();
  await story.playChapter(1);
  story.audio.currentTime = 7.25;
  story.pause();
  expect(story.position).toBe(17.25);
  expect(story.audio.paused).toBe(true);
  await story.resume();
  expect(story.index).toBe(1);
  expect(story.audio.currentTime).toBe(7.25);
  expect(story.audio.src).toBe("b.mp3");
  expect(story.audio.paused).toBe(false);
});

test("overall progress includes earlier chapters and remains complete at the end", async () => {
  const story = makeStory();
  expect(story.duration).toBe(45);
  expect(story.position).toBe(0);
  await story.playChapter(2);
  story.audio.currentTime = 8;
  expect(story.position).toBe(38);
  await story.playChapter(3);
  expect(story.complete).toBe(true);
  expect(story.position).toBe(45);
  await story.resume();
  expect(story.index).toBe(0);
  expect(story.position).toBe(0);
});

test("explicit restart resets position while ordinary pauses do not", async () => {
  const story = makeStory();
  await story.playChapter(2);
  story.audio.currentTime = 5;
  story.pause();
  story.pause();
  expect(story.position).toBe(35);
  await story.playChapter(0);
  expect(story.position).toBe(0);
  expect(story.complete).toBe(false);
});
