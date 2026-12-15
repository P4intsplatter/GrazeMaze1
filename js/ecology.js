/* grazemaze/js/ecology.js
   Nutrient cycling: carcasses, waste, decomposer swarms, and plant regrowth.
   Patch lifecycle:  carcass -> fresh -> swarm -> growing -> done
                     waste   ->          swarm -> growing -> done
   All timing uses game.time (seconds of active play). */
const Ecology = (function () {
  const E = CONFIG.ecology;
  const T = CONFIG.TILE;
  const S = CONFIG.SCALE;

  function reset(game) {
    game.patches = [];
    game.pendingWaste = [];
    game.growing = [];
    game.growMap = game.map.walls.map(r => r.map(() => false));
    game.regrown = game.map.walls.map(r => r.map(() => false));
    game.stats = { caught: 0, patches: 0, regrownEaten: 0, plants: 0, carrion: 0 };
  }

  function lightSpeed(game, col, row) {
    return CONFIG.light[game.map.light[row][col]] || 1;
  }

  function addPatch(game, kind, col, row, ghostId) {
    const map = game.map;
    if (col < 0 || row < 0 || col >= map.cols || row >= map.rows) return null;
    if (map.walls[row][col] || map.jail[row][col]) return null;

    const active = game.patches.filter(p => p.state !== 'done');
    if (active.length >= E.maxPatches) active[0].state = 'done';   // oldest patch gives way

    const born = game.time;
    const isCarcass = kind === 'carcass';
    const patch = {
      kind, col, row, ghostId, born,
      state: isCarcass ? 'fresh' : 'swarm',
      eaten: false,
      pending: 0,
      radius: isCarcass ? E.carcassRadius : E.wasteRadius,
      fillTime: isCarcass ? E.carcassFillTime : E.wasteFillTime,
      freshUntil: born + (isCarcass ? E.carcassFreshTime : 0),
      growStart: born + (isCarcass ? E.carcassFreshTime + E.carcassSwarmTime : E.wasteSwarmTime)
    };
    game.patches.push(patch);
    return patch;
  }

  function tileOf(x, y) {
    return { col: Math.floor(x / T), row: Math.floor(y / T) };
  }

  /* A ghost was caught: it leaves a carcass where it stood, and the player will poop soon. */
  function onGhostCaught(game, ghost) {
    game.stats.caught++;
    const t = tileOf(ghost.x, ghost.y);
    addPatch(game, 'carcass', t.col, t.row, ghost.def.id);
    game.pendingWaste.push({ at: game.time + E.wasteDelay });
  }

  /* Eating a fresh carcass (once per carcass). Returns true if one was eaten. */
  function tryEatCarrion(game) {
    const p = game.player;
    for (const patch of game.patches) {
      if (patch.kind !== 'carcass' || patch.state !== 'fresh' || patch.eaten) continue;
      const cx = patch.col * T + T / 2, cy = patch.row * T + T / 2;
      if (Math.hypot(cx - p.x, cy - p.y) < 0.55 * T) {
        patch.eaten = true;
        return true;
      }
    }
    return false;
  }

  function startGrowth(game, patch) {
    const map = game.map;
    const field = distanceField(map, patch.col, patch.row, false);
    const cands = [];
    for (let r = 0; r < map.rows; r++) {
      for (let c = 0; c < map.cols; c++) {
        const d = field[r][c];
        if (d > patch.radius || d === Infinity) continue;
        if (game.pellets[r][c] !== -1 || game.protein[r][c] || game.growMap[r][c]) continue;
        cands.push({ c, r, d, k: Math.random() });
      }
    }
    cands.sort((a, b) => (a.d - b.d) || (a.k - b.k));
    const n = cands.length;
    patch.state = n ? 'growing' : 'done';
    if (!n) return;
    patch.pending = n;
    game.stats.patches++;
    cands.forEach((t, i) => {
      const speed = lightSpeed(game, t.c, t.r);
      game.growMap[t.r][t.c] = true;
      game.growing.push({
        col: t.c, row: t.r, patch,
        variant: Math.floor(tileHash(t.c, t.r, 19) * 3),
        start: game.time + (i / n) * (patch.fillTime / speed),
        dur: E.plantGrowTime / speed
      });
    });
  }

  function update(dt, game) {
    // delayed waste
    for (let i = game.pendingWaste.length - 1; i >= 0; i--) {
      if (game.time >= game.pendingWaste[i].at) {
        const t = tileOf(game.player.x, game.player.y);
        addPatch(game, 'waste', t.col, t.row, null);
        game.pendingWaste.splice(i, 1);
      }
    }

    // patch lifecycle
    game.patches.forEach(p => {
      if (p.state === 'fresh' && game.time >= p.freshUntil) p.state = 'swarm';
      if (p.state === 'swarm' && game.time >= p.growStart) startGrowth(game, p);
    });

    // plants maturing
    for (let i = game.growing.length - 1; i >= 0; i--) {
      const g = game.growing[i];
      if (game.time < g.start + g.dur) continue;
      game.growMap[g.row][g.col] = false;
      if (game.pellets[g.row][g.col] === -1) {
        game.pellets[g.row][g.col] = g.variant;
        game.regrown[g.row][g.col] = true;
      }
      g.patch.pending--;
      if (g.patch.pending <= 0 && g.patch.state === 'growing') g.patch.state = 'done';
      game.growing.splice(i, 1);
    }
    game.patches = game.patches.filter(p => p.state !== 'done');
  }

  /* ---------- drawing (world space; caller has applied the camera transform) ---------- */
  function inView(cam, view, x, y, pad) {
    return x > cam.x - pad && x < cam.x + view.w + pad && y > cam.y - pad && y < cam.y + view.h + pad;
  }

  function sprite(ctx, spr, cx, cy) {
    const w = spr.width * S, h = spr.height * S;
    ctx.drawImage(spr, Math.round(cx - w / 2), Math.round(cy - h / 2), w, h);
  }

  function drawGround(ctx, game, cam, view, now) {
    // plants growing in
    game.growing.forEach(g => {
      if (game.time < g.start) return;
      const cx = g.col * T + T / 2, cy = g.row * T + T / 2;
      if (!inView(cam, view, cx, cy, T)) return;
      const p = (game.time - g.start) / g.dur;
      sprite(ctx, SPRITES.plantStages[p < 0.5 ? 0 : 1], cx, cy);
    });

    // carcasses and waste
    game.patches.forEach(p => {
      const cx = p.col * T + T / 2, cy = p.row * T + T / 2;
      if (!inView(cam, view, cx, cy, T)) return;
      if (p.kind === 'waste') { sprite(ctx, SPRITES.waste, cx, cy); return; }
      if (p.state === 'fresh' && !p.eaten) {
        // shrinking ring = time left to eat the fresh carrion
        const left = Math.max(0, (p.freshUntil - game.time) / E.carcassFreshTime);
        ctx.strokeStyle = 'rgba(244, 160, 174, ' + (0.55 + 0.35 * Math.sin(now * 10)).toFixed(2) + ')';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, 10 + 16 * left, 0, Math.PI * 2);
        ctx.stroke();
      }
      sprite(ctx, SPRITES.carcass(p.ghostId), cx, cy);
    });
  }

  function drawSwarms(ctx, game, cam, view, now) {
    game.patches.forEach(p => {
      if (p.state === 'fresh') return;
      const cx = p.col * T + T / 2, cy = p.row * T + T / 2;
      if (!inView(cam, view, cx, cy, T)) return;
      const big = p.kind === 'carcass';
      const nBeetles = big ? 4 : 2, nFlies = big ? 3 : 2;
      const frame = Math.floor(now * 8) % 2;

      for (let k = 0; k < nBeetles; k++) {
        const a = now * 1.6 + k * (Math.PI * 2 / nBeetles);
        const r = 14 + 6 * Math.sin(now * 1.3 + k * 1.7);
        sprite(ctx, SPRITES.beetles[(frame + k) % 2], cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.7 + 4);
      }
      for (let k = 0; k < nFlies; k++) {
        const a = -now * 3.1 + k * (Math.PI * 2 / nFlies) + 1;
        const r = 12 + 9 * Math.sin(now * 2.1 + k * 2.3);
        sprite(ctx, SPRITES.flies[(frame + k) % 2], cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.8 - 12);
      }
      if (p.state === 'growing') {
        sprite(ctx, SPRITES.mushroom, cx - 17, cy + 10);
        if (big) sprite(ctx, SPRITES.mushroom, cx + 17, cy + 12);
      }
    });
  }

  return { reset, onGhostCaught, tryEatCarrion, update, drawGround, drawSwarms };
})();
