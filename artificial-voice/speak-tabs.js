export function mountSpeakTabs(pauseStory) {
  const section = document.getElementById("speak");
  const grid = section.querySelector(".exhibit-grid");
  const tabs = [
    ["play", "Play the toy"],
    ["sounds", "Vowels & consonants"],
    ["recipe", "Voice recipe"],
    ["chips", "Memory & chips"],
    ["code", "Logic & code"],
    ["sources", "Build & sources"],
  ];
  const nav = document.createElement("div");
  nav.className = "speak-tabs";
  nav.setAttribute("role", "tablist");
  nav.setAttribute("aria-label", "Speak and Spell chapters");
  const playPanel = document.createElement("div");
  playPanel.id = "speak-play-pane";
  playPanel.className = "speak-tab-panel";
  playPanel.setAttribute("role", "tabpanel");
  playPanel.setAttribute("aria-labelledby", "speak-tab-play");
  const detailPanel = document.createElement("div");
  detailPanel.id = "speak-details-pane";
  detailPanel.className = "speak-tab-panel";
  detailPanel.setAttribute("role", "tabpanel");
  detailPanel.hidden = true;
  const frame = document.createElement("iframe");
  frame.title = "Interactive Speak and Spell laboratory";
  frame.className = "speak-laboratory-frame";
  frame.loading = "lazy";
  const renodeFrame = document.createElement("iframe");
  renodeFrame.title = "Renode TI speech execution inspector";
  renodeFrame.className = "speak-laboratory-frame";
  renodeFrame.hidden = true;
  const codeViews = document.createElement("div");
  codeViews.className = "code-views";
  codeViews.hidden = true;
  codeViews.innerHTML =
    '<button type="button" aria-pressed="true">Code laboratory</button><button type="button" aria-pressed="false">Inspect a Renode execution</button>';
  const selectCode = (renode) => {
    pauseStory();
    frame.hidden = renode;
    renodeFrame.hidden = !renode;
    if (renode && !renodeFrame.getAttribute("src"))
      renodeFrame.src = "/renode/";
    [...codeViews.children].forEach((button, i) =>
      button.setAttribute("aria-pressed", String(Boolean(i) === renode)),
    );
  };
  codeViews.children[0].addEventListener("click", () => selectCode(false));
  codeViews.children[1].addEventListener("click", () => selectCode(true));
  detailPanel.append(codeViews, frame, renodeFrame);
  const identity = section.querySelector(".date");
  identity.classList.add("speak-identity");
  grid.before(identity, nav, playPanel, detailPanel);
  playPanel.append(grid);
  let selected = "play",
    ready = false;
  const send = (message) =>
    [frame, renodeFrame].forEach((child) =>
      child.contentWindow?.postMessage(message, location.origin),
    );
  const choose = (id) => {
    pauseStory();
    selected = id;
    codeViews.hidden = id !== "code";
    frame.hidden = false;
    renodeFrame.hidden = true;
    codeViews.children[0].setAttribute("aria-pressed", "true");
    codeViews.children[1].setAttribute("aria-pressed", "false");
    section.scrollIntoView({ block: "start", behavior: "smooth" });
    for (const button of nav.querySelectorAll("button")) {
      const active = button.dataset.view === id;
      button.setAttribute("aria-selected", String(active));
      button.tabIndex = active ? 0 : -1;
    }
    playPanel.hidden = id !== "play";
    detailPanel.hidden = id === "play";
    detailPanel.setAttribute("aria-labelledby", "speak-tab-" + id);
    send({ type: "laboratory-stop" });
    if (id !== "play") {
      if (!frame.getAttribute("src")) frame.src = "/speak-spell/?embed=1";
      if (ready) send({ type: "laboratory-view", view: id });
    }
  };
  for (const [id, label] of tabs) {
    const button = document.createElement("button");
    button.id = "speak-tab-" + id;
    button.dataset.view = id;
    button.textContent = label;
    button.setAttribute("role", "tab");
    button.setAttribute("aria-selected", String(id === "play"));
    button.tabIndex = id === "play" ? 0 : -1;
    button.setAttribute(
      "aria-controls",
      id === "play" ? playPanel.id : detailPanel.id,
    );
    button.addEventListener("click", () => choose(id));
    nav.append(button);
  }
  nav.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const index = tabs.findIndex(([id]) => id === selected);
    const next =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? tabs.length - 1
          : (index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) %
            tabs.length;
    choose(tabs[next][0]);
    nav.children[next].focus();
  });
  window.addEventListener("message", (event) => {
    if (
      ![frame.contentWindow, renodeFrame.contentWindow].includes(
        event.source,
      ) ||
      event.origin !== location.origin
    )
      return;
    if (event.data?.type === "laboratory-ready") {
      ready = true;
      send({ type: "laboratory-view", view: selected });
    }
    if (event.data?.type === "laboratory-interaction") pauseStory(false);
  });
  return {
    showView: choose,
    stop: () => send({ type: "laboratory-stop" }),
    showPlay: () => {
      if (selected !== "play") {
        selected = "play";
        playPanel.hidden = false;
        detailPanel.hidden = true;
        send({ type: "laboratory-stop" });
        for (const button of nav.querySelectorAll("button")) {
          const active = button.dataset.view === "play";
          button.setAttribute("aria-selected", String(active));
          button.tabIndex = active ? 0 : -1;
        }
      }
    },
  };
}
