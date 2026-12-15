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
    wall: '#2F7656', floor: '#E6DFB6', floorPartial: '#CFD4B4', floorDeep: '#9FB3A2', patch: '#8B5E3C', jail: '#BFAE96', door: '#B88A52', frame: '#1D1630',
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
        const lv = map.light[r][col];
        g.fillStyle = map.door[r][col] ? MM_COL.door : map.jail[r][col] ? MM_COL.jail :
                      map.walls[r][col] ? MM_COL.wall :
                      lv === 'deep' ? MM_COL.floorDeep : lv === 'partial' ? MM_COL.floorPartial : MM_COL.floor;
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

    // decomposer patches
    (game.patches || []).forEach(p => {
      ctx.fillStyle = MM_COL.outline;
      ctx.fillRect(x + p.col * s - 1, y + p.row * s - 1, 5, 5);
      ctx.fillStyle = p.state === 'fresh' ? '#F4A0AE' : MM_COL.patch;
      ctx.fillRect(x + p.col * s, y + p.row * s, 3, 3);
    });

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

  /* Pyramid of numbers: plants, herbivore, predators, apex. A display only, never a trigger. */
  function drawPyramid(ctx, game, x, y) {
    let plants = 0;
    for (let r = 0; r < game.map.rows; r++) for (let c = 0; c < game.map.cols; c++) if (game.pellets[r][c] >= 0) plants++;
    const secondary = game.ghosts.filter(g => !g.def.apex && g.state === 'active').length;
    const apex = game.ghosts.filter(g => g.def.apex && g.state === 'active').length;
    const tiers = [
      { n: apex,      color: '#6A5A9A' },
      { n: secondary, color: '#F26B1D' },
      { n: 1,         color: SPRITES.coatColor(CONFIG.selectedCoat) },
      { n: plants,    color: '#85C255' }
    ];
    const W = 120, H = 84, tierH = H / 4, cx = x + W / 2;
    tiers.forEach((t, i) => {
      const top = y + i * tierH, bot = top + tierH;
      const wTop = W * (i * tierH) / H, wBot = W * ((i + 1) * tierH) / H;
      ctx.globalAlpha = t.n > 0 ? 1 : 0.3;
      ctx.fillStyle = t.color;
      ctx.beginPath();
      ctx.moveTo(cx - wTop / 2, top); ctx.lineTo(cx + wTop / 2, top);
      ctx.lineTo(cx + wBot / 2 - 1, bot - 1); ctx.lineTo(cx - wBot / 2 + 1, bot - 1);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = COL.barBack;
      ctx.font = 'bold 14px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText(String(t.n), cx, top + tierH / 2 + 1);
    });
    ctx.textAlign = 'left';

    // Decomposers sit beside the pyramid, not in it.
    const patches = (game.patches || []).filter(p => p.state !== 'fresh').length;
    const dx = x + W + 12;
    ctx.drawImage(SPRITES.beetles[Math.floor(performance.now() / 250) % 2], dx + 8, y + 8, 30, 30);
    ctx.fillStyle = patches > 0 ? COL.text : COL.textDim;
    ctx.font = 'bold 18px ' + FONT;
    ctx.fillText('x' + patches, dx + 10, y + 52);
    ctx.fillStyle = COL.textDim;
    ctx.font = '11px ' + FONT;
    ctx.fillText('Decomposers', dx - 2, y + 72);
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

    drawPyramid(ctx, game, 548, 12);

    // Minimap, right side
    const base = minimapBase(game.map);
    drawMinimap(ctx, game, W - 24 - base.width - 4, Math.round((H - base.height) / 2));
  }

  let buttonRect = null;
  let hover = false;

  /* lines: [{text, big?, dim?}]. buttonLabel (optional) adds a clickable button under the box. */
  function overlay(ctx, lines, buttonLabel) {
    const W = ctx.canvas.width, H = ctx.canvas.height;
    const boxW = 620, boxH = 40 + lines.length * 40;
    const viewH = H - CONFIG.HUD_HEIGHT;
    const gap = buttonLabel ? 62 : 0;
    const x = (W - boxW) / 2, y = CONFIG.HUD_HEIGHT + (viewH - boxH - gap) / 2;
    ctx.fillStyle = 'rgba(42, 33, 64, 0.92)';
    ctx.fillRect(x, y, boxW, boxH);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach((ln, i) => {
      ctx.fillStyle = ln.dim ? COL.textDim : COL.text;
      ctx.font = (ln.big ? 'bold 30px ' : '20px ') + FONT;
      ctx.fillText(ln.text, W / 2, y + 40 + i * 40);
    });

    buttonRect = null;
    if (buttonLabel) {
      const bw = 360, bh = 46, bx = (W - bw) / 2, by = y + boxH + 16;
      ctx.fillStyle = hover ? '#6A58A0' : '#4A3C6E';
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = hover ? '#F2C14E' : COL.textDim;
      ctx.lineWidth = 3;
      ctx.strokeRect(bx + 1.5, by + 1.5, bw - 3, bh - 3);
      ctx.fillStyle = COL.text;
      ctx.font = 'bold 20px ' + FONT;
      ctx.fillText(buttonLabel, W / 2, by + bh / 2 + 1);
      buttonRect = { x: bx, y: by, w: bw, h: bh };
    }
  }

  function clearButton() { buttonRect = null; }
  function getButton() { return buttonRect; }
  function setHover(v) { hover = v; }

  const SPECIES_ORDER = ['vole', 'rabbit', 'deer'];
  const SPECIES_NOTE = { vole: 'Quick, but small reserves.', rabbit: 'The all-rounder.', deer: 'Big reserves, slower.' };
  const COAT_NAME = { gray: 'Gray', cream: 'Cream', charcoal: 'Charcoal', lilac: 'Lilac' };

  function drawSelect(ctx, sel, now) {
    const W = ctx.canvas.width, H = ctx.canvas.height;
    ctx.fillStyle = COL.bg;
    ctx.fillRect(0, 0, W, H);
    ctx.imageSmoothingEnabled = false;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';

    ctx.fillStyle = COL.text;
    ctx.font = 'bold 48px ' + FONT;
    ctx.fillText('10% - The Graze Maze', W / 2, 80);
    ctx.fillStyle = COL.textDim;
    ctx.font = '22px ' + FONT;
    ctx.fillText('Choose your herbivore', W / 2, 130);

    const cw = 250, ch = 340, gap = 20;
    const x0 = (W - (cw * 3 + gap * 2)) / 2, y0 = 170;
    SPECIES_ORDER.forEach((key, i) => {
      const sp = CONFIG.species[key];
      const x = x0 + i * (cw + gap);
      const picked = key === sel.species;
      ctx.fillStyle = picked ? '#4A3C6E' : '#34294D';
      ctx.fillRect(x, y0, cw, ch);
      if (picked) {
        ctx.strokeStyle = '#F2C14E';
        ctx.lineWidth = 4;
        ctx.strokeRect(x + 2, y0 + 2, cw - 4, ch - 4);
      }
      const frame = picked ? Math.floor(now * 6) % 4 : 0;
      ctx.drawImage(SPRITES.preview(key, sel.coat, 'right', frame), x + (cw - 128) / 2, y0 + 20, 128, 128);

      ctx.fillStyle = picked ? COL.text : COL.textDim;
      ctx.font = 'bold 26px ' + FONT;
      ctx.fillText(sp.name, x + cw / 2, y0 + 176);
      ctx.font = '18px ' + FONT;
      ctx.fillText('Speed ' + Math.round(sp.speed * 100) + '%', x + cw / 2, y0 + 216);
      ctx.fillText('Energy ' + sp.capacity, x + cw / 2, y0 + 244);
      ctx.fillText('Drain ' + (Math.round(sp.drain * CONFIG.energy.drainMultiplier * 10) / 10) + ' per second', x + cw / 2, y0 + 272);
      ctx.fillStyle = COL.textDim;
      ctx.font = 'italic 16px ' + FONT;
      ctx.fillText(SPECIES_NOTE[key], x + cw / 2, y0 + 308);
    });

    // coat colours
    const coats = SPRITES.coats;
    const sw = 44, sg = 36, total = coats.length * sw + (coats.length - 1) * sg;
    const cx0 = (W - total) / 2, cy = 560;
    ctx.fillStyle = COL.textDim;
    ctx.font = 'bold 18px ' + FONT;
    ctx.fillText('Color', W / 2, cy - 34);
    coats.forEach((c, i) => {
      const x = cx0 + i * (sw + sg);
      ctx.fillStyle = SPRITES.coatColor(c);
      ctx.fillRect(x, cy, sw, sw);
      ctx.strokeStyle = c === sel.coat ? '#F2C14E' : COL.barBack;
      ctx.lineWidth = c === sel.coat ? 4 : 2;
      ctx.strokeRect(x - 2, cy - 2, sw + 4, sw + 4);
      ctx.fillStyle = c === sel.coat ? COL.text : COL.textDim;
      ctx.font = '15px ' + FONT;
      ctx.fillText(COAT_NAME[c], x + sw / 2, cy + sw + 22);
    });

    // map
    const def = MAP_DEFS[sel.mapIndex];
    ctx.fillStyle = COL.text;
    ctx.font = 'bold 22px ' + FONT;
    ctx.fillText('Map ' + (sel.mapIndex + 1) + ' of ' + MAP_DEFS.length + ': ' + def.name, W / 2, 672);
    ctx.fillStyle = COL.textDim;
    ctx.font = '17px ' + FONT;
    ctx.fillText(def.blurb, W / 2, 704);

    ctx.fillStyle = COL.textDim;
    ctx.font = '17px ' + FONT;
    ctx.fillText('Left / Right: animal     Up / Down: color     M: map     Enter: start', W / 2, 770);
  }

  return { draw, overlay, drawSelect, clearButton, getButton, setHover };
})();
