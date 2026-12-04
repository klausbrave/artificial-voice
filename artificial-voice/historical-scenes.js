import { earlyExhibits } from "./early-exhibits.js";
export const historicalScenes = {
  ...Object.fromEntries(
    earlyExhibits.map((e) => [
      e.id,
      {
        title: e.contribution,
        text: e.description,
        evidence: e.evidence,
        sources: e.sources,
      },
    ]),
  ),
  resonators: {
    title: "1780 · The five-vowel challenge",
    text: "The St Petersburg Academy asked how a, e, i, o and u differ, and whether an instrument could produce them. Kratzenstein answered with five resonators.",
    evidence:
      "The 1781 treatise survives. Four sounds used reeds and i used a flue pipe. The instrument demonstrated individual vowels. Kempelen’s separate speaking machine added a movable mouth and nasal passages for consonants and words.",
    sources: [
      [
        "Read the original treatise",
        "https://gdz.sub.uni-goettingen.de/id/PPN59586435X",
      ],
      [
        "Research on the five sound generators",
        "https://ids-pub.bsz-bw.de/frontdoor/deliver/index/docId/3397/file/Brackhane_Trouvain_On_the_similarity_of_tones_2013.pdf",
      ],
    ],
  },
  kempelen: {
    title: "1791 · From separate sounds to “Papa”",
    text: "Kempelen describes trying Mama, Papa and Mappa. Separate pipes left audible gaps between sounds. He developed a shared voice source and a mouth that could change shape.",
    evidence:
      "He began experimenting in 1769. His 1791 book documents the experiments on original pages 405–407. The Deutsches Museum’s modern replica demonstrates mama, papa and oma.",
    sources: [
      [
        "Kempelen’s experiments, translated",
        "https://www.coli.uni-saarland.de/~trouvain/Kempelen-Web_2017_07_31.pdf#page=505",
      ],
      [
        "Hear the museum replica",
        "https://artsandculture.google.com/story/2QUB7hLe64FKJA?hl=en",
      ],
    ],
  },
  voder: {
    title: "1939 · “She saw me”",
    text: "Helen Harper performed the same words with different emphasis. The question changed, and the operator changed what the answer meant.",
    evidence:
      "The preserved demonstration includes emphasis on SHE, SAW and ME. These reconstructed controls were measured from that recording.",
    sources: [
      [
        "Hear the recording and read the exchange",
        "https://languagelog.ldc.upenn.edu/nll/?p=44036",
      ],
      [
        "Dudley’s controls and circuit diagram",
        "https://ptolemy.berkeley.edu/eecs20/speech/voder.html",
      ],
    ],
  },
  pattern: {
    title: "Haskins · A painted consonant changes",
    text: "Researchers changed the beginning of one frequency band across thirteen paintings. Listeners heard the syllable move from bae through dae to gae.",
    evidence:
      "Haskins preserves the diagrams and all thirteen sounds. The vowel and first formant stay fixed while the second-formant onset changes.",
    sources: [
      [
        "Compare all thirteen original sounds",
        "https://www.haskinslaboratories.org/pp-bdg-continuum",
      ],
      [
        "Hear “Never kill a snake”",
        "https://www.haskinslaboratories.org/pp-neverkill",
      ],
    ],
  },
  daisy: {
    title: "1961 · A computer sings “Daisy Bell”",
    text: "John Kelly and Carol Lochbaum programmed the singing voice at Bell Labs. Max Mathews supplied the computer-generated accompaniment.",
    evidence:
      "The Library of Congress identifies an IBM 704. This reconstruction sings the opening words through a changing tube model. Its control data is newly prepared.",
    sources: [
      [
        "Library of Congress account",
        "https://www.loc.gov/static/programs/national-recording-preservation-board/documents/DaisyBell.pdf",
      ],
      [
        "The recorded demonstration",
        "https://blogs.loc.gov/now-see-hear/2014/05/singing-circuits/",
      ],
    ],
  },
  speak: {
    title: "TI’s manual · Spell HOUSE, then APPLE",
    text: "The manufacturer’s illustrated lesson starts with HOUSE and proceeds to APPLE. An incorrect APPUL gives the child another attempt, followed by spoken correction.",
    evidence:
      "This sequence comes from Fun with Words, pages 2–3, in a scanned bundle of TI manuals. The bundle’s exact edition needs further identification.",
    sources: [
      [
        "See the illustrated manual",
        "https://archive.org/details/SpeakAndSpell",
      ],
      [
        "Read the manual text",
        "https://archive.org/stream/SpeakAndSpell/Speak%20and%20Spell%20manual_djvu.txt",
      ],
    ],
  },
  formant: {
    title: "1988 · “Can you hear me?”",
    text: "Stephen Hawking opened his Direction of Time lecture at Berkeley with this question. His speech system made it possible to address the audience.",
    evidence:
      "The recording is dated 7 April 1988. The question occurs around 4:41. This exhibit uses a present-day rule-based voice to demonstrate text-to-speech.",
    sources: [
      [
        "Hear the lecture and read its transcript",
        "https://gradlectures.berkeley.edu/lecture/direction-of-time/",
      ],
      [
        "How his CallText voice was preserved",
        "https://www.chiark.greenend.org.uk/~peterb/hawking/history.html",
      ],
    ],
  },
};

export function historyMarkup(id) {
  const scene = historicalScenes[id];
  return `<div class="historical-scene"><p class="scene-date">${scene.title}</p><p>${scene.text}</p></div>`;
}
