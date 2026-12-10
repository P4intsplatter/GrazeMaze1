/* grazemaze/js/main.js
   Game loop, state machine, input. Milestone 1: maze, player, pellets, energy, restart. */
(function () {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const T = CONFIG.TILE;
  const HUD_H = CONFIG.HUD_HEIGHT;

  const mapDef = MAP_DEFS[0];
  const game = {
    mode: 'ready',          // ready | playing | paused | starved | cleared
    map: null,
    layer: null,
    pellets: null,
    remaining: 0,
    player: null,
    score: 0,
    modeSince: 0
  };

  function newAttempt() {
    game.map = parseMap(mapDef);
    game.layer = SPRITES.buildMapLayer(game.map);
    game.pellets = game.map.pellets.map(r => r.slice());
    game.remaining = game.map.pelletCount;
    game.player = new Player(game.map, CONFIG.selectedSpecies);
    game.score = 0;
    game.mode = 'ready';
  }

  function onArrive(col, row) {
    if (game.pellets[row][col] >= 0) {
      game.pellets[row][col] = -1;
      game.remaining--;
      game.score += CONFIG.scoring.pellet;
      game.player.addEnergy(CONFIG.energy.pellet);
      if (game.remaining === 0) {
        const bonus = Math.round(game.player.energy);
        game.score += bonus;
        game.bonus = bonus;
        setMode('cleared');
      }
    }
  }

  function setMode(m) {
    game.mode = m;
    game.modeSince = performance.now();
  }

  function update(dt) {
    if (game.mode === 'playing') {
      game.player.update(dt, onArrive);
      if (game.mode !== 'playing') return;
      game.player.energy -= game.player.drainRate() * dt;
      if (game.player.energy <= 0) {
        game.player.energy = 0;
        setMode('starved');
      }
    } else if (game.mode === 'starved') {
      if (performance.now() - game.modeSince > CONFIG.restartDelayMs) newAttempt();
    }
  }

  function drawWorld() {
    ctx.save();
    ctx.translate(0, HUD_H);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(game.layer, 0, 0, game.layer.width * CONFIG.SCALE, game.layer.height * CONFIG.SCALE);

    // pellets (8x8 native, centred in the tile)
    const pad = (T - 8 * CONFIG.SCALE) / 2;
    for (let r = 0; r < game.map.rows; r++) {
      for (let c = 0; c < game.map.cols; c++) {
        const v = game.pellets[r][c];
        if (v >= 0) ctx.drawImage(SPRITES.pellets[v], c * T + pad, r * T + pad, 8 * CONFIG.SCALE, 8 * CONFIG.SCALE);
      }
    }

    // player
    const p = game.player;
    const spr = SPRITES.player(p.facing, p.animFrame, p.isLow);
    ctx.drawImage(spr, Math.round(p.x - T / 2), Math.round(p.y - T / 2), T, T);
    ctx.restore();
  }

  function draw() {
    drawWorld();
    HUD.draw(ctx, game);
    if (game.mode === 'ready') {
      HUD.overlay(ctx, [
        { text: game.map.name, big: true },
        { text: 'Eat every plant before your energy runs out.' },
        { text: 'Arrow keys or WASD to move. P to pause.', dim: true }
      ]);
    } else if (game.mode === 'paused') {
      HUD.overlay(ctx, [{ text: 'Paused', big: true }, { text: 'Press P to resume.', dim: true }]);
    } else if (game.mode === 'starved') {
      HUD.overlay(ctx, [{ text: 'Out of energy', big: true }, { text: 'Restarting the ' + game.map.name + '...', dim: true }]);
    } else if (game.mode === 'cleared') {
      HUD.overlay(ctx, [
        { text: game.map.name + ' cleared', big: true },
        { text: 'Energy bonus: +' + game.bonus },
        { text: 'Final score: ' + game.score },
        { text: 'Press Enter to play again.', dim: true }
      ]);
    }
  }

  /* ---------- input ---------- */
  const KEYS = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right'
  };

  window.addEventListener('keydown', function (e) {
    const dir = KEYS[e.code];
    if (dir) {
      e.preventDefault();
      if (game.mode === 'paused') return;
      if (game.mode === 'ready') setMode('playing');
      if (game.mode === 'playing') game.player.setInput(dir);
      return;
    }
    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (game.mode === 'playing') setMode('paused');
      else if (game.mode === 'paused') setMode('playing');
    } else if (e.code === 'Enter') {
      if (game.mode === 'cleared' || game.mode === 'starved') newAttempt();
    }
  });

  window.addEventListener('blur', function () {
    if (game.mode === 'playing') setMode('paused');
  });

  /* ---------- loop ---------- */
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }

  newAttempt();
  requestAnimationFrame(frame);

  // Exposed for testing only.
  window.__game = game;
})();
