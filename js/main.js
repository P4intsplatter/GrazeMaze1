/* grazemaze/js/main.js
   Game loop, state machine, input. Milestone 4 adds species select, four maps with progression, and the pyramid display. */
(function () {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const T = CONFIG.TILE;
  const HUD_H = CONFIG.HUD_HEIGHT;

  const VIEW_W = canvas.width;
  const VIEW_H = canvas.height - HUD_H;
  const layerCache = {};
  const cam = { x: 0, y: 0 };

  function camTarget() {
    const mw = game.map.cols * T, mh = game.map.rows * T;
    const p = game.player;
    return {
      x: Math.max(0, Math.min(mw - VIEW_W, p.x - VIEW_W / 2)),
      y: Math.max(0, Math.min(mh - VIEW_H, p.y - VIEW_H / 2))
    };
  }

  function updateCamera(dt, snap) {
    if (!game.map) return;
    const t = camTarget();
    const k = snap ? 1 : 1 - Math.exp(-8 * dt);
    cam.x += (t.x - cam.x) * k;
    cam.y += (t.y - cam.y) * k;
  }
  const game = {
    mode: 'select',         // select | ready | playing | paused | starved | caught | cleared | finished
    map: null,
    layer: null,
    pellets: null,
    protein: null,
    remaining: 0,
    player: null,
    ghosts: [],
    omni: { remaining: 0, duration: 0 },
    trophic: CONFIG.omnivore.trophicBase,
    time: 0,
    caughtBy: '',
    score: 0,
    modeSince: 0,
    cam: cam,
    mapIndex: 0,
    baseScore: 0,           // score banked from maps already cleared in this run
    sel: { species: CONFIG.selectedSpecies, coat: CONFIG.selectedCoat, mapIndex: 0 }
  };

  function newAttempt() {
    game.map = parseMap(MAP_DEFS[game.mapIndex]);
    game.layer = layerCache[game.map.id] || (layerCache[game.map.id] = SPRITES.buildMapLayer(game.map));
    game.pellets = game.map.pellets.map(r => r.slice());
    game.remaining = game.map.pelletCount;
    game.protein = game.map.protein.map(r => r.slice());
    game.player = new Player(game.map, CONFIG.selectedSpecies);
    game.ghosts = GHOST_DEFS.map(def => new Ghost(def, game.map));
    game.omni = { remaining: 0, duration: 0 };
    game.trophic = CONFIG.omnivore.trophicBase;
    game.time = 0;
    Ecology.reset(game);
    game.score = game.baseScore;
    game.mode = 'ready';
    updateCamera(0, true);
  }

  function onArrive(col, row) {
    const type = game.protein[row][col];
    if (type) {
      game.protein[row][col] = null;
      game.omni.duration = CONFIG.protein[type].duration;
      game.omni.remaining = game.omni.duration;
      game.ghosts.forEach(g => { if (g.isVulnerable(game.omni)) g.reverse(); });
    }
    if (game.pellets[row][col] >= 0) {
      game.pellets[row][col] = -1;
      game.score += CONFIG.scoring.pellet;
      game.stats.plants++;
      game.player.addEnergy(CONFIG.energy.pellet);
      if (game.regrown[row][col]) {
        game.regrown[row][col] = false;
        game.stats.regrownEaten++;
      } else {
        game.remaining--;
      }
      checkClear();
    }
  }

  function checkClear() {
    if (game.remaining > 0 || game.mode !== 'playing') return;
    if (CONFIG.ecology.clearRequiresRegrown) {
      const left = game.regrown.some(r => r.some(v => v)) || game.growing.length > 0 ||
                   game.patches.some(p => p.state === 'growing' || p.state === 'swarm');
      if (left) return;
    }
    const bonus = Math.round(game.player.energy);
    game.score += bonus;
    game.bonus = bonus;
    game.clearTime = game.time;
    game.baseScore = game.score;
    setMode('cleared');
  }

  function setMode(m) {
    game.mode = m;
    game.modeSince = performance.now();
  }

  function update(dt) {
    updateCamera(dt, false);
    if (game.mode === 'playing') {
      game.time += dt;
      game.player.update(dt, onArrive);
      if (game.mode !== 'playing') return;

      if (game.omni.remaining > 0) game.omni.remaining = Math.max(0, game.omni.remaining - dt);
      game.player.omnivore = game.omni.remaining > 0;
      const o = CONFIG.omnivore;
      if (game.player.omnivore) game.trophic = Math.min(o.trophicMax, game.trophic + o.trophicRiseRate * dt);
      else game.trophic = Math.max(o.trophicBase, game.trophic - o.trophicFallRate * dt);

      game.ghosts.forEach(g => g.update(dt, game));
      checkContacts();
      if (game.mode !== 'playing') return;

      if (Ecology.tryEatCarrion(game)) {
        game.score += CONFIG.ecology.carrionPoints;
        game.stats.carrion++;
        game.omni.remaining += CONFIG.ecology.carrionExtend;
        game.omni.duration += CONFIG.ecology.carrionExtend;
        game.player.omnivore = true;
        game.ghosts.forEach(g => { if (g.isVulnerable(game.omni) && g.windowLeft(game.omni) <= CONFIG.ecology.carrionExtend + 0.01) g.reverse(); });
      }
      Ecology.update(dt, game);
      checkClear();
      if (game.mode !== 'playing') return;

      game.player.energy -= game.player.drainRate() * dt;
      if (game.player.energy <= 0) {
        game.player.energy = 0;
        setMode('starved');
      }
    } else if (game.mode === 'starved' || game.mode === 'caught') {
      if (performance.now() - game.modeSince > CONFIG.restartDelayMs) newAttempt();
    }
  }

  function checkContacts() {
    const p = game.player;
    const reach = CONFIG.ghosts.contactRadius * T;
    for (const g of game.ghosts) {
      if (g.state !== 'active') continue;
      if (Math.hypot(g.x - p.x, g.y - p.y) >= reach) continue;
      if (g.isVulnerable(game.omni)) {
        g.catch();
        game.score += CONFIG.omnivore.catchPoints;
        Ecology.onGhostCaught(game, g);
      } else {
        game.caughtBy = g.def.name;
        setMode('caught');
        return;
      }
    }
  }

  function drawWorld() {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, HUD_H, VIEW_W, VIEW_H);
    ctx.clip();
    ctx.translate(-Math.round(cam.x), HUD_H - Math.round(cam.y));
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(game.layer, 0, 0, game.layer.width * CONFIG.SCALE, game.layer.height * CONFIG.SCALE);

    // pellets and protein sources (only tiles in view)
    const S = CONFIG.SCALE;
    const now = performance.now() / 1000;
    const c0 = Math.max(0, Math.floor(cam.x / T)), c1 = Math.min(game.map.cols - 1, Math.floor((cam.x + VIEW_W) / T));
    const r0 = Math.max(0, Math.floor(cam.y / T)), r1 = Math.min(game.map.rows - 1, Math.floor((cam.y + VIEW_H) / T));
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const v = game.pellets[r][c];
        if (v >= 0) {
          const ps = SPRITES.pellets[v];
          ctx.drawImage(ps, c * T + (T - ps.width * S) / 2, r * T + (T - ps.height * S) / 2, ps.width * S, ps.height * S);
        }
        const type = game.protein[r][c];
        if (type) {
          const sp = SPRITES.protein[type];
          const w = sp.width * S, h = sp.height * S;
          const n = type === 'insects' ? 3 : 1;
          for (let k = 0; k < n; k++) {
            const bob = Math.round(Math.sin(now * 6 + k * 2.1 + c) * 3);
            const ox = n === 1 ? 0 : (k - 1) * 9;
            const oy = n === 1 ? 0 : (k === 1 ? -6 : 3);
            ctx.drawImage(sp, Math.round(c * T + (T - w) / 2 + ox), Math.round(r * T + (T - h) / 2 + oy + bob), w, h);
          }
        }
      }
    }

    // nutrient cycling: carcasses, waste, regrowing plants, decomposer swarms
    const view = { w: VIEW_W, h: VIEW_H };
    Ecology.drawGround(ctx, game, cam, view, now);
    Ecology.drawSwarms(ctx, game, cam, view, now);

    // ghosts
    game.ghosts.forEach(g => {
      if (!g.visible) return;
      const vul = g.isVulnerable(game.omni);
      const showScared = vul && !(g.isFlashing(game.omni) && Math.floor(game.time * 6) % 2 === 0);
      const spr = SPRITES.ghost(g.def.id, Math.floor(g.animTime * 6), showScared, g.facing);
      ctx.drawImage(spr, Math.round(g.x - T / 2), Math.round(g.y - T / 2), T, T);
    });

    // player
    const p = game.player;
    const spr = SPRITES.player(p.facing, p.animFrame, p.isLow, p.omnivore);
    ctx.drawImage(spr, Math.round(p.x - T / 2), Math.round(p.y - T / 2), T, T);
    ctx.restore();
  }

  function fmtTime(sec) {
    const s = Math.round(sec);
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }

  function draw() {
    if (game.mode === 'select') {
      HUD.drawSelect(ctx, game.sel, performance.now() / 1000);
      return;
    }
    HUD.clearButton();
    drawWorld();
    HUD.draw(ctx, game);
    if (game.mode === 'ready') {
      HUD.overlay(ctx, [
        { text: 'Map ' + (game.mapIndex + 1) + ': ' + game.map.name, big: true },
        { text: 'Eat every plant before your energy runs out.' },
        { text: 'Insects, eggs and carrion let you catch predators.' },
        { text: 'Arrow keys or WASD to move. P to pause.', dim: true }
      ], 'Quit to main menu (Q)');
    } else if (game.mode === 'paused') {
      HUD.overlay(ctx, [{ text: 'Paused', big: true }, { text: 'Press P to resume.', dim: true }], 'Quit to main menu (Q)');
    } else if (game.mode === 'starved') {
      HUD.overlay(ctx, [{ text: 'Out of energy', big: true }, { text: 'Restarting the ' + game.map.name + '...', dim: true }]);
    } else if (game.mode === 'caught') {
      HUD.overlay(ctx, [{ text: 'Caught by the ' + game.caughtBy, big: true }, { text: 'Restarting the ' + game.map.name + '...', dim: true }]);
    } else if (game.mode === 'cleared') {
      const st = game.stats;
      const last = game.mapIndex + 1 >= MAP_DEFS.length;
      HUD.overlay(ctx, [
        { text: game.map.name + ' cleared', big: true },
        { text: 'Plants eaten: ' + st.plants + '  (' + st.regrownEaten + ' regrown)' },
        { text: 'Predators caught: ' + st.caught + '   Fresh carrion eaten: ' + st.carrion },
        { text: 'Decomposer patches grown: ' + st.patches },
        { text: 'Time: ' + fmtTime(game.clearTime) + '   Energy bonus: +' + game.bonus },
        { text: 'Score: ' + game.score, big: true },
        { text: last ? 'Press Enter to finish.' : 'Press Enter for the next map.', dim: true }
      ]);
    } else if (game.mode === 'finished') {
      HUD.overlay(ctx, [
        { text: 'All ' + MAP_DEFS.length + ' maps cleared', big: true },
        { text: 'Total score: ' + game.score, big: true },
        { text: 'Press Enter to return to the title.', dim: true }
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

  const SPECIES_KEYS = ['vole', 'rabbit', 'deer'];

  function startRun() {
    const sel = game.sel;
    CONFIG.selectedSpecies = sel.species;
    CONFIG.selectedCoat = sel.coat;
    SPRITES.setPlayerLook(sel.species, sel.coat);
    game.mapIndex = sel.mapIndex;
    game.baseScore = 0;
    newAttempt();
  }

  function quitToMenu() {
    if (game.mode !== 'ready' && game.mode !== 'paused') return;
    game.baseScore = 0;
    game.sel.mapIndex = game.mapIndex;
    HUD.setHover(false);
    canvas.style.cursor = 'default';
    setMode('select');
  }

  function canvasPoint(e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * canvas.width / r.width, y: (e.clientY - r.top) * canvas.height / r.height };
  }
  function overButton(e) {
    const b = HUD.getButton();
    if (!b) return false;
    const p = canvasPoint(e);
    return p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
  }
  canvas.addEventListener('mousemove', function (e) {
    const over = overButton(e);
    HUD.setHover(over);
    canvas.style.cursor = over ? 'pointer' : 'default';
  });
  canvas.addEventListener('click', function (e) {
    if (overButton(e)) quitToMenu();
  });

  window.addEventListener('keydown', function (e) {
    const dir = KEYS[e.code];

    if (game.mode === 'select') {
      const sel = game.sel;
      if (dir === 'left' || dir === 'right') {
        const i = SPECIES_KEYS.indexOf(sel.species) + (dir === 'right' ? 1 : -1);
        sel.species = SPECIES_KEYS[(i + SPECIES_KEYS.length) % SPECIES_KEYS.length];
        e.preventDefault();
      } else if (dir === 'up' || dir === 'down') {
        const i = SPRITES.coats.indexOf(sel.coat) + (dir === 'down' ? 1 : -1);
        sel.coat = SPRITES.coats[(i + SPRITES.coats.length) % SPRITES.coats.length];
        e.preventDefault();
      } else if (e.code === 'KeyM') {
        sel.mapIndex = (sel.mapIndex + 1) % MAP_DEFS.length;
      } else if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        startRun();
      }
      return;
    }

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
    } else if (e.code === 'KeyQ' || e.code === 'KeyC') {
      quitToMenu();
    } else if (e.code === 'Enter') {
      if (game.mode === 'starved' || game.mode === 'caught') {
        newAttempt();
      } else if (game.mode === 'cleared') {
        if (game.mapIndex + 1 < MAP_DEFS.length) { game.mapIndex++; newAttempt(); }
        else setMode('finished');
      } else if (game.mode === 'finished') {
        game.sel.mapIndex = 0;
        setMode('select');
      }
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

  requestAnimationFrame(frame);

  // Exposed for testing only.
  window.__game = game;
})();
