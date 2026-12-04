import { precursorExhibits } from "./archive/exhibits.js";
const darwin = "https://www.gutenberg.org/cache/epub/26861/pg26861-images.html";
export const earlyExhibits = [
  ...precursorExhibits,
  {
    id: "darwin",
    chapter: "mechanical",
    shortName: "Darwin’s mouth",
    date: "Experiments c. 1770 · account published 1803",
    name: "Erasmus Darwin’s speaking mouth",
    title: "Give the air lips and a nose.",
    description:
      "Bellows vibrate a silk ribbon. Close the leather lips and open the nasal valve for m. Open the lips for ah. Together, the movements form mama.",
    instruction:
      "Pump the bellows. Drag the leather lips and nasal valve to redirect the sound.",
    method:
      "A construction diagram in 3D based on Darwin’s written description of wood, silk, leather lips and a nasal valve. The simplified source-filter calculation shares the mouth and nasal acoustics used for the Kempelen exhibit.",
    detail:
      "Darwin’s account in The Temple of Nature describes a wooden mouth, soft leather lips, a nasal valve and a silk ribbon between hollowed pieces of wood. He reports mama, papa, map and pam. The model’s layout is an interpretation of that text.",
    sources: [
      ["Darwin’s account, Additional Notes XV", darwin],
      [
        "Research chronology",
        "https://www.isca-archive.org/hscr_2019/hoffmann19_hscr.pdf",
      ],
    ],
    controls: [
      ["breath", "Air supply", 0, 1, 0.01, 0.7],
      ["mouth", "Leather lips", 0, 1, 0.01, 0.85],
      ["nose", "Nasal valve", 0, 1, 0.01, 0],
    ],
    contribution: "Vibration + coordinated lips and nose → words",
    evidence:
      "The reported words come from Darwin’s own account. No calibrated recording survives. The visual arrangement and synthesized sound are reconstructions from the description.",
    operation:
      "Bellows supply air. Fingers operate the leather lips and nasal valve.",
    power: "Human-powered bellows vibrate a stretched silk ribbon.",
    exampleTitle: "Recreate Darwin’s reported words",
    exampleLabels: ["Mama", "Papa", "Map", "Pam"],
  },
];
export const earlyIds = earlyExhibits.map((exhibit) => exhibit.id);
export const earlyById = Object.fromEntries(
  earlyExhibits.map((exhibit) => [exhibit.id, exhibit]),
);
