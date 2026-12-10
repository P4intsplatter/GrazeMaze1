/* grazemaze/js/hud.js
   Energy bar, score, and state overlays. Drawn on the main canvas in the top HUD strip. */
const HUD = (function () {
  const COL = {
    bg: '#2A2140',
    panel: '#3B2F57',
    text: '#F6F0FA',
    textDim: '#B9A9D3',
    barBack: '#1D1630',
    green: '#85C255',
    yellow: '#F2C14E',
    red: '#E0533A'
  };
  const FONT = '"Trebuchet MS", Verdana, "Segoe UI", sans-serif';

  function barColor(f) {
    if (f > 0.5) return COL.green;
    if (f > CONFIG.energy.lowThreshold) return COL.yellow;
    return COL.red;
  }

  function draw(ctx, game) {
    const W = ctx.canvas.width, H = CONFIG.HUD_HEIGHT;
    ctx.fillStyle = COL.bg;
    ctx.fillRect(0, 0, W, H);

    // Energy label and bar
    ctx.textBaseline = 'middle';
    ctx.fillStyle = COL.text;
    ctx.font = 'bold 20px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillText('Energy', 24, H / 2);

    const bx = 110, by = 22, bw = 480, bh = 28;
    ctx.fillStyle = COL.barBack;
    ctx.fillRect(bx - 4, by - 4, bw + 8, bh + 8);
    const f = Math.max(0, Math.min(1, game.player.energyFraction));
    ctx.fillStyle = barColor(f);
    ctx.fillRect(bx, by, Math.round(bw * f), bh);
    // low-energy marker
    const mx = bx + Math.round(bw * CONFIG.energy.lowThreshold);
    ctx.fillStyle = COL.textDim;
    ctx.fillRect(mx, by - 4, 2, bh + 8);

    ctx.fillStyle = COL.text;
    ctx.font = 'bold 16px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillText(Math.ceil(game.player.energy) + ' / ' + game.player.capacity, bx + bw + 20, H / 2);

    // Score
    ctx.textAlign = 'right';
    ctx.font = 'bold 20px ' + FONT;
    ctx.fillStyle = COL.textDim;
    ctx.fillText('Score', W - 130, H / 2);
    ctx.fillStyle = COL.text;
    ctx.font = 'bold 28px ' + FONT;
    ctx.fillText(String(game.score), W - 24, H / 2);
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
