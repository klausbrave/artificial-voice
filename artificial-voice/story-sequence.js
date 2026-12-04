import {
  makeLessonScore,
  lessonFrame,
  renderLesson,
} from "./speech-lessons.js";
import {
  compileKempelen,
  kempelenFrame,
  renderKempelen,
} from "./kempelen-score.js";

export function scoreForCue(cue) {
  if (cue.sound?.lesson)
    return makeLessonScore(cue.exhibit, cue.sound.recipe || 0);
  if (cue.sound?.kempelen)
    return compileKempelen(cue.sound.kempelen, {
      separate: Boolean(cue.sound.separate),
    });
  return null;
}
export function renderCueScore(cue, score) {
  return cue.sound.kempelen ? renderKempelen(score) : renderLesson(score);
}
export function frameForCue(cue, score, elapsed) {
  return cue.sound.kempelen
    ? kempelenFrame(score, elapsed)
    : lessonFrame(score, elapsed);
}
export function chapterRange(data, id) {
  const cues = data.cues.filter((cue) => cue.exhibit === id);
  if (!cues.length) return { start: 0, end: data.duration };
  return {
    start: cues[0].start,
    end: cues.at(-1).start + cues.at(-1).duration,
  };
}
