const plates = import.meta.glob("./media/studio/{darwin,resonators,kempelen,voder,pattern,daisy,speak,formant}.webp", {
  eager: true,
  query: "?url",
  import: "default",
});

export function mountStudioViews(exhibits, archivePlate) {
  const dialog = document.createElement("dialog");
  dialog.className = "studio-dialog";
  dialog.setAttribute("aria-labelledby", "studio-title");
  dialog.innerHTML = `<header><h2 id="studio-title"></h2><form method="dialog"><button autofocus>Close</button></form></header><figure><img alt=""><figcaption>Studio render of the reconstruction <a target="_blank" rel="noopener">Full resolution ↗</a></figcaption></figure>`;
  document.body.append(dialog);
  const picture = dialog.querySelector("img");
  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    )
      dialog.close();
  });
  for (const { id, name } of exhibits) {
    const src = plates[`./media/studio/${id}.webp`] ?? archivePlate?.(id);
    if (!src) continue;
    const stage = document.getElementById(`model-${id}`);
    const preview = document.createElement("img");
    preview.className = "studio-preview";
    Object.assign(preview, {
      loading: "lazy",
      decoding: "async",
      alt: `Studio render of ${name}`,
      src,
    });
    stage.append(preview);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "studio-open";
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-label", `View studio render of ${name}`);
    button.textContent = "Studio render";
    const thumb = preview.cloneNode();
    thumb.className = "";
    thumb.alt = "";
    button.prepend(thumb);
    stage.parentElement
      .querySelector(".model-tools")
      .insertBefore(
        button,
        stage.parentElement.querySelector("[data-action=reset]"),
      );
    button.addEventListener("click", () => {
      dialog.querySelector("h2").textContent = name;
      picture.src = src;
      picture.alt = preview.alt;
      dialog.querySelector("a").href = src;
      dialog.showModal();
    });
  }
}

export function showStudioFallback(stage) {
  stage.classList.remove("live-model");
  if (stage.querySelector(".studio-notice")) return;
  const notice = document.createElement("p");
  notice.className = "studio-notice";
  notice.textContent =
    "Live 3D is unavailable. You can still use the sound controls.";
  stage.append(notice);
}

export function showLiveModel(stage, canvas) {
  stage.classList.add("live-model");
  canvas.addEventListener("webglcontextlost", () => showStudioFallback(stage));
  canvas.addEventListener("webglcontextrestored", () =>
    stage.classList.add("live-model"),
  );
}
