/* grazemaze/js/config.js
   All tuning dials live here (Design Doc Sections 4, 5, 14, 17). */
const CONFIG = {
  TILE: 48,          // display tile size in px
  NATIVE: 16,        // native sprite/tile size in px
  SCALE: 3,          // TILE / NATIVE, whole number, no smoothing
  HUD_HEIGHT: 72,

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

  species: {
    vole:   { name: 'Vole',   speed: 1.05, capacity: 70,  drain: 2 },
    rabbit: { name: 'Rabbit', speed: 1.00, capacity: 100, drain: 2 },
    deer:   { name: 'Deer',   speed: 0.90, capacity: 140, drain: 2 }
  },
  selectedSpecies: 'rabbit',

  restartDelayMs: 900
};
