/* grazemaze/js/config.js
   All tuning dials live here (Design Doc Sections 4, 5, 14, 17). */
const CONFIG = {
  TILE: 48,          // display tile size in px
  NATIVE: 16,        // native sprite/tile size in px
  SCALE: 3,          // TILE / NATIVE, whole number, no smoothing
  HUD_HEIGHT: 108,

  energy: {
    start: 60,
    drainMoving: 2,        // units per second
    restDrainFactor: 0.5,  // resting costs half
    pellet: 1.5,
    lowThreshold: 0.20,    // sprite slows and droops below 20%
    lowSpeedFactor: 0.85
  },

  scoring: {
    pellet: 10
  },

  movement: {
    baseTilesPerSecond: 5
  },

  ghosts: {
    secondarySpeed: 4.4,         // tiles per second
    apexSpeed: 5.4,
    frightenedSpeed: 2.8,
    apexFrightenedSpeed: 3.6,    // apex flees more slowly than it hunts
    respawnSecondary: 15,        // seconds
    respawnApex: 25,
    apexDelay: 20,               // seconds before the apex enters the maze
    flashTime: 1.5,              // seconds of flashing before vulnerability ends
    contactRadius: 0.55,         // in tiles
    foxLookAhead: 4,             // tiles
    weaselChaseRange: 6          // path distance in tiles
  },

  omnivore: {
    extraDrain: 1,               // passive drain goes from 2 to 3 per second
    catchPoints: 1,
    apexVulnerableFraction: 0.5, // apex is vulnerable for the first half of the window
    trophicBase: 2.0,
    trophicMax: 2.5,
    trophicRiseRate: 0.5,        // per second
    trophicFallRate: 0.25
  },

  protein: {
    insects: { duration: 5 },
    eggs:    { duration: 8 },
    carrion: { duration: 10 }
  },

  species: {
    vole:   { name: 'Vole',   speed: 1.05, capacity: 70,  drain: 2 },
    rabbit: { name: 'Rabbit', speed: 1.00, capacity: 100, drain: 2 },
    deer:   { name: 'Deer',   speed: 0.90, capacity: 140, drain: 2 }
  },
  selectedSpecies: 'rabbit',

  restartDelayMs: 900
};
