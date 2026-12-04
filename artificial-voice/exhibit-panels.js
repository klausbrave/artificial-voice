import { historicalScenes, historyMarkup } from "./historical-scenes.js";

// Move existing nodes so their input state, audio handlers and 3D canvas survive.
export function mountExhibitPanels(exhibits, playChapter, pauseStory) {
  const views = new Map();
  for (const exhibit of exhibits) {
    const id = exhibit.id;
    const section = document.getElementById(id);
    const copy = section.querySelector(".copy");
    const scene = historicalScenes[id];
    const chapter = document.createElement("button");
    chapter.className = "chapter-play";
    chapter.textContent = "▶ Hear this chapter";
    chapter.addEventListener("click", () => playChapter(id));
    const description = copy.querySelector(".description");
    description.before(chapter);
    description.insertAdjacentHTML("afterend", historyMarkup(id));
    const original = document.createElement("div");
    const evidence = document.createElement("p");
    evidence.textContent = scene.evidence;
    const reference = copy.querySelector(".historical-context");
    if (reference) original.append(reference);
    original.append(evidence);
    const sources = document.createElement("div");
    sources.className = "citations";
    for (const [label, url] of scene.sources) {
      const link = document.createElement("a");
      Object.assign(link, {
        textContent: label,
        href: url,
        target: "_blank",
        rel: "noopener",
      });
      sources.append(link);
    }
    original.append(sources);
    if (id === "speak") {
      const details = document.createElement("details");
      details.className = "original-details";
      details.innerHTML =
        "<summary>Original device & historical demonstration</summary>";
      details.append(original);
      copy.append(details);
      continue;
    }
    const play = document.createElement("div");
    const inside = document.createElement("div");
    for (const child of [...copy.children]) {
      if (
        child.matches(".date,h2,.chapter-play,.description,.historical-scene")
      )
        continue;
      (child.matches(".method") ? inside : play).append(child);
    }
    const details = section.querySelector(".read-more");
    for (const child of [...details.children]) {
      if (!child.matches("summary")) inside.append(child);
    }
    details.remove();
    const mechanism = play.querySelector(
      ".kempelen-demo > details:not(.compose-word)",
    );
    if (mechanism) inside.prepend(mechanism);
    const limitation = play.querySelector(".lesson-limitation");
    if (limitation) inside.prepend(limitation);
    const tabs = document.createElement("div");
    tabs.className = "exhibit-tabs";
    tabs.setAttribute("role", "tablist");
    tabs.setAttribute("aria-label", exhibit.name + " views");
    const panels = { play, inside, original };
    const choose = (key) => {
      for (const [name, panel] of Object.entries(panels)) {
        panel.hidden = name !== key;
        const button = tabs.querySelector(`[data-view="${name}"]`);
        button.setAttribute("aria-selected", String(name === key));
        button.tabIndex = name === key ? 0 : -1;
      }
    };
    for (const [key, label] of [
      ["play", "Play"],
      ["inside", "How it works"],
      ["original", "Original"],
    ]) {
      const button = document.createElement("button");
      Object.assign(button, { textContent: label, id: `${id}-tab-${key}` });
      button.dataset.view = key;
      button.setAttribute("role", "tab");
      button.setAttribute("aria-controls", `${id}-panel-${key}`);
      button.addEventListener("click", () => {
        pauseStory();
        choose(key);
      });
      tabs.append(button);
      panels[key].id = `${id}-panel-${key}`;
      panels[key].className = "exhibit-panel";
      panels[key].setAttribute("role", "tabpanel");
      panels[key].setAttribute("aria-labelledby", button.id);
    }
    tabs.addEventListener("keydown", (event) => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key))
        return;
      event.preventDefault();
      const buttons = [...tabs.children];
      const index = buttons.indexOf(document.activeElement);
      const next =
        event.key === "Home"
          ? 0
          : event.key === "End"
            ? 2
            : (index + (event.key === "ArrowRight" ? 1 : 2)) % 3;
      buttons[next].click();
      buttons[next].focus();
    });
    copy.append(tabs, play, inside, original);
    choose("play");
    views.set(id, { choose, inside });
  }
  return views;
}
