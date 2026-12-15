/* grazemaze/js/player.js
   Grid-based movement with smooth interpolation, queued turns, and energy. */
const DIRS = {
  up:    { dx: 0,  dy: -1, name: 'up' },
  down:  { dx: 0,  dy: 1,  name: 'down' },
  left:  { dx: -1, dy: 0,  name: 'left' },
  right: { dx: 1,  dy: 0,  name: 'right' }
};

class Player {
  constructor(map, speciesKey) {
    this.map = map;
    this.speciesKey = speciesKey;
    this.species = CONFIG.species[speciesKey];
    this.capacity = this.species.capacity;
    this.reset();
  }

  reset() {
    const T = CONFIG.TILE;
    this.col = this.map.start.col;
    this.row = this.map.start.row;
    this.x = this.col * T + T / 2;
    this.y = this.row * T + T / 2;
    this.dir = null;
    this.next = null;
    this.target = null;
    this.facing = 'right';
    this.moved = false;
    this.omnivore = false;
    this.animTime = 0;
    this.energy = Math.min(CONFIG.energy.start, this.capacity);
  }

  get energyFraction() { return this.energy / this.capacity; }
  get isLow() { return this.energyFraction < CONFIG.energy.lowThreshold; }
  get animFrame() { return Math.floor(this.animTime * 10) % 4; }

  setInput(dirName) { this.next = DIRS[dirName]; }

  isOpen(col, row) {
    return col >= 0 && row >= 0 && col < this.map.cols && row < this.map.rows &&
           !this.map.walls[row][col] && !this.map.jail[row][col];
  }

  pickDir() {
    if (this.next && this.isOpen(this.col + this.next.dx, this.row + this.next.dy)) {
      this.dir = this.next;
      return this.dir;
    }
    if (this.dir && this.isOpen(this.col + this.dir.dx, this.row + this.dir.dy)) return this.dir;
    this.dir = null;
    return null;
  }

  /* Moves the player; calls onArrive(col, row) each time a tile centre is reached. */
  update(dt, onArrive) {
    const T = CONFIG.TILE;
    this.moved = false;
    const speed = CONFIG.movement.baseTilesPerSecond * this.species.speed *
                  (this.isLow ? CONFIG.energy.lowSpeedFactor : 1) * T;
    let dist = speed * dt;
    let guard = 0;

    while (dist > 1e-6 && guard++ < 8) {
      if (this.target && this.next && this.dir &&
          this.next.dx === -this.dir.dx && this.next.dy === -this.dir.dy) {
        const t = this.target;
        this.target = { col: this.col, row: this.row };
        this.col = t.col; this.row = t.row;
        this.dir = this.next;
        this.facing = this.dir.name;
      }

      if (!this.target) {
        const d = this.pickDir();
        if (!d) break;
        this.facing = d.name;
        this.target = { col: this.col + d.dx, row: this.row + d.dy };
      }

      const tx = this.target.col * T + T / 2;
      const ty = this.target.row * T + T / 2;
      const dx = tx - this.x, dy = ty - this.y;
      const d = Math.hypot(dx, dy);
      const step = Math.min(dist, d);
      if (d > 0) { this.x += dx / d * step; this.y += dy / d * step; }
      dist -= step;
      if (step > 0) this.moved = true;

      if (step >= d - 1e-9) {
        this.x = tx; this.y = ty;
        this.col = this.target.col; this.row = this.target.row;
        this.target = null;
        if (onArrive) onArrive(this.col, this.row);
      }
    }

    if (this.moved) this.animTime += dt; else this.animTime = 0;
  }

  /* Energy drain per second (Design Doc Section 4). */
  drainRate() {
    const base = (this.species.drain + (this.omnivore ? CONFIG.omnivore.extraDrain : 0)) * CONFIG.energy.drainMultiplier;
    return this.moved ? base : base * CONFIG.energy.restDrainFactor;
  }

  addEnergy(amount) {
    this.energy = Math.min(this.capacity, this.energy + amount);
  }
}
