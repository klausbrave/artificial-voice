// Parts and signal groups for the first US model. Coordinates describe the
// inspection view. Each path terminates at the components listed in "ends".
export const parts = {
  controller: {
    name: "TMC0271",
    role: "4-bit controller",
    x: 0.58,
    y: 0.67,
    detail:
      "The controller scans the keys, drives the display and sends commands to the speech processor.",
  },
  speech: {
    name: "TMC0281",
    role: "Speech processor",
    x: -1.73,
    y: -0.88,
    detail:
      "The chip reads speech parameters from serial ROM. Its excitation generator and ten-stage lattice filter turn those parameters into speaker samples.",
  },
  rom1: {
    name: "TMC0351",
    role: "Speech ROM · bank 0",
    x: 0.84,
    y: -0.6,
    detail:
      "The first 16 KiB serial ROM supplies words as a stream of bits. HOUSE starts in this bank.",
  },
  rom2: {
    name: "TMC0352",
    role: "Speech ROM · bank 1",
    x: 0.84,
    y: -1.82,
    detail:
      "The second 16 KiB ROM shares the speech bus. It drives the data line when its bank is addressed. The demonstration image fills unused space with FF.",
  },
  speaker: {
    name: "Loudspeaker",
    role: "Audio output",
    x: 3.26,
    y: 2.02,
    detail:
      "The speech output drives the speaker cone. The waveform below uses samples from the Renode speech peripheral.",
  },
  display: {
    name: "NEC FIP8A5AR",
    role: "Eight-position VFD",
    x: 0.07,
    y: 2.4,
    detail:
      "The controller selects a character grid and drives its segment plates. The glass here shows their positions. The diagnostic examines the drive pins.",
  },
  keys: {
    name: "Keyboard matrix",
    role: "Contact switches",
    x: 2.33,
    y: -1.6,
    detail:
      "The controller selects rows and reads five return lines. The VSS row stays selected. Press the test contact to see its return line change.",
  },
  module: {
    name: "Module socket",
    role: "Expansion speech ROM",
    x: -0.13,
    y: -2.83,
    detail:
      "A vocabulary cartridge adds serial speech memory to the shared bus. This socket is empty.",
  },
  clock: {
    name: "RC oscillator",
    role: "Speech timing",
    x: -2.37,
    y: 0.42,
    detail:
      "The oscillator supplies the speech chip’s timing reference. CPUCLK and ROMCLK derive from it. Renode steps controller phases and functional ROM edges.",
  },
  power: {
    name: "Power supply",
    role: "Battery input and power latch",
    x: -2.65,
    y: 2.19,
    detail:
      "The board distributes power to the logic and display. A falling R13 from the controller requests power-off. Analog supply voltages are outside this model.",
  },
};

export const nets = [
  {
    id: "control",
    name: "CTL1/2/4/8 · PDC",
    color: "#ffb35e",
    ends: ["controller", "speech"],
    text: "Four control lines carry the command. The falling PDC edge latches it.",
    routes: [
      [
        [-0.65, 0.15],
        [-0.9, -0.1],
        [-1.44, -0.1],
        [-1.63, -0.29],
        [-1.63, -0.49],
      ],
    ],
  },
  {
    id: "serial",
    name: "M0/M1 · ADD · ROMCLK · DATA",
    color: "#51dfc7",
    ends: ["speech", "rom1", "rom2", "module"],
    text: "The speech chip clocks address nibbles out and reads serial data back from the selected memory.",
    routes: [
      [
        [-1.54, -1.28],
        [-1.34, -1.48],
        [-0.56, -1.48],
        [-0.37, -1.29],
        [-0.37, -0.32],
        [-0.19, -0.14],
        [0.47, -0.14],
      ],
      [
        [-0.37, -1.29],
        [-0.16, -1.08],
        [0.32, -1.08],
        [0.56, -1.32],
        [0.56, -1.36],
      ],
      [
        [-0.56, -1.48],
        [-0.56, -2.33],
        [-0.35, -2.54],
        [-0.35, -2.7],
      ],
    ],
  },
  {
    id: "audio",
    name: "SPK1 · SPK2",
    color: "#ff897d",
    ends: ["speech", "speaker"],
    text: "The two speaker terminals connect the speech output to the voice coil.",
    routes: [
      [
        [-1.99, -0.49],
        [-1.99, -0.13],
        [-1.69, 0.17],
        [-1.69, 1.18],
        [-1.43, 1.44],
        [1.98, 1.44],
        [2.17, 1.25],
        [2.46, 1.25],
        [2.84, 1.6],
      ],
    ],
  },
  {
    id: "scan",
    name: "R0–R7 · K inputs",
    color: "#afd47a",
    ends: ["controller", "keys"],
    text: "Selected row outputs combine with closed contacts to form the keyboard input.",
    routes: [
      [
        [1.64, 0.14],
        [1.9, -0.12],
        [1.9, -0.74],
        [2.12, -0.96],
        [2.35, -0.96],
      ],
    ],
  },
  {
    id: "vfd",
    name: "R grids · O plates · R15",
    color: "#82b5ff",
    ends: ["controller", "display"],
    text: "Grid selection, segment plate drives and the filament signal reach the display.",
    routes: [
      [
        [0.4, 1.18],
        [0.4, 1.3],
        [0.15, 1.55],
        [0.15, 1.76],
      ],
    ],
  },
  {
    id: "timing",
    name: "RCOSC · CPUCLK",
    color: "#d3a5f8",
    ends: ["clock", "speech", "controller"],
    text: "The RC network feeds the speech processor. Its divided clock drives the controller.",
    routes: [
      [
        [-2.36, 0.36],
        [-2.48, 0.2],
        [-2.48, -0.38],
        [-2.29, -0.57],
      ],
      [
        [-1.8, -0.5],
        [-1.8, -0.11],
        [-1.56, 0.13],
        [-0.43, 0.13],
      ],
    ],
  },
  {
    id: "supply",
    name: "R13 · power latch",
    color: "#ccba97",
    ends: ["power", "controller"],
    text: "The latched supply powers the board. The controller can release the latch.",
    routes: [
      [
        [-2.23, 1.41],
        [-2.1, 1.28],
        [-1.88, 1.28],
        [-1.63, 1.03],
        [-1.12, 1.03],
        [-0.94, 1.21],
        [-0.6, 1.21],
      ],
    ],
  },
];
