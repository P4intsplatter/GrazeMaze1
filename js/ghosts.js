/* grazemaze/js/ghosts.js
   Predators: snake (direct chaser), fox (ambusher), weasel (patroller), hawk (apex, sight hunter).
   Movement is tile-based like the player; routing uses breadth-first distance fields. */
const GHOST_DEFS = [
  { id: 'snake',  name: 'snake',  role: 'chaser',    apex: false, nest: 0, delay: 0 },
  { id: 'fox',    name: 'fox',    role: 'ambusher',  apex: false, nest: 2, delay: 0 },
  { id: 'weasel', name: 'weasel', role: 'patroller', apex: false, nest: 1, delay: 0 },
  { id: 'hawk',   name: 'hawk',   role: 'apex',      apex: true,  nest: 1, delay: CONFIG.ghosts.apexDelay }
];

const DIR_ORDER = [DIRS.up, DIRS.left, DIRS.down, DIRS.right];

function distanceField(map, col, row) {
  const dist = [];
  for (let r = 0; r < map.rows; r++) dist.push(new Array(map.cols).fill(Infinity));
  const queue = [[col, row]];
  dist[row][col] = 0;
  for (let i = 0; i < queue.length; i++) {
    const c = queue[i][0], r = queue[i][1];
    DIR_ORDER.forEach(d => {
      const nc = c + d.dx, nr = r + d.dy;
      if (nc < 0 || nr < 0 || nc >= map.cols || nr >= map.rows) return;
      if (map.walls[nr][nc] || dist[nr][nc] !== Infinity) return;
      dist[nr][nc] = dist[r][c] + 1;
      queue.push([nc, nr]);
    });
  }
  return dist;
}

class Ghost {
  constructor(def, map) {
    this.def = def;
    this.map = map;
    this.reset();
  }

  reset() {
    const T = CONFIG.TILE;
    const spawn = this.map.nest[this.def.nest];
    this.spawnTile = spawn;
    this.col = spawn.col;
    this.row = spawn.row;
    this.x = this.col * T + T / 2;
    this.y = this.row * T + T / 2;
    this.dir = null;
    this.target = null;
    this.facing = 'right';
    this.animTime = 0;
    this.state = this.def.delay > 0 ? 'waiting' : 'active';   // waiting | active | dead
    this.respawnLeft = 0;
    this.patrolIndex = this.def.nest % 4;
  }

  get visible() { return this.state === 'active'; }

  /* ---- vulnerability (omnivore mode) ---- */
  windowLeft(omni) {
    if (omni.remaining <= 0) return 0;
    if (!this.def.apex) return omni.remaining;
    return Math.max(0, omni.remaining - omni.duration * CONFIG.omnivore.apexVulnerableFraction);
  }
  isVulnerable(omni) { return this.state === 'active' && this.windowLeft(omni) > 0; }
  isFlashing(omni) { return this.isVulnerable(omni) && this.windowLeft(omni) < CONFIG.ghosts.flashTime; }

  /* Reverse direction immediately (used when omnivore mode starts). */
  reverse() {
    if (this.target && this.dir) {
      const t = this.target;
      this.target = { col: this.col, row: this.row };
      this.col = t.col; this.row = t.row;
      this.dir = { dx: -this.dir.dx, dy: -this.dir.dy, name: this.dir.name === 'left' ? 'right' : (this.dir.name === 'right' ? 'left' : (this.dir.name === 'up' ? 'down' : 'up')) };
      if (this.dir.name === 'left' || this.dir.name === 'right') this.facing = this.dir.name;
    } else if (this.dir) {
      this.dir = null;   // at a tile centre: next pick is free to choose
    }
  }

  catch() {
    this.state = 'dead';
    this.respawnLeft = this.def.apex ? CONFIG.ghosts.respawnApex : CONFIG.ghosts.respawnSecondary;
    this.target = null;
    this.dir = null;
  }

  respawn() {
    const T = CONFIG.TILE;
    this.col = this.spawnTile.col;
    this.row = this.spawnTile.row;
    this.x = this.col * T + T / 2;
    this.y = this.row * T + T / 2;
    this.dir = null;
    this.target = null;
    this.state = 'active';
  }

  isOpen(col, row) {
    return col >= 0 && row >= 0 && col < this.map.cols && row < this.map.rows && !this.map.walls[row][col];
  }

  speedTiles(game) {
    const g = CONFIG.ghosts;
    if (this.isVulnerable(game.omni)) return this.def.apex ? g.apexFrightenedSpeed : g.frightenedSpeed;
    return this.def.apex ? g.apexSpeed : g.secondarySpeed;
  }

  /* ---- targeting ---- */
  patrolTarget() {
    const m = this.map;
    const corners = [
      { col: 1, row: 1 }, { col: m.cols - 2, row: 1 },
      { col: m.cols - 2, row: m.rows - 2 }, { col: 1, row: m.rows - 2 }
    ];
    let t = corners[this.patrolIndex % 4];
    if (this.col === t.col && this.row === t.row) {
      this.patrolIndex = (this.patrolIndex + 1) % 4;
      t = corners[this.patrolIndex];
    }
    return t;
  }

  lineOfSight(p) {
    if (this.col !== p.col && this.row !== p.row) return false;
    const dx = Math.sign(p.col - this.col), dy = Math.sign(p.row - this.row);
    let c = this.col, r = this.row;
    while (c !== p.col || r !== p.row) {
      c += dx; r += dy;
      if (this.map.walls[r][c]) return false;
    }
    return true;
  }

  targetTile(game) {
    const p = game.player;
    const here = { col: p.col, row: p.row };
    switch (this.def.role) {
      case 'chaser':
        return here;
      case 'ambusher': {
        const d = p.dir || DIRS[p.facing];
        let t = here;
        for (let k = 1; k <= CONFIG.ghosts.foxLookAhead; k++) {
          const c = here.col + d.dx * k, r = here.row + d.dy * k;
          if (!this.isOpen(c, r)) break;
          t = { col: c, row: r };
        }
        return t;
      }
      case 'patroller': {
        const field = distanceField(this.map, this.col, this.row);
        return field[here.row][here.col] <= CONFIG.ghosts.weaselChaseRange ? here : this.patrolTarget();
      }
      case 'apex':
        return this.lineOfSight(here) ? here : this.patrolTarget();
    }
    return here;
  }

  pickDir(game) {
    let cands = DIR_ORDER.filter(d =>
      this.isOpen(this.col + d.dx, this.row + d.dy) &&
      !(this.dir && d.dx === -this.dir.dx && d.dy === -this.dir.dy));
    if (!cands.length) cands = DIR_ORDER.filter(d => this.isOpen(this.col + d.dx, this.row + d.dy));
    if (!cands.length) return null;

    let best = null;
    if (this.isVulnerable(game.omni)) {
      const field = distanceField(this.map, game.player.col, game.player.row);
      let bestScore = -1;
      cands.forEach(d => {
        const score = field[this.row + d.dy][this.col + d.dx] + Math.random() * 0.5;
        if (score > bestScore) { bestScore = score; best = d; }
      });
    } else {
      const t = this.targetTile(game);
      const field = distanceField(this.map, t.col, t.row);
      let bestScore = Infinity;
      cands.forEach(d => {
        const score = field[this.row + d.dy][this.col + d.dx];
        if (score < bestScore) { bestScore = score; best = d; }
      });
    }
    return best;
  }

  update(dt, game) {
    const T = CONFIG.TILE;
    if (this.state === 'waiting') {
      if (game.time >= this.def.delay) this.state = 'active';
      return;
    }
    if (this.state === 'dead') {
      this.respawnLeft -= dt;
      if (this.respawnLeft <= 0) this.respawn();
      return;
    }

    this.animTime += dt;
    let dist = this.speedTiles(game) * T * dt;
    let guard = 0;
    while (dist > 1e-6 && guard++ < 8) {
      if (!this.target) {
        const d = this.pickDir(game);
        if (!d) break;
        this.dir = d;
        if (d.name === 'left' || d.name === 'right') this.facing = d.name;
        this.target = { col: this.col + d.dx, row: this.row + d.dy };
      }
      const tx = this.target.col * T + T / 2;
      const ty = this.target.row * T + T / 2;
      const dx = tx - this.x, dy = ty - this.y;
      const d = Math.hypot(dx, dy);
      const step = Math.min(dist, d);
      if (d > 0) { this.x += dx / d * step; this.y += dy / d * step; }
      dist -= step;
      if (step >= d - 1e-9) {
        this.x = tx; this.y = ty;
        this.col = this.target.col; this.row = this.target.row;
        this.target = null;
      }
    }
  }
}
