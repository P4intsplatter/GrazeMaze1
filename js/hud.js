/* grazemaze/js/hud.js
   Energy bar, trophic meter, score, minimap, and state overlays.
   Drawn on the main canvas in the top HUD strip. */
const HUD = (function () {
  const COL = {
    bg: '#2A2140',
    text: '#F6F0FA',
    textDim: '#B9A9D3',
    barBack: '#1D1630',
    green: '#85C255',
    yellow: '#F2C14E',
    red: '#E0533A'
  };
  const FONT = '"Trebuchet MS", Verdana, "Segoe UI", sans-serif';
  const MM = { scale: 3, w: 0, h: 0 };
  const MM_COL = {
    wall: '#2F7656', floor: '#E6DFB6', jail: '#BFAE96', door: '#B88A52', frame: '#1D1630',
    pellet: '#85C255', insects: '#F5C742', eggs: '#F6F0FA', carrion: '#C9485B',
    player: '#FFFFFF', outline: '#1F1830', view: '#FFFFFF', scared: '#A9C0F0',
    ghost: { snake: '#6BB04A', fox: '#F26B1D', weasel: '#B87745', hawk: '#6A5A9A' }
  };
  const minimapCache = {};

  function barColor(f) {
    if (f > 0.5) return COL.green;
    if (f > CONFIG.energy.lowThreshold) return COL.yellow;
    return COL.red;
  }

  /* Static part of the minimap (walls, floor, jail), built once per map. */
  function minimapBase(map) {
    if (minimapCache[map.id]) return minimapCache[map.id];
    const s = MM.scale;
    const c = document.createElement('canvas');
    c.width = map.cols * s; c.height = map.rows * s;
    const g = c.getContext('2d');
    for (let r = 0; r < map.rows; r++) {
      for (let col = 0; col < map.cols; col++) {
        g.fillStyle = map.door[r][col] ? MM_COL.door : map.jail[r][col] ? MM_COL.jail :
                      map.walls[r][col] ? MM_COL.wall : MM_COL.floor;
        g.fillRect(col * s, r * s, s, s);
      }
    }
    minimapCache[map.id] = c;
    return c;
  }

  function marker(ctx, x, y, color) {
    ctx.fillStyle = MM_COL.outline;
    ctx.fillRect(x - 2, y - 2, 5, 5);
    ctx.fillStyle = color;
    ctx.fillRect(x - 1, y - 1, 3, 3);
  }

  function drawMinimap(ctx, game, x, y) {
    const map = game.map, s = MM.scale, T = CONFIG.TILE;
    const base = minimapBase(map);
    ctx.fillStyle = MM_COL.frame;
    ctx.fillRect(x - 4, y - 4, base.width + 8, base.height + 8);
    ctx.drawImage(base, x, y);

    // remaining plants and protein sources
    for (let r = 0; r < map.rows; r++) {
      for (let c = 0; c < map.cols; c++) {
        if (game.pellets[r][c] >= 0) {
          ctx.fillStyle = MM_COL.pellet;
          ctx.fillRect(x + c * s + 1, y + r * s + 1, 1, 1);
        }
        const type = game.protein[r][c];
        if (type) {
          ctx.fillStyle = MM_COL[type];
          ctx.fillRect(x + c * s - 1, y + r * s - 1, 5, 5);
        }
      }
    }

    // camera view rectangle
    const cam = game.cam;
    if (cam) {
      const k = s / T;
      ctx.strokeStyle = MM_COL.view;
      ctx.lineWidth = 1;
      ctx.strokeRect(Math.round(x + cam.x * k) + 0.5, Math.round(y + cam.y * k) + 0.5,
                     Math.round(ctx.canvas.width * k), Math.round((ctx.canvas.height - CONFIG.HUD_HEIGHT) * k));
    }

    // ghosts, then player
    game.ghosts.forEach(g => {
      if (!g.visible) return;
      const col = g.isVulnerable(game.omni) ? MM_COL.scared : MM_COL.ghost[g.def.id];
      marker(ctx, Math.round(x + g.x / T * s), Math.round(y + g.y / T * s), col);
    });
    const p = game.player;
    marker(ctx, Math.round(x + p.x / T * s), Math.round(y + p.y / T * s), MM_COL.player);
  }

  function draw(ctx, game) {
    const W = ctx.canvas.width, H = CONFIG.HUD_HEIGHT;
    ctx.fillStyle = COL.bg;
    ctx.fillRect(0, 0, W, H);
    ctx.textBaseline = 'middle';

    // Row 1: energy
    ctx.textAlign = 'left';
    ctx.fillStyle = COL.text;
    ctx.font = 'bold 20px ' + FONT;
    ctx.fillText('Energy', 24, 34);

    const bx = 110, by = 20, bw = 330, bh = 28;
    ctx.fillStyle = COL.barBack;
    ctx.fillRect(bx - 4, by - 4, bw + 8, bh + 8);
    const f = Math.max(0, Math.min(1, game.player.energyFraction));
    ctx.fillStyle = barColor(f);
    ctx.fillRect(bx, by, Math.round(bw * f), bh);
    const mx = bx + Math.round(bw * CONFIG.energy.lowThreshold);
    ctx.fillStyle = COL.textDim;
    ctx.fillRect(mx, by - 4, 2, bh + 8);

    ctx.fillStyle = COL.text;
    ctx.font = 'bold 16px ' + FONT;
    ctx.fillText(Math.ceil(game.player.energy) + ' / ' + game.player.capacity, bx + bw + 18, 34);

    // Row 2: trophic level and score
    const o = CONFIG.omnivore;
    const tf = (game.trophic - o.trophicBase) / (o.trophicMax - o.trophicBase);
    ctx.fillStyle = COL.textDim;
    ctx.font = 'bold 16px ' + FONT;
    ctx.fillText('Trophic level', 24, 80);
    const tx = 150, tw = 100;
    ctx.fillStyle = COL.barBack;
    ctx.fillRect(tx - 3, 71, tw + 6, 18);
    ctx.fillStyle = game.omni.remaining > 0 ? COL.red : COL.textDim;
    ctx.fillRect(tx, 74, Math.round(tw * Math.max(0, Math.min(1, tf))), 12);
    ctx.fillStyle = COL.text;
    ctx.fillText(game.trophic.toFixed(1), tx + tw + 14, 80);

    ctx.fillStyle = COL.textDim;
    ctx.font = 'bold 20px ' + FONT;
    ctx.fillText('Score', 370, 80);
    ctx.fillStyle = COL.text;
    ctx.font = 'bold 28px ' + FONT;
    ctx.fillText(String(game.score), 450, 80);

    // Minimap, right side
    const base = minimapBase(game.map);
    drawMinimap(ctx, game, W - 24 - base.width - 4, Math.round((H - base.height) / 2));
  }

  function overlay(ctx, lines) {
    const W = ctx.canvas.width, H = ctx.canvas.height;
    const boxW = 620, boxH = 40 + lines.length * 40;
    const x = (W - boxW) / 2, y = CONFIG.HUD_HEIGHT + (H - CONFIG.HUD_HEIGHT - boxH) / 2;
    ctx.fillStyle = 'rgba(42, 33, 64, 0.92)';
    ctx.fillRect(x, y, boxW, boxH);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach((ln, i) => {
      ctx.fillStyle = ln.dim ? COL.textDim : COL.text;
      ctx.font = (ln.big ? 'bold 30px ' : '20px ') + FONT;
      ctx.fillText(ln.text, W / 2, y + 40 + i * 40);
    });
  }

  return { draw, overlay };
})();
