// Each layer is [wave, start Hz, end Hz, duration s, gain, optional onset s].
// Noise uses the frequencies as bandpass centers. Short transients help locate
// a sound, while the lower tones carry through the arena's occlusion filter.
export const cues = {
  // Riveted heels for approaching opponents, soft double taps for teammates.
  step: [
    ['triangle', 225, 95, .084, .088],
    ['noise', 3700, 1400, .045, .064],
    ['sine', 805, 680, .048, .034, .019]
  ],
  allyStep: [
    ['sine', 380, 170, .068, .055],
    ['noise', 1550, 920, .04, .04],
    ['sine', 490, 350, .041, .033, .035]
  ],
  land: [
    ['sine', 188, 54, .19, .12],
    ['noise', 1800, 210, .145, .085],
    ['triangle', 420, 185, .076, .042, .031]
  ],

  // Three independent phases, timed by the animated Ratchet.
  ratchet: [
    ['triangle', 640, 81, .13, .127],
    ['noise', 4600, 730, .087, .094],
    ['square', 920, 252, .035, .024]
  ],
  clack: [
    ['noise', 2600, 940, .084, .09],
    ['triangle', 695, 390, .062, .066],
    ['square', 430, 283, .028, .031, .038]
  ],
  latch: [
    ['noise', 5400, 2400, .034, .082],
    ['triangle', 980, 1380, .049, .076],
    ['sine', 2120, 2000, .053, .046, .007]
  ],
  shotgun: [
    ['sine', 260, 43, .31, .102],
    ['noise', 4100, 380, .23, .099],
    ['sawtooth', 180, 62, .153, .034, .014],
    ['noise', 1360, 245, .19, .04, .053]
  ],
  pistol: [
    ['square', 1140, 260, .055, .051],
    ['triangle', 870, 161, .105, .097],
    ['noise', 6200, 1700, .055, .096]
  ],
  punch: [
    ['noise', 410, 2400, .091, .081],
    ['sine', 273, 52, .128, .132, .041],
    ['triangle', 512, 98, .073, .052, .044]
  ],
  reload: [
    ['noise', 2900, 540, .21, .11],
    ['triangle', 610, 225, .12, .07],
    ['square', 420, 160, .037, .032, .11],
    ['square', 340, 120, .05, .027, .19]
  ],
  ready: [
    ['noise', 1100, 4700, .063, .089],
    ['triangle', 430, 612, .074, .077],
    ['sine', 1200, 1170, .104, .051, .025]
  ],
  swap: [
    ['noise', 650, 3200, .123, .095],
    ['triangle', 311, 622, .08, .064, .042]
  ],

  // Short bright confirmation, rough descending damage cue, spring release.
  hit: [
    ['sine', 1690, 1430, .073, .093],
    ['noise', 5900, 3400, .026, .081],
    ['sine', 2440, 2310, .05, .041]
  ],
  hurt: [
    ['sawtooth', 325, 75, .196, .071],
    ['noise', 2300, 570, .12, .088],
    ['triangle', 145, 71, .15, .091, .018]
  ],
  ko: [
    ['triangle', 114, 1170, .335, .112],
    ['sine', 175, 1670, .32, .061, .015],
    ['noise', 2600, 810, .068, .081],
    ['sine', 1318, 1318, .29, .09, .225]
  ],
  radar: [
    ['sine', 880, 880, .28, .137],
    ['sine', 1760, 1760, .22, .054, .063],
    ['sine', 880, 880, .24, .043, .215]
  ],
  jack: [
    ['triangle', 247, 370, .081, .105],
    ['triangle', 370, 494, .093, .111, .071],
    ['noise', 3500, 650, .075, .08, .125]
  ],
  whistle: [
    ['sine', 1860, 288, 1.49, .155],
    ['triangle', 1895, 296, 1.47, .054],
    ['noise', 3600, 510, .64, .068, .85]
  ],
  smash: [
    ['sine', 180, 39, .49, .12],
    ['noise', 3150, 116, .42, .099],
    ['square', 93, 49, .17, .028],
    ['noise', 5900, 1500, .24, .061, .135],
    ['triangle', 480, 128, .28, .05, .21]
  ],

  // Opposing pitch contours distinguish starting an arm from a disarm.
  plant: [
    ['triangle', 330, 330, .094, .101],
    ['triangle', 494, 494, .133, .11, .091],
    ['noise', 1460, 590, .077, .075]
  ],
  defuse: [
    ['triangle', 988, 988, .094, .101],
    ['triangle', 659, 659, .133, .11, .091],
    ['noise', 2900, 1050, .077, .075]
  ],
  armed: [
    ['square', 622, 622, .177, .065],
    ['square', 932, 932, .25, .067, .17],
    ['sine', 1244, 1864, .42, .098]
  ],
  tick: [
    ['sine', 1120, 1120, .12, .143],
    ['triangle', 2240, 2200, .052, .04]
  ],
  urgent: [
    ['triangle', 1480, 1480, .087, .134],
    ['sine', 1976, 1976, .071, .111, .068]
  ],
  safe: [
    ['sine', 784, 784, .28, .122],
    ['sine', 988, 988, .29, .104, .11],
    ['sine', 1175, 1175, .47, .123, .22]
  ],
  low: [
    ['square', 263, 198, .088, .049],
    ['triangle', 198, 132, .101, .087, .091]
  ]
}
