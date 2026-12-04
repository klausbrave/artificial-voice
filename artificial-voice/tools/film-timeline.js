// The packager prefixes this script with film.duration and its compact cue list.
async function startFilm() {
  await window.exhibit.ready;
  const caption = document.getElementById("film-caption");
  const identity = document.querySelector("#speak .speak-identity");
  document.querySelector("#speak .copy").prepend(identity);
  identity.classList.remove("speak-identity");
  const poses = new Map();
  const lenses = { darwin: 1.27, resonators: 1.27, kempelen: 1.09, voder: 1.13,
    pattern: 1.23, daisy: 1.32, speak: 1, formant: 1.24 };
  let lastDevice;
  function draw(time) {
    window.__capture.time = time;
    const cue = film.cues.findLast(cue => cue.start <= time) || film.cues[0];
    const id = cue.exhibit;
    if (id !== lastDevice) {
      window.exhibit.seekStoryFrame(time);
      lastDevice = id;
    }
    const model = window.exhibit.models.get(id);
    if (model?.controls) {
      if (!poses.has(id)) {
        const start = film.cues.find(cue => cue.exhibit === id).start;
        const end = film.cues.find(cue => cue.start > start && cue.exhibit !== id)?.start ?? film.duration;
        const offset = model.camera.position.clone().sub(model.controls.target);
        if (id === "darwin") model.controls.target.set(-.45, .94, 0);
        if (id === "kempelen") model.controls.target.set(0, 2.23, .12);
        poses.set(id, { offset, start, end });
      }
      const { offset, start, end } = poses.get(id);
      const fraction = Math.max(0, Math.min(1, (time - start) / (end - start)));
      const angle = (fraction - .5) * .13;
      const sin = Math.sin(angle), cos = Math.cos(angle);
      model.camera.position.set(offset.x * cos + offset.z * sin, offset.y, offset.z * cos - offset.x * sin);
      model.camera.position.add(model.controls.target);
      model.camera.zoom = lenses[id] * (1 + .035 * fraction);
      model.camera.updateProjectionMatrix();
    }
    window.exhibit.seekStoryFrame(time);
    caption.textContent = cue.caption;
  }
  const frame = { time: 0 };
  const timeline = gsap.timeline({ paused: true });
  timeline.to(frame, { time: film.duration, duration: film.duration, ease: "none",
    onUpdate: () => draw(frame.time) }, 0);
  draw(Number(new URLSearchParams(location.search).get("at")) || 0);
  window.__timelines = window.__timelines || {};
  window.__timelines.main = timeline;
  window.addEventListener("hf-seek", event => draw(event.detail.time));
}
if (window.exhibit) document.fonts.ready.then(startFilm);
else window.addEventListener("exhibit-ready", () => document.fonts.ready.then(startFilm), { once: true });
