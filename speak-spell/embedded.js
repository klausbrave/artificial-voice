// Reuse the complete laboratory inside the history page's tabbed exhibit.
export function mountEmbeddedLaboratory(stop) {
  if (!new URLSearchParams(location.search).has("embed")) return;
  document.body.classList.add("embedded-laboratory");
  const groups = {
    sounds: ["listen"],
    recipe: ["recording", "memory"],
    chips: ["resources", "hardware", "speaker"],
    code: ["how", "logic", "noise"],
    sources: ["build", "sources"],
  };
  const host = document.createElement("div");
  host.id = "embedded-laboratory";
  document.body.append(host);
  const panels = new Map();
  for (const [name, ids] of Object.entries(groups)) {
    const panel = document.createElement("section");
    panel.className = "embedded-panel";
    panel.dataset.view = name;
    panel.hidden = true;
    for (const id of ids) panel.append(document.getElementById(id));
    host.append(panel);
    panels.set(name, panel);
  }
  const select = (name) => {
    if (!panels.has(name)) return;
    stop();
    for (const [key, panel] of panels) panel.hidden = key !== name;
    window.scrollTo(0, 0);
    // Expanding the original source library makes citations immediately available.
    if (name === "sources")
      document.querySelector(".source-library").open = true;
  };
  window.addEventListener("message", (event) => {
    if (event.source !== parent || event.origin !== location.origin) return;
    if (event.data?.type === "laboratory-stop") stop();
    if (event.data?.type === "laboratory-view") select(event.data.view);
  });
  document.addEventListener(
    "pointerdown",
    () =>
      parent.postMessage({ type: "laboratory-interaction" }, location.origin),
    true,
  );
  select("sounds");
  parent.postMessage({ type: "laboratory-ready" }, location.origin);
}
