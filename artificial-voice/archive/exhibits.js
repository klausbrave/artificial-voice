const pneumatics =
  "https://www.gutenberg.org/cache/epub/77400/pg77400-images.html";
export const precursorExhibits = [
  {
    id: "sistrum",
    shortName: "Sistrum",
    date: "Old Kingdom onward",
    name: "Egyptian sistrum",
    title: "A sound made sacred.",
    description:
      "Shake the handle. Loose metal rings strike the rods and frame, turning your movement into a bright rattle.",
    instruction: "Hold the handle and drag upward to shake faster.",
    method:
      "A simplified arched bronze sistrum, with three rods and loose rings. The reference object is a later Egyptian example. Damped, inharmonic oscillators illustrate the metal impacts.",
    detail:
      "Egyptian sources associate the sistrum with Hathor and temple music. The instrument is attested from the Old Kingdom. This cultural branch explores how an object’s sound could acquire a sacred meaning.",
    sources: [
      [
        "Egyptian Museum object and history",
        "https://egyptianmuseumcairo.eg/artefacts/sistrum/",
      ],
    ],
    controls: [["motion", "Shaking rate", 0.1, 1, 0.01, 0.45]],
    contribution: "Movement → repeated impacts",
    evidence:
      "The museum’s bronze sistrum has three rods with rings and a Hathor handle. The simplified model preserves the sound-producing structure. Its sound is newly synthesized.",
    operation:
      "A performer grips the handle and shakes the frame, making the loose rings collide.",
    power: "Movement of the performer’s hand.",
    exampleTitle: "Shake slowly, then quickly",
    exampleLabels: ["Slow → fast rattle"],
  },
  {
    id: "bullroarer",
    shortName: "Bullroarer",
    date: "Ritual traditions · surviving example c. 1900",
    name: "Bullroarer",
    title: "A voice in moving air.",
    description:
      "Swing the cord. A wooden blade travels in a circle while spinning along its length, producing an undulating roar.",
    instruction:
      "Hold the blade or its cord handle and drag upward to increase speed.",
    method:
      "A plain wooden blade illustrates the mechanism. The museum reference documents a Namau ritual object from the late nineteenth or early twentieth century. A modulated harmonic sound approximates the aerodynamic roar.",
    detail:
      "The Met records bullroarers used as spirit voices in the Purari River Delta of Papua New Guinea. Uses vary between cultures. This exhibit is a cultural branch in the timeline, with the surviving reference object dated explicitly.",
    sources: [
      [
        "Namau object and cultural context",
        "https://www.metmuseum.org/art/collection/search/313768",
      ],
    ],
    controls: [["motion", "Swing speed", 0.1, 1, 0.01, 0.5]],
    contribution: "Moving air → a perceived voice",
    evidence:
      "The cited object dates to the late nineteenth or early twentieth century. A specific prehistoric origin or direct influence on later speech machines has not been established here.",
    operation:
      "The performer swings a cord. The blade also spins around its long axis.",
    power: "The performer’s arm supplies the energy.",
    exampleTitle: "Hear the roar gather speed",
    exampleLabels: ["Slow → fast swing"],
  },
  {
    id: "hydraulis",
    shortName: "Hydraulis",
    date: "3rd century BCE",
    name: "Ctesibius’s hydraulis",
    title: "Give air a steady pressure.",
    description:
      "Pump air beneath the water regulator, then press a pipe key. The water steadies the pressure supplied to the pipes.",
    instruction:
      "Hold a pipe key to play. Drag the pump upward to increase the wind supply.",
    method:
      "A cutaway reconstruction of the water-regulated wind supply and pipe keys described in ancient organ accounts. Dimensions and the five demonstration pitches are illustrative.",
    detail:
      "Ctesibius worked in Alexandria in the third century BCE. The hydraulis combines pumps, a submerged air chamber, a windchest and keyed pipes. Heron later describes an organ mechanism in Pneumatics, section 76.",
    sources: [
      ["Heron’s organ mechanism, section 76", pneumatics],
      [
        "Working reconstruction research",
        "https://scholarsarchive.byu.edu/jur/vol2013/iss1/2266/",
      ],
    ],
    controls: [["breath", "Wind supply", 0, 1, 0.01, 0.7]],
    contribution: "Pumped air → regulated wind → keyed pipes",
    evidence:
      "Ancient descriptions and surviving organ remains support the mechanism. This short five-note demonstration was composed for the exhibit.",
    operation:
      "An assistant pumps the air supply while a player operates the pipe keys.",
    power: "Human-powered pumps. Water pressure regulates the air.",
    exampleTitle: "Play the air through five pipes",
    exampleLabels: ["Hear five pipe lengths"],
  },
  {
    id: "memnon",
    shortName: "Memnon",
    date: "Reported in the 1st century BCE",
    name: "The sounding Memnon colossus",
    title: "A stone that seemed to answer.",
    description:
      "Move the sun toward dawn. Hear an illustrative ringing sound while exploring the ancient report of a sounding statue.",
    instruction:
      "Drag the sun upward to bring in the dawn and trigger the sound illustration.",
    method:
      "A simplified seated colossus shows the damaged upper body described by Strabo. The ringing sound is an illustration of the written accounts. Its historical pitch, timbre and physical cause are unknown.",
    detail:
      "Strabo reports hearing a brief sound near the damaged colossus at daybreak. He explicitly questions whether it came from the statue, its base or people nearby. Later visitors left inscriptions recording their experiences.",
    sources: [
      [
        "Strabo, Geography 17.1.46",
        "https://beta.perseus.tufts.edu/urn%3Acts%3AgreekLit%3Atlg0099.tlg001.perseus-eng4%3A17.1/",
      ],
    ],
    controls: [["sun", "Sunrise", 0, 1, 0.01, 0.6]],
    contribution: "An acoustic event → a reported voice",
    evidence:
      "The ancient report survives. The cause of the sound remains uncertain. The demo’s sun control is a storytelling device, and the sound is an interpretation.",
    operation:
      "Visitors listened around dawn. The account identifies no verified operator or mechanism.",
    power:
      "Unresolved. Proposed explanations include temperature-related effects and human intervention.",
    exampleTitle: "Listen at dawn",
    exampleLabels: ["Illustrate the reported sound"],
  },
  {
    id: "heron",
    shortName: "Heron’s birds",
    date: "Around the 1st century CE",
    name: "Heron’s singing birds",
    title: "Pour water. A bird sings.",
    description:
      "Water entering a sealed vessel pushes air through a whistle. Dip the whistle outlet into water and its clear tone becomes a bubbling bird call.",
    instruction:
      "Hold the funnel to pour. Drag the outlet down into the small bowl to change the call.",
    method:
      "The apparatus follows Pneumatics sections 14–15. The transparent vessel exposes displaced air, whistle and water bowl. The sound model approximates whistle pitch and bubbling from outlet immersion.",
    detail:
      "Heron explains how pipe dimensions and immersion alter the call. His next device alternates singing and silence as a siphon fills and drains, while an owl turns. This exhibit automates that sequence with a visible cycle.",
    sources: [
      ["Read the construction and diagrams, sections 14–15", pneumatics],
      [
        "Early editions in the Linda Hall Library",
        "https://www.lindahall.org/about/news/scientist-of-the-day/hero-of-alexandria/",
      ],
    ],
    controls: [
      ["breath", "Water flow", 0, 1, 0.01, 0.7],
      ["immersion", "Outlet immersion", 0, 1, 0.01, 0.7],
    ],
    contribution: "Air control + water modulation → an animal call",
    evidence:
      "The surviving treatise includes construction instructions. The displayed diagram comes from the 1851 English edition. Vessel sizes and resulting pitches are illustrative.",
    operation:
      "Water poured through a funnel displaces air. A siphon can repeatedly fill and drain the vessel.",
    power: "Gravity-fed water provides the air pressure.",
    exampleTitle: "Compare a whistle with a bird call",
    exampleLabels: ["Whistle → bubbling call → silence"],
  },
].map((exhibit) => ({ ...exhibit, chapter: "mechanical" }));
