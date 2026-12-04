import { earlyById } from "./early-exhibits.js";
const earlyImages = {
  memnon: [
    "https://upload.wikimedia.org/wikipedia/commons/8/8f/2005-03-30_Urlaub_Aegypten_%28134%29.jpg",
    "Colossi of Memnon photographed in 2005",
    "GT1976 · CC BY-SA 4.0 · unchanged",
    "https://commons.wikimedia.org/wiki/File:2005-03-30_Urlaub_Aegypten_(134).jpg",
  ],
  bullroarer: [
    "https://collectionapi.metmuseum.org/api/collection/v1/iiif/313768/673055/restricted",
    "Namau bullroarer, late nineteenth–early twentieth century",
    "The Metropolitan Museum of Art · 1979.206.1545",
  ],
  sistrum: [
    "https://collection.cincinnatiartmuseum.org/internal/media/dispatcher/122911/preview",
    "Arched sistrum with Hathor head, 712–30 BCE",
    "Cincinnati Art Museum",
    "https://collection.cincinnatiartmuseum.org/objects/5321/sistrum-with-hathor-head",
  ],
  hydraulis: [
    "https://www.gutenberg.org/cache/epub/77400/images/fig76.jpg",
    "Organ mechanism, figure 76 in the 1851 translation of Heron",
    "Public domain · Greenwood translation, Woodcroft edition",
  ],
  heron: [
    "https://www.gutenberg.org/cache/epub/77400/images/fig14.jpg",
    "Water-powered bird, figure 14 in the 1851 translation of Heron",
    "Public domain · Greenwood translation, Woodcroft edition",
  ],
};
const { darwin } = earlyById;
export const historyReferences = {
  ...Object.fromEntries(
    Object.entries(earlyImages).map(([id, [image, caption, credit, source]]) => {
      const exhibit = earlyById[id];
      const methodSource = exhibit.sources[0][1];
      return [
        id,
        {
          image, caption, credit, source: source ?? methodSource, methodSource,
          operation: exhibit.operation, power: exhibit.power, guide: exhibit.instruction,
        },
      ];
    }),
  ),
  darwin: {
    caption: darwin.name,
    credit: "Read the surviving account",
    source: darwin.sources[0][1],
    operation: darwin.operation,
    power: darwin.power,
    guide: darwin.instruction,
    methodSource: darwin.sources[0][1],
    excerpt: "“a wooden mouth with lips of soft leather” — Erasmus Darwin, 1803",
  },
  kempelen: {
    image:
      "https://www.deutsches-museum.de/assets/_processed_/8/2/csm_Sammlung_Highlight_Sprechapparat_0db9d03c9f.jpg",
    caption:
      "Surviving speaking machine, c. 1800 · Deutsches Museum, inv. 6596",
    credit: "Photo © Deutsches Museum",
    source:
      "https://www.deutsches-museum.de/en/museum/collections/highlights/speech-apparatus",
    operation:
      "The right elbow pumps the bellows, right fingers work the valves, and the left hand cups the rubber mouth.",
    power: "Human-powered air. The reed vibrates in the airflow.",
    guide:
      "On this model, hold the bellows. Lift the cover to reach the mouth and nose controls.",
    methodSource:
      "https://acousticstoday.org/issues/2020AT/SpecialIssue/files/basic-html/page43.html",
  },
  resonators: {
    image:
      "https://research.spa.aalto.fi/publications/theses/lemmetty_mst/image48.gif",
    caption:
      "Kratzenstein’s five resonator profiles · reproduced in Aalto’s speech-synthesis history",
    credit: "Diagram credited to Schroeder (1993) by Sami Lemmetty",
    source:
      "https://research.spa.aalto.fi/publications/theses/lemmetty_mst/chap2.html",
    operation:
      "Bellows send air through a vibrating source into a shaped cavity. A different resonator gives a different vowel.",
    power: "Pumped air drives the sound mechanically.",
    guide: "Hold any of the five tubes to hear the effect of its shape.",
    methodSource:
      "https://acousticstoday.org/issues/2020AT/SpecialIssue/files/basic-html/page43.html",
  },
  voder: {
    image:
      "https://cdn.kqed.org/wp-content/uploads/sites/10/2022/02/RS53607_nypldigitalcollections5e66b3e8-faf1-d471-e040-e00a180654d7001w-qut.jpg",
    caption: "A human operator at the Voder desk · 1939 World’s Fair",
    credit: "New York Public Library Collections, reproduced by KQED",
    source:
      "https://www.kqed.org/news/11904502/human-or-machine-why-do-we-want-robots-to-sound-like-us",
    operation:
      "Ten fingers control the frequency bands. A wrist bar selects buzz or hiss. A foot pedal controls pitch.",
    power: "Electric oscillators, filters and an amplifier produce the sound.",
    guide:
      "Hold the keys, press the wrist bar, or drag the pedal. Drag the background to inspect the desk.",
    methodSource: "https://ptolemy.berkeley.edu/eecs20/speech/voder.html",
    drawing: "https://ptolemy.berkeley.edu/eecs20/speech/VoderSchem.gif",
    drawingCaption:
      "Dudley’s control diagram shows the fingers, wrist bar and pitch pedal.",
  },
  pattern: {
    image:
      "https://images.squarespace-cdn.com/content/v1/6463dc0cc0fa823cfe25e5fd/d5afc320-3aff-4dc8-a3ac-e1fb563d9bef/PPphoto1.jpg",
    caption:
      "Pattern Playback with its hand-painted belt · Haskins Laboratories",
    credit: "Haskins Laboratories",
    source: "https://www.haskinslaboratories.org/pp-operating",
    operation:
      "Researchers painted a pattern onto acetate and loaded the belt. The scanner converted those marks into frequencies.",
    power:
      "Electric motor, mercury lamp and photocell. The speaker turns the electrical signal into sound.",
    guide:
      "Draw on the film to change the sound pattern. Shift-drag erases marks.",
    methodSource: "https://www.haskinslaboratories.org/pp-operating",
  },
  daisy: {
    image:
      "https://upload.wikimedia.org/wikipedia/commons/f/f2/Human_computer_with_IBM_704_in_1959.jpg",
    caption:
      "IBM 704 at JPL, 1959 · a different installation of the model identified in the LOC account",
    credit: "NASA / JPL · public domain",
    source:
      "https://commons.wikimedia.org/wiki/File:Human_computer_with_IBM_704_in_1959.jpg",
    operation:
      "Programmers specified speech sounds, musical notes and timing. The mainframe calculated the sound waveform.",
    power:
      "An electrically powered IBM mainframe ran the software vocal-tract model.",
    guide:
      "These tubes visualize the calculation. Drag an individual tube to widen it, or the source to change pitch.",
    methodSource:
      "https://www.dsprelated.com/freebooks/pasp/Singing_Kelly_Lochbaum_Vocal_Tract.html",
  },
  speak: {
    image:
      "https://collections-media.thehenryford.org/CollectionImages/_detail/photos/thf131972.jpg",
    caption: "Speak & Spell museum example, catalogued 1978–85",
    credit: "From the Collections of The Henry Ford · THF131972",
    source: "https://www.thehenryford.org/collections/explore/artifact/293866",
    operation:
      "The child starts a spelling activity, listens to the prompt, presses letter keys and submits the answer with Enter.",
    power:
      "Four C-cell batteries supply the electronics. The original also accepted an external adapter.",
    guide:
      "Press GO on the 3D toy, then H, O, U, S, E and Enter. Open its case to inspect the chips.",
    methodSource: "https://collections.museumsvictoria.com.au/items/385803",
  },
  formant: {
    image:
      "https://journal.sciencemuseum.ac.uk/wp-content/uploads/sites/14/2024/05/Fig-6-SMG00722098_0001-768x512.jpg",
    caption: "Stephen Hawking’s glasses with an infrared cheek-movement sensor",
    credit: "© Trustees of the Science Museum Group",
    source:
      "https://journal.sciencemuseum.ac.uk/article/theory-and-every-thing-acquiring-the-office-of-professor-stephen-hawking-as-a-resource-for-history-and-museology/",
    operation:
      "Hawking initially selected words with a hand clicker. Later, a cheek sensor controlled word selection on his computer.",
    power:
      "An electronic computer sent the selected text to the speech synthesizer.",
    guide:
      "The three cylinders are our formant diagram. Drag F1, F2 and F3 to hear how resonances shape a vowel.",
    methodSource:
      "https://journal.sciencemuseum.ac.uk/article/theory-and-every-thing-acquiring-the-office-of-professor-stephen-hawking-as-a-resource-for-history-and-museology/",
  },
};

export function addHistoryReferences(pause) {
  const dialog = document.createElement("dialog");
  dialog.className = "historical-dialog";
  dialog.setAttribute("aria-label", "Historical reference");
  dialog.innerHTML =
    '<button class="close-reference" aria-label="Close historical reference">Close</button><figure><img alt=""><figcaption></figcaption></figure><p class="reference-operation"></p><p class="reference-power"></p><a class="reference-source" target="_blank" rel="noopener">Open the historical source</a>';
  document.body.append(dialog);
  dialog
    .querySelector("button")
    .addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  for (const [id, reference] of Object.entries(historyReferences)) {
    const section = document.getElementById(id);
    if (!section) continue;
    const context = document.createElement("aside");
    context.className = "historical-context";
    context.setAttribute("aria-label", "Historical reference and operation");
    const figure = document.createElement("figure");
    const button = document.createElement("button");
    button.className = "historical-photo";
    button.setAttribute("aria-label", "Enlarge historical reference for " + id);
    const label = document.createElement("span");
    label.textContent = "View original";
    if (reference.image) {
      const image = document.createElement("img");
      image.alt = reference.caption;
      image.referrerPolicy = "no-referrer";
      image.width = 160;
      image.height = 110;
      image.loading = "lazy";
      image.src = reference.image;
      button.append(image, label);
    } else {
      const excerpt = document.createElement("blockquote");
      excerpt.textContent = reference.excerpt;
      button.append(excerpt, label);
      label.textContent = "Read the original";
    }
    figure.append(button);
    const caption = document.createElement("figcaption");
    caption.textContent = reference.credit;
    figure.append(caption);
    const facts = document.createElement("div");
    facts.className = "operating-facts";
    for (const [title, text] of [
      ["Human control", reference.operation],
      ["Power source", reference.power],
    ]) {
      const paragraph = document.createElement("p"),
        strong = document.createElement("strong");
      strong.textContent = title;
      paragraph.append(strong, document.createTextNode(text));
      facts.append(paragraph);
    }
    const source = document.createElement("a");
    source.href = reference.methodSource;
    source.target = "_blank";
    source.rel = "noopener";
    source.textContent = "Operating details & source";
    facts.append(source);
    context.append(figure, facts);
    section.querySelector(".description").after(context);
    button.addEventListener("click", () => {
      pause();
      const large = dialog.querySelector("img");
      large.hidden = !reference.image;
      if (reference.image) large.src = reference.image;
      large.alt = reference.caption;
      dialog.querySelector("figcaption").textContent = reference.image
        ? reference.caption + " · " + reference.credit
        : reference.excerpt;
      dialog.querySelector(".reference-operation").textContent =
        reference.operation;
      dialog.querySelector(".reference-power").textContent = reference.power;
      dialog.querySelector(".reference-source").href = reference.source;
      dialog.showModal();
    });
    const help = section.querySelector(".model-tools p");
    help.textContent = reference.guide;
    if (reference.drawing) {
      const drawing = document.createElement("a");
      drawing.href = reference.drawing;
      drawing.target = "_blank";
      drawing.rel = "noopener";
      drawing.textContent = "See the hand-and-foot control diagram";
      facts.append(drawing);
    }
  }
}
