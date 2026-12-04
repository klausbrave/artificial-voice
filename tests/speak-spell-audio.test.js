import { test, expect } from "bun:test";
import { SpeechPlayer } from "../speak-spell/audio.js";
import rom from "../speak-spell/data/rom.json";

function playerWithAudioClock() {
  const player = new SpeechPlayer(rom);
  player.context = {
    currentTime: 0,
    destination: {},
    resume: async () => {},
    createGain: () => ({ gain: { value: 0 }, connect() {} }),
    createBuffer: () => ({ copyToChannel() {} }),
    createBufferSource: () => ({
      connect() {},
      start() {},
      stop() {},
      onended: null,
    }),
  };
  return player;
}

async function finishUtterance(player) {
  player.source.onended();
  await Promise.resolve();
  await Promise.resolve();
}

test("rapid spelling preserves the prompt, C A T, and Enter feedback in order", async () => {
  const player = playerWithAudioClock();
  await player.play("spell_cat");
  await Promise.all(
    ["letter_C", "letter_A", "letter_T", "correct"].map((id) =>
      player.enqueue(id),
    ),
  );
  expect(player.id).toBe("spell_cat");
  for (const id of ["letter_C", "letter_A", "letter_T", "correct"]) {
    await finishUtterance(player);
    expect(player.id).toBe(id);
    expect(player.playing).toBe(true);
  }
  await finishUtterance(player);
  expect(player.playing).toBe(false);
  expect(player.queue).toEqual([]);
});

test("letters typed during audio startup are retained and Stop clears pending speech", async () => {
  const player = playerWithAudioClock();
  const starting = player.enqueue("letter_C");
  await player.enqueue("letter_A");
  await starting;
  expect(player.id).toBe("letter_C");
  expect(player.queue).toEqual(["letter_A"]);
  player.stop();
  expect(player.queue).toEqual([]);
  expect(player.source).toBeNull();
  await player.play("hello");
  await finishUtterance(player);
  expect(player.id).toBe("hello");
  expect(player.playing).toBe(false);
});

test("every alphabet key has a decodable speech entry", () => {
  for (const letter of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") {
    expect(rom["letter_" + letter].frames).toBeGreaterThan(0);
  }
});
