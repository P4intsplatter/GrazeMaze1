/* grazemaze/js/sprites.js
   All art is defined in code as palette-indexed pixel arrays at native 16x16
   and scaled by a whole number (CONFIG.SCALE) with smoothing off.
   Ramps run warm highlight -> cool, purple-leaning shadow. No pure black. */
const SPRITES = (function () {
  const N = CONFIG.NATIVE;

  /* ---------- palettes ---------- */
  const PAL = {
    rabbitDefault: {
      L: '#F6F0FA', l: '#D9C8E6', m: '#B49CCB', s: '#8A6FAE',
      d: '#4A3560', n: '#231A3A', p: '#F29AA8'
    },
    plant: { a: '#C4E27A', b: '#85C255', c: '#3F9457', d: '#2B4A5A' },
    hedge: ['#B8DB6E', '#86C257', '#4F9D52', '#2F7656', '#2A5260', '#241B3B'],
    floor: {
      sunny:   { a: '#E6DFB6', b: '#DED6A9', hi: '#F2ECCC', lo: '#CBC995' },
      partial: { a: '#CFD4B4', b: '#C4CBA9', hi: '#DCE1C6', lo: '#AEB993' },
      deep:    { a: '#9FB3A2', b: '#92A79A', hi: '#B0C3B2', lo: '#7C9488' }
    }
  };

  /* ---------- helpers ---------- */
  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  function makeSprite(rows, palette, size) {
    size = size || N;
    const c = makeCanvas(size, size);
    const g = c.getContext('2d');
    for (let y = 0; y < rows.length; y++) {
      if (rows[y].length !== size) {
        throw new Error('Sprite row ' + y + ' has length ' + rows[y].length + ', expected ' + size + ': "' + rows[y] + '"');
      }
      for (let x = 0; x < size; x++) {
        const ch = rows[y][x];
        if (ch === '.') continue;
        if (!palette[ch]) throw new Error('Unknown palette key "' + ch + '" in sprite row ' + y);
        g.fillStyle = palette[ch];
        g.fillRect(x, y, 1, 1);
      }
    }
    return c;
  }

  const BLANK = '................';

  /* ---------- plant pellets (8x8, three variants) ---------- */
  const PELLET_ROWS = [
    [ // grass tuft
      '...a..a.',
      '..ab.ab.',
      '.abbabb.',
      '.abbbbc.',
      '..bbbcc.',
      '...bcc..',
      '....cd..',
      '........'
    ],
    [ // clover
      '..aa.aa.',
      '.abbabbc',
      '.bbbbbbc',
      '..cbbbc.',
      '...bb...',
      '...cb...',
      '...cd...',
      '........'
    ],
    [ // seedling
      '........',
      '.aab.ba.',
      'abbbcbba',
      '.cbbcbc.',
      '...bc...',
      '...bc...',
      '...cd...',
      '..cddc..'
    ]
  ];
  const pellets = PELLET_ROWS.map(rows => makeSprite(rows, PAL.plant, 8));

  /* ---------- rabbit (player) ---------- */
  const RABBIT_BODY = {
    side: [
      '.........lL.lL..',
      '.........lp.lp..',
      '.........lp.lp..',
      '.........mlllml.',
      '........mlLLLLLl',
      '........mLLnLLLp',
      '.....mmmmlLLLLLl',
      '...mmmmmmmlllLl.',
      '..LlmmmmmmmlllL.',
      '.LLLmmmmmmmmlLs.',
      '.LLLlmmmmmmmmss.',
      '..Ll.lmmmmmmss..'
    ],
    front: [
      '....lL....lL....',
      '....lp....lp....',
      '....lp....lp....',
      '...mllllllllm...',
      '...mlLLLLLLlm...',
      '...mLnLLLLnLm...',
      '...mLLLppLLLm...',
      '....lLLLLLLl....',
      '...mmlLLLLlmm...',
      '..mmmlLLLLlmmm..',
      '..mmmmlLLlmmmm..',
      '..mmmmmllmmmmm..'
    ],
    back: [
      '....lL....lL....',
      '....lm....lm....',
      '....lm....lm....',
      '...mllllllllm...',
      '...mmllllllmm...',
      '...mllllllllm...',
      '....mllllllm....',
      '...mmmllllmmm...',
      '..mmmmllllmmmm..',
      '..mmmmmLLmmmmm..',
      '..mmmmLLLLmmmm..',
      '..mmmmmLLmmmmm..'
    ]
  };

  /* Drooped-ear replacements for the starving frame (rows replaced from index 0). */
  const RABBIT_DROOP = {
    side: [BLANK, BLANK, BLANK, '.......sllmlml..'],
    front: [BLANK, BLANK, BLANK, '..lmllllllllml..', '..lmlLLLLLLlml..'],
    back: [BLANK, BLANK, BLANK, '..lmllllllllml..', '..lmmllllllmml..']
  };

  const LEGS_SIDE = [
    ['....mm....mm....', '....ms....ms....', '...dds...ddss...'],
    ['..mm.......mm...', '..ms......ms....', '.dds......dds...'],
    ['....mm....mm....', '....dd....dd....', BLANK],
    ['......mm..mm....', '.....ms....ms...', '....dds...dds...']
  ];
  const LEGS_FRONT = [
    ['...mm......mm...', '...ms......sm...', '...dd......dd...'],
    ['...mm......mm...', '...dd......sm...', '...........dd...'],
    ['...mm......mm...', '...ms......sm...', '...dd......dd...'],
    ['...mm......mm...', '...ms......dd...', '...dd...........']
  ];

  function put(dest, src, yOff, overwriteAll) {
    for (let i = 0; i < src.length; i++) {
      const y = i + yOff;
      if (y < 0 || y >= N) continue;
      const out = dest[y].split('');
      for (let x = 0; x < N; x++) {
        const ch = src[i][x];
        if (ch !== '.') out[x] = ch;
      }
      dest[y] = out.join('');
    }
  }

  function composeRabbit(view, frame, starving) {
    const rows = Array(N).fill(BLANK);
    const body = RABBIT_BODY[view].slice();
    if (starving) {
      const droop = RABBIT_DROOP[view];
      for (let i = 0; i < droop.length; i++) body[i] = droop[i];
    }
    const bob = starving ? 1 : (frame % 2 === 1 ? -1 : 0);
    put(rows, body, bob);
    put(rows, (view === 'side' ? LEGS_SIDE : LEGS_FRONT)[frame], 12);
    return rows;
  }

  function mirror(rows) {
    return rows.map(r => r.split('').reverse().join(''));
  }

  function buildPlayerSprites(palette) {
    const out = { normal: {}, starving: {} };
    ['normal', 'starving'].forEach(kind => {
      const starving = kind === 'starving';
      ['right', 'left', 'up', 'down'].forEach(facing => {
        out[kind][facing] = [];
        for (let f = 0; f < 4; f++) {
          let rows;
          if (facing === 'right') rows = composeRabbit('side', f, starving);
          else if (facing === 'left') rows = mirror(composeRabbit('side', f, starving));
          else if (facing === 'up') rows = composeRabbit('back', f, starving);
          else rows = composeRabbit('front', f, starving);
          out[kind][facing].push(makeSprite(rows, palette));
        }
      });
    });
    return out;
  }

  let playerSprites = buildPlayerSprites(PAL.rabbitDefault);

  /* ---------- static map layer (floor + hedges), native resolution ---------- */
  function buildMapLayer(map) {
    const w = map.cols * N, h = map.rows * N;
    const canvas = makeCanvas(w, h);
    const g = canvas.getContext('2d');
    const img = g.createImageData(w, h);
    const data = img.data;

    function isWall(c, r) {
      if (c < 0 || r < 0 || c >= map.cols || r >= map.rows) return true;
      return map.walls[r][c];
    }
    function hex(s) {
      return [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
    }
    function floorColor(x, y, light) {
      const f = PAL.floor[light];
      const n = tileHash(x, y, 1);
      if (n > 0.965) return f.hi;
      if (n < 0.04) return f.lo;
      return tileHash(Math.floor(x / 4), Math.floor(y / 4), 3) < 0.5 ? f.a : f.b;
    }
    function hedgeColor(x, y, c, r, px, py) {
      const up = !isWall(c, r - 1), down = !isWall(c, r + 1);
      const left = !isWall(c - 1, r), right = !isWall(c + 1, r);
      const n = tileHash(Math.floor(x / 2), Math.floor(y / 2), 11);
      let idx = n < 0.25 ? 1 : (n < 0.7 ? 2 : 3);
      if (py < 5) idx -= 1;
      if (py > 10) idx += 1;
      if (up && py < 2) idx = tileHash(x, y, 13) < 0.5 ? 0 : 1;
      if (down && py >= 14) idx = py === 15 ? 5 : 4;
      if (left && px < 2) idx = Math.min(idx, 1);
      if (right && px >= 14) idx = Math.max(idx, 4);
      if (tileHash(x, y, 5) > 0.94 && idx > 0 && idx < 4) idx = 0;
      return PAL.hedge[Math.max(0, Math.min(5, idx))];
    }
    function isRoundedCorner(c, r, px, py) {
      const up = !isWall(c, r - 1), down = !isWall(c, r + 1);
      const left = !isWall(c - 1, r), right = !isWall(c + 1, r);
      if (up && left && px + py <= 1) return true;
      if (up && right && (15 - px) + py <= 1) return true;
      if (down && left && px + (15 - py) <= 1) return true;
      if (down && right && (15 - px) + (15 - py) <= 1) return true;
      return false;
    }

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const c = Math.floor(x / N), r = Math.floor(y / N);
        const px = x % N, py = y % N;
        let color;
        if (map.walls[r][c] && !isRoundedCorner(c, r, px, py)) {
          color = hedgeColor(x, y, c, r, px, py);
        } else {
          color = floorColor(x, y, map.light[r][c]);
        }
        const rgb = hex(color);
        const i = (y * w + x) * 4;
        data[i] = rgb[0]; data[i + 1] = rgb[1]; data[i + 2] = rgb[2]; data[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    return canvas;
  }

  return {
    PAL,
    pellets,
    buildMapLayer,
    setPlayerPalette(p) { playerSprites = buildPlayerSprites(p); },
    player(facing, frame, starving) {
      return playerSprites[starving ? 'starving' : 'normal'][facing][frame % 4];
    }
  };
})();
